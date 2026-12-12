# Source-qualified phlegm and qi formula reverse discovery

Baseline: f2e07ce9d8daf910919c1644c7eea6c492b473d3. Builds on the source passages integrated in PR #1201; catalogue source attributions and 47 held entries remain unchanged.

## Practitioner questions

| Question | Existing detailed source | Qualified answer |
|---|---|---|
| Which Qingre Erchen formulation uses ten equal main ingredients? | formulas/erchen-tang.md#qingre-erchen-shenshi-version | Shen's Fanwei occurrence: 10 herbs each 一錢, ginger 三片, jujube 二枚 and mume 一個 recorded separately |
| Do the two Muxiang Shunqi San occurrences share ingredients and doses? | formulas/xiangsha-liujunzi-tang.md#muxiang-shunqi-abdominal-ten and #muxiang-shunqi-swelling-seven | Abdominal-pain 10-mi has no recorded individual dose; swelling 7-mi powder preserves manufacturing 兩 amounts and per-dose 二錢 |
| Is Kouren automatically white cardamom? | herbs/formulary-material-names.md#cardamom-kouren-source-name | 蔻仁 is a separate source-name concept; no automatic species or medicinal-part identity |
| Does Qingyun Huatan contain ginseng, baizhu and angelica in its base? | conditions/dizziness.md#qingyun-huatan-wanbing-version | Wanbing base has 12 ingredients; conditional additions stay outside the base and ginger 三片 has decoction scope |

## Sources checked

- 雜病源流犀燭: https://jicheng.tw/tcm/book/雜病源流犀燭/index.html — 翻胃 清熱二陳湯; 腹少腹病 氣滯 木香順氣散; 腫脹源流（痞滿）木香順氣散. Public transcription checked; no facsimile collation or first-origin claim.
- 萬病回春 眩暈: https://www.theqi.com/cmed/oldbook/book117/b117_43.html — basic recipe, conditional additions, ginger decoction. Prior parallel transcription listed in batch-8-sources.json.
- Earlier exact source excerpts and the held catalogue mappings remain in reports/bareun-formulary-2026-12-08/batch-8-sources.json.

## Scope

Four Formula variants, three raw-name Herb concepts, 43 containsHerb assertions, one sharesNameWith assertion. Each assertion has an exact visible quote, heading anchor and formulation scope. No treatment-efficacy or diagnostic mapping is inferred. The dizziness source stays integrated with its existing clinical assessment, emergency advice and rehabilitation; no duplicate formula article is created.

原文 分, 錢, 兩 and counted ingredients are preserved. No modern gram conversion. The seven-mi powder's salt administration detail is outside this batch's ingredient relations. Its manufacturing amounts do not migrate to the ten-mi occurrence. Old heading URLs remain available.

## Validation

Question-based ontology tests cover base versus adjuncts, no imported doses, original 蔻仁 identity and exact forward/reverse page projections. Generated search index tests check the four queries in spaced and unspaced forms. Full tests, build, internal links, discovery, provenance and SEO checks are recorded in the PR.
