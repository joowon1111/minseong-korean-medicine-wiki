"""Source-reviewed ingredient-batch proportions in the same original unit.

No grams, daily doses or efficacy/sovereign-herb inference.
Cross-unit arithmetic requires an explicitly reviewed, formulation-scoped witness.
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

UNITS = {'兩': 'historical-mass', '升': 'historical-volume', '枚': 'count', '銖': 'historical-mass'}
UNIT_LABELS = {'兩': '량', '升': '승', '枚': '매'}
PROCESSING = {'去皮', '炙', '擘', '切', '去節'}
DIGITS = {c: i for i, c in enumerate('零一二三四五六七八九')}
BASIS = 'original-ingredient-batch'

# This later commentary explicitly equates these two Wuling recipe readings.
# It is not a general interpretation of 分 in other recipes or modern weights.
WULING_METROLOGY = {
    'rule_id': 'wuling-jingfang-lishi-24zhu-4fen',
    'primary_source': 'https://jicheng.tw/tcm/book/經方例釋/index.html',
    'source': 'formulas/wuling-san.md#wuling-metrology',
    'quote': '考古以二十四銖為一兩，六銖為一分，十八銖適三分，一兩六銖適一兩一分，半兩適二分，文異義同。',
}
WULING_AMOUNTS = {
    'wuling-shanghan': {'十八銖': 18, '一兩六銖': 24 + 6, '半兩': 24 // 2},
    'wuling-jinkui': {'一兩一分': 24 + 6, '三分': 3 * 6, '二分': 2 * 6},
}


def resolve_metrology(record, docs):
    if 'metrology' not in record:
        return None
    if (record['metrology'] != WULING_METROLOGY
            or record['formula_id'] not in WULING_AMOUNTS):
        raise ValueError('Unreviewed or out-of-scope metrology rule')
    evidence = {**WULING_METROLOGY,
                'interpretation_kind': 'later-commentary-cross-text',
                'normalized_unit': '銖',
                'unit_relations': {'一兩': 24, '一分': 6, '半兩': 12},
                'source_url': source_url(WULING_METROLOGY['source'], docs),
                'source_locator': source_locator(WULING_METROLOGY['source'],
                                                 WULING_METROLOGY['quote'], docs)}
    return evidence


def profile_amount(record, text):
    if 'metrology' not in record:
        return parse_amount(text)
    if (record['metrology'] != WULING_METROLOGY
            or text not in WULING_AMOUNTS.get(record['formula_id'], {})):
        raise ValueError('Unreviewed original quantity under metrology rule')
    return WULING_AMOUNTS[record['formula_id']][text], '銖'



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
    if set(record) not in (required, required | {'metrology'}) or record['basis'] != BASIS:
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
    metrology = resolve_metrology(record, docs)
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
        value, unit = profile_amount(record, amount)
        for herb in group['herbs']:
            key = RESOURCE + '#' + herb['id']
            node = nodes.get(key, {})
            if ('km:Herb' not in node.get('@type', []) or key in members
                    or herb['original_name'] not in node.get('skos:altLabel', [])):
                raise ValueError('Wrong, duplicate or unqualified original herb name')
            assertions = [r for r in rows if r['rdf:object']['@id'] == key]
            quantity_pattern = (
                r'원문 수록량 ' + re.escape(amount) + r'(?![一二三四五六七八九十兩銖分])'
                if metrology else
                r'(?:수록량 |값을 선택: ' + re.escape(herb['original_name']) + r' )'
                + str(value) + UNIT_LABELS[unit] + r'(?![가-힣\d])')
            if (len(assertions) != 1 or not re.search(
                    quantity_pattern, assertions[0]['skos:scopeNote']['@value'])):
                raise ValueError('Recipe quantity contradicts the source-qualified formulation')
            members.add(key)
        residue = residue.replace(span, '', 1)
    if residue.strip() or members != expected:
        raise ValueError('Dose profile must cover the complete registered recipe line')
    return {'record': record, 'source_url': source_url(record['source'], docs),
            'source_locator': locator,
            'composition_statement_ids': sorted(r['@id'] for r in rows),
            **({'metrology_evidence': metrology} if metrology else {})}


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
        amount, unit = profile_amount(profile['record'], quantity['amount_text'])
        group = groups.setdefault(unit, {'unit': unit, 'dimension': UNITS[unit], 'members': []})
        for herb in quantity['herbs']:
            group['members'].append({**herb, 'original_amount': quantity['amount_text'],
                                     'quantity': amount, 'original_text': quantity['original_text']})
    for group in groups.values():
        members = group['members']
        group['ratio_in_member_order'] = None
        group['denominator_scope'] = 'ingredients-in-this-exact-original-unit-only'
        if 'metrology_evidence' in profile:
            group['denominator_scope'] = 'ingredients-in-this-formulation-under-reviewed-metrology-only'
            group['normalization_rule_id'] = profile['metrology_evidence']['rule_id']
            group['quantity_kind'] = 'historical-rule-normalized'
            for member in members:
                member['normalization_rule_id'] = group['normalization_rule_id']
        if len(members) < 2:
            group['status'] = 'single-ingredient-unit-preserved'
            continue
        divisor = reduce(gcd, (m['quantity'] for m in members))
        total = sum(m['quantity'] for m in members)
        group['status'] = ('source-qualified-normalized-unit-ratio'
                           if 'metrology_evidence' in profile else 'same-original-unit-ratio')
        group['group_quantity_sum'] = total
        for member in members:
            member['ratio_part'] = member['quantity'] // divisor
            member['within_unit_fraction'] = str(Fraction(member['quantity'], total))
        group['ratio_in_member_order'] = ':'.join(str(m['ratio_part']) for m in members)
    return list(groups.values())
