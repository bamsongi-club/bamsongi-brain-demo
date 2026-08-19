---
id: case-albam-mate-room09-bounded-processing
title: ROOM-09 스케줄러와 진행 상태 소유권
doc_kind: case-study
synthetic: false
visibility: public
status: reviewed
review_state: human-approved
authored_by: codex-agent
reviewed_by:
  - vanilalatte03
  - jiho
approved_at: 2026-08-19
project: albam-mate
updated_at: 2026-08-19
decision_state: current
delivery_state: measured
verified_at: 2026-08-18
verified_ref: f2f2fc432b371b2f13f2ea9d7446d349ced73550
topics:
  - 대량-처리
  - 실패-격리
  - 영속-cursor
  - 운영값-측정
entities:
  - albam-mate
  - room
  - shedlock
  - postgresql
search_aliases:
  - ROOM-09 bounded processing
  - 스케줄러 실패 격리 협업
  - candidate limit 100 결정
public_sources:
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/adr/room/0036-bounded-room-state-transition-processing.md
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/adr/platform/0038-multi-instance-session-and-scheduler-coordination.md
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/room-09-bounded-processing-baseline.md
  - https://github.com/bamsongi-club/albam-mate/issues/390
  - https://github.com/bamsongi-club/albam-mate/issues/504
supersedes: []
superseded_by: []
---

# ROOM-09 스케줄러와 진행 상태 소유권

> **검수 상태: `human-approved`.** 탐색 링크가 포함된 현재 본문과 공개 범위를
> `jiho`가 2026-08-19에 다시 승인했다. 공개 인덱스의 답변 근거로 사용할 수 있다.

## 한눈에 보기

- 논의한 것: 누락된 ROOM-09 대량 처리 요구, scheduler·상태 전이·진행 상태의 책임 경계, 작업 소유권과 구현 순서
- 회의 결론: 잠정 분담 · 진행 상황에서 빠진 ROOM-09를 다시 올리고, scheduler 조정과 ROOM 상태 전이·진행 상태 저장의 책임을 나눠 후속 이슈에서 확정하기로 했다
- 현재 정본: 확인됨 · 제한된 후보 선별, ROOM별 transaction, 영속 cursor·turn cutoff, generation/version CAS, ShedLock 조정이 구현됐고 초기 운영값까지 공개 이슈에서 확정됐다
- 다음 행동: 로컬·Testcontainers 측정으로 정한 초기값을 운영 backlog와 실행시간으로 다시 확인하고, 실패 backoff 같은 후속 후보는 별도 조건에서 재검토한다
- 근거 날짜: 2026-08-04, 후속 확인 2026-08-18

## 핵심 기록

| 회의 판정 | 내용 | 현재 공개 정본 확인 |
| --- | --- | --- |
| 누락 확인 | 진행 상황을 맞추는 과정에서 시간 기반 ROOM 자동 전환의 대량 처리 요구가 빠져 있다는 점을 확인했다. | [ROOM-09 이슈](https://github.com/bamsongi-club/albam-mate/issues/390)가 bounded processing과 측정 범위를 공개 계약으로 남겼다. |
| 설계 질문 | scheduler, 다중 인스턴스 실행 조정, ROOM 상태 전이, 진행 상태를 어느 계층이 소유할지 먼저 정해야 한다는 질문이 나왔다. | [ROOM 처리 ADR](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/adr/room/0036-bounded-room-state-transition-processing.md)과 [다중 인스턴스 ADR](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/adr/platform/0038-multi-instance-session-and-scheduler-coordination.md)이 ROOM transaction과 실행 주기 조정을 분리했다. |
| 잠정 분담 | 회의에서는 구현 순서를 잡기 위한 임시 담당 범위를 나눴다. 최종 소유권은 후속 이슈에서 다시 맞추기로 했다. | 회의의 임시 분담과 공개 이슈의 최종 assignment가 달랐으므로 둘을 같은 결정으로 합치지 않았다. 공개본에는 개인 이름을 옮기지 않았다. |
| 현재 구현 | 제한된 ROOM ID를 선별하고 ROOM마다 독립 transaction으로 처리했다. cursor와 turn cutoff는 영속화하고, 잠금 임대가 겹칠 때는 generation/version CAS로 늦은 갱신을 막았다. | 두 ADR과 기준 커밋의 구현 계약이 이 경계를 현재 정본으로 기록한다. |
| 실패 격리 | 한 ROOM의 실패가 이미 성공한 ROOM을 롤백하거나 다른 후보의 처리 기회를 계속 막지 않게 했다. | 성공 여부와 관계없이 cursor를 전진하고 다음 후보를 계속 처리하는 계약이 ROOM ADR에 남아 있다. |
| 후보 측정 | 작은 규모에서는 제한 처리가 느렸지만, 10,000개 due ROOM에서는 실행시간이 48.73~57.28% 줄고 처리량이 95.04~134.10% 늘었다. | [기준선·후보 측정](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/room-09-bounded-processing-baseline.md)은 소형·중형에서의 비용과 대형에서의 역전을 함께 기록했다. |
| 초기값 | candidate limit `100`, 실행당 최대 batch `100`, 실행시간 경고 `180s`, `lockAtMostFor` `10m`, 실행 주기 `15m`과 jitter `3m`을 초기값으로 정했다. | [후속 이슈](https://github.com/bamsongi-club/albam-mate/issues/504)에서 측정 결과를 근거로 값을 확정했다. 운영 실측값으로 표현하지 않았다. |

## Action Items

| 할 일 | 상태 | 공개 근거 |
| --- | --- | --- |
| 누락된 ROOM-09 요구를 공개 이슈와 ADR의 처리 계약으로 구체화한다. | 완료 | 이슈 #390과 ADR 0036에 bounded selector, ROOM별 transaction, 진행 상태 계약이 남아 있다. |
| 다중 인스턴스 scheduler 조정과 ROOM 처리 책임을 분리한다. | 완료 | ADR 0038은 모든 인스턴스 등록과 ShedLock 기반 단일 실행 주기 조정을 기록한다. |
| 기준선·후보 측정으로 초기 운영값을 정한다. | 완료 | 측정 기록과 이슈 #504에 비교 결과와 초기값이 함께 남아 있다. |
| 운영 backlog와 실행시간으로 초기값을 다시 확인한다. | 후속 | 현재 공개 근거는 로컬 단일 인스턴스·Testcontainers 비교까지다. |

## 남은 확인

- [운영] candidate limit `100`과 max batch `100`의 실제 backlog·실행시간 적합성
- [측정] 로컬 단일 인스턴스·Testcontainers 수치와 운영 환경 사이의 차이
- [후속 후보] 실패 backoff와 조건부 DB 직접 갱신의 필요성
- [소유권] 회의의 임시 분담이 아니라 공개 이슈의 최종 assignment를 현재 기준으로 사용할 것

## 공개 검증 기준

- 검증일: 2026-08-18
- 기준 커밋: `f2f2fc432b371b2f13f2ea9d7446d349ced73550`
- 공개 범위: 검수된 회의 판정의 요지만 옮겼으며 회의 원문, 발언자, 발언 시각은 포함하지 않았다.

## 이어서 읽기

- [사례 목록](README.md): 공개 근거로 다시 확인한 회의 정리 네 건
- [상태 값](../docs/evidence-states.md): `decision_state`, `delivery_state`, `review_state`의 정의
- [운영 모델](../docs/operating-model.md): 이 사례가 통과한 게시 게이트
- [데모 홈](../README.md)
