---
id: case-albam-mate-game-search-index-measurement
title: 게임 검색 인덱스의 측정 선행 게이트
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
  - 측정-선행-게이트
  - 검색-인덱스
  - 부분-개선-기록
  - 재현-계약
entities:
  - albam-mate
  - postgresql
  - pg-trgm
  - k6
search_aliases:
  - GIN 인덱스 측정 게이트
  - 17만 건 검색 성능 개선
  - 인덱스 적용 전후 비교
public_sources:
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/k6/yejin/keyword-search-index-decision-2026-08-11.md
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/src/main/resources/db/vendor-migration/postgresql/V26__add_game_name_trigram_index.sql
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/src/postgresTest/java/cloud/bamsongi/albammate/game/GameNameSearchIndexPostgresTest.java
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/guides/P1_SEARCH_PERFORMANCE.md
supersedes: []
superseded_by: []
---

# 게임 검색 인덱스의 측정 선행 게이트

> **검수 상태: `human-approved`.** 탐색 링크가 포함된 현재 본문과 공개 범위를
> `jiho`가 2026-08-19에 다시 승인했다. 공개 인덱스의 답변 근거로 사용할 수 있다.

## 한눈에 보기

- 논의한 것: `pg_trgm` GIN 인덱스의 동작 이해, 로컬 결과만 있는 변경의 반영 여부, 검증 서버에서의 동일 조건 전후 비교
- 회의 결론: 요구·보류 · 구현 설명과 측정 근거가 부족한 상태에서는 인덱스 반영을 확정하지 않고, 같은 데이터와 시나리오로 OFF/ON을 비교한 뒤 판단하기로 했다
- 현재 정본: 확인됨 · 후속 측정에서 170,000건 기준 검색 단독 p95가 3,034.1ms에서 9.7ms로 줄고 실행 계획이 `Parallel Seq Scan`에서 `Bitmap Index Scan`으로 바뀌어 migration과 회귀 테스트에 반영됐다
- 다음 행동: 현실 혼합 부하에 남은 병목은 인덱스 효과와 분리해 확인하고, 회의 중 임시 수치와 최종 재현 수치를 합치지 않는다
- 근거 날짜: 2026-08-10, 2026-08-11, 2026-08-14

## 핵심 기록

| 회의 판정 | 내용 | 현재 공개 정본 확인 |
| --- | --- | --- |
| 우려 | 구현 설명과 측정 근거가 부족한 상태에서 변경을 먼저 반영하는 것이 맞는지 문제가 제기됐다. | [측정 결정 기록](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/measurements/k6/yejin/keyword-search-index-decision-2026-08-11.md)은 인덱스 OFF/ON 조건과 실행 계획을 함께 남겼다. |
| 요구 | 로컬 결과가 아니라 검증 환경에서 같은 데이터·release·fixture·시나리오·검색어를 유지한 before/after가 필요하다고 정리했다. | 최종 보고서는 170,000건 fixture와 두 상태의 k6 결과·SQL 실행 계획을 같은 문서에 기록했다. |
| 보류 | 회의에서는 캐시와 인덱스 가운데 무엇을 적용할지 결론내리지 않았다. 측정값을 확인하기 전에는 인덱스 채택도 확정하지 않았다. | 현재 반영 상태는 회의 당일의 채택 결정이 아니라 후속 측정과 구현 결과다. |
| 수치 충돌 | 회의 중 공유된 약 15.65MB 수치는 재현 조건을 확인하지 못했다. | 최종 공개 측정의 임시 인덱스 크기는 17MB였다. 두 수치를 하나의 결과로 합치지 않았다. |
| 완료 결과 | 검색 단독 조건에서는 인덱스 효과가 확인됐다. | p95는 3,034.1ms에서 9.7ms, p99는 3,350ms에서 10.8ms로 줄었고 처리율은 8.77 req/s에서 23.65 req/s로 늘었다. 두 상태 모두 HTTP 실패율은 0%였다. |
| 반영 | 측정 뒤 이름 부분 검색 predicate에 한해 GIN 인덱스를 반영했다. | [Flyway migration](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/src/main/resources/db/vendor-migration/postgresql/V26__add_game_name_trigram_index.sql)과 [PostgreSQL 회귀 테스트](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/src/postgresTest/java/cloud/bamsongi/albammate/game/GameNameSearchIndexPostgresTest.java)에 반영돼 있다. |
| 제한 | 이름 검색 개선을 검색 API 전체의 개선으로 확대하지 않았다. | 현실 혼합 전체 p95는 12,477.8ms에서 12,748.7ms로, 키워드 p95는 12,405.2ms에서 11,284.2ms로 측정됐으며 적용 뒤에도 모두 실패 판정이었다. |

## Action Items

| 할 일 | 상태 | 공개 근거 |
| --- | --- | --- |
| 170,000건 fixture에서 인덱스 OFF/ON을 같은 조건으로 비교한다. | 완료 | 2026-08-11 측정 결정 기록에 두 상태의 지표와 실행 계획이 함께 남아 있다. |
| 효과가 확인된 이름 부분 검색 범위만 migration과 테스트에 반영한다. | 완료 | V26 migration과 PostgreSQL 전용 회귀 테스트가 기준 커밋에 존재한다. |
| 현실 혼합 부하의 다른 병목을 인덱스 효과와 분리한다. | 후속 | [검색 성능 가이드](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/guides/P1_SEARCH_PERFORMANCE.md)는 단일 쿼리 개선과 전체 혼합 부하를 구분한다. |

## 남은 확인

- [원자료] 이 데모에서는 공개 보고서의 k6 원자료를 다시 실행하지 않았다
- [혼합 부하] 목록·복합 필터·관계 필터·상세 조회가 섞인 경로의 후속 해결 여부
- [운영] 통제된 AWS 측정과 실제 운영 트래픽·장기 성능 사이의 차이
- [검증] 기준 커밋에서 PostgreSQL 회귀 테스트와 CI가 실제 통과했는지 여부

## 공개 검증 기준

- 검증일: 2026-08-18
- 기준 커밋: `f2f2fc432b371b2f13f2ea9d7446d349ced73550`
- 공개 범위: 검수된 회의 판정의 요지만 옮겼으며 회의 원문, 발언자, 발언 시각은 포함하지 않았다.

## 이어서 읽기

- [사례 목록](README.md): 공개 근거로 다시 확인한 회의 정리 네 건
- [상태 값](../docs/evidence-states.md): `decision_state`, `delivery_state`, `review_state`의 정의
- [운영 모델](../docs/operating-model.md): 이 사례가 통과한 게시 게이트
- [데모 홈](../README.md)
