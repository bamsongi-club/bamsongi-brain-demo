---
id: case-albam-mate-search-corpus-versioning
title: 아직 채택되지 않은 검색 품질 corpus 계약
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
decision_state: proposed
delivery_state: documented
verified_at: 2026-08-19
verified_ref: f2f2fc432b371b2f13f2ea9d7446d349ced73550
topics:
  - 제안된-결정
  - 기각된-대안
  - 보류-항목
  - 검색-품질-corpus
entities:
  - albam-mate
  - adr-0072
  - search-04
search_aliases:
  - 아직 결정되지 않은 검색 corpus 계약
  - 제안됨 상태 ADR 기각 대안
  - 품질 corpus membership 버전 rollback
public_sources:
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/adr/game/0072-search-quality-corpus-membership-and-versioning.md
  - https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/adr/game/README.md
  - https://github.com/bamsongi-club/albam-mate/issues/712
supersedes: []
superseded_by: []
---

# 아직 채택되지 않은 검색 품질 corpus 계약

> **검수 상태: `human-approved`.** 공개 저장소의 고정 커밋과 현재 본문의 공개 범위를
> `jiho`가 2026-08-19에 승인했다. 공개 인덱스의 답변 근거로 사용할 수 있다.

> **이 문서는 현재 정본이 아니다.** 의사결정 상태가 `proposed`이며 기준 커밋에서 결정일은
> `미정`이다. 아래 내용을 현재 채택된 규칙으로 읽으면 안 된다.

## 한눈에 보기

- 제안한 것: 검색 품질 평가용 corpus의 membership 선정 순서, snapshot·corpus·index version 고정, 실패한 index의 fail-closed rollback을 하나의 실행 계약으로 확정한다
- 결정 상태: proposed · 기준 커밋에서 상태 `제안됨`, 결정일 `미정`이다
- 전달 상태: documented · 결정 문서만 있고 구현이나 검증 근거는 없다
- 이 사례가 보여주는 것: 정리된 문서가 있다는 사실이 채택을 뜻하지 않는다. 잘 쓰인 제안일수록 채택된 것처럼 읽히기 쉽다
- 근거 날짜: 2026-08-18

## 핵심 기록

### 색인이 기록한 현재 상태

| 항목 | 기준 커밋의 값 |
| --- | --- |
| 상태 | 제안됨 |
| 결정일 | 미정 |
| 검증 | 미검증 |
| 대체 대상 | 없음 |
| 후속 ADR | 없음 |

본문은 다섯 개가 넘는 결정 절을 단정형으로 서술한다. 그러나 [game 도메인 색인](https://github.com/bamsongi-club/albam-mate/blob/f2f2fc432b371b2f13f2ea9d7446d349ced73550/docs/adr/game/README.md)의
해당 행은 `제안됨 / 미정 / 미검증`이다. 본문의 어조가 아니라 상태 필드가 채택 여부를 정한다.

### 이미 기각된 대안

제안 단계에서도 버려진 선택지가 함께 기록돼 있다.

| 대안 | 판단 | 기각 사유 |
| --- | --- | --- |
| ranking 원자료의 rank 상위 N을 먼저 자르고 catalog mapping을 수행 | 제외 | mapping 누락·중복으로 실제 membership가 줄고 순위가 낮은 유효 게임을 임의로 잃는다 |
| mapping·중복 제거 후 membership만 확정하고 version은 문서로 관리 | 제외 | snapshot과 index cutover가 실행 시점에 달라져 재현·rollback 근거가 약하다 |
| pinned snapshot 검증 후 dedupe·mapping하고 deterministic하게 선택하며 manifest와 checksum을 함께 검증 | 선택 | selection·재현·rollback 경계를 실행 가능한 계약으로 고정한다 |

선택된 대안조차 아직 `제안됨`이다. 대안 비교가 끝났다는 것과 결정이 채택됐다는 것은 다르다.

### 명시적으로 보류한 것

- 전체 약 17만 건을 품질 corpus로 자동 확장하는 것
- 한국어 데이터 부족을 이유로 한 임의 대체
- 특정 embedding model·provider·vector DB와 persistent schema 채택
- 승인된 manifest 없이 quality-ready로 전환하는 것

보류 이유는 현재 mapping과 catalog release가 provisional이고, full-catalog semantic search와 물리
index 구현은 이 membership 계약만으로 정할 수 없다는 것이다. 다시 검토할 조건도 문서에 함께
적혀 있다.

## Action Items

| 할 일 | 상태 | 공개 근거 |
| --- | --- | --- |
| 결정 축마다 대안과 판단을 남긴다. | 반영됨 | 검토한 대안 표가 세 선택지의 장점·비용·판단을 기록한다. |
| 보류 항목과 재검토 조건을 분리해 적는다. | 반영됨 | 보류 및 재검토 절이 지금 하지 않는 것과 조건을 나눈다. |
| 이 계약의 채택 여부를 확정한다. | 미결 | 기준 커밋에서 결정일이 `미정`이다. |

## 남은 확인

- [채택 여부] 기준 커밋 이후 이 ADR이 승인됐는지는 확인하지 않았다
- [Issue] 인용된 Issue 712의 논의 내용은 이 문서의 근거로 사용하지 않았다
- [구현] 제안된 계약의 구현·검증 근거는 존재를 확인하지 않았다
- [연관 ADR] 본문이 참조하는 다른 ADR의 현재 상태는 확인하지 않았다

## 공개 검증 기준

- 검증일: 2026-08-19
- 기준 커밋: `f2f2fc432b371b2f13f2ea9d7446d349ced73550`
- 확인 방법: ADR 머리말의 상태·결정일·대체 관계를 읽고 game 도메인 색인의 해당 행과 대조했으며,
  검토한 대안 표와 보류 및 재검토 절을 원문에서 옮겼다.
- 공개 범위: 공개 ADR과 색인에서 확인한 사실만 옮겼으며 회의 원문, 발언자, 발언 시각은 포함하지
  않았다.

## 공개 검수 체크리스트

- [x] 기준 커밋에서 상태가 `제안됨`, 결정일이 `미정`인지 확인한다.
- [x] 기각 사유와 보류 항목이 원문 표현과 어긋나지 않는지 확인한다.
- [x] 제안 내용이 현재 채택된 규칙처럼 읽히지 않는지 확인한다.
- [x] 이 문서의 정확한 바이트와 공개 범위를 사람이 승인한다.

## 이어서 읽기

- [사례 목록](README.md): 한 결정의 생애주기 전체 표
- [상태 값](../docs/evidence-states.md): `proposed`가 현재 정본이 아닌 이유
- [운영 모델](../docs/operating-model.md): 증거·탐색·정본 계층의 구분
- [데모 홈](../README.md)
