"""Mixed fatigue questions preserve assessment and source-specific oral formulas."""
from pathlib import Path
import unittest

from ontology import BASE, RESOURCE, build_ontology, page_projections, symptom_context_routes


class MixedDeficiencyQuestions(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        cls.nodes = {n['@id']: n for n in cls.payload['@graph']}

    def routes(self, symptom):
        return {r['pattern']['@id'].split('#')[-1]: r
                for r in symptom_context_routes(self.payload, symptom)}

    def test_fatigue_with_dryness_compares_mixed_patterns_without_promoting_generic_yin(self):
        fatigue, dry = self.routes('symptom-fatigue'), self.routes('symptom-dry-mouth')
        self.assertTrue({'qi-deficiency', 'blood-deficiency', 'yang-deficiency',
                         'qi-blood-deficiency', 'pattern-shengmai-san'} <= set(fatigue))
        self.assertTrue({'heart-kidney-yin-blood-deficiency', 'yin-deficiency',
                         'pattern-shengmai-san'} <= set(dry))
        self.assertFalse(dry['yin-deficiency']['formula_contexts'])
        self.assertNotIn('kidney-yin-deficiency', dry)
        for symptom in ('symptom-fatigue', 'symptom-poor-appetite',
                        'symptom-dizziness', 'symptom-palpitation'):
            context = self.routes(symptom)['qi-blood-deficiency']['context']
            self.assertTrue(context['dcterms:source']['@id'].endswith('#mixed-assessment'))
            self.assertEqual(context['km:inferencePolicy']['@value'], 'context-only')
            self.assertIn('출혈', context['km:assessmentNote']['@value'])
            self.assertIn('휴식 중 숨참', context['km:assessmentNote']['@value'])

    def test_shengmai_formulations_keep_different_schisandra_units_and_exact_ingredients(self):
        for symptom in ('symptom-fatigue', 'symptom-dry-mouth'):
            with self.subTest(symptom=symptom):
                route = self.routes(symptom)['pattern-shengmai-san']
                forms = {f['formula']['@id'].split('#')[-1]: f for f in route['formula_contexts']}
                self.assertEqual(set(forms), {'shengmai-yixuexinwu', 'shengmai-donguibogam'})
                for form in forms.values():
                    self.assertEqual({r['rdf:object']['@id'].split('#')[-1] for r in form['ingredients']},
                                     {'ginseng', 'ophiopogon', 'schisandra'})
                def schisandra(form):
                    return next(r for r in forms[form]['ingredients']
                                if r['rdf:object']['@id'].endswith('#schisandra'))
                self.assertIn('15립', schisandra('shengmai-yixuexinwu')['dcterms:description']['@value'])
                self.assertIn('1전', schisandra('shengmai-donguibogam')['dcterms:description']['@value'])
                self.assertTrue(forms['shengmai-donguibogam']['context']['dcterms:source']['@id']
                                .endswith('/formulas/shengmai-san/#donguibogam-version'))
                self.assertIn('주사 제형', route['context']['km:assessmentNote']['@value'])

    def test_mixed_assessment_page_projections_retain_global_qualified_records(self):
        pages = page_projections(self.payload)
        for url, pattern in [('diagnostics/patterns/qi-blood-deficiency/', 'qi-blood-deficiency'),
                             ('formulas/shengmai-san/', 'pattern-shengmai-san')]:
            nodes = {n['@id']: n for n in pages[BASE + '/' + url]['payload']['@graph']}
            for row in symptom_context_routes(self.payload, pattern):
                context = row['context']
                self.assertEqual(nodes[context['@id']], self.nodes[context['@id']])
                for field in ('km:coSymptomToAssess', 'km:comparePattern'):
                    self.assertTrue(all(ref['@id'] in nodes for ref in context[field]))


if __name__ == '__main__':
    unittest.main()
