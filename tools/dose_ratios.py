"""Source-reviewed ingredient-batch proportions in the same original unit.

No grams, cross-unit conversion, daily doses or efficacy/sovereign-herb inference.
Only the explicitly curated recipe lines are parsed; prose is never mined for
quantities. Original units and non-mass ingredients remain visible.
"""
from fractions import Fraction
from functools import reduce
from math import gcd
from pathlib import Path
import json
import re
from urllib.parse import urlsplit

from ontology import RESOURCE, source_locator, source_url

UNITS = {'兩': 'historical-mass', '升': 'historical-volume', '枚': 'count'}
UNIT_LABELS = {'兩': '량', '升': '승', '枚': '매'}
PROCESSING = {'去皮', '炙', '擘', '切', '去節'}
DIGITS = {c: i for i, c in enumerate('零一二三四五六七八九')}
BASIS = 'original-ingredient-batch'


def parse_amount(text):
    """Read only positive, unambiguous Chinese integer quantities (1..99)."""
    if not isinstance(text, str):
        raise ValueError('Original quantity must be text')
    match = re.fullmatch(r'([一二三四五六七八九十]+)(兩|升|枚)', text)
    if not match:
        raise ValueError('Unsupported or ambiguous original quantity: ' + str(text))
    number, unit = match.groups()
    if re.fullmatch(r'[一二三四五六七八九]', number):
        value = DIGITS[number]
    elif re.fullmatch(r'[二三四五六七八九]?十[一二三四五六七八九]?', number):
        tens, ones = number.split('十')
        value = (DIGITS[tens] if tens else 1) * 10 + (DIGITS[ones] if ones else 0)
    else:
        raise ValueError('Unsupported Chinese integer: ' + number)
    return value, unit


def resolve_profile(record, payload, docs):
    """Require complete source-line coverage, identities and composition links."""
    required = {'formula_id', 'edition', 'primary_source', 'source', 'quote',
                'basis', 'quantities'}
    if set(record) != required or record['basis'] != BASIS:
        raise ValueError('Invalid dose profile scope')
    if not isinstance(record['edition'], str) or not record['edition'].strip():
        raise ValueError('Missing dose profile edition')
    url = urlsplit(record['primary_source'])
    if url.scheme != 'https' or not url.netloc or url.username or url.password:
        raise ValueError('Invalid primary recipe source')
    nodes = {n['@id']: n for n in payload['@graph']}
    formula_id = RESOURCE + '#' + record['formula_id']
    if 'km:Formula' not in nodes.get(formula_id, {}).get('@type', []):
        raise ValueError('Unknown dose profile formula')
    # Bind this recipe to the curated formulation, not a similarly named page.
    if source_url(record['source'], docs).split('#')[0] != nodes[formula_id]['foaf:page']['@id'].split('#')[0]:
        raise ValueError('Dose profile formulation source mismatch')
    locator = source_locator(record['source'], record['quote'], docs)
    rows = [n for n in nodes.values() if n.get('@type') == 'rdf:Statement'
            and n['rdf:subject']['@id'] == formula_id
            and n['rdf:predicate']['@id'] == 'km:containsHerb']
    expected = {r['rdf:object']['@id'] for r in rows}
    members = set()
    residue = record['quote']
    if not isinstance(record['quantities'], list) or not record['quantities']:
        raise ValueError('Missing recipe quantities')
    for group in record['quantities']:
        if set(group) != {'original_text', 'amount_text', 'herbs'}:
            raise ValueError('Invalid recipe quantity group')
        span, amount = group['original_text'], group['amount_text']
        if not span or record['quote'].count(span) != 1 or span not in residue:
            raise ValueError('Misplaced or overlapping recipe quantity')
        match = re.fullmatch(r'([^（）]+)（([^（）]+)）', span)
        if not match or not group['herbs']:
            raise ValueError('Recipe quantity needs explicit ingredient names')
        if any(set(h) != {'id', 'original_name'} for h in group['herbs']):
            raise ValueError('Invalid recipe ingredient identity')
        if match[1].split() != [h['original_name'] for h in group['herbs']]:
            raise ValueError('Recipe names do not match their source span')
        tokens = match[2].split('，')
        allowed = {'各' + amount} if len(group['herbs']) > 1 else {amount, '各' + amount}
        if len([token for token in tokens if token in allowed]) != 1:
            raise ValueError('Quantity needs an exact token; shared amounts need 各')
        if any(token not in allowed | PROCESSING for token in tokens):
            raise ValueError('Ambiguous or unreviewed recipe quantity/processing')
        value, unit = parse_amount(amount)
        for herb in group['herbs']:
            key = RESOURCE + '#' + herb['id']
            node = nodes.get(key, {})
            if ('km:Herb' not in node.get('@type', []) or key in members
                    or herb['original_name'] not in node.get('skos:altLabel', [])):
                raise ValueError('Wrong, duplicate or unqualified original herb name')
            assertions = [r for r in rows if r['rdf:object']['@id'] == key]
            if (len(assertions) != 1 or not re.search(
                    r'(?:수록량 |값을 선택: ' + re.escape(herb['original_name']) + r' )'
                    + str(value) + UNIT_LABELS[unit] + r'(?![가-힣\d])',
                    assertions[0]['skos:scopeNote']['@value'])):
                raise ValueError('Recipe quantity contradicts the source-qualified formulation')
            members.add(key)
        residue = residue.replace(span, '', 1)
    if residue.strip() or members != expected:
        raise ValueError('Dose profile must cover the complete registered recipe line')
    return {'record': record, 'source_url': source_url(record['source'], docs),
            'source_locator': locator,
            'composition_statement_ids': sorted(r['@id'] for r in rows)}


def build_dose_profiles(payload, docs, source):
    data = json.loads(Path(source).read_text(encoding='utf-8'))
    if data.get('schema_version') != '1.0' or not isinstance(data.get('profiles'), list):
        raise ValueError('Unsupported dose profile schema')
    ids = [r['formula_id'] for r in data['profiles']]
    if len(ids) != len(set(ids)):
        raise ValueError('Duplicate dose profile formula')
    return {'schema_version': '1.0', 'profiles': [resolve_profile(r, payload, docs)
            for r in sorted(data['profiles'], key=lambda r: r['formula_id'])]}


def calculate_groups(profile):
    """Integer ratios and exact within-unit fractions, with explicit denominators."""
    groups = {}
    for quantity in profile['record']['quantities']:
        amount, unit = parse_amount(quantity['amount_text'])
        group = groups.setdefault(unit, {'unit': unit, 'dimension': UNITS[unit], 'members': []})
        for herb in quantity['herbs']:
            group['members'].append({**herb, 'original_amount': quantity['amount_text'],
                                     'quantity': amount, 'original_text': quantity['original_text']})
    for group in groups.values():
        members = group['members']
        group['ratio_in_member_order'] = None
        group['denominator_scope'] = 'ingredients-in-this-exact-original-unit-only'
        if len(members) < 2:
            group['status'] = 'single-ingredient-unit-preserved'
            continue
        divisor = reduce(gcd, (m['quantity'] for m in members))
        total = sum(m['quantity'] for m in members)
        group['status'] = 'same-original-unit-ratio'
        group['group_quantity_sum'] = total
        for member in members:
            member['ratio_part'] = member['quantity'] // divisor
            member['within_unit_fraction'] = str(Fraction(member['quantity'], total))
        group['ratio_in_member_order'] = ':'.join(str(m['ratio_part']) for m in members)
    return list(groups.values())
