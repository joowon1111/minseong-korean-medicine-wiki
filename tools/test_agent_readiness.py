"""Regression coverage for real theme controls and the public trust pages."""
from html.parser import HTMLParser
import unittest

from agent_readiness import enhance


class Tags(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.nodes = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        self.nodes.append((tag, dict(attrs)))


class ReadinessTests(unittest.TestCase):
    def test_toggles_have_names_controls_and_initial_state(self):
        html = '''<input class="md-toggle" type="checkbox" id="__drawer">
        <input class="md-nav__toggle md-toggle" type="checkbox" id="__nav_1" checked>
        <label class="md-header__button md-icon" for="__drawer"><svg></svg></label>
        <nav class="md-nav md-nav--primary"></nav>
        <label class="md-nav__link" for="__nav_1" id="__nav_1_label"><span>고전·역사</span></label>
        <nav class="md-nav" aria-labelledby="__nav_1_label" aria-expanded="true"></nav>'''
        output = enhance(html)
        nodes = Tags(output).nodes
        self.assertEqual([a['aria-label'] for tag, a in nodes if tag == 'input'], ['사이트 메뉴', '고전·역사'])
        buttons = [a for tag, a in nodes if a.get('role') == 'button']
        self.assertEqual([a['aria-expanded'] for a in buttons], ['false', 'true'])
        ids = {a['id'] for _, a in nodes if 'id' in a}
        self.assertTrue(all(a['aria-controls'] in ids for a in buttons))
        self.assertIn('checked', output)
        self.assertEqual(output, enhance(output))

    def test_icon_only_index_toggle_uses_back_label_name(self):
        html = '''<input class="md-toggle" type="checkbox" id="__nav_2">
        <label class="md-nav__link" for="__nav_2"><svg></svg></label>
        <nav aria-labelledby="__nav_2_label"><label class="md-nav__title" for="__nav_2">전체 둘러보기</label></nav>'''
        buttons = [a for _, a in Tags(enhance(html)).nodes if a.get('role') == 'button']
        self.assertEqual(buttons[0]['aria-label'], '전체 둘러보기')

    def test_native_controls_and_unrelated_html_are_preserved(self):
        html = '''<input type="radio" aria-label="다크 모드"><input type="search" aria-label="검색">
        <details open><summary>출처</summary><p>원문 &amp; 해설</p></details>
        <label for="email">메일</label><input id="email"><script>const s = "<label>";</script>'''
        self.assertEqual(enhance(html), html)

    def test_only_one_toc_panel_gets_the_control_id(self):
        html = '''<input class="md-toggle" type="checkbox" id="__toc">
        <label class="md-nav__link" for="__toc">목차</label>
        <nav class="md-nav--secondary"></nav><nav class="md-nav--secondary"></nav>'''
        ids = [a['id'] for _, a in Tags(enhance(html)).nodes if 'id' in a]
        self.assertEqual(len(ids), len(set(ids)))

    def test_search_controls_the_inner_panel_that_actually_hides(self):
        html = '''<input class="md-toggle" type="checkbox" id="__search">
        <label class="md-header__button" for="__search"><svg></svg></label>
        <div class="md-search" data-md-component="search"><div class="md-search__inner"></div></div>'''
        nodes = Tags(enhance(html)).nodes
        panel = next(a for tag, a in nodes if a.get('id') == '__search_panel')
        self.assertEqual(panel['class'], 'md-search__inner')

    def test_permanent_navigation_section_is_not_a_disclosure_button(self):
        html = '''<input class="md-toggle" type="checkbox" id="__nav_1" checked>
        <label class="md-nav__link" for="__nav_1" tabindex="">안내</label>
        <nav aria-labelledby="__nav_1_label"></nav>'''
        self.assertNotIn('role="button"', enhance(html))


if __name__ == '__main__':
    unittest.main()
