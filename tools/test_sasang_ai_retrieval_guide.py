"""Execute the published example against all four constitutions and R3 stages."""
import ast
import json
import os
from pathlib import Path
import re
import tempfile
import unittest

from ontology import build_ontology, RESOURCE, SASANG_PREDICATES


class SasangAIRetrievalGuideTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(Path('data/ontology.json').read_text())
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        cls.nodes = {n['@id']: n for n in cls.payload['@graph']}
        cls.statements = [n for n in cls.payload['@graph'] if n.get('@type') == 'rdf:Statement']
        guide = Path('docs/ai/site-structure.md').read_text()
        section = guide.split('{#sasang-ontology-queries}', 1)[1].split('\n## ', 1)[0]
        code = re.findall(r'```python\n(.*?)\n```', section, flags=re.S)
        if len(code) != 1:
            raise AssertionError('Expected one executable full-constitution example')
        tree = ast.parse(code[0])
        # Suppress only the final display; execute the actual published query.
        last = tree.body[-1]
        if not (isinstance(last, ast.Expr) and isinstance(last.value, ast.Call)
                and isinstance(last.value.func, ast.Name) and last.value.func.id == 'print'):
            raise AssertionError('Expected a final print statement')
        tree.body.pop()
        scope = {}
        previous = Path.cwd()
        with tempfile.TemporaryDirectory() as folder:
            try:
                os.chdir(folder)
                Path('ontology.jsonld').write_text(json.dumps(cls.payload))
                exec(compile(tree, 'site-structure.md', 'exec'), scope)
            finally:
                os.chdir(previous)
        cls.reports = scope['result']
        cls.graphs = {cid: {n['@id']: n for n in part['@graph']}
                      for cid, part in cls.reports.items()}

    def rows(self, cid, predicate, subject=None, object_=None):
        return [n for n in self.graphs[cid].values()
                if n.get('@type') == 'rdf:Statement'
                and n['rdf:predicate']['@id'] == 'km:' + predicate
                and (subject is None or n['rdf:subject']['@id'] == RESOURCE + '#' + subject)
                and (object_ is None or n['rdf:object']['@id'] == RESOURCE + '#' + object_)]

    def test_all_members_and_constitution_assessment_are_preserved(self):
        self.assertEqual(set(self.reports), {'sasang-' + c for c in
                         ('soeumin', 'soyangin', 'taeeumin', 'taeyangin')})
        for cid in self.reports:
            with self.subTest(constitution=cid):
                for predicate in ('patternOfConstitution', 'formulaOfConstitution',
                                  'learningGroupOfConstitution'):
                    expected = {r['subject'] for r in self.data['statements']
                                if r['predicate'] == predicate and r['object'] == cid}
                    actual = {r['rdf:subject']['@id'].removeprefix(RESOURCE + '#')
                              for r in self.rows(cid, predicate, object_=cid)}
                    self.assertEqual(actual, expected)
                self.assertEqual(len(self.rows(cid, 'hasTraditionalPhysiology', cid)), 1)
                self.assertEqual(len(self.rows(cid, 'considersOrdinarySymptom', cid)), 9)

    def test_all_new_relation_statements_keep_the_exact_source_qualifications(self):
        exported = {key: node for graph in self.graphs.values() for key, node in graph.items()}
        for row in self.statements:
            if row['rdf:predicate']['@id'].removeprefix('km:') in SASANG_PREDICATES:
                self.assertIn(row['@id'], exported)
                self.assertEqual(exported[row['@id']], row)
        for report in self.reports.values():
            self.assertEqual(report['@context'], self.payload['@context'])
            for node in report['@graph']:
                self.assertEqual(node, self.nodes[node['@id']])
                if node.get('@type') == 'rdf:Statement':
                    self.assertIn(node['rdf:subject']['@id'], exported)
                    self.assertIn(node['rdf:object']['@id'], exported)

    def test_sasang_assessment_qualifiers_and_reference_nodes_survive_example(self):
        total = 0
        for cid, graph in self.graphs.items():
            for row in self.rows(cid, 'hasSasangAssessmentContext'):
                total += 1
                context = row['km:sasangAssessment']['@value']
                self.assertEqual(context['constitution'], cid)
                for key in [*context['learning_groups'], *context['ordinary']['domains'],
                            *context['differential']['patterns']]:
                    self.assertIn(RESOURCE + '#' + key, graph)
                for field in ('location_statement', 'course_statement'):
                    self.assertIn(RESOURCE + '#statement-' + context[field], graph)
        self.assertEqual(total, 15)

    def test_all_r3_stages_including_no_formula_stages_are_reachable(self):
        source = Path('docs/sasang-formula-library/guideline-pattern-index.md').read_text()
        stages = {c['page']: c['id'] for c in self.data['concepts'] if c['type'] == 'Pattern'}
        for name, ko, total in [('soeumin', '소음인', 16), ('soyangin', '소양인', 15),
                                ('taeeumin', '태음인', 13), ('taeyangin', '태양인', 4)]:
            cid = 'sasang-' + name
            section = source.split('## ' + ko + ' {#' + name + '-cpg}', 1)[1].split('\n## ', 1)[0]
            rows = [r for r in section.splitlines() if r.startswith('| [')]
            self.assertEqual(len(rows), total)
            for row in rows:
                url = re.findall(r'\[[^]]+\]\(([^)]+)\)', row.split('|')[2])[0]
                pid = stages[url.removeprefix('../')]
                self.assertIn(RESOURCE + '#' + pid, self.graphs[cid])
                expected = [r for r in self.statements if r['rdf:object']['@id'] == RESOURCE + '#' + pid
                            and r['rdf:predicate']['@id'] in
                            ('km:hasTraditionalPatternContext', 'km:hasHistoricalFormulaContext')]
                for r in expected:
                    self.assertEqual(self.graphs[cid][r['@id']], r)

    def test_all_formulation_ingredients_and_classical_mentions_are_preserved(self):
        for cid, graph in self.graphs.items():
            formula_ids = {r['subject'] for r in self.data['statements']
                           if r['predicate'] == 'formulaOfConstitution' and r['object'] == cid}
            for fid in formula_ids:
                for predicate, inverse in [('containsHerb', False),
                                           ('hasTraditionalPatternContext', False),
                                           ('hasHistoricalFormulaContext', False),
                                           ('recordsFormula', True)]:
                    expected = {r['@id'] for r in self.statements
                                if r['rdf:predicate']['@id'] == 'km:' + predicate
                                and r['rdf:object' if inverse else 'rdf:subject']['@id']
                                == RESOURCE + '#' + fid}
                    actual = {r['@id'] for r in (
                        self.rows(cid, predicate, object_=fid) if inverse
                        else self.rows(cid, predicate, subject=fid))}
                    self.assertEqual(actual, expected, (cid, fid, predicate))

    def test_generic_bojungikgi_is_not_mixed_into_the_soeumin_formulation(self):
        members = {r['rdf:object']['@id'].removeprefix(RESOURCE + '#') for r in
                   self.rows('sasang-soeumin', 'containsHerb',
                             subject='sasang-soeumin-soeum-bojungikgi-cpg')}
        self.assertEqual(members, {'ginseng', 'astragalus', 'licorice', 'atractylodes',
                                  'angelica', 'citrus-peel', 'agastache', 'perilla-leaf',
                                  'fresh-ginger', 'jujube-fruit'})
        self.assertFalse(self.rows('sasang-soeumin', 'containsHerb', subject='buzhong-piwei'))

    def test_taeyangin_year_stage_and_formulation_status_are_not_merged(self):
        cid = 'sasang-taeyangin'
        for stem, mild, reverse in [('ogapi-jangcheok-tang', 'yocheok-mild', 'haeyeok-reverse'),
                                    ('mihudeung-sikjang-tang', 'sojang-mild', 'yeolgeok-reverse')]:
            fid = cid + '-' + stem + '-cpg'
            mention = fid + '-2015-mention'
            self.assertEqual(self.graphs[cid][RESOURCE + '#' + mention]
                             ['km:formulationStatus']['@value'], 'name-only')
            self.assertFalse(self.rows(cid, 'containsHerb', subject=mention))
            self.assertTrue(self.rows(cid, 'hasTraditionalPatternContext', mention, cid + '-' + mild))
            self.assertTrue(self.rows(cid, 'hasTraditionalPatternContext', fid, cid + '-' + reverse))
            self.assertTrue(self.rows(cid, 'containsHerb', subject=fid))


if __name__ == '__main__':
    unittest.main()
