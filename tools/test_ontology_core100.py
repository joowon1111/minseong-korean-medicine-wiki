"""Core formulary coverage and independently reviewed source-composition contracts.

The expected sets below were checked against the quoted source lists, including
unlinked adjuncts and variant notes. They are not extracted from ontology.json.
"""
from collections import defaultdict
from copy import deepcopy
from html import unescape
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import unittest

from ontology import BASE, RESOURCE, build_ontology, page_projections, source_excerpt
from ontology_views import herb_formula_table, pattern_treatment_routes


# Only base ingredients here. Decoction and formulation materials are checked
# separately, so an adjunct cannot conceal a missing principal ingredient.
BASE_MEMBERS = {
    'bufei-tang-yifangkao': '인삼 황기 오미자 자완 상백피 숙지황',
    'zhigancao-tang-shanghan': '감초 생강 인삼 생지황 계지 아교 맥문동 마자인 대조',
    'ziyin-jianghuo-tang-wanbing': '당귀 백작약 생지황 숙지황 천문동 맥문동 백출 진피 황백 지모 감초',
    'qingxin-lianzi-yin-bangyak-db': '연자육 인삼 적복령 황기 맥문동 지골피 황금 차전자 감초',
    'xiangsha-yangwei-tang-sinchuk-soeumin': '인삼 백출 백작약 감초 반하 향부자 진피 건강 산사 사인 백두구',
    'dajianzhong-tang-jinkui': '촉초 건강 인삼 교이',
    'jichuan-jian-jingyue': '당귀 우슬 육종용 택사 승마 지각',
    'mazi-ren-wan-shanghan': '마자인 작약 지실 대황 후박 행인',
    'renshen-suyin-guofang': '목향 자소엽 갈근 반하 전호 인삼 복령 지각 길경 감초 진피',
    'yinqiao-san-wenbing': '연교 금은화 길경 박하 죽엽 감초 형개수 담두시 우방자',
    'sangju-yin-wenbing': '행인 연교 박하 상엽 국화 길경 감초 노근',
    'jingjie-lianqiao-tang-wanbing-ear': '형개 연교 방풍 당귀 천궁 백작약 시호 지각 황금 치자 백지 길경 감초',
    'maxing-ganshi-tang-shanghan': '마황 행인 감초 석고',
    'dingchuan-tang-yifang': '백과 마황 반하 관동화 상백피 소자 행인 황금 감초',
    'suzi-jiangqi-tang-guofang': '소자 반하 당귀 감초 전호 후박 육계',
    'cangerzi-san-jisheng': '신이 창이자 백지 박하',
    'longdan-xiegan-tang-lanshi': '시호초 택사 차전자 목통 생지황 당귀초 용담',
    'gegen-qinlian-tang-shanghan': '갈근 감초 황금 황련',
    'zhuye-shigao-tang-shanghan': '죽엽 석고 반하 맥문동 인삼 감초 갱미',
    'qingying-tang-wenbing': '서각 생지황 현삼 죽엽심 맥문동 단삼 황련 금은화 연교',
    'sanren-tang-wenbing': '행인 활석 통초 백두구 죽엽 후박 의이인 반하',
    'ganlu-xiaodu-dan-wenre': '활석 인진호 황금 석창포 천패모 목통 곽향 사간 연교 박하 백두구',
    'fangfeng-tongsheng-san-xuanming': '방풍 천궁 당귀 작약 대황 박하 마황 연교 망초 석고 황금 길경 활석 감초 형개 백출 치자',
    'xiaofeng-san-waike': '당귀 생지황 방풍 선퇴 지모 고삼 흑지마 형개 창출 우방자 석고 감초 목통',
    'zhuling-tang-shanghan': '저령 복령 택사 아교 활석',
    'fangji-huangqi-tang-jinkui': '방기 감초 백출 황기',
    'bazheng-san-guofang': '차전자 구맥 편축 활석 치자 감초 목통 대황',
    'wenjing-tang-jinkui': '오수유 당귀 천궁 작약 인삼 계지 아교 생강 목단피 감초 반하 맥문동',
    'shaofu-zhuyu-tang-yilin': '소회향 건강 현호색 몰약 당귀 천궁 육계 적작약 포황 오령지',
    'jiaoai-tang-yifang': '아교 천궁 감초 애엽 당귀 작약 건지황',
    'wandai-tang-fuqingzhu': '백출 산약 인삼 백작약 차전자 창출 감초 진피 흑개수 시호',
    'tiaojing-zhongyu-tang-wanbing': '당귀 천궁 숙지황 향부자 백작약 백복령 진피 오수유 목단피 현호색',
    'shoutai-wan-zhongzhong': '토사자 상기생 속단 아교',
    'bulsu-san-benshi': '당귀 천궁',
    'saenghwa-tang-fuqingzhu-gekuo': '당귀 천궁 도인 흑강 감초',
    'huishou-san-wanbing-guofang-base': '마황 진피 오약 백강잠 천궁 지각 감초 백지 길경 건강 강활 독활 목과',
    'danggui-susan-yixuerumen': '당귀미 홍화 도인 감초 적작약 오약 향부자 소목 육계',
    'wujisan-guofang': '백지 천궁 감초 복령 당귀 육계 작약 반하 진피 지각 마황 창출 건강 길경 후박',
    'qingshang-juantong-tang-shoushibaoyuan': '당귀 천궁 백지 세신 강활 방풍 국화 만형자 창출 맥문동 독활 감초 황금',
    'xuefu-zhuyu-tang-yilin': '당귀 생지황 도인 홍화 지각 적작약 시호 감초 길경 천궁 우슬',
    'buyang-huanwu-tang-yilin': '황기 당귀미 적작약 지룡 천궁 도인 홍화',
    'dachaihu-tang-shanghan-seven': '시호 황금 작약 반하 생강 지실 대조',
    'dachengqi-tang-shanghan': '대황 후박 지실 망초',
}


class Core100OntologyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(Path('data/ontology.json').read_text())
        cls.concepts = {c['id']: c for c in cls.data['concepts']}
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        cls.pages = page_projections(cls.payload)
        cls.by_subject = defaultdict(list)
        for r in cls.data['statements']:
            cls.by_subject[r['subject']].append(r)

    def records(self, fid, predicate='containsHerb'):
        return [r for r in self.by_subject[fid] if r['predicate'] == predicate]

    def test_every_core_document_has_qualified_composition_and_complete_treatment_path(self):
        text = Path('docs/herbal-integrated/general-formulary.md').read_text()
        section = text.split('## 임상 핵심 처방 100선', 1)[1].split('\n## ', 1)[0]
        core = set(re.findall(r'\.\./(formulas/[^)#]+\.md)', section))
        self.assertEqual(len(core), 100)
        for path in core:
            fids = [c['id'] for c in self.concepts.values()
                    if c['type'] == 'Formula' and c['page'].split('#')[0] == path
                    # Sasang CPG variants have their own classification and
                    # source tests; they do not inherit a general-formulary
                    # treatment principle merely by sharing this document.
                    and c.get('source_layer') != 'clinical-guideline']
            with self.subTest(path=path):
                self.assertTrue(any(self.records(f) for f in fids))
                contexts = [r for f in fids for r in self.records(f, 'hasTraditionalPatternContext')]
                self.assertTrue(contexts, path)
                for r in contexts:
                    self.assertTrue(self.records(r['object'], 'hasTraditionalTreatmentPrinciple'), r['id'])

    def assert_reference_sets(self, statements):
        for fid, names in BASE_MEMBERS.items():
            actual = {self.concepts[r['object']]['label'] for r in statements
                      if r['subject'] == fid and r['predicate'] == 'containsHerb'
                      and '기본 구성.' in r['scope']}
            self.assertEqual(actual, set(names.split()), fid)

    def test_all_new_base_formulations_match_the_independent_source_sets(self):
        self.assert_reference_sets(self.data['statements'])

    def test_missing_rice_and_collapsed_herb_parts_fail_the_reference_sets(self):
        for fid, object_id in [('zhuye-shigao-tang-shanghan', 'oryza-rice'),
                               ('danggui-susan-yixuerumen', 'angelica-tail-source-name'),
                               ('wandai-tang-fuqingzhu', 'charred-schizonepeta-spike-source-name')]:
            changed = deepcopy(self.data['statements'])
            changed = [r for r in changed if not(r['subject'] == fid and r['object'] == object_id)]
            with self.subTest(fid=fid), self.assertRaises(AssertionError):
                self.assert_reference_sets(changed)

    def test_dachaihu_seven_and_eight_ingredients_do_not_share_purging_context(self):
        seven = {r['object'] for r in self.records('dachaihu-tang-shanghan-seven')}
        eight = {r['object'] for r in self.records('dachaihu-tang-shanghan-eight')}
        self.assertEqual(eight - seven, {'rhubarb'})
        self.assertEqual(seven - eight, set())
        self.assertEqual(len(seven), 7)
        self.assertFalse(self.records('dachaihu-tang-shanghan-seven', 'hasTraditionalPatternContext'))
        contexts = self.records('dachaihu-tang-shanghan-eight', 'hasTraditionalPatternContext')
        self.assertEqual(len(contexts), 1)
        self.assertIn('대황 포함 8미형', contexts[0]['scope'])

    def test_practitioner_questions_keep_source_doses_parts_and_optional_ingredients(self):
        def row(fid, hid):
            return next(r for r in self.records(fid) if r['object'] == hid)
        self.assertIn('赤茯苓', row('qingxin-lianzi-yin-bangyak-db', 'red-poria')['quote'])
        self.assertIn('DB 환산', row('qingxin-lianzi-yin-bangyak-db', 'red-poria')['scope'])
        self.assertIn('분량 개별 미기재', row('jiaoai-tang-yifang', 'dried-rehmannia')['quote'])
        self.assertIn('가미량 미기재', row('huishou-san-wanbing-guofang-base', 'notopterygium')['quote'])
        self.assertIn('虛甚者不必用', row('jichuan-jian-jingyue', 'citrus-aurantium-immature')['scope'])
        self.assertIn('역사적', row('qingying-tang-wenbing', 'rhinoceros-horn-history')['scope'])
        self.assertIn('一兩一分', row('fangji-huangqi-tang-jinkui', 'astragalus')['quote'])
        self.assertIn('7립', row('shaofu-zhuyu-tang-yilin', 'fennel-fruit')['quote'])
        self.assertIn('14립', row('saenghwa-tang-fuqingzhu-gekuo', 'peach-kernel')['quote'])
        self.assertIn('기본 약미 외 전탕 추가재료', row('yinqiao-san-wenbing', 'reed-rhizome')['scope'])
        self.assertIn('기본 약미 외 제형 재료', row('mazi-ren-wan-shanghan', 'honey')['scope'])
        self.assertNotIn('jujube-fruit', {r['object'] for r in self.records('wujisan-guofang')})

    def test_source_conditioned_variants_do_not_inherit_generic_insomnia_context(self):
        self.assertEqual([r for r in self.records('suanzaoren-donguibogam', 'hasTraditionalPatternContext')
                          if r['object'] == 'pattern-suanzaoren-tang'], [])
        self.assertTrue(self.records('suanzaoren-jinkui', 'hasTraditionalPatternContext'))

    def test_new_statements_keep_qualifications_in_both_page_exports_and_reverse_rows(self):
        reverse = {}
        for fid in BASE_MEMBERS:
            for r in self.records(fid):
                self.assertEqual(source_excerpt(r['source'], r['quote'], Path('docs')), r['quote'])
                for endpoint in ['subject', 'object']:
                    path = self.concepts[r[endpoint]]['page'].split('#')[0]
                    url = BASE + '/' + path[:-3] + '/'
                    nodes = {n['@id']: n for n in self.pages[url]['payload']['@graph']}
                    n = nodes[RESOURCE + '#statement-' + r['id']]
                    self.assertEqual(n['dcterms:description']['@value'], r['quote'])
                    self.assertEqual(n['skos:scopeNote']['@value'], r['scope'])
                path = self.concepts[r['object']]['page'].split('#')[0]
                if path not in reverse:
                    reverse[path] = unescape(herb_formula_table(self.payload, path))
                lines = reverse[path].splitlines()
                self.assertTrue(any(self.concepts[fid]['label'] in line and r['scope'] in line
                                    for line in lines), r['id'])

    def test_all_ingredient_documents_show_the_qualified_reverse_view_once(self):
        paths = {self.concepts[r['object']]['page'].split('#')[0]
                 for r in self.data['statements'] if r['predicate'] == 'containsHerb'}
        for path in paths:
            if path.startswith('herbs/'):
                with self.subTest(path=path):
                    self.assertEqual((Path('docs') / path).read_text().count(
                        '<!-- MINSEONG_ONTOLOGY_HERB_FORMULAS -->'), 1)

    def test_multiline_evidence_preserves_word_separation_in_dom_text(self):
        class Text(HTMLParser):
            def __init__(self):
                super().__init__()
                self.parts = []

            def handle_data(self, text):
                self.parts.append(text)

        quote = self.records('pattern-bulsu-san', 'hasTraditionalTreatmentPrinciple')[0]['quote']
        self.assertIn('\n', quote)
        parser = Text()
        parser.feed(pattern_treatment_routes(self.payload))
        self.assertIn(' '.join(quote.split()), ' '.join(''.join(parser.parts).split()))

    def test_soeminin_and_source_specific_compositions_remain_distinct(self):
        fid = 'xiangsha-yangwei-tang-sinchuk-soeumin'
        members = {r['object'] for r in self.records(fid)}
        self.assertTrue({'dried-ginger', 'white-peony', 'hawthorn'} <= members)
        self.assertFalse({'agastache', 'poria', 'magnolia-bark', 'aucklandia'} & members)
        c = self.records(fid, 'hasTraditionalPatternContext')[0]
        self.assertIn('소음인 소증', c['scope'])
        self.assertNotIn('scutellaria', {r['object'] for r in self.records('longdan-xiegan-tang-lanshi')})
        self.assertNotIn('fresh-rehmannia', {r['object'] for r in self.records('jingjie-lianqiao-tang-wanbing-ear')})


if __name__ == '__main__':
    unittest.main()

