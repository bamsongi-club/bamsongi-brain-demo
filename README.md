# Bamsongi Brain Demo

**팀 세컨드 브레인의 비공개 데이터를 공개하지 않고, 운영 방식과 실제 결정 사례만 재현한 reference
implementation입니다.**

실제 회의 전사, 실제 프롬프트, 비공개 지식 본문은 이 저장소에 없습니다. 익명화한 사본도 쓰지
않습니다. 대신 **지어낸 예제도 쓰지 않습니다.** 모든 사례는 공개 GitHub 저장소의 파일과 이슈만
근거로 하며, 파일 링크는 40자리 commit SHA에 고정합니다. 비공개 문서에서 나온 판정은 공개 코드로
검증할 수 있는 범위에서 요지만 옮기고, 발언자·원문·시각·문서 경로는 옮기지 않습니다.

## 60초 요약

AI로 회의 기록과 프롬프트를 정제하면 문서는 빠르게 늘지만 다음 세 가지가 섞이기 쉽습니다.

- 논의된 것과 현재 채택된 것
- 문서화된 것과 구현·검증·배포·측정된 것
- AI가 만든 초안과 사람이 승인해 질의 근거로 쓸 수 있는 문서

이 데모는 이 혼동을 네 개의 상태 필드로 나눕니다. `decision_state`는 채택 여부, `delivery_state`는
진행 단계, `review_state`는 검수 성격, `publication_state`는 질의 근거로 쓸 수 있는지에 답합니다.
한 상태가 다른 상태를 대신하지 않습니다. 값의 정확한 뜻은 [상태 값](docs/evidence-states.md)에
있습니다.

공개 입력도 두 단계로 제한합니다.

- `EXPORT_MANIFEST.json`이 빌드 입력을 명시적으로 나열합니다. 나열되지 않은 content 파일은 빌드할
  수 없습니다.
- `scripts/verify-public.mjs`가 비공개 경로 형태, 개인 식별자, 자격 증명, 허용하지 않은 URL·파일,
  깨진 상대 링크와 생성 인덱스 불일치를 검사합니다. 조건을 확인하지 못하면 실패합니다.

자세한 공개 경계는 [공개 경계](docs/privacy-boundary.md)에서 설명합니다.
실제 프롬프트 원문은 없지만, 어떤 입력을 어떤 구조로 보존하고 무엇을 제외하는지는
[프롬프트 원문 기록 프로토콜](docs/prompt-recording-protocol.md)에 값 없는 표본으로 설명합니다.

## 결정 상태와 전달 상태를 왜 나누는가

주장을 설명하는 대신 실제로 일어난 일을 보여줍니다. 아래는 ROOM 대기열 결정 하나가 공개 커밋
위에서 움직인 자리입니다. 각 행은 같은 파일을 다른 커밋에 고정한 것이라 직접 열어볼 수 있습니다.

| ADR 결정일 | 공개 커밋 | 무슨 일이 있었나 | 결정 상태 | 검증 |
| --- | --- | --- | --- | --- |
| 2026-07-31 | `5c75fd8c` | ADR-0037 초안이 올라왔다 | 제안됨 | 미검증 |
| 2026-08-01 | `c89f6011` | ADR-0037이 승인되고 결정일이 채워졌다 | 승인됨 | 미검증 |
| 2026-08-03 | `85f8426a` | ADR-0043이 계약을 넓히며 0037을 대체했다 | 대체됨 | 미검증 |
| 2026-08-04 | `aa9ec3f5` | ADR-0046이 결정 축을 분리하며 0043을 대체했다 | 승인됨 | 미검증 |
| 2026-08-07 | `2d45bc61` | 색인의 검증 열만 바뀌었다 | 승인됨 | 검증됨 |

**0037은 승인됐지만 끝까지 `미검증`인 채로 대체됐고, 0046은 승인 사흘 뒤에야 `검증됨`이
됐습니다.** 채택과 검증을 한 필드로 합쳤다면 이 다섯 행은 전부 "결정됨"으로 뭉개졌을 것입니다.

전체 표와 사례별 문서는 [결정 사례](cases/README.md)에 있습니다.

## 공개 결정 사례

| 묶음 | 사례 | 상태 |
| --- | --- | --- |
| 한 결정의 생애주기 | [원자적 승격 결정](cases/albam-mate-waitlist-atomic-promotion.md) | `superseded` / `documented` |
| | [조건부 전이 계약](cases/albam-mate-waitlist-conditional-transition.md) | `current` / `verified` |
| 아직 결정되지 않은 것 | [검색 품질 corpus 계약](cases/albam-mate-search-corpus-versioning.md) | `proposed` / `documented` |
| 측정으로 확인한 결정 | [알림 릴레이와 브로커 재검토](cases/albam-mate-postgresql-outbox-before-broker.md) | `current` / `measured` |
| | [게임 검색 인덱스 측정 게이트](cases/albam-mate-game-search-index-measurement.md) | `current` / `measured` |
| | [Redis 세션 연결 실패](cases/albam-mate-redis-session-connection-storm.md) | `current` / `measured` |
| | [ROOM-09 스케줄러 소유권](cases/albam-mate-room09-bounded-processing.md) | `current` / `measured` |

마감된 결정만 담지 않습니다. 대체된 결정, 아직 채택되지 않은 제안, 기각한 대안과 보류 항목도
같은 자리에 둡니다.

## 바로 실행하기

Node.js 20 이상만 필요합니다. 데이터베이스, 클라우드 서비스, npm 패키지 설치가 필요하지 않습니다.

~~~sh
npm run check
~~~

이 명령은 공개 인덱스 일치, 공개 경계, export manifest, 게시 상태와 검색 계약 테스트를 한 번에
확인합니다.

## 직접 질의하기

~~~sh
node scripts/query-public.mjs --question "승인된 결정이 검증까지 갔는지 어떻게 구분하는가?"
~~~

결과에는 문서 경로만 나오지 않습니다. 의사결정 상태, 전달 상태, 검증일과 기준, 공개 승인일,
공개 출처가 함께 표시됩니다. 대체된 결정도 결과에서 숨기지 않습니다. 대신 상태를 함께 실어
독자가 현재 정본인지 판단하게 합니다.

근거가 없는 질문에는 답을 만들지 않습니다.

~~~sh
node scripts/query-public.mjs --question "우리 팀의 배포 파이프라인은 어떻게 구성되어 있는가?"
~~~

인덱스를 다시 만들 때는 `npm run build`를 사용합니다.

## 증명하는 것과 증명하지 않는 것

| 증명한다 | 증명하지 않는다 |
| --- | --- |
| 승인되지 않은 초안이 공개 인덱스에 들어가지 않습니다 | 검색 품질: 게시 문서가 7건입니다 |
| 근거가 부족하면 답을 만들지 않습니다 | 생산성·품질 향상: 측정하지 않았습니다 |
| 게시 게이트가 실제로 닫혀 있습니다 | 사람 검수 내용의 충실함 |
| 같은 입력에서 같은 인덱스를 만듭니다 | 공개 경계 탐지의 완전성 |
| 열거한 경계 범주를 sentinel 입력에서 탐지합니다 | 실제 팀의 운영 성과 |

전체 한계와 비목표는 [이 데모가 증명하지 않는 것](docs/limitations.md)에 적었습니다.

## 문서 지도

### 개념부터 읽기

1. [운영 모델](docs/operating-model.md): 증거·탐색·정본 계층과 게시 흐름
2. [프롬프트 원문 기록 프로토콜](docs/prompt-recording-protocol.md): 입력 원문을 보존하는 구조와 수집·제외 경계
3. [상태 값](docs/evidence-states.md): 결정·전달·게시·검수 상태의 뜻
4. [공개 경계](docs/privacy-boundary.md): allowlist와 fail-closed 검증 범위
5. [한계](docs/limitations.md): 이 데모로 주장할 수 없는 것

### 예시로 읽기

- [결정 사례](cases/README.md): 한 결정의 생애주기 표와 사례 7건

### 절차로 읽기

- [에이전트 스킬](skills/README.md): 위 게이트를 산문이 아니라 에이전트가 따르는 절차로 옮긴 것
  - [프로젝트 결정 정합성 대조](skills/reconcile-project-decisions.md): 채택 여부와 진행 단계를 서로 다른 축으로 판정합니다
  - [Private 지식 검수](skills/review-private-knowledge.md): 검수 완료를 공개 승인으로 해석하지 않습니다

### 실행 계약 확인하기

| 경로 | 내용 |
| --- | --- |
| [evals/public-retrieval-cases.json](evals/public-retrieval-cases.json) | 검색 계약 평가셋 |
| [scripts/](scripts) | 인덱스 빌드, 질의, 공개 검증, manifest 검증 |
| [tests/](tests) | 공개 경계, 게시 상태, 검색 계약 테스트 |
| [indexes/public-index.json](indexes/public-index.json) | 생성 파일. 직접 수정하지 않습니다 |
| [validation/latest-validation.json](validation/latest-validation.json) | 마지막 검증 실행 기록 |
| [EXPORT_MANIFEST.json](EXPORT_MANIFEST.json) | 공개 입력 allowlist와 content 해시 |

## 이 저장소에 없는 것

벡터 데이터베이스, RAG, LLM API 의존, 실제 회의 전사, 비공개 저장소 자동 동기화, 자동 공개 승인,
정적 사이트 배포, 생산성 향상 수치와 운영 서비스는 포함하지 않습니다. 실제 프롬프트 원문과 자동
수집 로거도 포함하지 않으며, 공개 저장소에는 값이 제거된 기록 형식과 운영 경계만 설명합니다.

목표는 작고 재현 가능한 공개 데모입니다.

## 라이선스

이 저장소의 코드와 문서는 [MIT License](LICENSE)에 따라 공개합니다.
