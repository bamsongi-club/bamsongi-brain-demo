---
id: case-albam-mate-waitlist-conditional-transition
title: 두 번 대체된 끝에 검증까지 도달한 대기열 조건부 전이 계약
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
decision_state: current
delivery_state: verified
verified_at: 2026-08-19
verified_ref: f2f2fc432b371b2f13f2ea9d7446d349ced73550
topics:
  - 결정-생애주기
  - 대체-체인
  - 승인과-검증-분리
  - 대기열-동시성
entities:
  - albam-mate
  - adr-0043
  - adr-0046
  - room-waitlist
search_aliases:
  - 대기열 조건부 전이 등록 재시도 계약
  - 승인 뒤 검증됨으로 바뀐 결정
  - 같은 제목 ADR 현재 정본 구분
public_sources:
  - https://github.com/bamsongi-club/albam-mate/blob/aa9ec3f5b94da08006ec1902c1095db82a3e0585/docs/adr/participation/0046-room-waitlist-persistence-conditional-transition-retry.md
  - https://github.com/bamsongi-club/albam-mate/blob/2d45bc6195d4a3bb690f54fd6c70ec4a72cd9868/docs/adr/participation/README.md
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/adr/participation/0043-room-waitlist-persistence-conditional-transition-retry.md
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/adr/participation/0046-room-waitlist-persistence-conditional-transition-retry.md
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/src/postgresTest/java/cloud/bamsongi/albammate/room/RoomWaitlistConcurrencyPostgresTest.java
  - https://github.com/bamsongi-club/albam-mate/pull/434
  - https://github.com/bamsongi-club/albam-mate/pull/630
  - https://github.com/bamsongi-club/albam-mate/pull/632
  - https://github.com/bamsongi-club/albam-mate/issues/355
supersedes:
  - cases/albam-mate-waitlist-atomic-promotion.md
superseded_by: []
---

# 두 번 대체된 끝에 검증까지 도달한 대기열 조건부 전이 계약

> **검수 상태: `human-approved`.** 공개 저장소의 고정 커밋과 현재 본문의 공개 범위를
> `jiho`가 2026-08-19에 승인했다. 공개 인덱스의 답변 근거로 사용할 수 있다.

## 한눈에 보기

- 결정한 것: 단일 최신 저장 계약 위에 복합 식별자, 순번 발급, 조건부 상태 전이, 상태·순번 조회 스냅샷, 대기 등록 재시도 경계를 결정 축마다 나눠 확정한다
- 결정 상태: current · 기준 커밋에서 `승인됨`이고 후속 ADR이 없다
- 전달 상태: verified · 승인 사흘 뒤 색인의 검증 열이 `미검증`에서 `검증됨`으로 바뀌었고 ADR 검증 절이 통과 근거로 명명한 테스트가 기준 커밋에 있다
- 이 사례가 보여주는 것: 승인일과 검증일이 다르다. 채택된 시점에 확인까지 끝난 것이 아니다
- 근거 날짜: 2026-08-03, 2026-08-04, 2026-08-07

## 핵심 기록

### 두 번의 대체가 각각 다른 이유로 일어났다

| 단계 | 대체 이유 | 결정 내용의 번복인가 |
| --- | --- | --- |
| 0037 → 0043 | 구현자가 임의로 고르지 않도록 복합 식별자, 순번 발급, JPA 신규 판정, 재신청 출발 상태, 조회 스냅샷, 재시도 경계를 추가로 확정해야 했다 | 아니다. 기존 결정을 보존하며 계약을 넓혔다 |
| 0043 → 0046 | 0043이 서로 독립적인 결정 질문을 세 대안표에 묶고 각 표에 선택 행을 두 개씩 둬서, 선택이 누적인지 배타인지 구현자가 확정할 수 없었다 | 아니다. 의미를 바꾸지 않고 일곱 결정 축을 각각의 대안표로 분리했다 |

승인된 ADR의 결정 본문은 사후에 수정하지 않는다는 규칙 때문에, 두 경우 모두 원본을 고치는 대신
새 ADR로 대체했다. 그래서 결정 기록이 세 개로 늘었고 그 자체가 이 사례의 검색 위험이 됐다.

### 승인과 검증 사이의 사흘

| 날짜 | 고정 커밋 | 0046 상태 | 색인의 검증 열 |
| --- | --- | --- | --- |
| 2026-08-04 | [`aa9ec3f5`](https://github.com/bamsongi-club/albam-mate/blob/aa9ec3f5b94da08006ec1902c1095db82a3e0585/docs/adr/participation/0046-room-waitlist-persistence-conditional-transition-retry.md) | 승인됨 | 미검증 |
| 2026-08-07 | [`2d45bc61`](https://github.com/bamsongi-club/albam-mate/blob/2d45bc6195d4a3bb690f54fd6c70ec4a72cd9868/docs/adr/participation/README.md) | 승인됨 | 검증됨 |

같은 결정이 이틀은 `승인됨 / 미검증`이었고 그 뒤 `승인됨 / 검증됨`이 됐다. 결정 상태는 그대로인데
전달 상태만 움직였다. 두 축이 독립이라는 것을 같은 문서 하나가 보여준다.

[대체된 앞 결정](albam-mate-waitlist-atomic-promotion.md)은 반대쪽 사례다. 그쪽은 `승인됨`을 거쳐
`대체됨`이 되는 동안 검증 열이 끝까지 `미검증`이었다.

### 검증됨의 근거

ADR 검증 절은 통과 근거로 스키마, 조회·전이, 재시도, PostgreSQL 동시성 테스트를 명명한다. 기준
커밋에서 그중 [대기 등록 동시성 테스트](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/src/postgresTest/java/cloud/bamsongi/albammate/room/RoomWaitlistConcurrencyPostgresTest.java)를
포함한 파일들이 실제로 존재한다. 자동 승격 구현 [PR #434](https://github.com/bamsongi-club/albam-mate/pull/434)는
Build를 통과했고, 후속 동시성 불변식 [PR #630](https://github.com/bamsongi-club/albam-mate/pull/630)과
ABA 경합 수정 [PR #632](https://github.com/bamsongi-club/albam-mate/pull/632)는 PostgreSQL 두 shard를
포함한 CI gate를 통과했다. 이 데모 작업 공간에서 테스트를 다시 실행하지는 않았다.

### 같은 제목이 만드는 검색 위험

0043과 0046은 제목이 같다. 0043은 재신청 조건을 "허용된 종료 상태"로 표현하고, 0046은
`CANCELED`와 `PROMOTED` 두 상태로 좁혔다. 제목이나 주제어만으로 검색하면 대체된 계약을 현재
정본으로 읽을 수 있다.

이 데모가 검색 결과에 문서 경로만 돌려주지 않고 의사결정 상태를 함께 싣는 이유가 여기에 있다.

## Action Items

| 할 일 | 상태 | 공개 근거 |
| --- | --- | --- |
| 대체 관계를 옛 기록과 새 기록 양쪽에 남긴다. | 반영됨 | 세 ADR의 `대체 대상`과 `후속 ADR` 항목이 서로를 가리킨다. |
| 승인과 검증을 색인에서 다른 열로 관리한다. | 반영됨 | 두 커밋 사이에 상태 열은 그대로이고 검증 열만 바뀌었다. |
| 같은 제목의 기록을 검색에서 구분한다. | 후속 | 이 데모는 질의 결과에 의사결정 상태를 함께 싣는 방식으로 다룬다. |

## 남은 확인

- [재실행] 공개 PR의 통과한 CI는 확인했지만 이 데모 작업 공간에서 프로젝트 테스트를 다시 실행하지 않았다
- [Issue] Issue 344와 355의 논의 내용은 이 문서의 근거로 사용하지 않았다
- [전수] 다른 도메인 ADR의 대체 관계까지 전수 확인하지 않았다
- [운영] 통제된 테스트 결과와 운영 트래픽에서의 동작 차이는 확인하지 않았다

## 공개 검증 기준

- 검증일: 2026-08-19
- 기준 커밋: `f2f2fc432b371b2f13f2ea9d7446d349ced73550`
- 확인 방법: 0043과 0046의 본문에서 대체 이유와 재신청 조건 표현을 읽고, participation 색인을 두
  커밋에서 대조했으며, 검증 절이 명명한 테스트 파일의 존재와 PR #434·#630·#632의 통과한 CI를
  확인했다.
- 공개 범위: 공개 ADR·색인·코드에서 확인한 사실만 옮겼으며 회의 원문, 발언자, 발언 시각은
  포함하지 않았다.

## 공개 검수 체크리스트

- [x] 두 커밋의 URL이 열리고 상태·검증 열이 표와 같은지 확인한다.
- [x] 0043과 0046의 제목이 실제로 같은지 확인한다.
- [x] 두 번의 대체 이유가 각 ADR 맥락 절의 서술과 같은지 확인한다.
- [x] 공개 PR의 통과한 CI와 데모 작업 공간에서 재실행하지 않았다는 한계가 구분돼 있는지 확인한다.
- [x] 이 문서의 정확한 바이트와 공개 범위를 사람이 승인한다.

## 이어서 읽기

- [이 결정이 대신한 계약](albam-mate-waitlist-atomic-promotion.md)
- [사례 목록](README.md): 한 결정의 생애주기 전체 표
- [상태 값](../docs/evidence-states.md): `current`와 `verified`의 정의
- [데모 홈](../README.md)
