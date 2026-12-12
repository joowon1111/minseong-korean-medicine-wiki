"""Read-only, model-independent retrieval of curated ontology evidence.

No model call, patient matching, alias merging or transitive inference. CLI
output can be supplied to any research client; this is not an MCP server.
"""
import argparse
import hashlib
import json
from pathlib import Path
import sys

from ontology import RESOURCE, TYPES, source_locator, source_url
from dose_ratios import calculate_groups, resolve_profile

ROOT = Path(__file__).resolve().parents[1]
COMPOSITION_POLICY = {
    'coverage': 'registered-containsHerb-statements-only',
    'missing_cell': 'not-recorded-in-curated-data',
    'quantities': 'original-source-units-and-scope',
    'inference_policy': 'source-qualified-retrieval-only',
}


def search_name(value):
    return ''.join(value.split()).casefold()


def global_id(key):
    return key if key.startswith(RESOURCE + '#') else RESOURCE + '#' + key


def page(rows, offset=0, limit=20):
    if not 1 <= limit <= 100 or offset < 0:
        raise ValueError('limit must be 1..100 and offset must be nonnegative')
    selected = rows[offset:offset + limit]
    return {'items': selected, 'total': len(rows),
            'next_offset': offset + limit if offset + limit < len(rows) else None,
            'inference_policy': 'source-qualified-retrieval-only'}


class ResearchTools:
    def __init__(self, payload, docs, dose_profiles=None):
        self.docs = Path(docs)
        self.dose_profiles = dose_profiles
        self.nodes = {n['@id']: n for n in payload['@graph']}
        self.concepts = {key: n for key, n in self.nodes.items()
                         if isinstance(n.get('@type'), list) and 'skos:Concept' in n['@type']}
        self.records = sorted((n for n in self.nodes.values()
                               if n.get('@type') == 'rdf:Statement'), key=lambda n: n['@id'])

    def search(self, query, *, kind=None, offset=0, limit=20):
        query = search_name(query)
        if not query:
            raise ValueError('A nonempty concept query is required')
        if kind is not None and kind not in TYPES:
            raise ValueError('Unknown concept type')
        rows = []
        for key, node in self.concepts.items():
            if kind and 'km:' + kind not in node['@type']:
                continue
            names = [node['skos:prefLabel']['@value'], *node.get('skos:altLabel', [])]
            names = [search_name(name) for name in names]
            if query in names or query == key.rsplit('#', 1)[-1].casefold():
                rows.append((0, key, node))
            elif any(query in name for name in names):
                rows.append((1, key, node))
        return page([n for _, _, n in sorted(rows)], offset, limit)

    def statements(self, concept, *, predicate=None, direction='both', offset=0, limit=20):
        key = global_id(concept)
        if key not in self.concepts:
            raise ValueError('Unknown exact concept ID')
        if direction not in ('both', 'outgoing', 'incoming'):
            raise ValueError('Unknown direction')
        if predicate and self.nodes.get('km:' + predicate, {}).get('@type') != 'rdf:Property':
            raise ValueError('Unknown predicate')
        rows = []
        for row in self.records:
            if predicate and row['rdf:predicate']['@id'] != 'km:' + predicate:
                continue
            outgoing = row['rdf:subject']['@id'] == key
            incoming = row['rdf:object']['@id'] == key
            if ((direction in ('both', 'outgoing') and outgoing)
                    or (direction in ('both', 'incoming') and incoming)):
                rows.append(row)
        result = page(rows, offset, limit)
        endpoints = {row[prop]['@id'] for row in result['items']
                     for prop in ('rdf:subject', 'rdf:object')}
        result['concepts'] = [self.concepts[k] for k in sorted(endpoints)]
        return result

    def _selection(self, keys, kind, minimum=2):
        ids = [global_id(key) for key in keys]
        if not minimum <= len(ids) <= 4 or len(ids) != len(set(ids)):
            raise ValueError(f'Select {minimum}..4 distinct exact concept IDs')
        if any(key not in self.concepts or 'km:' + kind not in self.concepts[key]['@type']
               for key in ids):
            raise ValueError('Selection needs exact ' + kind + ' concept IDs')
        return ids

    def _compositions(self, formulas=None, herbs=None):
        return [r for r in self.records if r['rdf:predicate']['@id'] == 'km:containsHerb'
                and (formulas is None or r['rdf:subject']['@id'] in formulas)
                and (herbs is None or r['rdf:object']['@id'] in herbs)]

    def _verify_records(self, records):
        for record in records:
            self.passage(record['@id'], context=0)

    def compare(self, formulas):
        """Compare registered ingredients; keep dose/adjunct scope verbatim."""
        ids = self._selection(formulas, 'Formula')
        records = self._compositions(formulas=ids)
        self._verify_records(records)
        herbs = sorted({r['rdf:object']['@id'] for r in records})
        items, shared = [], []
        for herb in herbs:
            cells = []
            for formula in ids:
                matches = [r for r in records if r['rdf:subject']['@id'] == formula
                           and r['rdf:object']['@id'] == herb]
                cells.append({'formula_id': formula,
                              'registration_status': 'recorded' if matches else COMPOSITION_POLICY['missing_cell'],
                              'statements': matches})
            if all(cell['statements'] for cell in cells):
                shared.append(herb)
            items.append({'herb': self.concepts[herb], 'cells': cells})
        return {**COMPOSITION_POLICY, 'formulas': [self.concepts[key] for key in ids],
                'items': items, 'shared_registered_herb_ids': shared}

    def pairs(self, herbs, *, offset=0, limit=20):
        """Find formulas with every selected herb recorded, retaining variants.

        Membership includes source-qualified adjuncts. This is a query over
        curated composition statements, not a corpus frequency or synergy score.
        """
        ids = self._selection(herbs, 'Herb')
        grouped = {}
        for row in self._compositions(herbs=ids):
            grouped.setdefault(row['rdf:subject']['@id'], []).append(row)
        matches = []
        for key, records in sorted(grouped.items()):
            if {r['rdf:object']['@id'] for r in records} == set(ids):
                matches.append({'formula': self.concepts[key], 'statements': records})
        result = page(matches, offset, limit)
        self._verify_records([r for match in result['items'] for r in match['statements']])
        return {**result, **COMPOSITION_POLICY,
                'herbs': [self.concepts[key] for key in ids]}

    def passage(self, statement, *, context=160):
        if not 0 <= context <= 1000:
            raise ValueError('context must be 0..1000 code points')
        key = global_id(statement if statement.startswith(('statement-', RESOURCE + '#'))
                        else 'statement-' + statement)
        row = self.nodes.get(key)
        if not row or row.get('@type') != 'rdf:Statement':
            raise ValueError('Unknown exact statement ID')
        loc = row['km:sourceLocator']['@value']
        reference = loc['source_path'] + ('#' + loc['anchor'] if loc['anchor'] else '')
        source_url(reference, self.docs)
        quote = row['dcterms:description']['@value']
        # Recompute locations and file hashes: an edited source fails closed.
        if source_locator(reference, quote, self.docs) != loc:
            raise ValueError('Source changed; regenerate the ontology before retrieval')
        text = (self.docs / loc['source_path']).read_text(encoding='utf-8-sig')
        matches = [{'start': m['start'], 'end': m['end'],
                    'before': text[max(0, m['start'] - context):m['start']],
                    'exact': text[m['start']:m['end']],
                    'after': text[m['end']:m['end'] + context]}
                   for m in loc['matches']]
        return {'statement': row, 'matches': matches,
                'inference_policy': 'source-qualified-retrieval-only'}

    def ratios(self, formulas):
        ids = self._selection(formulas, 'Formula', minimum=1)
        if not self.dose_profiles or self.dose_profiles.get('schema_version') != '1.0':
            raise ValueError('Verified dose profiles required; regenerate knowledge data')
        profiles = {RESOURCE + '#' + p['record']['formula_id']: p
                    for p in self.dose_profiles['profiles']}
        if len(profiles) != len(self.dose_profiles['profiles']):
            raise ValueError('Duplicate dose profile')
        items = []
        for key in ids:
            result = {'formula': self.concepts[key], 'status': 'source-unit-profile-not-curated'}
            if key in profiles:
                profile = profiles[key]
                current = resolve_profile(profile['record'], {'@graph': list(self.nodes.values())}, self.docs)
                if profile != current:
                    raise ValueError('Dose profile source changed; regenerate knowledge data')
                records = self._compositions(formulas=[key])
                self._verify_records(records)
                result.update(status=('verified-source-qualified-metrology-ratios'
                                      if 'metrology_evidence' in current else 'verified-original-unit-ratios'), profile=profile,
                              composition_statements=records, unit_groups=calculate_groups(current))
            items.append(result)
        herb_ids = sorted({m['id'] for item in items for group in item.get('unit_groups', [])
                           for m in group['members']})
        matrix = []
        for herb in herb_ids:
            cells = []
            for item in items:
                cell = {'formula_id': item['formula']['@id'], 'status': item['status']}
                if 'unit_groups' in item:
                    cell['status'] = 'not-recorded-in-this-recipe-profile'
                    for group in item['unit_groups']:
                        for member in group['members']:
                            if member['id'] == herb:
                                cell.update(member, status=group['status'], unit=group['unit'],
                                            dimension=group['dimension'],
                                            denominator_scope=group['denominator_scope'],
                                            group_quantity_sum=group.get('group_quantity_sum'))
                cells.append(cell)
            matrix.append({'herb': self.concepts[RESOURCE + '#' + herb], 'cells': cells})
        return {'items': items, 'comparison_rows': matrix,
                'calculation_kind': 'derived-from-verified-original-quantities',
                'inference_policy': 'documentary-quantity-comparison-only',
                'denominator_scope': ('each-formulation-and-reviewed-unit-basis-separately'
                                      if any('metrology_evidence' in i.get('profile', {}) for i in items)
                                      else 'each-formulation-and-original-unit-separately'),
                'clinical_dose_conversion': False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    search = commands.add_parser('search')
    search.add_argument('query')
    search.add_argument('--kind', choices=sorted(TYPES))
    statements = commands.add_parser('statements')
    statements.add_argument('concept')
    statements.add_argument('--predicate')
    statements.add_argument('--direction', choices=['both', 'outgoing', 'incoming'], default='both')
    compare = commands.add_parser('compare')
    compare.add_argument('formulas', nargs='+')
    ratios = commands.add_parser('ratios')
    ratios.add_argument('formulas', nargs='+')
    pairs = commands.add_parser('pairs')
    pairs.add_argument('herbs', nargs='+')
    for cmd in (search, statements, pairs):
        cmd.add_argument('--offset', type=int, default=0)
        cmd.add_argument('--limit', type=int, default=20)
    passage = commands.add_parser('passage')
    passage.add_argument('statement')
    passage.add_argument('--context', type=int, default=160)
    args = vars(parser.parse_args())
    command = args.pop('command')
    ontology_file = ROOT / 'docs/assets/ai/ontology.jsonld'
    raw = ontology_file.read_bytes()
    manifest = json.loads((ROOT / 'docs/assets/ai/knowledge-manifest.json').read_text())
    if hashlib.sha256(raw).hexdigest() != manifest['ontology']['sha256']:
        raise ValueError('Ontology/manifest version mismatch; regenerate knowledge data')
    dose_profiles = None
    if command == 'ratios':
        profile_bytes = (ROOT / 'docs/assets/ai/formula-dose-profiles.json').read_bytes()
        if hashlib.sha256(profile_bytes).hexdigest() != manifest['dose_profiles']['sha256']:
            raise ValueError('Dose profiles/manifest version mismatch; regenerate knowledge data')
        dose_profiles = json.loads(profile_bytes)
    tools = ResearchTools(json.loads(raw), ROOT / 'docs', dose_profiles)
    print(json.dumps(getattr(tools, command)(**args), ensure_ascii=False, indent=2))


if __name__ == '__main__':
    try:
        main()
    except (ValueError, KeyError, OSError) as error:
        print(json.dumps({'error': str(error)}, ensure_ascii=False), file=sys.stderr)
        sys.exit(1)
