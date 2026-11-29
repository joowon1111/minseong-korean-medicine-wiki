"""Sasang classification, source layers and formulation regression contracts.

Run on a complete checkout by default. The review package supports an explicit
SASANG_PREVIEW_SLICE=1 mode for the changed statements only; it is not full CI.
"""
from collections import Counter
from copy import deepcopy
import json
import os
from pathlib import Path
import tempfile
import unittest

from ontology import build_ontology, page_projections, RESOURCE
from ontology_views import herb_formula_table, variant_comparisons

JOWI = 'taeeumjowi-cpg-2022-eight'
JOWI_LATER = 'taeeumjowi-sasangsinpyeon-nine'
SEUNG = 'jowiseungcheong-cpg-2022-twelve'
SEUNG_LATER = 'jowiseungcheong-sasangsinpyeon-twelve'
EIGHT = {'dried-chestnut','coix','raphanus-seed','schisandra',
         'ophiopogon','acorus','platycodon','ephedra'}
EXTRA = {'asparagus-root','polygala','ziziphus-seed','longan'}


class SasangOntologyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = Path('data/sasang-test-slice.json' if os.environ.get('SASANG_PREVIEW_SLICE') == '1'
                          else 'data/ontology.json')
        cls.data = json.loads(cls.source.read_text())
        cls.full_data = json.loads(Path('data/ontology.json').read_text())
        cls.concepts = {c['id']:c for c in cls.data['concepts']}
        cls.payload, _ = build_ontology(Path('docs'), cls.source)

    def rows(self, subject, predicate):
        return [r for r in self.data['statements'] if r['subject']==subject and r['predicate']==predicate]

    def modified(self, mutate):
        data = deepcopy(self.data)
        mutate(data)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'ontology.json'
            path.write_text(json.dumps(data))
            return build_ontology(Path('docs'),path)

    def test_four_constitutions_are_independent_of_patterns(self):
        actual = {c['id'] for c in self.data['concepts'] if c['type']=='Constitution'}
        self.assertEqual(actual, {'sasang-soyangin','sasang-soeumin','sasang-taeeumin','sasang-taeyangin'})

    def test_all_twenty_six_groups_are_editorial_and_have_one_constitution(self):
        groups = [c for c in self.data['concepts'] if c['type']=='SasangLearningGroup']
        self.assertEqual(len(groups),26)
        count = Counter()
        for c in groups:
            rows = self.rows(c['id'],'learningGroupOfConstitution')
            self.assertEqual(len(rows),1)
            self.assertEqual(rows[0]['evidence_layer'],'editorial-classification')
            count[rows[0]['object']] += 1
        self.assertEqual(count, {'sasang-soyangin':8,'sasang-soeumin':8,'sasang-taeeumin':8,'sasang-taeyangin':2})

    def test_cpg_and_later_ingredient_sets_do_not_mix(self):
        for fid, expected in [(JOWI,EIGHT),(JOWI_LATER,EIGHT|{'asparagus-root'}),
                              (SEUNG,EIGHT|EXTRA),(SEUNG_LATER,EIGHT|EXTRA)]:
            rows=self.rows(fid,'containsHerb')
            self.assertEqual(len(rows),len(expected))
            self.assertEqual({r['object'] for r in rows},expected)
            self.assertEqual({r['evidence_layer'] for r in rows},{self.concepts[fid]['source_layer']})

    def test_later_and_cpg_dose_conventions_remain_explicit(self):
        for fid,total,dose in [(JOWI,'52','8'),(JOWI_LATER,'52.5','7.5'),
                               (SEUNG,'66','6'),(SEUNG_LATER,'61.875','5.625')]:
            row=next(r for r in self.rows(fid,'containsHerb') if r['object']=='raphanus-seed')
            self.assertIn('나복자 '+dose+' g',row['scope'])
            self.assertIn('총량 '+total+' g',row['scope'])

    def test_practitioner_johan_question_returns_only_the_qualified_cpg_recipes(self):
        for pattern,fid in [('johan',JOWI),('johan-progressed',SEUNG)]:
            answers=[r for r in self.data['statements'] if r['predicate']=='hasTraditionalPatternContext'
                     and r['object']=='sasang-taeeumin-'+pattern]
            self.assertEqual([r['subject'] for r in answers],[fid])
            self.assertEqual(answers[0]['evidence_layer'],'clinical-guideline')
            self.assertIn('정충',answers[0]['quote'])
        conditional=self.rows(JOWI,'hasTraditionalPatternContext')
        row=next(r for r in conditional if r['object']=='sasang-taeeumin-wiwan-han')
        self.assertIn('평소 표병역증 소증',row['scope'])

    def test_original_mentions_do_not_inherit_modern_formulations(self):
        for num,expected in [('29',{'taeeumjowi-sinchuk-mention','jowiseungcheong-sinchuk-mention'}),
                             ('30',{'taeeumjowi-sinchuk-mention'})]:
            rows=self.rows('sasang-sinchuk-13-'+num,'recordsFormula')
            self.assertEqual({r['object'] for r in rows},expected)
            for r in rows:
                self.assertEqual(r['evidence_layer'],'classical-text')
                self.assertIn('간수열리열병론',r['scope'])
                self.assertEqual(self.rows(r['object'],'containsHerb'),[])
                self.assertEqual(self.rows(r['object'],'hasTraditionalPatternContext'),[])
        row=self.rows('sasang-sinchuk-13-30','recordsFormula')[0]
        self.assertIn('表熱證泄瀉',row['quote'])

    def test_reused_herbs_keep_their_stable_ids_and_no_label_duplicates(self):
        for key in EIGHT|EXTRA:
            self.assertEqual(self.concepts[key]['type'],'Herb')
        all_herbs=[c for c in self.full_data['concepts'] if c['type']=='Herb']
        for label in ('천문동','석창포','의이인','나복자','건율'):
            self.assertEqual(sum(c['label']==label for c in all_herbs),1)

    def test_layers_and_qualifications_survive_export_and_page_projections(self):
        pages=page_projections(self.payload)
        for node in self.payload['@graph']:
            if node['@type']=='rdf:Statement' and 'km:evidenceLayer' in node:
                page=node['dcterms:source']['@id'].split('#')[0]
                projected={n['@id']:n for n in pages[page]['payload']['@graph']}
                self.assertEqual(projected[node['@id']],node)
                self.assertTrue(node['skos:scopeNote']['@value'])
                self.assertTrue(node['dcterms:description']['@value'])
        forbidden={'owl:sameAs'}|{'km:'+k for k in self.data['predicates']}
        for n in self.payload['@graph']:
            self.assertFalse(forbidden & n.keys())

    def test_herb_inverse_and_variant_views_preserve_the_source_variants(self):
        view=herb_formula_table(self.payload,'herbs/ophiopogon-extra.md')
        self.assertNotIn('태음조위탕 — 지침 8미형',view)
        self.assertIn('태음조위탕 — 동의사상신편 DB 9미형',view)
        self.assertIn('조위승청탕 — 지침 12미형',view)
        variants=variant_comparisons(self.payload)
        self.assertIn('태음조위탕',variants)
        self.assertIn('천문동',variants)
        self.assertIn('61.875',variants)

    def test_learning_groups_cannot_be_official_pattern_targets(self):
        def mutate(d):
            r=next(r for r in d['statements'] if r['subject']==SEUNG and r['predicate']=='hasTraditionalPatternContext')
            r['object']='sasang-group-taeeumin-13-3'
        with self.assertRaisesRegex(ValueError,'domain/range'): self.modified(mutate)

    def test_cpg_formula_cannot_masquerade_as_a_classical_mention(self):
        def mutate(d):
            r=next(r for r in d['statements'] if r['subject']=='sasang-sinchuk-13-29' and r['predicate']=='recordsFormula')
            r['object']=JOWI
        with self.assertRaisesRegex(ValueError,'Classical mention'): self.modified(mutate)

    def test_wrong_missing_and_unknown_layers_fail(self):
        for layer in (None,'clinical-guideline','efficacy-proof'):
            def mutate(d):
                r=next(r for r in d['statements'] if r['subject']==JOWI_LATER and r['predicate']=='containsHerb')
                if layer is None: r.pop('evidence_layer')
                else: r['evidence_layer']=layer
            with self.subTest(layer=layer), self.assertRaises(ValueError): self.modified(mutate)

    def test_cross_constitution_hierarchy_fails(self):
        def mutate(d):
            r=next(r for r in d['statements'] if r['subject']=='sasang-taeeumin-wiwan-suhan' and r['predicate']=='patternOfConstitution')
            r['object']='sasang-soeumin'
        with self.assertRaisesRegex(ValueError,'Cross-constitution'): self.modified(mutate)

    def test_pattern_hierarchy_cycle_fails(self):
        def mutate(d):
            r=deepcopy(next(r for r in d['statements'] if r['subject']=='sasang-taeeumin-wiwan-han-pyejo' and r['predicate']=='isSubpatternOf'))
            r.update(id='sasang-cycle-test',subject='sasang-taeeumin-wiwan-suhan',object='sasang-taeeumin-johan')
            d['statements'].append(r)
        with self.assertRaisesRegex(ValueError,'Cyclic'): self.modified(mutate)

    def test_misplaced_quote_fails(self):
        def mutate(d):
            r=next(r for r in d['statements'] if r['subject']=='sasang-sinchuk-13-30' and r['predicate']=='recordsFormula')
            r['source']='sasang-clinical-detail/taeeumin.md#sinchuk-13-29'
        with self.assertRaisesRegex(ValueError,'Stale/misplaced'): self.modified(mutate)


if __name__=='__main__': unittest.main()
