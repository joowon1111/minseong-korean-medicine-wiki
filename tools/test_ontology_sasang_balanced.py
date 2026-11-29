"""Four-constitution questions and source/formulation boundary contracts."""
from collections import Counter
from copy import deepcopy
import json
from pathlib import Path
import re
import tempfile
import unittest

from ontology import build_ontology, page_projections, RESOURCE
from ontology_views import pattern_treatment_routes


class BalancedSasangTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data=json.loads(Path('data/ontology.json').read_text())
        cls.concepts={c['id']:c for c in cls.data['concepts']}
        cls.payload,_=build_ontology(Path('docs'),Path('data/ontology.json'))

    def rows(self,s,p):
        return [r for r in self.data['statements'] if r['subject']==s and r['predicate']==p]

    def formulation(self,name,cid):
        candidates=[c for c in self.data['concepts'] if c['type']=='Formula'
                    and name in c.get('aliases',[]) and c.get('source_layer')=='clinical-guideline'
                    and c.get('formulation_status')=='documented-composition'
                    and any(r['object']=='sasang-'+cid for r in self.rows(c['id'],'formulaOfConstitution'))]
        self.assertEqual(len(candidates),1,(name,[c['id'] for c in candidates]))
        return candidates[0]['id']

    def members(self,name,cid):
        return {r['object'] for r in self.rows(self.formulation(name,cid),'containsHerb')}

    def modified(self,mutate):
        data=deepcopy(self.data);mutate(data)
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/'ontology.json';p.write_text(json.dumps(data))
            return build_ontology(Path('docs'),p)

    def test_each_constitution_has_physiology_nine_domains_two_axes_and_four_courses(self):
        for cid in ['soeumin','soyangin','taeeumin','taeyangin']:
            key='sasang-'+cid
            self.assertEqual(len(self.rows(key,'hasTraditionalPhysiology')),1)
            self.assertEqual(len(self.rows(key,'considersOrdinarySymptom')),9)
            patterns={r['subject'] for r in self.data['statements']
                      if r['predicate']=='patternOfConstitution' and r['object']==key}
            locations=[r for r in self.data['statements'] if r['subject'] in patterns and r['predicate']=='hasSasangLocation']
            courses=[r for r in self.data['statements'] if r['subject'] in patterns and r['predicate']=='hasSasangCourse']
            self.assertEqual(Counter(r['object'] for r in locations),{'sasang-category-exterior':1,'sasang-category-interior':1})
            self.assertEqual(Counter(r['object'] for r in courses),{'sasang-category-sun':2,'sasang-category-yeok':2})

    def test_every_r3_row_and_each_named_formula_keeps_its_constitution_and_stage(self):
        source=Path('docs/sasang-formula-library/guideline-pattern-index.md').read_text()
        stages={c['page']:c['id'] for c in self.data['concepts'] if c['type']=='Pattern'}
        count={}
        for cid,ko in [('soeumin','소음인'),('soyangin','소양인'),('taeeumin','태음인'),('taeyangin','태양인')]:
            section=source.split('## '+ko+' {#'+cid+'-cpg}',1)[1].split('\n## ',1)[0]
            rows=[r for r in section.splitlines() if r.startswith('| [')];count[cid]=len(rows)
            for row in rows:
                cells=row.split('|');stage=re.findall(r'\[([^]]+)\]\(([^)]+)\)',cells[2])[0]
                pid=stages[stage[1].removeprefix('../')]
                self.assertEqual(self.rows(pid,'patternOfConstitution')[0]['object'],'sasang-'+cid)
                for label,url in re.findall(r'\[([^]]+)\]\(([^)]+)\)',cells[3]):
                    historical='관련 문헌 기록' in label
                    label={'파두 관련 문헌 기록':'파두단','감수 관련 문헌 기록':'감수천일환','웅담산 관련 문헌 기록':'웅담산'}.get(label,label)
                    for name in label.replace('소음인방 ','').split('·'):
                        candidates={c['id'] for c in self.data['concepts'] if c['type']=='Formula'
                                    and c.get('source_layer')=='clinical-guideline' and name in c.get('aliases',[])
                                    and any(r['object']=='sasang-'+cid for r in self.rows(c['id'],'formulaOfConstitution'))}
                        records=[r for r in self.data['statements'] if r['subject'] in candidates
                                 and r['predicate']==('hasHistoricalFormulaContext' if historical else 'hasTraditionalPatternContext')
                                 and r['object']==pid]
                        self.assertTrue(records,(cid,name,stage))
                        self.assertTrue(all(r['scope'] and r['quote'] and r['evidence_layer']=='clinical-guideline' for r in records))
        self.assertEqual(count,{'soeumin':16,'soyangin':15,'taeeumin':13,'taeyangin':4})

    def test_soeumin_bojungikgi_does_not_inherit_the_generic_formula(self):
        members=self.members('보중익기탕','soeumin')
        # The eight principal drugs retain the separately listed ginger/date.
        self.assertEqual(members,{'ginseng','astragalus','licorice','atractylodes','angelica','citrus-peel',
                                 'agastache','perilla-leaf','fresh-ginger','jujube-fruit'})
        self.assertNotIn('bupleurum',members);self.assertNotIn('cimicifuga',members)

    def test_soeumin_xiangsha_and_huoxiang_variants_keep_their_own_herbs(self):
        members=self.members('향사육군자탕','soeumin')
        self.assertIn('white-hasuo',members);self.assertNotIn('white-poria',members)
        self.assertEqual(len(members),14)  # 12 principal drugs plus ginger/date adjuncts.
        members=self.members('곽향정기산','soeumin')
        self.assertIn('alpinia-fruit',members);self.assertIn('green-citrus-peel',members)
        self.assertNotIn('platycodon',members);self.assertNotIn('magnolia-bark',members)

    def test_soyangin_cold_mangeum_cpg_keeps_all_ten_herbs(self):
        members=self.members('활석고삼탕','soyangin')
        self.assertEqual(members,{'poria','alisma','talc','sophora-root','coptis','phellodendron',
                                  'notopterygium','angelica-pubescens','schizonepeta','saposhnikovia'})

    def test_soyangin_indongdeung_cpg_uses_rubus_and_keeps_two_lonicera_parts(self):
        members=self.members('인동등지골피탕','soyangin')
        self.assertEqual(len(members),15)
        self.assertIn('rubus-fruit',members);self.assertNotIn('raphanus-seed',members)
        self.assertIn('honeysuckle-stem',members);self.assertIn('honeysuckle',members)

    def test_taeeumin_cold_and_heat_patterns_remain_separate_for_palpitations(self):
        for name,pattern in [('조위승청탕','sasang-taeeumin-johan-progressed'),
                             ('청심연자탕','sasang-taeeumin-joyeol-progressed')]:
            fid=self.formulation(name,'taeeumin')
            self.assertIn(pattern,{r['object'] for r in self.rows(fid,'hasTraditionalPatternContext')})
        self.assertNotEqual(self.members('조위승청탕','taeeumin'),self.members('청심연자탕','taeeumin'))

    def test_taeyangin_fruit_vine_pine_node_pollen_and_volumetric_adjuncts_stay_distinct(self):
        ogapi=self.members('오가피장척탕','taeyangin');mihu=self.members('미후등식장탕','taeyangin')
        self.assertEqual(len(ogapi),7);self.assertEqual(len(mihu),8)
        self.assertIn('pine-node',ogapi);self.assertNotIn('pine-pollen',ogapi)
        self.assertIn('pine-pollen',mihu);self.assertNotIn('pine-node',mihu)
        self.assertIn('mihudo-fruit',mihu);self.assertNotIn('mihudeung-vine',mihu)
        self.assertIn('chaenomeles-fruit',ogapi&mihu)
        for name,herb in [('오가피장척탕','buckwheat-grain'),('미후등식장탕','pestle-bran-source-name')]:
            row=next(r for r in self.rows(self.formulation(name,'taeyangin'),'containsHerb') if r['object']==herb)
            self.assertIn('반 숟갈',row['quote'])

    def test_taeyangin_2015_mild_mentions_and_r3_reverse_records_keep_distinct_ids(self):
        for stem,frag in [('ogapi-jangcheok-tang','yocheok-mild'),('mihudeung-sikjang-tang','sojang-mild')]:
            fid='sasang-taeyangin-'+stem+'-cpg-2015-mention'
            self.assertEqual(self.concepts[fid]['formulation_status'],'name-only')
            self.assertFalse(self.rows(fid,'containsHerb'))
            r=self.rows(fid,'hasTraditionalPatternContext')[0]
            self.assertEqual(r['object'],'sasang-taeyangin-'+frag)
            self.assertIn('2015년',r['quote']);self.assertIn('2022년',r['scope'])

    def test_name_only_formulas_and_historical_refs_never_gain_assumed_ingredients(self):
        name_only={c['id'] for c in self.data['concepts'] if c.get('formulation_status')=='name-only'}
        self.assertIn('sasang-soeumin-soeum-doksampalmulgunja-cpg',name_only)
        self.assertFalse(any(r['subject'] in name_only and r['predicate']=='containsHerb' for r in self.data['statements']))
        for r in self.data['statements']:
            if r['predicate']=='hasHistoricalFormulaContext':self.assertIn(r['subject'],name_only)

    def test_formulation_status_is_exported_with_the_source_layer(self):
        for n in self.payload['@graph']:
            if n['@id'].endswith('#sasang-soeumin-soeum-doksampalmulgunja-cpg'):
                self.assertEqual(n['km:formulationStatus']['@value'],'name-only')
                self.assertEqual(n['km:sourceLayer']['@value'],'clinical-guideline')

    def test_context_without_an_explicit_principle_does_not_inherit_a_generic_treatment(self):
        fid=self.formulation('곽향정기산','soeumin')
        contexts=self.rows(fid,'hasTraditionalPatternContext')
        self.assertTrue(contexts)
        for r in contexts:self.assertFalse(self.rows(r['object'],'hasTraditionalTreatmentPrinciple'))
        self.assertNotIn(self.concepts[fid]['label'],pattern_treatment_routes(self.payload))

    def test_name_only_ingredient_and_wrong_classification_category_are_rejected(self):
        def name_only(d):
            c=next(c for c in d['concepts'] if c['id']==self.formulation('곽향정기산','soeumin'))
            c['formulation_status']='name-only'
        with self.assertRaisesRegex(ValueError,'Name-only'):self.modified(name_only)
        def bad_course(d):
            r=next(r for r in d['statements'] if r['predicate']=='hasSasangCourse')
            r['object']='sasang-category-exterior'
        with self.assertRaisesRegex(ValueError,'course category'):self.modified(bad_course)


if __name__=='__main__':unittest.main()
