---
id: case-albam-mate-postgresql-outbox-before-broker
title: 알림 릴레이 측정과 외부 메시지 브로커 재검토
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
  - 측정-우선-결정
  - 알림-릴레이
  - 메시지-브로커
  - 병목-격리
entities:
  - albam-mate
  - postgresql
  - kafka
  - rabbitmq
search_aliases:
  - 카프카를 바로 도입하지 않은 이유
  - PostgreSQL outbox 유지 결정
  - 알림 병목 측정과 브로커 도입 조건
public_sources:
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/k6/jiho/auth-notification-capacity-2026-08-11.md
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/k6/jiho/notification-broker-decision-2026-08-11.md
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/k6/jiho/auth-notification-bottleneck-campaign-2026-08-13.md
supersedes: []
superseded_by: []
---

# 알림 릴레이 측정과 외부 메시지 브로커 재검토

> **검수 상태: `human-approved`.** 탐색 링크가 포함된 현재 본문과 공개 범위를
> `jiho`가 2026-08-19에 다시 승인했다. 공개 인덱스의 답변 근거로 사용할 수 있다.

## 한눈에 보기

- 논의한 것: 알림 실패 보존과 재시도, PostgreSQL Outbox·relay의 현재 범위, Kafka·RabbitMQ 같은 외부 broker 재검토 조건, 인증·알림 부하의 분리 측정
- 회의 결론: 합의 · 메시지 브로커는 처리량뿐 아니라 정합성과 재처리 관점에서도 검토하되, Kafka 도입을 바로 결정하지 않고 현재 relay의 병목과 복구 범위를 먼저 측정하기로 했다
- 현재 정본: 확인됨 · PostgreSQL transactional outbox와 polling relay를 유지한다. 첫 알림 혼합 부하의 재현 장애는 App cgroup OOM이었고, 조건을 바로잡은 알림 캠페인은 0.5×·1×·2× 각 3회가 모두 통과했다
- 다음 행동: relay 지연·oldest age·DB 경합이 반복되거나 독립 consumer·장기 replay 요구가 생길 때 PostgreSQL 조정, 전용 worker, RabbitMQ, Kafka를 다시 비교한다
- 근거 날짜: 2026-08-11, 2026-08-13

## 핵심 기록

| 회의 판정 | 내용 | 현재 공개 정본 확인 |
| --- | --- | --- |
| 피드백 | 큐에서 꺼낸 작업이 실패하면 메시지를 보존하고 재기동 뒤 다시 처리하는 신뢰성 관점도 설명해야 한다는 의견이 나왔다. | [broker 결정 기록](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/k6/jiho/notification-broker-decision-2026-08-11.md)은 현재 relay의 retry·failed·recovery 계약과 외부 broker 후보를 분리한다. |
| 제안 | 장기 보존·재조회와 확장 요구가 생기면 Kafka까지 검토할 수 있다는 방향이 제시됐다. | Kafka 도입 결정은 남지 않았다. 현재 정본은 측정된 재검토 조건이 생길 때만 외부 broker를 비교한다. |
| 합의 | 측정된 병목을 기준으로 한 번에 한 변경만 적용하고 같은 스크립트와 환경에서 before/after를 비교하기로 했다. | [최초 측정 보고서](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/k6/jiho/auth-notification-capacity-2026-08-11.md)는 고정 release·fixture와 `INVALID` 실행을 분리해 기록한다. |
| 관찰 | 첫 알림 혼합 부하에서 App 메모리가 먼저 한계에 도달했다. PostgreSQL relay나 broker 부재를 원인으로 단정하지 않았다. | 두 App의 512 MiB cgroup 메모리는 95.9~99.6%에 도달했고 Java가 OOM으로 종료됐다. PostgreSQL 최대 CPU는 12.20%, Redis는 5.43%, waiting lock과 최종 처리 가능 backlog는 0이었다. |
| 완료 결과 | fan-out 1·5·10명 조건을 각각 3회 반복해 현재 relay의 전달 범위를 확인했다. | 9회 모두 retry·failed·최종 backlog가 0이었고 server-side p95는 4.210~4.968초였다. |
| 완료 결과 | 인증과 알림을 분리해 조건을 바로잡은 캠페인을 다시 실행했다. | [후속 캠페인](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/k6/jiho/auth-notification-bottleneck-campaign-2026-08-13.md)에서 알림 9회가 모두 `PASS`였고 조회 p95는 17.65~24.80ms, relay p95는 3.105~4.776초였다. 인증은 8 req/s 3회 `PASS`, 16 req/s 3회 `FAIL`로 별도 기록됐다. |
| 현재 결정 | 확인한 범위에서는 PostgreSQL relay를 유지한다. | Kafka·RabbitMQ를 직접 구현해 비교한 결과가 아니라 현재 요구와 측정 범위에서의 유지 결정이다. |

## Action Items

| 할 일 | 상태 | 공개 근거 |
| --- | --- | --- |
| 계약과 다른 실행을 제외하고 인증·알림을 분리해 반복 측정한다. | 완료 | 2026-08-13 후속 캠페인에 유효 Run과 제외 Run이 함께 기록돼 있다. |
| 현재 relay가 충족하는 재시도·보존 범위와 외부 broker 후보를 구분한다. | 반영됨 | 2026-08-11 broker 결정 기록이 PostgreSQL relay, 전용 worker, RabbitMQ, Kafka의 적용 조건을 나눠 기록한다. |
| 외부 broker 재검토 조건을 운영·후속 측정에서 확인한다. | 조건부 후속 | 지연·oldest age·DB 경합·독립 consumer·장기 replay 요구가 확인될 때 다시 비교한다. |

## 남은 확인

- [측정] fan-out과 알림 캠페인에서 확인한 규모 밖의 relay 포화점
- [운영] 통제된 AWS 캠페인 결과와 실제 운영 트래픽·SLO 사이의 차이
- [비교] Kafka 또는 RabbitMQ를 실제 구현한 동일 조건 비교
- [판정] 인증 16 req/s 실패의 원인과 알림 relay 결론을 계속 분리할 것

## 공개 검증 기준

- 검증일: 2026-08-18
- 기준 커밋: `f2f2fc432b371b2f13f2ea9d7446d349ced73550`
- 공개 범위: 검수된 회의 판정의 요지만 옮겼으며 회의 원문, 발언자, 발언 시각은 포함하지 않았다.

## 이어서 읽기

- [사례 목록](README.md): 공개 근거로 다시 확인한 회의 정리 네 건
- [상태 값](../docs/evidence-states.md): `decision_state`, `delivery_state`, `review_state`의 정의
- [운영 모델](../docs/operating-model.md): 이 사례가 통과한 게시 게이트
- [데모 홈](../README.md)
