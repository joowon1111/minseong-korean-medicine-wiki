"""Generate contextual return links from existing reading paths at build time."""
import posixpath
import re
from collections import defaultdict
from functools import lru_cache
from pathlib import Path
from urllib.parse import urljoin

TERMS = 'daily-korean-medicine/solar-terms/'
POINTS = 'acupuncture/points/'
LINK = re.compile(r'(?<!!)\[([^\]\n]+)\]\(([^()\s]+\.md)(?:[?#][^)]*)?\)')
STUDIES = {'bl35': '중료·회양 전침', 'st29': 'PCOS 다기관 무작위시험'}


def links(path, text):
    for label, target in LINK.findall(text):
        if ':' not in target:
            yield urljoin('/' + path, target).lstrip('/'), label


def routes(root):
    @lru_cache(None)
    def read(path):
        return (root / path).read_text(encoding='utf-8-sig')

    @lru_cache(None)
    def outgoing(path):
        return {dest for dest, _ in links(path, read(path))}

    items = defaultdict(dict)
    pairs = set()

    def connect(src, dst, kind, label, anchor=''):
        if src == dst:
            return
        pairs.add((src, dst))
        if dst not in outgoing(src):
            items[src][dst, anchor] = (kind, label)

    terms = sorted((root / TERMS).glob('*.md'))
    points = {}
    for f in (root / POINTS).glob('*.md'):
        path = POINTS + f.name
        m = re.search(r'^# (\S+) ([A-Z]+)(\d+)$', read(path), re.M)
        if m:
            name, channel, n = m.groups()
            points[path] = (channel, int(n), name.split('(')[0])
    if len(terms) != 24 or len(set(v[:2] for v in points.values())) != 361:
        raise ValueError('Check solar-term and WHO point inventories')

    for f in terms:
        path = TERMS + f.name
        s = read(path)
        term = re.search(r'^# ([가-힣]+)', s, re.M)[1]
        best = {}
        for dst, label in links(path, s):
            if dst.startswith(('herbs/', 'formulas/')):
                best.setdefault(dst, (term + ' · ' + label, ''))
        for title, anchor, body in re.findall(
                r'^### ([^\n]+) \{#((?:formula|material)-[123])\}\n(.*?)(?=^#|\Z)', s, re.M | re.S):
            name = title.split('(')[0].split(' ·')[0]
            if anchor.startswith('material'):
                target = 'classics/donguibogam/original.md'
                for dst, label in links(path, s.split('{#comparison}')[-1].split('###')[0]):
                    if dst.startswith('herbs/') and label == name:
                        best[dst] = (term + ' · ' + name, anchor)
                connect(target, path, '절기별 탕액편 인용', term + ' · ' + name, anchor)
            else:
                targets = [d for d, _ in links(path, body)
                           if d.startswith(('formulas/', 'classics/'))]
                if not targets:
                    raise ValueError(f'Missing source for {path}#{anchor}')
                for dst, herb in links(path, body):
                    if dst.startswith('herbs/') and not best[dst][1]:
                        best[dst] = (term + ' · ' + name + '의 ' + herb, anchor)
                for dst in targets:
                    connect(dst, path, '절기별 처방 해설', term + ' · ' + name, anchor)
                    if dst.startswith('formulas/'):
                        best.pop(dst, None)
        if f.stem == 'dongji':
            connect('classics/donguibogam/original.md', path, '절기별 탕액편 인용',
                    '동지 · 적소두', 'chixiaodou')
            for dst, _ in links(path, s.split('{#formulas}')[1].split('##')[0]):
                if dst.startswith(('classics/shanghanlun/', 'classics/jinkui-yaolue/')):
                    connect(dst, path, '절기별 처방 해설', '동지 · 적소두 처방 비교', 'formulas')
        for dst, (label, anchor) in best.items():
            connect(dst, path, '절기별 본초와 처방', label, anchor)

    for path, (channel, n, name) in sorted(points.items(), key=lambda x: x[1]):
        code = channel + str(n)
        label = name + ' ' + code
        channel_path = {'CV': 'extraordinary/ren', 'GV': 'extraordinary/du'}.get(
            channel, 'meridians/' + channel.lower())
        meridian = 'acupuncture/' + channel_path + '.md'
        connect(path, meridian, '소속 경맥', re.search(r'^# (.+)', read(meridian), re.M)[1])
        for dst in sorted(outgoing(path) | {meridian}):
            connect(dst, path, '이 문서를 참조하는 경혈', label)
    return dict(items), pairs


def on_pre_build(config):
    global additions
    additions, _ = routes(Path(config['docs_dir']))


def on_page_markdown(markdown, page, config, files):
    path = page.file.src_uri
    code = Path(path).stem
    if path.startswith(POINTS) and code in STUDIES:
        heading = '### 현대 임상근거 — ' + STUDIES[code]
        markdown = markdown.replace(heading, heading + ' {#' + code + '-study}', 1)
    groups = defaultdict(list)
    for (dst, anchor), (kind, label) in additions.get(path, {}).items():
        href = posixpath.relpath(dst, posixpath.dirname(path))
        if anchor:
            href += '#' + anchor
        groups[kind].append(f'[{label}]({href})')
    for kind, entries in groups.items():
        if len(entries) <= 6:
            markdown += '\n\n**' + kind + '**　' + ' · '.join(entries) + '\n'
        else:
            markdown += f'\n\n??? note "{kind} ({len(entries)})"\n'
            for i in range(0, len(entries), 8):
                markdown += '\n    ' + ' · '.join(entries[i:i+8]) + '\n'
    return markdown
