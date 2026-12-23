"""Keep AI entry points and the static concept index in sync."""
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import unittest
from xml.etree import ElementTree

from audit_seo import validate
from knowledge_map import WIKI_PREFIX, ONT_PREFIX, write_term_index


class ConceptIndexLinks(unittest.TestCase):
    def test_index_discovery_and_citation(self):
        docs = Path(__file__).resolve().parents[1] / 'docs'
        url = WIKI_PREFIX + 'network/map-index.html'
        self.assertIn(url, (docs / 'llms.txt').read_text(encoding='utf-8'))
        self.assertIn('(network/map-index.html)', (docs / 'ai-index.md').read_text(encoding='utf-8'))
        self.assertIn('Sitemap: ' + WIKI_PREFIX + 'sitemap-concepts.xml',
                      (docs / 'robots.txt').read_text(encoding='utf-8'))
        xml = ElementTree.parse(docs / 'sitemap-concepts.xml')
        self.assertEqual([e.text for e in xml.findall('.//{*}loc')], [url])
        nodes = [dict(id=k, label=k, type='Formula', page='/formulas/' + k + '/', **{'def': k})
                 for k in ('first', 'second')]
        data = dict(nodes=nodes, classes={'Formula': '처방'}, meta={'sourceUrl': ONT_PREFIX[:-1]},
                    edges=[dict(s='first', o='second', u=0, p='explicitAddition')],
                    predicates={'explicitAddition': '가미'}, pools={'u': ['/formulas/#source']})
        with TemporaryDirectory() as directory:
            dest = Path(directory) / 'map-index.html'
            write_term_index(data, dest)
            html = dest.read_text(encoding='utf-8')
        validate(html, url)
        ld = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', html)[1])
        self.assertEqual(len(ld['hasDefinedTerm']), len(nodes))
        for term in ld['hasDefinedTerm']:
            key = term['termCode']
            self.assertIn(f'<article id="{key}">', html)
            self.assertEqual(term['@id'], url + '#' + key)
            self.assertEqual(term['url'], term['@id'])
            self.assertEqual(term['sameAs'], ONT_PREFIX + key)
            self.assertEqual(term['inDefinedTermSet']['@id'], ld['@id'])
            self.assertEqual(term['subjectOf']['url'], WIKI_PREFIX + 'formulas/' + key + '/')
