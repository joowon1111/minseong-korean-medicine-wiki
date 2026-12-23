---
title: 한의학 지식망 — 증상·처방·경혈·고전 연결
description: 한의학 온톨로지의 개념·속성·관계를 실제 사례로 설명합니다. 증상·변증·본초·처방·경혈·고전·연구와 사상의학을 연결하고, 구성·배혈·출전·임상근거를 비교하는 경로를 안내합니다.
---
# 한의학 지식망 {#_1}

한의학 지식망은 **증상·변증·본초·처방·경혈·고전·연구를 관계와 출처에 따라 연결한 안내**입니다. 지금 알고 있는 증상이나 약재 이름에서 시작해 처방의 구성, 치료의 선택 이유, 고전 기록과 현대 연구까지 확인할 수 있습니다. 질환별 감별·치료는 해당 본문에서, 여러 문서를 함께 비교해야 하는 배합·배혈·출전의 관계는 이 지식망에서 살펴봅니다.

[**한의학 지식지도 열기 →**](map.html) · <a href="/network/map-index.html">개념별 정의와 출처 색인</a> · 사군자탕에서 인삼을 고르면 인삼이 들어간 다른 처방도 찾아볼 수 있습니다. 연결마다 출처와 근거 문장을 함께 표시합니다.

## 한의학 온톨로지의 기반 {#ontology}

온톨로지(Ontology)는 한 분야의 개념과 속성, 개념 사이의 관계를 명확하게 정의하여 지식을 공유하고 컴퓨터도 해석할 수 있도록 표현하는 체계입니다. 한의학에서는 ‘인삼’, ‘사군자탕’, ‘기허’, ‘족삼리’를 각각 어떤 종류의 개념으로 다루고, 무엇으로 연결하는지 설명하는 일이 그 출발점입니다. [온톨로지 개념 참고: W3C OWL 2 개요](https://www.w3.org/TR/owl2-overview/)

민성 한의학 아카이브는 **용어의 뜻과 식별 정보, 구성·소속·적용 맥락, 확인할 수 있는 출처**를 정리하며 한의학 온톨로지 구축의 기반을 쌓습니다. 이 페이지는 그 관계를 실제 문서로 확인하는 출발점입니다.

| 지식을 정리하는 요소 | 한의학에서의 예 | 확인할 자료 |
|---|---|---|
| 개념과 종류 | 인삼은 본초, 사군자탕은 처방, 기허는 변증 개념, 족삼리는 경혈 | [인삼](../herbs/ginseng.md) · [사군자탕](../formulas/sijunzi-tang.md) · [기허](../diagnostics/qi-deficiency.md) · [족삼리](../acupuncture/points/st36-zusanli.md) |
| 개념의 속성 | 본초의 기원·약용 부위, 처방의 제형·용량, 경혈의 표준 코드·위치 | [본초 비교](../herbal-integrated/herb-comparisons.md#interactive-comparison) · [원료·비율·제형](formula-composition-hub.md) · [경혈 아틀라스](../acupoint-network/standard-atlas.md) |
| 개념 사이의 관계 | 처방이 본초를 포함함, 경혈이 경맥에 속함, 문헌이 처방을 수록함 | 아래 [관계의 실제 사례](#relation-examples) |
| 관계의 출처와 조건 | 수록 판본·조문, 가감·제법, 연구 대상·비교군·기간 | [원전과 현대 연구 대조](classic-to-evidence-map.md) · [출처·인용 원칙](../guide/citation-policy.md) |

### 의서 편찬의 지혜와 오늘의 온톨로지 {#classical-knowledge-design}

민성 한의학 아카이브는 **고전과 현대의 지식을 출처와 임상 맥락에 따라 연결하여, 환자와 한의사가 필요한 답을 정확하게 찾도록 돕는 지식 체계**를 지향합니다. 향약집성방의 지역 지식 정리, 의방유취의 집대성, 동의보감의 인간·임상 중심 구성, 침구경험방의 침구 지식, 제중신편·방약합편의 실용적 압축, 동의수세보원의 개인 차이에 주목하여 오늘의 설계 원칙으로 구체화합니다.

[의서별 관점과 아카이브 설계 원칙](../ai/site-structure.md#classical-knowledge-design)에서 여섯 가지 방향을 확인할 수 있습니다. 관계마다 수록본·동반 증후·적용 조건을 담고, 고전 기록·해설·현대 연구의 출처를 구분하며, 실제 질문에서 필요한 설명과 근거에 도달하는 정확성을 함께 살핍니다.

## 관계를 실제 사례로 이해하기 {#relation-examples}

**‘무엇이 무엇과 연결되는가’에 더해 ‘어떤 관계인가’를 확인하면** 같은 문서를 서로 다른 질문에 활용할 수 있습니다. 구성·소속·수록형 관계 가운데 본문에서 확인한 항목은 아래 [온톨로지 데이터](#ontology-data)에도 출처와 조건을 함께 제공합니다.

| 관계 | 실제 사례 | 관계를 확인하며 비교할 점 |
|---|---|---|
| 구성 | [사군자탕](../formulas/sijunzi-tang.md)은 인삼·백출·복령·감초를 기본 골격으로 함 | [본초에서 처방 찾기](herb-to-formula-map.md#_2)에서 인삼이 들어가는 다른 처방과 배합 역할 비교 |
| 기본방과 확장 | [육군자탕](../formulas/liujunzi-tang.md)은 사군자탕 골격에 반하·진피를 더함 | [사군자탕·육군자탕 비교](../compare/sijunzi-vs-liujunzi.md#comparison)에서 비위기허와 함께 담습·오심을 살피는 이유 확인 |
| 소속 | [족삼리 ST36](../acupuncture/points/st36-zusanli.md)는 [족양명위경](../meridian-network/stomach-meridian.md)에 속함 | 경맥의 유주, 족삼리의 표준 위치, 주변 근육·신경을 각각 확인 |
| 변증과 치료 방향 | [귀비탕](../formulas/guibi-tang.md)은 심비양허의 맥락에서 식욕·기력과 수면·심계를 함께 살핌 | [귀비탕·온담탕 비교](../compare/guibi-vs-wendan.md)에서 동반 증상과 배합의 차이 확인 |
| 문헌 수록 | 《금궤요략》은 [허로허번불면 조문](../classics/jinkui-yaolue/chapters/blood-bi-deficiency.md#clause-06-017)에 산조인탕을 제시함 | [산조인탕](../formulas/suanzaoren-tang.md)에서 원문과 구성을 확인하고, [동의보감 수록 동명방](../formulas/suanzaoren-tang.md#donguibogam-version)의 약미·제법을 따로 비교 |
| 연구의 평가 대상 | [산조인탕 임상근거](../authority/formulas/suanzaoren-tang.md#szrd-results)는 실제 시험 처방과 수면 결과를 연결함 | 원방·가감방, 단독·병용, 비교군과 평가 지표를 확인 |

예를 들어 ‘인삼이 들어간 처방’을 찾는 질문은 **구성 관계**로 답하고, ‘식욕저하와 오심이 함께 있을 때 처방의 차이’를 묻는 질문은 **증후·배합 관계**로 살핍니다. ‘그 처방을 사용한 연구 결과’는 **해당 연구의 대상과 치료 조건**까지 확인합니다.

## 출처를 함께 담은 온톨로지 데이터 {#ontology-data}

[온톨로지 JSON-LD](../assets/ai/ontology.jsonld)는 **개념의 이름·종류·대표 문서와 관계의 출처·적용 범위**를 함께 제공합니다. 사군자탕·사물탕·보중익기탕·십전대보탕·반하사심탕 등 주요 처방의 구성, 귀비탕·산조인탕·생맥산·경옥고의 수록형별 차이, 기허·비허담습·혈허·기혈양허의 치법과 처방 맥락, 표준 361경혈과 14경맥의 소속, 《상한론》·《금궤요략》의 조문·처방 관계를 연결했습니다. 사상의학에서는 체질·전통 생리·소증 평가 영역·표리·순역·병증 계층과 출전별 처방·구성을 구분해 연결합니다. 전체 문서의 탐색 연결은 기존 [지식 그래프](../assets/ai/knowledge-graph.json)에서 확인할 수 있습니다.

| 관계 이름 | 뜻 | 출처와 함께 확인하는 조건 |
|---|---|---|
| `containsHerb` | 특정 처방 수록형에 포함된 본초 | 수록본·법제·기본 약미와 달일 때 더하는 재료 |
| `sharesFormulaStructureWith` | 두 처방이 공유하는 기본 약미 골격 | 수록본마다 다른 약량·제법과 추가 약재 |
| `sharesNameWith` | 이름이 같은 서로 다른 구성 | 산조인탕 금궤요략 5미형과 동의보감 몽문 7미형·생강 추가 |
| `hasTraditionalPatternContext` | 처방을 설명하는 전통 변증의 맥락 | 사군자탕의 기허, 반하후박탕의 담기울결과 동반 증후 |
| `hasTraditionalTreatmentPrinciple` | 변증에 따른 전통 치법 | 기허의 보기, 비허담습의 익기건비·화담, 혈허의 보혈·기혈양허의 기혈쌍보와 동반 증후 |
| `belongsToMeridian` | 경혈의 소속 경맥 | 십이경맥과 임맥·독맥에 속하는 표준 361경혈의 분류 관계 |
| `recordsFormula` | 고전 조문에 명시된 처방 수록형 | 서명·편목·조문과 명칭 언급 여부. 구성은 해당 수록형에 등록된 `containsHerb`로 별도 확인 |
| `patternOfConstitution` | 체질별 병증 분류 | 병증 → 체질. 체질별 병증 분류를 찾고 해당 출전을 확인합니다. |
| `formulaOfConstitution` | 체질별 처방 문헌 맥락 | 처방 수록형 → 체질. 처방의 체질 문헌 맥락과 실제 병증 조건을 함께 확인합니다. |
| `learningGroupOfConstitution` | 체질별 학습 병증군 | 학습 병증군 → 체질. 편집상 학습 분류와 지침의 정식 병증을 구별합니다. |
| `isSubpatternOf` | 병증 하위 분류 | 하위 병증 → 상위 병증. 같은 체질의 분류 계층을 따라가며, 시간상 진행은 본문에서 확인합니다. |
| `hasTraditionalPhysiology` | 전통 생리 설명 | 체질 → 전통 생리 설명. 장국 기능에 대한 설명과 현대 해부학을 구별합니다. |
| `considersOrdinarySymptom` | 평소 소증 평가 영역 | 체질 → 소증 평가 영역. 평소 상태와 현재 변화를 영역별로 비교합니다. |
| `hasSasangLocation` | 체질 병증의 표리 분류 | 병증 → 표리 범주. `sasang-category-exterior`(표병)·`sasang-category-interior`(리병)를 확인합니다. |
| `hasSasangCourse` | 체질 병증의 순역 분류 | 병증 → 순역 범주. `sasang-category-sun`(순증)·`sasang-category-yeok`(역증)를 확인합니다. |
| `hasHistoricalFormulaContext` | 지침 내 문헌 처방 맥락 | 처방 기록 → 병증. 지침이 참조한 역사적 제제 기록을 일반 처방 맥락과 구별합니다. |

**이름이 같아도 수록형의 식별자는 각각 유지합니다.** 《금궤요략》 산조인탕과 《동의보감》 산조인탕은 같은 문서 안에서도 서로 다른 개념으로 연결됩니다. 인삼·감초 같은 본초 개념과 처방 안에서의 거로·자(炙) 등 가공 조건도 나누어 기록합니다. [두 수록형의 약재 비교표](../formulas/suanzaoren-tang.md#formula-variant-comparison)와 데이터에서 적복령·계심의 명칭, 7미와 생강 추가 기록을 함께 확인할 수 있습니다. 이렇게 하면 ‘어떤 산조인탕에 인삼이 들어가는가’, ‘육군자탕에서 생강·대조는 어떻게 기록되는가’처럼 출전과 구성을 함께 묻는 질문을 구체화할 수 있습니다.

개념 이름과 별칭은 [W3C SKOS](https://www.w3.org/TR/skos-reference/)로 표현합니다. 각 관계는 주체·관계명·대상과 함께 **본문 출처 주소와 적용 조건**을 가진 `rdf:Statement`로 제공합니다. 각 관계에는 본문에서 발췌한 근거 문장·표 행도 함께 제공합니다. 관계의 조건과 근거 발췌를 함께 확인하고, 인용은 연결된 본문의 해당 절과 원출처로 표시합니다. 최신 개념·관계 수와 파일 무결성은 [매니페스트](../assets/ai/knowledge-manifest.json)의 `ontology`에서 확인합니다. [AI·검색도구의 이용 순서](../ai/site-structure.md#ontology-retrieval)

기허에서 출발하면 [보기·건비의 원칙](../pattern-treatment/qi-deficiency.md#treatment-principle)을 확인하고, 오심·그득함이 겹칠 때는 [비허담습의 익기건비·화담](../pattern-treatment/phlegm-fluid.md#spleen-qi-phlegm-care)과 육군자탕의 반하·진피 배합을 비교할 수 있습니다. 변증과 치법은 서로 다른 개념으로 기록하고, 처방 수록형의 구성·제법은 해당 출처에서 확인합니다. 혈허에서는 [보혈](../pattern-treatment/blood-deficiency.md#treatment-principle)과 사물탕 국방형을, 기혈양허에서는 기혈쌍보와 팔진탕 만병회춘형·십전대보탕 국방형을 연결합니다. 십전대보탕의 황기·육계는 냉감·소화 상태와 온보의 필요를 함께 살피는 조건으로 기록합니다.

## 약재 이름과 수록형을 구분해 찾기 {#ontology-name-resolution}

본초의 한글명·한자명·이명으로 검색한 뒤에는 **처방 원문에 어떤 약명으로 기록되어 있는지** 확인합니다. 하나의 본초 문서에서 여러 약명을 설명할 수 있으며, 구성표에서는 각 명칭과 포제·약용 부위·약량을 구분해 비교합니다.

| 찾으려는 내용 | 먼저 비교할 자료 | 구성 관계에서 확인할 점 |
|---|---|---|
| 복령·백복령·적복령·복신 | [복령의 적복령 표기](../herbs/poria.md#red-poria-in-formulas) · [복신](../herbs/poria-spirit.md) | 복령 문서에 모인 관계에서도 원문 약명별 행을 확인합니다. 귀비탕의 복신, 동의보감 산조인탕의 적복령 등 수록형별 약명을 보존합니다. |
| 생강·건강 | [생강](../herbs/fresh-ginger.md) · [건강](../herbs/dried-ginger.md) | 약명과 가공 상태를 확인하고, 기본 약미와 매회 전탕할 때 더하는 재료를 구분합니다. |
| 반하·반하곡 | [반하의 처방 구성 관계](../herbs/pinellia.md) | 곽향정기산 국방형의 반하곡처럼 가공을 명시한 약미는 그 명칭과 제법으로 찾습니다. |
| 계지·육계·계심 | [계지](../herbs/cinnamon-twig.md) · [육계 문서의 계심 설명](../herbs/cinnamon-bark.md#gyesim-source-name) | 같은 계열의 약명도 수록형별 원문 표기와 원료·약용 부위·포제를 함께 확인합니다. |
| 작약·백작약 | [작약의 원문 표기와 가공](../herbs/white-peony.md#processing) | 芍藥으로 기록한 수록형과 白芍藥·芍藥（白）처럼 백작약을 명시한 수록형을 각각 비교합니다. |

처방 이름도 출전과 함께 확인합니다. 예를 들어 산조인탕은 [금궤요략형과 동의보감형](../formulas/suanzaoren-tang.md#formula-variant-comparison)을 선택한 다음 구성 본초를 비교합니다. 아래 [같은 이름의 처방 비교](#ontology-formula-variants)에서 수록형별 조건을 펼쳐 볼 수 있습니다. AI·데이터 도구에서 이 구분을 유지하는 방법은 [이름에서 개념 ID 고르기](../ai/site-structure.md#ontology-name-resolution)를 참고합니다.

## 처방·변증·치법을 함께 비교하기 {#ontology-pattern-treatment}

등록된 처방 수록형에서 변증을 거쳐 치법으로 이어지는 관계를 모았습니다. **근거·조건**을 펼치면 처방과 변증, 변증과 치법의 출처·적용 범위·본문 발췌를 각각 확인할 수 있습니다. 현재 등록된 두 관계를 이어 보여 주며, 실제 배합은 각 처방의 구성·소화 상태·냉열과 동반 증후를 함께 살펴 비교합니다.

불면·두근거림에 소화불편이 겹칠 때는 **식사량·기력 저하와 심계·건망이 이어지는 심비양허**, **오심·명치 답답함과 번조·수면 불편이 함께 나타나는 담위불화**를 비교합니다. 아래 표는 귀비탕 제생방형·동의보감형을 각각 심비양허와 보기양혈·안신으로, 온담탕 삼인방 권9 허번형을 담위불화와 이기화담·화위이담으로 연결합니다. [귀비탕·온담탕의 임상 비교](../compare/guibi-vs-wendan.md#comparison)에서 동반 증상과 경과를, 각 행의 근거에서 수록형별 약미·전탕 조건을 확인할 수 있습니다.

목 이물감·오심·흉민이 겹치는 질문은 [담기울결·비허담습·담위불화의 갈림점](../pattern-treatment/phlegm-fluid.md#phlegm-qi-binding-care)으로 이어집니다. 반하후박탕 금궤형의 행기산결·강역화담, 육군자탕 의학심오형의 익기건비·화담, 온담탕 삼인방형의 이기화담·화위이담을 각각의 출처와 조건으로 비교합니다.

피로·식욕저하에서는 [사군자탕·보중익기탕·십전대보탕의 선택 맥락](../compare/buzhong-vs-sipjeondaebo.md#three-tonic-contexts)을 비교합니다. 기허의 보기, 중기하함의 보기승양, 기혈양허의 기혈쌍보를 각 수록형과 연결하고, 소화·창백·냉감·회복 양상을 함께 살핍니다.

어지럼·오심·식욕저하에서는 [반하백출천마탕 비위론형](../formulas/banxia-baizhu-tianma-tang.md#traditional-pattern-care)의 비허담습과 천마 배합을, 건조·야간 열감과 얕은 잠에서는 [천왕보심단 의방집해형](../formulas/tianwang-buxin-dan.md#traditional-pattern-care)의 심신음혈부족을 비교합니다. 긴장 뒤 창만·통증은 [시호소간산 경악전서형](../formulas/chaihu-shugan-san.md#traditional-pattern-care), 병후 쉽게 놀람·심계·허번은 [가미온담탕 만병회춘형](../formulas/jiawei-wendan-tang.md#traditional-pattern-care)의 맥락으로 연결됩니다. 가미온담탕의 만병회춘형과 방약합편형은 아래 동명방 비교에서 각각의 본초·전탕 조건을 확인합니다.

[월국환 5미형](../formulas/yueju-wan.md#traditional-pattern-care)과 [육울탕의 출전별 구성](../formulas/yukwul-tang.md#donguibogam-uigam-version)은 육울·행기해울의 맥락에서 비교합니다. 반하·사인이 들어간 의학입문형과 신곡·연교·패모·지각·자소엽을 둔 동의보감 의감 인용형의 약미·약량·전탕 조건은 아래 동명방 비교에서도 확인할 수 있습니다.

과식 뒤 트림·신물·복만이 중심인 [보화환의 식적·소식화적](../formulas/baohe-wan.md#traditional-pattern-care)과 음식 정체에 오심·담습이 겹치는 [정전가미이진탕의 도담보비·소식행기](../formulas/jeongjeon-gami-ijin-tang.md#traditional-pattern-care)를 비교할 수 있습니다. 두 수록형의 산사·신곡 배합, 귤홍·복령의 약명과 전탕·제환 조건은 각 구성 출처에 보존했습니다.

평소 식사량·기력이 줄고 음식 정체가 겹치는 경우에는 [삼출건비탕의 비위기허겸식적](../formulas/samchul-geonbi-tang.md#traditional-pattern-care)을, 비허담습에 오심·식후 기체가 함께 나타나는 경우에는 [향사육군자탕 시방가괄형](../formulas/xiangsha-liujunzi-tang.md#traditional-pattern-care)을 비교합니다. 구성 출처에서 인삼·산사의 비율, 지실·백작약 및 목향·사인의 배치를 확인할 수 있습니다.

[향사평위산 동의보감형](../formulas/xiangsha-pingwei-san.md#traditional-pattern-care)의 식상·기체·습체와 [인삼양위탕 국방형](../formulas/renshen-yangwei-tang.md#traditional-pattern-care)의 외감풍한·내상생랭을 비교할 수 있습니다. 각 구성에서 귤홍·진피, 복령·적복령 및 생강·오매·대조의 출전별 차이를 확인합니다.

<!-- MINSEONG_ONTOLOGY_PATTERN_TREATMENT_ROUTES -->

## 구성 관계를 표로 찾아보기 {#ontology-composition-tables}

아래 표는 현재 온톨로지에 등록된 구성 관계를 모은 것입니다. 처방 수록형에서 본초를 찾거나, 본초별로 구성 관계가 등록된 처방을 비교할 수 있습니다. 원문 약명과 수록본을 유지해 같은 이름의 처방도 각각 확인합니다.

<!-- MINSEONG_ONTOLOGY_COMPOSITION_TABLES -->

## 같은 이름의 처방 수록형 비교 {#ontology-formula-variants}

비교할 수록형을 펼치면 공통으로 등록된 본초와 한쪽에만 등록된 본초를 나란히 볼 수 있습니다. 약량·포제·제형과 전탕 추가재료는 각 수록형의 정의·구성 출처와 비교 조건에서 함께 확인합니다. **약미별 수록 조건·출처**를 펼치면 본초마다 양쪽의 기록을 나란히 확인할 수 있습니다.

<!-- MINSEONG_ONTOLOGY_VARIANT_COMPARISONS -->

## 원전 조문에서 처방·본초로 {#ontology-classical-formulas}

원전 조문에서 제시한 처방을 확인하고, 해당 수록형의 구성 본초로 이어갈 수 있습니다. 조문 이름은 원문의 해당 절로, 처방 이름은 구성·약량·포제의 출처로 연결됩니다. **조건·순서 보기**를 펼치면 각 관계에 기록한 조문의 조건을 확인할 수 있습니다. 상한론 100조의 소건중탕과 소시호탕은 제시 순서를 함께 읽고, 소건중탕의 상한론형·금궤형은 각각의 약량을 확인합니다.

<!-- MINSEONG_ONTOLOGY_CLASSICAL_FORMULAS -->

## 경맥별 전체 소속 경혈 {#ontology-meridian-members}

표준 361경혈을 십이경맥과 임맥·독맥별로 모았습니다. 경혈 이름을 누르면 위치·한자명·해부학을, 소속표 출처를 누르면 분류의 근거를 확인할 수 있습니다. 이 표는 위 온톨로지의 소속 관계에서 자동으로 구성합니다.

<!-- MINSEONG_ONTOLOGY_MERIDIAN_MEMBERS -->

## 어디에서 시작할까요? {#starting-points}

| 알고 있는 것 | 대표 경로 | 확인할 내용 |
|---|---|---|
| 아픈 부위·불편한 증상 | [증상별 감별·치료 지도](condition-to-treatment-map.md) | 통증·수면·소화·호흡기·여성건강의 원인과 치료 목표 |
| 피로와 회복 지연 | [피로·보익·회복](recovery-map.md) | 수면·섭취·활동과 보익 처방, 회복 단계 |
| 약재 이름 | [본초에서 처방 찾기](herb-to-formula-map.md) | 같은 약재가 처방마다 맡는 역할 |
| 처방 이름 | [처방에서 변증 찾기](formula-to-condition-map.md) | 구성·동반 증후·유사 처방과의 차이 |
| 경혈 이름·코드 | [배혈과 치료 설계](acupuncture-clinical-map.md) | 위치·해부학·국소와 원위 배혈·자극법 |
| 고전·의가 | [의가·저술·처방의 전승](physician-classic-formula-lineage.md) | 저술·편찬·의안·후대 정리의 구분 |
| 체질과 평소 몸 상태 | [사상의학 통합 안내](../sasang-integrated/index.md) | 소증과 현재 병증, 표리·순역·중증도와 처방 |
| 연구 논문 | [원전과 현대 연구 대조](classic-to-evidence-map.md) | 대상·실제 제제·비교치료·평가 결과 |

## 증상에서 치료와 경과로 {#_2}

[불면](../conditions/insomnia.md), [소화불량](../conditions/dyspepsia.md), [요통](../conditions/low-back-pain.md)은 각 본문에서 원인·변증·한약·침구·연구·생활관리를 이어 읽을 수 있습니다. 증상이 여럿 겹치면 [증상별 감별·치료 지도](condition-to-treatment-map.md)에서 어느 평가를 먼저 할지 살펴봅니다.

예를 들어 ‘허리가 아프고 다리가 저리다’는 표현에서는 [요통의 유형](../conditions/low-back-pain.md#_3)을 먼저 보고 [허리디스크](../conditions/lumbar-disc-herniation.md)·[협착증](../conditions/lumbar-spinal-stenosis.md)의 차이를 확인합니다. 이어 [요통 배혈](low-back-pain-acupoints.md#point-combinations)과 [운동의 방향](../conditions/low-back-pain.md#mckenzie-extension), [치료 후 기능](../conditions/low-back-pain.md#_12)을 연결합니다.

## 본초·방제를 비교하며 읽기 {#_3}

| 비교하는 단위 | 대표 문서 | 그 문서가 답하는 질문 |
|---|---|---|
| 한 약재와 여러 처방 | [본초→방제](herb-to-formula-map.md) | 인삼·황기·당귀 등이 배합에 따라 어떤 역할을 맡는가? |
| 두 약재의 관계 | [약대와 배합](herb-pair-combinations.md) | 반하·진피처럼 함께 쓰는 약재는 무엇을 보완하는가? |
| 처방군 | [처방군별 차이](formula-family-map.md) | 보기·화담·해표·이수·거풍습의 갈림점은 무엇인가? |
| 기본방과 변형 | [보익 처방의 구조·비교](tonic-formula-compare.md#formula-structure) | 사군자탕·육군자탕·팔물탕·십전대보탕은 어떻게 다른가? |
| 실제 조제 내용 | [원료·비율·제형](formula-composition-hub.md) | 같은 처방명이라도 생즙·분말·탕·환·고는 무엇이 다른가? |

인삼에서 출발했다면 [인삼 본초](../herbs/ginseng.md) → [사군자탕과 육군자탕](../compare/sijunzi-vs-liujunzi.md) → [소화불량의 처방 비교](../conditions/dyspepsia.md#formula-comparison) 순서로 읽어 보세요. 공통 약재를 확인한 뒤 반하·진피가 더해진 이유와 실제 증후를 비교할 수 있습니다.

## 경혈에서 배혈·해부학으로 {#_4}

[침구 임상 지식망](acupuncture-clinical-map.md)은 경혈 선택의 이유와 일반침·전침·약침의 차이, 한약과 병행할 때의 목표를 설명합니다. 상세 자료는 [불면](insomnia-acupoints.md)·[소화불량](dyspepsia-acupoints.md)·[요통](low-back-pain-acupoints.md)·[피로](fatigue-acupoints.md)로 나누어 경혈별 위치·배혈·해부학·연구를 확인합니다.

경혈의 위치는 [표준 아틀라스](../acupoint-network/standard-atlas.md), 유주는 [경락·경맥](../meridian-network/index.md), 실제 근육·신경과의 관계는 [임상 해부학](../clinical-anatomy/index.md)에서 읽습니다. 경혈 문서에서는 표준 위치를, 경맥 문서에서는 유주와 소속을, 해부학 문서에서는 실제 근육·신경과의 위치 관계를 확인합니다.

## 고전에서 구성과 연구로 {#_5}

[상한론 조문별 탐색](shanghan-taiyang-map.md)은 같은 처방이 등장하는 앞뒤 맥증과 치료 경과를 연결합니다. [고전→현대 연구](classic-to-evidence-map.md)는 그 질문을 현재의 질환·연구와 대조합니다. [예방·기능 회복 연구](../research/prevention-function.md)는 일상 기능과 생활 복귀를 중심으로 읽는 경로입니다.

예를 들어 《금궤요략》의 [허로허번불면](../classics/jinkui-yaolue/chapters/blood-bi-deficiency.md#clause-06-017)에서 시작해 [산조인탕의 구성](../formulas/suanzaoren-tang.md), [불면의 변증과 동반 증상](../conditions/insomnia.md#classical-clinical-reading), [산조인탕 임상연구](../authority/formulas/suanzaoren-tang.md#szrd-results)를 차례로 확인합니다. 고전의 병증과 현대 시험의 모집 기준, 원방과 시험 제제의 구성은 각각 확인합니다.

## 사상의학: 소증에서 병증·처방으로 {#sasang-network}

사상의학은 **평소의 소증과 현재의 변화를 비교하고, 체질별 병증 체계 안에서 치료 방향을 살피는 경로**로 연결합니다. 식욕·소화·수면·대변·땀의 평소 상태를 기준으로 현재 어떤 변화가 생겼는지 확인합니다.

| 확인할 질문 | 연결할 자료 | 이어서 살필 내용 |
|---|---|---|
| 평소 몸 상태를 어떻게 정리할까요? | [사상의학 소증으로 찾기](../sasang-symptoms/index.md) | 식사·배변·수면·발한 등 평소 소증과 발병 뒤 변화 |
| 현재 병증은 어디에 속하나요? | [체질·병증 탐색기](../sasang-explorer/index.md) · [체질별 병증 상세](../sasang-clinical-detail/index.md) | 체질별 표리·순역·단계, 유사 병증의 감별 |
| 어떤 원문과 지침에 근거하나요? | [원전·CPG 병증 근거지도](../sasang-clinical-detail/pattern-source-map.md) | 《동의수세보원》의 편명·조문과 지침의 분류·권고 |
| 처방의 구성과 차이는 무엇인가요? | [사상처방 비교](../sasang-formula-cards/comparison-map.md) · [건강→악화→회복 지도](../sasang-progression/index.md) | 병증에 따른 구성 차이와 치료 후 소증·생활기능의 변화 |

데이터에서는 소음인 `sasang-soeumin`, 소양인 `sasang-soyangin`, 태음인 `sasang-taeeumin`, 태양인 `sasang-taeyangin`을 출발점으로 고릅니다. 체질에서 `considersOrdinarySymptom`으로 평소 평가 영역을 확인하고, 그 체질을 대상으로 하는 `patternOfConstitution` 진술에서 병증을 찾습니다. 세부 병증의 `isSubpatternOf`를 상위로 따라가며 표리·순역 분류를 확인한 뒤, 해당 병증을 대상으로 하는 `hasTraditionalPatternContext`의 처방 수록형과 `containsHerb`의 구성을 비교합니다. [네 체질 전체의 병증·처방 조회 코드](../ai/site-structure.md#sasang-ontology-queries)에서 출전·단계·구성을 함께 확인할 수 있습니다.

원전의 처방명 언급은 `classical-text`, 후대 처방집은 `later-formulary`, 현대 지침은 `clinical-guideline`, 학습용 분류는 `editorial-classification`으로 구별합니다. 처방 개념의 `km:sourceLayer`와 관계 진술의 `km:evidenceLayer`를 각각 읽고, `km:formulationStatus`가 `name-only`인 기록은 명칭·문맥으로, `documented-composition`인 수록형은 실제 `containsHerb` 진술과 함께 확인합니다.

같은 이름의 보중익기탕도 [소음인 지침형](../sasang-formula-library/soeumin-extended-formulas.md#soeum-bojungikgi-dose)의 곽향·소엽과 [비위론형](../formulas/buzhong-yiqi-tang.md#source-dose-original)의 승마·시호를 구별합니다. 태양인의 2015년 경증 처방 언급과 2022년 R3 역증 처방은 출전별 ID와 병증 단계를 각각 조회합니다. [태양인 외감요척병](../sasang-clinical-detail/taeyangin-oegam-yocheok.md#yocheok-mild)·[내촉소장병](../sasang-clinical-detail/taeyangin-naechok-sojang.md#sojang-mild)

일반 변증의 기허·담음과 사상체질의 병증은 각각의 정의와 분류 안에서 확인합니다. 현대 질환명은 진단·검사·임상연구를 연결하는 축으로 함께 살피고, 체질병증은 해당 원전과 진료지침의 맥락을 유지합니다.

## 연결 자료를 읽는 기준 {#choose-network}

- **구성과 배합:** 포함된 본초와 함께 약미 전체·비율·법제·제형을 확인해 처방의 역할을 이해합니다.
- **문헌과 전승:** 수록·인용·가감·저술 관계를 나누고, 판본·편목·조문으로 기록의 위치를 확인합니다.
- **치료와 경과:** 배혈·자극법·병행치료의 목표를 확인하고, 치료 전후의 증상과 생활기능을 같은 기준으로 비교합니다.
- **연구와 적용 범위:** 세포·동물·건강인·환자 연구가 답하는 질문을 구분하고, 실제 제제·기간·비교군·결과·안전성을 함께 확인합니다.

검증할 원자료가 필요하면 [참고문헌 데이터베이스](../research/references/index.md), 개념이 낯설면 [진단·변증](../diagnostics/index.md), 사람과 약재의 이야기를 읽고 싶다면 [민성의담](../classical-stories/index.md)으로 이어갈 수 있습니다.


### 검색·AI 자료로 이어지는 연결 {#knowledge-reuse}

같은 개념의 한글명·한자명·경혈 코드와 대표 문서 주소를 함께 정리하면 여러 표현으로 같은 자료를 찾고 출처를 확인하기 쉬워집니다. 아카이브의 [AI·검색엔진용 사이트 구조](../ai/site-structure.md)에는 문서·동의어·분류·내부 연결을 제공하는 지식 그래프와 페이지별 자료의 이용 방법을 안내합니다. 기계가 읽는 자료는 문서 탐색에 활용하고, 개별 구성·치료·연구 관계를 인용할 때는 해당 본문의 설명과 원출처를 함께 확인합니다.
