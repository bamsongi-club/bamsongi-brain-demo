---
id: case-albam-mate-waitlist-atomic-promotion
title: 승인됐지만 검증 전에 대체된 대기열 원자적 승격 결정
doc_kind: case-study
synthetic: false
visibility: public
status: reviewed
review_state: human-approved
authored_by: claude-code-agent
reviewed_by:
  - jiho
approved_at: 2026-08-19
project: albam-mate
updated_at: 2026-08-19
decision_state: superseded
delivery_state: documented
verified_at: 2026-08-19
verified_ref: f2f2fc432b371b2f13f2ea9d7446d349ced73550
topics:
  - 결정-생애주기
  - 대체된-결정
  - 승인과-검증-분리
  - 대기열-동시성
entities:
  - albam-mate
  - adr-0037
  - room-waitlist
search_aliases:
  - 승인됐지만 검증 안 된 결정
  - 대체된 대기열 원자적 승격 ADR
public_sources:
  - https://github.com/bamsongi-club/albam-mate/blob/5c75fd8cb94ff9e95cf2654bcadfc44d34acf988/docs/adr/participation/0037-room-waitlist-latest-state-atomic-promotion.md
  - https://github.com/bamsongi-club/albam-mate/blob/c89f60113d23255adc2be6acfe1dbb88cc464fa9/docs/adr/participation/0037-room-waitlist-latest-state-atomic-promotion.md
  - https://github.com/bamsongi-club/albam-mate/blob/85f8426a0e3042ebd01cb4debb6f26a0349c630a/docs/adr/participation/0037-room-waitlist-latest-state-atomic-promotion.md
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/adr/participation/0037-room-waitlist-latest-state-atomic-promotion.md
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/adr/participation/README.md
supersedes: []
superseded_by:
  - cases/albam-mate-waitlist-conditional-transition.md
---

# 승인됐지만 검증 전에 대체된 대기열 원자적 승격 결정

> **검수 상태: `human-approved`.** 공개 저장소의 고정 커밋과 현재 본문의 공개 범위를
> `jiho`가 2026-08-19에 승인했다. 공개 인덱스의 답변 근거로 사용할 수 있다.

> **이 문서는 현재 정본이 아니다.** 의사결정 상태가 `superseded`이며
> [조건부 전이·등록 재시도 계약](albam-mate-waitlist-conditional-transition.md)이 이 결정을 대신한다.

## 한눈에 보기

- 결정한 것: ROOM 대기열을 ROOM·사용자별 단일 최신 상태로 저장하고, 참가 취소와 첫 대기자 자동 승격을 하나의 일관성 경계에서 원자적으로 처리한다
- 결정 상태: superseded · 2026-08-04에 후속 ADR이 대신했다
- 전달 상태: documented · 이 결정은 `검증됨`으로 올라가지 못한 채 대체됐다
- 이 사례가 보여주는 것: 채택과 검증은 독립축이다. 승인된 결정이 반드시 검증까지 가지는 않는다
- 근거 날짜: 2026-07-31, 2026-08-01, 2026-08-04

## 핵심 기록

### 상태가 실제로 이동한 자리

같은 파일을 상태가 바뀐 각 커밋에 고정했다. 아래 표의 각 행은 직접 열어볼 수 있다.

| 날짜 | 고정 커밋 | 결정 상태 | 결정일 | 검증 |
| --- | --- | --- | --- | --- |
| 2026-07-31 | [`5c75fd8c`](https://github.com/bamsongi-club/albam-mate/blob/5c75fd8cb94ff9e95cf2654bcadfc44d34acf988/docs/adr/participation/0037-room-waitlist-latest-state-atomic-promotion.md) | 제안됨 | 미정 | 미검증 |
| 2026-08-01 | [`c89f6011`](https://github.com/bamsongi-club/albam-mate/blob/c89f60113d23255adc2be6acfe1dbb88cc464fa9/docs/adr/participation/0037-room-waitlist-latest-state-atomic-promotion.md) | 승인됨 | 2026-08-01 | 미검증 |
| 2026-08-04 | [`85f8426a`](https://github.com/bamsongi-club/albam-mate/blob/85f8426a0e3042ebd01cb4debb6f26a0349c630a/docs/adr/participation/0037-room-waitlist-latest-state-atomic-promotion.md) | 대체됨 | 2026-08-01 | 미검증 |
| 2026-08-18 | [`f2f2fc43`](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/adr/participation/0037-room-waitlist-latest-state-atomic-promotion.md) | 대체됨 | 2026-08-01 | 미검증 |

결정일은 승인 시점에 `미정`에서 `2026-08-01`로 채워졌고, 대체된 뒤에도 그대로 남았다. 대체가
결정일을 지우지 않는다. 언제 채택됐는지는 이후에도 사실이기 때문이다.

### 검증 열이 끝까지 `미검증`인 이유

이 결정은 승인된 지 사흘 만에 대체됐다. 구현이 끝나 검증 근거가 붙기 전에 후속 결정이 기존
결정을 보존하면서 복합 식별자·순번 발급·조회 스냅샷·재시도처럼 미정이던 구현 계약을 추가로
확정했기 때문이다. 그래서 이 ADR은 `승인됨`을 거쳐 `대체됨`이 되는 동안 한 번도
`검증됨`이 되지 않았다.

이 데모가 `decision_state`와 `delivery_state`를 다른 필드로 두는 이유가 이 한 줄에 있다. 두 축을
한 값으로 합쳤다면 이 결정은 "채택됐다"로 읽히면서 동시에 "확인됐다"로 읽혔을 것이다.

### 대체된 뒤에도 남아 있는 것

| 항목 | 대체 뒤 상태 |
| --- | --- |
| 결정 본문 | 수정하지 않는다. 당시 기록 그대로 둔다 |
| 상태 | `승인됨`에서 `대체됨`으로 갱신한다 |
| 후속 ADR | 자신을 대신한 결정을 가리킨다 |
| 도메인 색인 | 같은 상태를 그대로 옮긴다 |

## Action Items

| 할 일 | 상태 | 공개 근거 |
| --- | --- | --- |
| 대체 시 옛 결정의 본문 대신 상태와 후속 참조만 갱신한다. | 반영됨 | 세 커밋에서 본문 결정 절은 유지되고 머리말만 바뀌었다. |
| 대체된 결정을 색인에서 지우지 않는다. | 반영됨 | participation 색인이 기준 커밋에서도 0037 행을 유지한다. |
| 승인과 검증을 서로 다른 열로 관리한다. | 반영됨 | 색인이 상태와 검증을 별도 열로 둔다. |

## 남은 확인

- [대체 사유] 후속 ADR이 이 결정을 대신한 이유는 [대체한 결정](albam-mate-waitlist-conditional-transition.md)에 적었고, 이 문서에서는 다시 판정하지 않았다
- [구현] 이 ADR 단계의 구현 코드가 어디까지 있었는지는 확인하지 않았다
- [Issue] 인용된 Issue 논의는 이 문서의 근거로 사용하지 않았다

## 공개 검증 기준

- 검증일: 2026-08-19
- 기준 커밋: `f2f2fc432b371b2f13f2ea9d7446d349ced73550`
- 확인 방법: 같은 ADR 파일을 네 커밋에서 각각 열어 상태, 결정일, 대체 관계를 읽고 participation
  색인의 해당 행과 대조했다.
- 공개 범위: 공개 ADR과 색인에서 확인한 사실만 옮겼으며 회의 원문, 발언자, 발언 시각은 포함하지
  않았다.

## 공개 검수 체크리스트

- [x] 네 커밋의 URL이 각각 열리고 표의 상태·결정일·검증 값과 같은지 확인한다.
- [x] 결정 본문이 커밋 사이에 수정되지 않았다는 서술이 맞는지 확인한다.
- [x] `미검증`이 끝까지 유지됐다는 서술이 맞는지 확인한다.
- [x] 이 문서의 정확한 바이트와 공개 범위를 사람이 승인한다.

## 이어서 읽기

- [이 결정을 대신한 계약](albam-mate-waitlist-conditional-transition.md)
- [사례 목록](README.md): 한 결정의 생애주기 전체 표
- [상태 값](../docs/evidence-states.md): `superseded`와 `documented`의 정의
- [데모 홈](../README.md)
