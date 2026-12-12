# 처방 구성·출전별 수록형·본초 역탐색 연결 — 2026-12-09

최종 통합 기준 main: `3ab2e81fd3ad13e574d954634b89cf6faaaf9127` (PR #1196 포함). 초안 기준은 `66f228609783e6b2360d4ec5781623941a5b5b78`이었다. PR #1195의 신규 41·기존 심화 7항목을 전수 대조한 변경안의 실제 적용 기록이다.

## 실제 변경

- 48개 대상 문서의 주된 출전별 수록형을 등록하고 약미를 정확한 본초 문서로 연결했다. 황금환 단미형, 지각산 임신 2미형, 심씨 자음강화탕 혈열 10미·右聾 별방을 각각 추가 구분했다.
- 새 Formula 52개, Herb 32개. containsHerb 578개, sharesNameWith 8개. 새 효능·현대 진단 관계는 없다.
- 모든 구성 진술에 공개 본문의 명시적 앵커·정확한 인용·수록 조건을 기록했다. 포제·부위·제조량·매회량·DB g 수록값을 구분한다. 원문 분(分)을 십진 푼 또는 g으로 자동 환산하지 않았다.
- 본초 역탐색은 동일 containsHerb를 역으로 표시한다. 원문명만 확인되는 通草·紫蘇·菖蒲·瓜子·栝蔞 등은 원문명 개념으로 구분하고 기원종·부위를 임의 확정하지 않았다.
- 독립 본초 문서가 없는 약명과 조제 재료는 기존 분산 개념 ID를 보존하며 `herbs/formulary-material-names.md`의 항목으로 연결했다. 이 자료는 원료·구성 출전 안내이며 단일 본초 학습카드로 생성하지 않는다.
- 육일산의 활석 六兩·감초 一兩과 제조비 6:1을 두 본초의 설명·역탐색에 반영했다. 꿀·총시탕은 조복 재료로 구분했다.
- 세간명목탕의 기존 19미 표에서 빠진 연교를 공식 DB P0001664와 재대조해 추가했다. 공식 DB의 19약 모두 각 1.875g이다. 원문을 모사한 임의 역사량으로 바꾸지 않았다.
- 활석 역탐색 질문을 실제 내용과 검색 메타데이터에 반영했다. 육일산·익원산·천수산, 띄어쓰기 변형과 “활석이 들어간 처방”의 상세 문서 1순위 검사를 추가했다.

## 원문 재대조

- 세간명목탕 공식 DB: https://koreantk.com/ktkp2014/prescription/prescription-view.view?preCd=P0001664&tempLang=ko — 총 19건, 연교 포함, 각 1.875g.
- 심씨존생서: https://jicheng.tw/tcm/book/沈氏尊生書/index.html — 血熱의 白芍錢三分·當歸錢二分·熟地/麥冬/白朮各一錢·酒生地八分·陳皮七分·鹽知母/鹽黃柏/炙草各五分·薑三片·棗二枚를 직접 대조했다.
- 나머지 수록형은 각 기존 공개 문서의 원문 표·명시적 수록본 링크에 근거한다. 과거 목차에서 보류한 47항목의 출전 확정을 이 작업에 포함하거나 대신하지 않는다.

## 전수 대조 목록

| 문서 | 등록 수록형 ID | 기본 약미 | 추가재료 |
|---|---|---|---|
| formulas/liuyi-san.md | `liuyi-san-shanghan-biaoben` | 2 | 0 |
| formulas/huangqin-wan.md | `huangqin-wan-zhengzhi-youke-dysentery-seven` | 7 | 0 |
| formulas/wuling-san.md | `wuling-jinkui` | 5 | 0 |
| formulas/runfei-chusou-yin.md | `runfei-chusou-yin-shenshi` | 15 | 2 |
| formulas/yangzang-tang.md | `yangzang-tang-zhengzhi-leifang` | 10 | 0 |
| formulas/dahuang-mudanpi-tang.md | `dahuang-mudan-jinkui` | 5 | 0 |
| formulas/baidu-san.md | `baidu-san-huoren` | 10 | 1 |
| formulas/sigyeong-banha-tang.md | `sigyeong-banha-donguibogam-db` | 9 | 1 |
| formulas/xianfang-huoming-yin.md | `xianfang-huoming-yin-zhengzhi-yangyi` | 13 | 0 |
| formulas/ziyin-jianghuo-tang.md | `ziyin-jianghuo-shenshi-eleven` | 11 | 2 |
| formulas/tuoli-xiaodu-san.md | `tuoli-xiaodu-san-yixue-rumen` | 11 | 0 |
| formulas/jingjie-lianqiao-tang.md | `jingjie-lianqiao-shenshi-ear` | 13 | 0 |
| formulas/kaijie-shujin-tang.md | `kaijie-shujin-tang-shenshi` | 12 | 0 |
| formulas/xigan-mingmu-tang.md | `xigan-mingmu-tang-donguibogam-db` | 19 | 0 |
| formulas/tongjing-tang.md | `tongjing-tang-fuke-yuchi` | 9 | 0 |
| formulas/gouteng-san.md | `gouteng-san-benshi` | 11 | 1 |
| formulas/shiliuwei-liuqi-yin.md | `shiliuwei-liuqi-yin-zhengzhi-yangyi` | 16 | 0 |
| formulas/tongqi-qufeng-tang.md | `tongqi-qufeng-tang-shenshi` | 10 | 2 |
| formulas/xingxue-jiedu-tang.md | `xingxue-jiedu-tang-zabing-yuanliu` | 19 | 0 |
| formulas/yangxin-tang.md | `yangxin-tang-zhengzhi-leifang` | 13 | 2 |
| formulas/xixin-tang.md | `xixin-tang-shenshi-yaohan` | 8 | 1 |
| formulas/shangxia-fenxiao-daoqi-tang.md | `shangxia-fenxiao-daoqi-tang-wanbing` | 16 | 1 |
| formulas/qingzang-tang.md | `qingzang-tang-wanbing` | 12 | 0 |
| formulas/yiqi-anshen-tang.md | `yiqi-anshen-tang-shenshi-dream` | 12 | 2 |
| formulas/shengma-jiedu-tang.md | `shengma-jiedu-tang-zhengzhi-youke` | 14 | 0 |
| formulas/shiwei-daochi-san.md | `shiwei-daochi-san-shenshi` | 10 | 1 |
| formulas/shichang-san.md | `shichang-san-shenshi` | 9 | 2 |
| formulas/zhike-san.md | `zhike-san-benshi-epigastric-four` | 4 | 0 |
| formulas/quansheng-huoxue-tang.md | `quansheng-huoxue-tang-lanshi` | 16 | 0 |
| formulas/zhenren-huatie-tang.md | `zhenren-huatie-tang-wanbing` | 17 | 2 |
| formulas/xijiao-shengma-tang.md | `xijiao-shengma-tang-zhengzhi-leifang` | 8 | 0 |
| formulas/zishen-mingmu-tang.md | `zishen-mingmu-tang-wanbing` | 13 | 2 |
| formulas/ziyin-dihuang-tang.md | `ziyin-dihuang-tang-wanbing` | 13 | 0 |
| formulas/huanglian-tang-wanbing.md | `huanglian-tang-wanbing-wanbing` | 9 | 0 |
| formulas/xingqi-xiangsu-san.md | `xingqi-xiangsu-san-wanbing` | 9 | 1 |
| formulas/chuanxiong-rougui-tang.md | `chuanxiong-rougui-tang-lanshi` | 12 | 0 |
| formulas/zhuyu-tang.md | `zhuyu-tang-zhengzhi-leifang` | 14 | 0 |
| formulas/shenqi-tang.md | `shenqi-tang-wanbing` | 11 | 0 |
| formulas/qingfei-yin.md | `qingfei-yin-zhizhi` | 14 | 2 |
| formulas/huanglian-dihuang-tang.md | `huanglian-dihuang-tang-wanbing` | 10 | 3 |
| formulas/danggui-susan.md | `danggui-susan-shenshi-eight` | 8 | 0 |
| formulas/jiaoai-siwu-tang.md | `jiaoai-siwu-tang-wanbing` | 10 | 1 |
| formulas/ziwan-tang.md | `ziwan-tang-yixue-gangmu` | 6 | 2 |
| formulas/anrong-san.md | `anrong-san-zhengzhi-leifang` | 8 | 0 |
| formulas/lingyangjiao-tang.md | `lingyangjiao-tang-zhengzhi-leifang` | 7 | 1 |
| formulas/chaihu-yigan-tang.md | `chaihu-yigan-tang-yixue-rumen` | 13 | 0 |
| formulas/guzhen-tang.md | `guzhen-tang-yixue-gangmu` | 8 | 0 |
| formulas/sangpi-san.md | `sangpi-san-zhizhi` | 12 | 0 |

기본/추가의 기준은 각 수록형의 scope를 따른다. 조건부 가감(예: 행기향소산의 습증 창출)은 기본 약미 집계에 넣지 않았다.

## 검증 명령

- `python tools/check_secrets.py` (staged index 포함)
- `python -m unittest discover -s tools -p "test_*.py"`
- `node --test tools/test_*.cjs`
- `python tools/build_ai_knowledge_layer.py` · `python tools/build_korean_search_index.py`
- `python tools/build_archive_tools.py` · `python tools/build_archive_ai_config.py`
- `mkdocs build`
- `python tools/audit_internal_links.py --site` · `python tools/audit_page_discovery.py`
- `python tools/audit_content_provenance.py` · `python tools/audit_seo.py`

기존 테스트의 고정 역탐색 행 수·비교 패널 수는 새 등록 항목을 포함한 정확한 수로 갱신했다. 별도 질문 검사에서 약미 집합·출처·포제와 양방향 JSON-LD projection도 검증한다. 새 원문 약명 참조자료는 학습 문제 생성 대상에서 제외하며 기존 학습 덱의 정체성과 개수는 보존한다.
