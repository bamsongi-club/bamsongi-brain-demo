---
id: case-albam-mate-redis-session-connection-storm
title: 부하 테스트 유효성과 Redis 연결 실패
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
  - 반복-측정
  - 장애-원인-분리
  - redis-세션
  - before-after
entities:
  - albam-mate
  - redis
  - spring-session
  - websocket
search_aliases:
  - Redis connection storm 해결
  - 세션 연결 공유 before after
  - 채팅 HTTP 500 제거
public_sources:
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/k6/eungi/chat-delivery-capacity-2026-08-12-repeat.md
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/k6/eungi/chat-delivery-capacity-2026-08-12-after-607.md
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/k6/eungi/chat-delivery-capacity-2026-08-13-after-607-repeat.md
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/src/main/java/cloud/bamsongi/albammate/infra/redis/RedisSessionConfiguration.java
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/src/main/java/cloud/bamsongi/albammate/infra/redis/RedisConnectionRuntimeConfiguration.java
supersedes: []
superseded_by: []
---

# 부하 테스트 유효성과 Redis 연결 실패

> **검수 상태: `human-approved`.** 탐색 링크가 포함된 현재 본문과 공개 범위를
> `jiho`가 2026-08-19에 다시 승인했다. 공개 인덱스의 답변 근거로 사용할 수 있다.

## 한눈에 보기

- 논의한 것: 같은 코드를 반복한 측정과 개선 전후 측정의 차이, 공통 보고서 형식, 세 번 반복된 Redis 연결 실패의 우선순위
- 회의 결론: 합의 · 재실행 목적과 release를 보고서에 분명히 남기고, 반복해서 나타난 Redis 연결 실패를 먼저 수정한 뒤 같은 경로를 다시 측정하기로 했다
- 현재 정본: 확인됨 · 세션 Redis 연결 공유 설정을 반영한 뒤 서로 다른 두 release의 후속 측정에서 HTTP 500과 Redis 연결 예외가 모두 0건으로 확인됐다
- 다음 행동: Redis 수정 효과와 WebSocket 유휴 세션 종료·전달 위반을 분리하고, release 차이가 있는 결과를 완전히 같은 코드의 반복으로 표현하지 않는다
- 근거 날짜: 2026-08-12, 2026-08-13

## 핵심 기록

| 회의 판정 | 내용 | 현재 공개 정본 확인 |
| --- | --- | --- |
| 질문 | 다시 돌린다는 말이 같은 코드를 반복한다는 뜻인지, 개선 뒤 before/after를 비교한다는 뜻인지 먼저 구분해야 한다는 질문이 나왔다. | [수정 전 반복 보고서](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/k6/eungi/chat-delivery-capacity-2026-08-12-repeat.md)는 실행 목적과 campaign·release를 구분해 기록했다. |
| 합의 | 팀 측정 결과를 같은 틀에서 비교할 수 있도록 실행 조건·목적·대체 관계를 보고서에 남기기로 했다. | before와 after 보고서 모두 fixture, release, 실행 목적, 제한을 함께 기록했다. |
| 관찰 | 채팅 경로의 Redis 연결 실패가 세 번 같은 방향으로 재현됐다. | 누적 수신 연결은 99,907 / 120,838 / 125,678건, HTTP 500은 706 / 760 / 700건이었다. 수집된 두 반복의 `RedisConnectionFailureException`은 2,928 / 2,812건이었다. |
| 원인 후보 | 검증 가능한 두 반복의 App CPU 평균은 약 4%여서 CPU 포화보다 Redis 연결 경로를 먼저 확인하기로 했다. | 세션 경로가 native connection을 공유하지 않는 설정이 공개 코드에서 확인됐다. 단일 관찰만으로 확정하지 않고 반복 결과와 설정을 함께 봤다. |
| 구현 | 세션 전용 connection factory를 분리하고 native connection 공유와 자동 재연결을 설정했다. Redis 의존성 실패는 HTTP 503으로 구분했다. | [세션 설정](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/src/main/java/cloud/bamsongi/albammate/infra/redis/RedisSessionConfiguration.java)과 [runtime 설정](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/src/main/java/cloud/bamsongi/albammate/infra/redis/RedisConnectionRuntimeConfiguration.java)에 반영돼 있다. |
| 후속 확인 | 첫 after 측정에서 HTTP 500과 Redis 연결 예외가 0건, 누적 연결이 14,211건으로 확인됐다. 활성 방 8개 구간은 전송 성공률 100%, p95 36ms였다. | [첫 after 보고서](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/k6/eungi/chat-delivery-capacity-2026-08-12-after-607.md)에 before 대비와 한계가 함께 남아 있다. |
| 반복 확인 | 다른 develop release에서도 HTTP 500과 Redis 연결 예외가 0건, 누적 연결이 14,149건으로 확인됐다. | [반복 after 보고서](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/k6/eungi/chat-delivery-capacity-2026-08-13-after-607-repeat.md)는 두 after 사이의 release 차이도 명시했다. |
| 분리 | after에도 남은 WebSocket 유휴 세션 종료와 일부 전달 위반은 Redis 연결 수정의 효과와 합치지 않았다. | 공개 보고서는 Redis 연결 결과와 WebSocket 후속 과제를 별도 판정으로 남겼다. |

## Action Items

| 할 일 | 상태 | 공개 근거 |
| --- | --- | --- |
| 같은 코드 반복과 수정 전후 비교를 실행 목적·release로 구분한다. | 반영됨 | 세 공개 보고서가 campaign, release, 실행 목적과 제한을 각각 기록한다. |
| 반복된 Redis 연결 실패를 수정하고 같은 채팅 경로를 다시 측정한다. | 완료 | 설정 변경과 두 차례 after 측정이 기준 커밋에 남아 있다. |
| WebSocket 유휴 종료와 전달 위반을 Redis 수정 효과에서 분리한다. | 후속 | 두 after 보고서 모두 남은 위반을 별도 후속 범위로 기록했다. |

## 남은 확인

- [비교 조건] 두 after 캠페인의 release가 달라 Redis 경로 외의 모든 코드가 같지는 않았다
- [WebSocket] 유휴 세션 종료와 일부 전달 위반의 후속 해결 여부
- [운영] 통제된 AWS 측정과 운영 트래픽의 장기 안정성·최대 용량 사이의 차이
- [원자료] 이 데모에서는 공개 보고서의 측정 원자료를 다시 실행하지 않았다

## 공개 검증 기준

- 검증일: 2026-08-18
- 기준 커밋: `f2f2fc432b371b2f13f2ea9d7446d349ced73550`
- 공개 범위: 검수된 회의 판정의 요지만 옮겼으며 회의 원문, 발언자, 발언 시각은 포함하지 않았다.

## 이어서 읽기

- [사례 목록](README.md): 공개 근거로 다시 확인한 회의 정리 네 건
- [상태 값](../docs/evidence-states.md): `decision_state`, `delivery_state`, `review_state`의 정의
- [운영 모델](../docs/operating-model.md): 이 사례가 통과한 게시 게이트
- [데모 홈](../README.md)
