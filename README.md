# 민성 한의학 아카이브

공개 주소: https://wiki.minseong.co.kr/

## 현재 원본과 실행 경로

| 경로 | 역할 |
|---|---|
| `docs/` | 현재 공개 문서·정적 자산·기존 URL의 원본 |
| `mkdocs.yml` | 메뉴·플러그인·빌드 훅·리다이렉트 설정 |
| `data/` | 학술·경혈·학습 기능의 원본 데이터 |
| `tools/` | 생성기·검증기·MkDocs 훅·테스트 |
| `overrides/` | 사이트 템플릿 |
| `services/archive-ai/` | AI 서버 소스와 배포 설정 |
| `.github/workflows/` | 실제 검증·배포·Evidence Radar 실행 경로 |

문서를 찾거나 수정할 때는 `docs/`에서 시작합니다. 저장소 전체에서 같은 파일명을 찾아 첫 결과를 수정하지 않습니다. `_backup*`, `*_BACKUP*`, `_AUDIT_UPLOAD_SOURCE`의 남은 파일은 내용 차이가 있어 보존한 과거 자료이며 현재 페이지가 아닙니다. `_payload`와 다른 payload 폴더는 설치 스크립트의 입력일 수 있습니다. 특히 `_payload/extra_pages`는 현재 경혈 검증기에서도 검사합니다.

## 로컬 검증

먼저 `AGENTS.md`를 읽고 `python -m pip install -r requirements.txt`로 의존성을 설치합니다. 배포 순서에 맞춘 검증은 다음과 같습니다.

```sh
python tools/build_acupoint_supplements.py --check
python tools/build_korean_search_index.py
python tools/check_secrets.py
python tools/build_ai_knowledge_layer.py
python tools/audit_internal_links.py
python -m unittest discover -s tools -p 'test_*.py'
node --test tools/test_*.cjs
python tools/build_archive_tools.py
python tools/build_archive_ai_config.py
python -m mkdocs build
python tools/audit_internal_links.py --site
python tools/audit_page_discovery.py
python tools/audit_content_provenance.py
python tools/audit_seo.py
```

Node.js 22와 Python 3.12를 기준으로 GitHub Actions가 검증합니다. 브라우저 반응형·검색·출처 표시 검사와 AI 서버 번들 검증은 `.github/workflows/validate.yml`을 따릅니다. `main` 병합 후 `.github/workflows/deploy.yml`이 GitHub Pages를 배포합니다.

## 읽기 전용 연구 조회

모델과 독립된 CLI로 기존 온톨로지의 이름·별칭, 수록형별 관계, 근거 발췌를 조회합니다. 저장소 루트에서 먼저 `python tools/build_ai_knowledge_layer.py`를 실행합니다. 실행에는 Python과 위 의존성이 필요하며 API 키는 사용하지 않습니다.

```sh
python tools/research_tools.py search 五苓散 --kind Formula
python tools/research_tools.py search '오 령 산' --kind Formula
python tools/research_tools.py statements wuling-shanghan --predicate containsHerb --direction outgoing
python tools/research_tools.py statements wuling-jinkui --predicate containsHerb --direction outgoing
python tools/research_tools.py statements cinnamon-twig --predicate containsHerb --direction incoming --limit 10
python tools/research_tools.py compare wuling-shanghan wuling-jinkui
python tools/research_tools.py compare xiaojianzhong-shanghan xiaojianzhong-jinkui
python tools/research_tools.py pairs polyporus alisma --limit 10
python tools/research_tools.py ratios guizhi-shanghan xiaojianzhong-shanghan xiaojianzhong-jinkui
python tools/research_tools.py ratios shaoyao-gancao-shanghan
python tools/research_tools.py ratios linggui-shanghan linggui-jinkui
python tools/research_tools.py ratios guizhi-shanghan gegen-shanghan
python tools/research_tools.py ratios banxia-houpo-jinkui
python tools/research_tools.py ratios wuling-shanghan wuling-jinkui
```

관계 응답의 `items[].@id`를 복사해 `python tools/research_tools.py passage '복사한 진술 ID'`로 발췌와 전후 문맥을 조회합니다. `search`·`statements`·`pairs`는 `--offset`·`--limit`(1–100), `passage`는 `--context`(0–1000 글자)를 지원합니다. 이름·별칭 검색은 공백 차이를 정리하며, 구성 조회는 정확한 개념 ID를 사용합니다. 출력은 JSON이고 같은 이름의 수록형도 별도 ID를 유지합니다. 원래 관계 진술의 출처·조건·근거 층위와 평가 문맥을 그대로 반환하며 새로운 효능·가감 관계를 추론하지 않습니다.

`compare`는 서로 다른 처방 수록형 2–4개를 받아 본초 ID별 비교표를 반환합니다. `formulas`는 열의 순서, `items[].herb`는 행의 본초, `cells[].statements`는 각 수록형의 원래 구성 진술입니다. 공통 등록 본초는 `shared_registered_herb_ids`에 모으며, 빈칸은 `not-recorded-in-curated-data`로 표시합니다. 이는 현재 자료의 등록 범위이며 원문에서의 부재 판정과 구별합니다. 명칭만 등록된 수록형도 빈칸으로 남아 구성 확인 범위를 드러냅니다.

`pairs`는 서로 다른 본초 ID 2–4개가 모두 구성 관계에 등록된 수록형을 찾습니다. 각 결과에는 선택한 본초들의 근거 진술이 함께 제공됩니다. 전체 원문 코퍼스의 출현 빈도·특이도·효능 점수가 아닌, 등록된 구성 관계의 교집합입니다. 기본 약미와 전탕 추가재료의 구분, 원문 약량·포제·제법은 각 진술의 발췌와 `skos:scopeNote`에 유지합니다. `compare`와 `pairs`도 반환할 발췌의 소스 버전·위치를 재검사하며 역사적 중량·부피·개수 단위를 임의로 합산하거나 환산하지 않습니다.

`km:sourceLocator`의 위치는 **아카이브 소스 Markdown**을 `utf-8-sig`로 읽고 줄바꿈을 LF로 정규화한 텍스트의 유니코드 코드 포인트 기준 `[start, end)`입니다. HTML·PDF·외부 고전 DB의 오프셋과 구별합니다. 숨김·코드 영역을 제외하고 해당 절 안의 모든 일치를 보존합니다. 원본 바이트 해시와 좌표용 텍스트 해시를 함께 제공하며 `passage`는 파일 버전·좌표를 재검사하고 불일치하면 실패합니다. 생성된 JSON-LD와 매니페스트가 다른 버전이어도 CLI는 실패합니다.

이 CLI는 로컬 읽기 전용 조회 도구입니다. 공개 웹의 JSON-LD에서도 위치·버전 정보를 확인할 수 있으며, ChatGPT·Claude용 원격 MCP/OAuth 연결은 별도로 구현·설정해야 합니다. 검증: `python -m unittest discover -s tools -p 'test_research_tools.py'`.

`ratios`는 `data/formula_dose_ratios.json`에서 검토한 수록형 ID 1–4개를 받아 원문 단위별 상대량을 계산합니다. 생성기는 원문 재료 구절 전체와 구성 관계의 약명·수록량을 대조하고, 공개 `formula-dose-profiles.json`에 원문·출전·발췌 위치·원본 해시를 결속합니다. CLI는 매니페스트의 `dose_profiles.sha256`도 검사합니다. `comparison_rows`는 본초 ID별 비교, `unit_groups`는 수록형별·원문 단위별 묶음입니다. 정수비 `ratio_in_member_order`의 순서는 해당 묶음의 `members`에 대응하며, `within_unit_fraction`은 그 묶음 안에서만 계산한 정확한 분수입니다. 오령산의 도량형 환산 묶음은 아래 명시된 검토 규칙을 적용한 수록형별 중량을 분모로 사용합니다.

기본 지원 범위는 확인된 1–99의 한자 정수와 兩·升·枚 표기입니다. 오령산 두 수록형은 《경방예석》의 직접 대조에 한정한 `metrology` 규칙으로 十八銖·一兩六銖·半兩 및 一兩一分·三分·二分을 銖로 정규화합니다. `profile.metrology_evidence`에 해석 층위·환산 관계·주석 출전·위치·해시가 포함되며 `original_amount`는 원문을 유지합니다. 이 경우 항목 상태는 `verified-source-qualified-metrology-ratios`, 묶음 상태는 `source-qualified-normalized-unit-ratio`, 분모는 해당 수록형의 검토된 도량형 기준입니다. 규칙은 오령산 두 ID에만 허용하며 원문과 주석 어느 쪽이 바뀌어도 재검증합니다. 중량·부피·개수는 별도로 유지하고, 단위에 재료가 하나뿐이면 수량만 제공합니다. 조제용 물·복용량·현대 g 환산·군약·효능은 계산 대상에 포함하지 않습니다. 미검토 수록형은 `source-unit-profile-not-curated`를 반환하며 원문 약량 조회는 기존 `compare`로 이어집니다. 근거 변경·서로 다른 수록형의 약량 혼합·부분 누락·중복·불명확한 단위는 계산을 중단합니다. 검증: `python -m unittest discover -s tools -p 'test_dose_ratios.py'`.

## 변경과 복구

현재 문서에 내용을 통합하고 기존 URL·앵커·내부 링크·학술 출처를 유지합니다. 원문·처방 이본·원본 데이터는 이름이 같다는 이유로 병합하지 않습니다. 과거 APPLY/INSTALL 스크립트를 실행하면 오래된 내용으로 덮어쓸 수 있으므로 현재 편집·배포 절차를 우선합니다.

새 백업 복제본을 커밋하는 대신 Git 브랜치·커밋·PR을 사용합니다. 정리 전 파일은 [2026-10-29 정리 기록](reports/repository-cleanup-2026-10-29/README.md)의 기준 커밋과 파일별 blob SHA로 추적할 수 있습니다. 보안 검사는 스테이징 후 커밋·푸시 전에 반드시 다시 실행합니다.
