"""Verified recipe proportions, source identity and dimension boundaries."""
from copy import deepcopy
from fractions import Fraction
import json
import hashlib
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from dose_ratios import build_dose_profiles, calculate_groups, parse_amount, resolve_profile, WULING_METROLOGY, profile_amount
from ontology import RESOURCE, build_ontology
from research_tools import ResearchTools
import research_tools


class DoseRatios(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        cls.source = json.loads(Path('data/formula_dose_ratios.json').read_text())
        cls.profiles = build_dose_profiles(cls.payload, Path('docs'), Path('data/formula_dose_ratios.json'))
        cls.tools = ResearchTools(cls.payload, Path('docs'), cls.profiles)

    def profile(self, key):
        return deepcopy(next(p for p in self.source['profiles'] if p['formula_id'] == key))

    def test_known_recipes_have_exact_same_unit_ratios_and_fractions(self):
        expected = {
            'guizhi-shanghan': {'cinnamon-twig':3, 'shaoyao-source-name':3, 'licorice':2, 'fresh-ginger':3},
            'xiaojianzhong-shanghan': {'cinnamon-twig':3, 'licorice':2, 'shaoyao-source-name':6, 'fresh-ginger':3},
            'xiaojianzhong-jinkui': {'cinnamon-twig':1, 'licorice':1, 'shaoyao-source-name':2, 'fresh-ginger':1},
            'shaoyao-gancao-shanghan': {'shaoyao-source-name':1, 'licorice':1},
        }
        result = self.tools.ratios(list(expected))
        for item in result['items']:
            key = item['formula']['@id'].rsplit('#',1)[1]
            mass = next(g for g in item['unit_groups'] if g['unit'] == '兩')
            self.assertEqual({m['id']:m['ratio_part'] for m in mass['members']},expected[key])
            self.assertEqual(sum(Fraction(m['within_unit_fraction']) for m in mass['members']),1)
            self.assertEqual(mass['denominator_scope'],'ingredients-in-this-exact-original-unit-only')
            self.assertEqual(item['profile']['record']['basis'],'original-ingredient-batch')
        self.assertFalse(result['clinical_dose_conversion'])

    def test_new_profiles_preserve_exact_ratios_and_unit_denominators(self):
        ids=['linggui-shanghan','linggui-jinkui','gegen-shanghan','banxia-houpo-jinkui']
        result=self.tools.ratios(ids)
        for item,ratio,total in zip(result['items'],['4:3:2:2','4:3:3:2','4:3:2:3:2:2','3:4:5:2'],[11,12,16,14]):
            mass=next(g for g in item['unit_groups'] if g['unit']=='兩')
            self.assertEqual(mass['ratio_in_member_order'],ratio)
            self.assertEqual(mass['group_quantity_sum'],total)
            self.assertEqual(sum(Fraction(m['within_unit_fraction']) for m in mass['members']),1)
        leaf=next(m for g in result['items'][3]['unit_groups'] for m in g['members'] if m['id']=='perilla-leaf')
        self.assertEqual(leaf['original_name'],'乾蘇葉')
        volume=next(g for g in result['items'][3]['unit_groups'] if g['unit']=='升')
        self.assertEqual(volume['members'][0]['original_amount'],'一升')
        self.assertNotIn('within_unit_fraction',volume['members'][0])
        self.assertIn('去節',result['items'][2]['profile']['record']['quote'])

    def test_linggui_shared_each_quantities_and_variant_transplant(self):
        result=self.tools.ratios(['linggui-shanghan','linggui-jinkui'])
        herb=next(r for r in result['comparison_rows'] if r['herb']['@id']==RESOURCE+'#atractylodes')
        self.assertEqual([c['quantity'] for c in herb['cells']],[2,3])
        self.assertEqual([c['within_unit_fraction'] for c in herb['cells']],['2/11','1/4'])
        raw=self.profile('linggui-shanghan');raw['formula_id']='linggui-jinkui'
        with self.assertRaisesRegex(ValueError,'source-qualified formulation'):
            resolve_profile(raw,self.payload,Path('docs'))

    def test_other_herb_quantity_in_scope_cannot_validate_this_herb(self):
        payload=deepcopy(self.payload)
        row=next(r for r in payload['@graph'] if r.get('@type')=='rdf:Statement'
                 and r['rdf:subject']['@id']==RESOURCE+'#banxia-houpo-jinkui'
                 and r['rdf:object']['@id']==RESOURCE+'#magnolia-bark'
                 and r['rdf:predicate']['@id']=='km:containsHerb')
        row['skos:scopeNote']['@value']='다른 본초 3량. 이 본초의 수록량 4량.'
        with self.assertRaisesRegex(ValueError,'source-qualified formulation'):
            resolve_profile(self.profile('banxia-houpo-jinkui'),payload,Path('docs'))

    def test_volume_count_and_water_are_not_added_to_mass_denominator(self):
        result = self.tools.ratios(['xiaojianzhong-shanghan','xiaojianzhong-jinkui'])
        for item,total,count in zip(result['items'],[14,15],[20,12]):
            groups = {g['unit']:g for g in item['unit_groups']}
            self.assertEqual(groups['兩']['group_quantity_sum'],total)
            self.assertEqual(groups['枚']['members'][0]['quantity'],count)
            self.assertEqual(groups['升']['members'][0]['quantity'],1)
            for unit in ('枚','升'):
                self.assertIsNone(groups[unit]['ratio_in_member_order'])
                self.assertNotIn('within_unit_fraction',groups[unit]['members'][0])
            self.assertNotIn('水',str(item['unit_groups']))
        maltose = next(r for r in result['comparison_rows'] if r['herb']['@id'].endswith('#maltose'))
        self.assertTrue(all(c['unit']=='升' and 'within_unit_fraction' not in c for c in maltose['cells']))

    def test_matrix_aligns_original_herb_ids_even_when_recipe_orders_differ(self):
        result = self.tools.ratios(['guizhi-shanghan','xiaojianzhong-shanghan','xiaojianzhong-jinkui'])
        peony = next(r for r in result['comparison_rows'] if r['herb']['@id']==RESOURCE+'#shaoyao-source-name')
        self.assertEqual([c['quantity'] for c in peony['cells']],[3,6,6])
        self.assertEqual([c['within_unit_fraction'] for c in peony['cells']],['3/11','3/7','2/5'])
        self.assertTrue(all(c['original_name']=='芍藥' for c in peony['cells']))

    def test_each_four_liang_shared_phrase_applies_to_both_names(self):
        profile = resolve_profile(self.profile('shaoyao-gancao-shanghan'),self.payload,Path('docs'))
        mass = calculate_groups(profile)[0]
        self.assertEqual([m['quantity'] for m in mass['members']],[4,4])
        raw=self.profile('shaoyao-gancao-shanghan')
        raw['quantities'][0]['herbs'].pop()
        with self.assertRaises(ValueError):resolve_profile(raw,self.payload,Path('docs'))

    def test_unsupported_units_ranges_and_ambiguous_parts_are_rejected(self):
        for text in ('三分','三錢','十八銖','半兩','一兩半','各等分','三至六兩','0兩','零兩','-2兩','3g',3):
            with self.subTest(text=text),self.assertRaises(ValueError):parse_amount(text)
        self.assertEqual(parse_amount('二十枚'),(20,'枚'))
        self.assertEqual(parse_amount('十二枚'),(12,'枚'))

    def test_omitted_duplicate_wrong_name_or_unbound_quantities_fail(self):
        for action in ('omit','duplicate','name','amount','basis'):
            raw=self.profile('guizhi-shanghan')
            if action=='omit':raw['quantities'].pop()
            if action=='duplicate':raw['quantities'].append(deepcopy(raw['quantities'][0]))
            if action=='name':raw['quantities'][0]['herbs'][0]['id']='cinnamon-bark'
            if action=='amount':raw['quantities'][0]['amount_text']='二兩'
            if action=='basis':raw['basis']='modern-daily-dose'
            with self.subTest(action=action),self.assertRaises(ValueError):resolve_profile(raw,self.payload,Path('docs'))

    def test_song_recipe_cannot_be_transferred_to_jinkui_formulation(self):
        raw=self.profile('xiaojianzhong-shanghan')
        raw['formula_id']='xiaojianzhong-jinkui'
        with self.assertRaisesRegex(ValueError,'source-qualified formulation'):
            resolve_profile(raw,self.payload,Path('docs'))

    def test_wuling_normalization_keeps_originals_and_matches_both_sources(self):
        result=self.tools.ratios(['wuling-shanghan','wuling-jinkui'])
        expected={'alisma':(30,5,'5/16'), 'polyporus':(18,3,'3/16'),
                  'poria':(18,3,'3/16'), 'atractylodes':(18,3,'3/16'),
                  'cinnamon-twig':(12,2,'1/8')}
        for item,order in zip(result['items'],['3:5:3:3:2','5:3:3:3:2']):
            self.assertEqual(item['status'],'verified-source-qualified-metrology-ratios')
            evidence=item['profile']['metrology_evidence']
            self.assertEqual(evidence['interpretation_kind'],'later-commentary-cross-text')
            self.assertEqual(evidence['unit_relations'],{'一兩':24,'一分':6,'半兩':12})
            self.assertTrue(evidence['source_locator']['matches'])
            group=item['unit_groups'][0]
            self.assertEqual(len(item['unit_groups']),1)
            self.assertEqual(group['unit'],'銖')
            self.assertEqual(group['group_quantity_sum'],96)
            self.assertEqual(group['ratio_in_member_order'],order)
            self.assertEqual(group['denominator_scope'],'ingredients-in-this-formulation-under-reviewed-metrology-only')
            self.assertEqual(sum(Fraction(m['within_unit_fraction']) for m in group['members']),1)
        for row in result['comparison_rows']:
            herb=row['herb']['@id'].rsplit('#',1)[1]
            for c in row['cells']:
                self.assertEqual((c['quantity'],c['ratio_part'],c['within_unit_fraction']),expected[herb])
                self.assertEqual(c['normalization_rule_id'],WULING_METROLOGY['rule_id'])
        alisma=next(r for r in result['comparison_rows'] if r['herb']['@id']==RESOURCE+'#alisma')
        self.assertEqual([c['original_amount'] for c in alisma['cells']],['一兩六銖','一兩一分'])
        self.assertFalse(result['clinical_dose_conversion'])

    def test_wuling_needs_exact_scoped_rule_and_reviewed_amounts(self):
        for change in ('missing','id','factor','quote','primary','other-formula','unreviewed-amount'):
            raw=self.profile('wuling-shanghan')
            if change=='missing':raw.pop('metrology')
            if change=='id':raw['metrology']['rule_id']='modern-decimal-fen'
            if change=='factor':raw['metrology']['unit_relations']={'一分':1}
            if change=='quote':raw['metrology']['quote']='四分為一兩'
            if change=='primary':raw['metrology']['primary_source']='https://example.com/'
            if change=='other-formula':raw['formula_id']='guizhi-shanghan'
            if change=='unreviewed-amount':raw['quantities'][0]['amount_text']='一兩一錢'
            with self.subTest(change=change),self.assertRaises(ValueError):
                resolve_profile(raw,self.payload,Path('docs'))
        raw=self.profile('wuling-jinkui')
        for value in ('三錢','各等分','半升','十分','一兩半','三至六分'):
            with self.subTest(value=value),self.assertRaises(ValueError):profile_amount(raw,value)

    def test_wuling_raw_quantity_binding_rejects_other_ingredient_amount(self):
        payload=deepcopy(self.payload)
        row=next(r for r in payload['@graph'] if r.get('@type')=='rdf:Statement'
                 and r['rdf:subject']['@id']==RESOURCE+'#wuling-shanghan'
                 and r['rdf:predicate']['@id']=='km:containsHerb'
                 and r['rdf:object']['@id']==RESOURCE+'#alisma')
        for scope in ('다른 약재 一兩六銖. 원문 수록량 十八銖.',
                      '원문 수록량 一兩六銖半.'):
            row['skos:scopeNote']['@value']=scope
            with self.subTest(scope=scope),self.assertRaisesRegex(ValueError,'source-qualified formulation'):
                resolve_profile(self.profile('wuling-shanghan'),payload,Path('docs'))
        raw=self.profile('wuling-shanghan');raw['formula_id']='wuling-jinkui'
        with self.assertRaises(ValueError):resolve_profile(raw,self.payload,Path('docs'))

    def test_stale_metrology_witness_or_locator_rejects_calculation(self):
        profiles=deepcopy(self.profiles)
        p=next(p for p in profiles['profiles'] if p['record']['formula_id']=='wuling-shanghan')
        p['metrology_evidence']['source_locator']['source_sha256']='0'*64
        with self.assertRaisesRegex(ValueError,'Dose profile source changed'):
            ResearchTools(self.payload,Path('docs'),profiles).ratios(['wuling-shanghan'])
        with tempfile.TemporaryDirectory() as temp:
            target=Path(temp)/'formulas/wuling-san.md';target.parent.mkdir()
            target.write_text(Path('docs/formulas/wuling-san.md').read_text().replace(WULING_METROLOGY['quote'],'變更的度量衡引文'))
            with self.assertRaises(ValueError):
                resolve_profile(self.profile('wuling-shanghan'),self.payload,Path(temp))

    def test_uncurated_formula_keeps_status_and_does_not_guess_conversion(self):
        result=self.tools.ratios(['zhenwu-shanghan','guizhi-shanghan'])
        self.assertEqual(result['items'][0]['status'],'source-unit-profile-not-curated')
        self.assertNotIn('unit_groups',result['items'][0])
        self.assertTrue(all(c['cells'][0]['status']=='source-unit-profile-not-curated' for c in result['comparison_rows']))
        for values in ([],['guizhi-shanghan']*2,['ginseng'],['guizhi-shanghan']*5):
            with self.assertRaises(ValueError):self.tools.ratios(values)

    def test_stale_profile_or_rdf_statement_is_rejected(self):
        profiles=deepcopy(self.profiles)
        next(p for p in profiles['profiles'] if p['record']['formula_id']=='guizhi-shanghan')['source_locator']['source_sha256']='0'*64
        with self.assertRaisesRegex(ValueError,'Dose profile source changed'):
            ResearchTools(self.payload,Path('docs'),profiles).ratios(['guizhi-shanghan'])
        payload=deepcopy(self.payload)
        row=next(r for r in payload['@graph'] if r.get('@type')=='rdf:Statement'
                 and r['rdf:subject']['@id']==RESOURCE+'#guizhi-shanghan'
                 and r['rdf:predicate']['@id']=='km:containsHerb')
        row['km:sourceLocator']['@value']['source_sha256']='0'*64
        with self.assertRaisesRegex(ValueError,'Source changed'):
            ResearchTools(payload,Path('docs'),self.profiles).ratios(['guizhi-shanghan'])

    def test_duplicate_profile_registration_fails_build(self):
        data=deepcopy(self.source);data['profiles'].append(deepcopy(data['profiles'][0]))
        with tempfile.TemporaryDirectory() as temp:
            path=Path(temp)/'profiles.json';path.write_text(json.dumps(data))
            with self.assertRaisesRegex(ValueError,'Duplicate'):
                build_dose_profiles(self.payload,Path('docs'),path)

    def test_cli_rejects_dose_profile_manifest_mismatch(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);folder=root/'docs/assets/ai';folder.mkdir(parents=True)
            raw=json.dumps(self.payload).encode()
            (folder/'ontology.jsonld').write_bytes(raw)
            (folder/'formula-dose-profiles.json').write_text(json.dumps(self.profiles))
            (folder/'knowledge-manifest.json').write_text(json.dumps({
                'ontology':{'sha256':hashlib.sha256(raw).hexdigest()},
                'dose_profiles':{'sha256':'0'*64}}))
            with patch.object(research_tools,'ROOT',root),patch('sys.argv',['research','ratios','guizhi-shanghan']):
                with self.assertRaisesRegex(ValueError,'Dose profiles/manifest version mismatch'):
                    research_tools.main()


if __name__=='__main__':unittest.main()
