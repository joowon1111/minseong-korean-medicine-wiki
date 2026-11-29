"""Source-qualified Daotan/Yigan ingredient retrieval, without work dashboards."""
import unittest
import test_ontology_food as food
from pathlib import Path
from html import unescape
from ontology import BASE,RESOURCE,source_excerpt
from ontology_views import herb_formula_table, pattern_treatment_routes

class DaotanYiganQuestions(unittest.TestCase):
    setUpClass=classmethod(food.FoodFormulaQuestions.setUpClass.__func__)
    records=food.FoodFormulaQuestions.records

    def test_daotan_keeps_red_poria_red_peel_processing_and_decoction_ginger(self):
        records={r['object']:r for r in self.records('daotan-jisheng')}
        self.assertEqual(set(records),{'pinellia','arisaema','citrus-red-peel','citrus-immature','red-poria','licorice','fresh-ginger'})
        for herb,term in [('citrus-red-peel','귤홍'),('red-poria','적복령'),('arisaema','가열 포제'),('pinellia','7회'),('fresh-ginger','十片')]:self.assertIn(term,records[herb]['quote'])
        for record in records.values():
            for term in ['每服四錢','水二盞','煎至八分','溫服食後','제조 총량']:self.assertIn(term,record['scope'])

    def test_yigan_keeps_seven_original_herbs_without_trial_or_added_ingredients(self):
        records={r['object']:r for r in self.records('yigan-baoying')}
        self.assertEqual(set(records),{'bupleurum','licorice','chuanxiong','angelica','atractylodes','poria','uncaria'})
        self.assertIn('초(볶음)',records['atractylodes']['quote'])
        self.assertIn('鉤藤鉤',records['uncaria']['quote'])
        for record in records.values():
            for term in ['軟柴胡','五分','八分','白朮 炒','TJ-54','진피·반하 가미방','子母同服']:self.assertIn(term,record['scope'])

    def test_both_exports_retain_each_exact_quote_and_source_scope(self):
        for fid in ['daotan-jisheng','yigan-baoying']:
            for r in self.records(fid):
                self.assertEqual(source_excerpt(r['source'],r['quote'],Path('docs')),r['quote'])
                for endpoint in ['subject','object']:
                    path=self.concepts[r[endpoint]]['page'].split('#')[0]
                    graph=self.pages[BASE+'/'+path[:-3]+'/']['payload']['@graph']
                    n=next(n for n in graph if n['@id']==RESOURCE+'#statement-'+r['id'])
                    self.assertEqual(n['dcterms:description']['@value'],r['quote'])
                    self.assertEqual(n['skos:scopeNote']['@value'],r['scope'])

    def test_all_ingredients_have_visible_source_qualified_reverse_lookups(self):
        for fid in ['daotan-jisheng','yigan-baoying']:
            for r in self.records(fid):
                path=self.concepts[r['object']]['page'].split('#')[0]
                self.assertIn('<!-- MINSEONG_ONTOLOGY_HERB_FORMULAS -->',(Path('docs')/path).read_text())
                rendered=unescape(herb_formula_table(self.payload,path))
                self.assertIn(self.concepts[fid]['label'],rendered)
                self.assertIn(r['scope'],rendered)

    def test_public_work_progress_feature_is_removed(self):
        for path in ['docs/herbal-integrated/general-formulary.md','docs/network/index.md','tools/build_ai_knowledge_layer.py','tools/check_archive_tools.cjs','tools/ontology_views.py']:
            text=Path(path).read_text()
            self.assertNotIn('core-formula-coverage',text)
            self.assertNotIn('MINSEONG_ONTOLOGY_CORE_FORMULA_COVERAGE',text)
            self.assertNotIn('core-composition-coverage',text)
        self.assertFalse(Path('tools/formula_coverage.py').exists())

    def test_pattern_question_returns_source_specific_treatment_and_ingredients(self):
        routes = unescape(pattern_treatment_routes(self.payload))
        expected = {
            'daotan-jisheng': ('phlegm-stagnation-with-qi-obstruction',
                'dry-damp-transform-phlegm-regulate-qi', ['귤홍', '적복령', '법제']),
            'yigan-baoying': ('liver-deficiency-heat-wind-with-spleen-symptoms',
                'calm-liver-wind-nourish-blood-support-spleen', ['소아', 'TJ-54', '진피반하']),
        }
        for fid, (pid, tid, terms) in expected.items():
            context = self.records(fid, 'hasTraditionalPatternContext')
            self.assertEqual([r['object'] for r in context], [pid])
            treatment = self.records(pid, 'hasTraditionalTreatmentPrinciple')
            self.assertEqual([r['object'] for r in treatment], [tid])
            row = next(line for line in routes.splitlines()
                       if self.concepts[fid]['label'] in line and self.concepts[pid]['label'] in line)
            for record in context + treatment:
                self.assertEqual(source_excerpt(record['source'], record['quote'], Path('docs')), record['quote'])
                self.assertIn(record['quote'], row)
                self.assertIn(record['scope'], row)
                for term in terms:
                    self.assertIn(term, record['scope'])
                path = self.concepts[record['subject']]['page'].split('#')[0]
                graph = self.pages[BASE+'/'+path[:-3]+'/']['payload']['@graph']
                node = next(n for n in graph if n['@id'] == RESOURCE+'#statement-'+record['id'])
                self.assertEqual(node['dcterms:description']['@value'], record['quote'])
                self.assertEqual(node['skos:scopeNote']['@value'], record['scope'])

if __name__=='__main__':unittest.main()
