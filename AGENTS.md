# Bamsongi Brain Demo 작업 안내

이 파일은 작업 진입점입니다. 세부 규칙은 아래 정본 문서를 따릅니다.

## 기준 문서

| 작업 | 기준 |
| --- | --- |
| 공개 경계와 허용 링크 | [공개 경계](docs/privacy-boundary.md) |
| 상태와 게시 게이트 | [상태 값](docs/evidence-states.md), [운영 모델](docs/operating-model.md) |
| 검색 계약과 한계 | [평가셋](evals/public-retrieval-cases.json), [한계](docs/limitations.md) |
| 사례 작성 | [사례 안내](cases/README.md) |

## 작업 원칙

- 실제 회의·프롬프트·Private 지식은 익명화본도 넣지 않습니다.
- **지어낸 예제도 넣지 않습니다.** 모든 사례는 공개 GitHub 근거로 확인할 수 있어야 합니다.
  확인할 수 없는 주장은 사례에 쓰지 않고 `남은 확인`에 적습니다.
- 공개 설명 문서는 존댓말로 작성하고, 주장·수치·출처는 공개 근거로 확인합니다.
- 사례의 파일 링크와 `verified_ref`는 공개 저장소의 40자리 commit SHA에 고정합니다. 상태가 바뀐
  이력을 보일 때는 그 시점의 커밋에 각각 고정합니다.
- 사람의 명시적 승인 없이 `human-approved`를 기록하지 않습니다.
- 승인된 사례를 수정하면 재승인 전까지 `draft-for-human-review`로 되돌립니다.
- `indexes/public-index.json`은 직접 수정하지 않고 빌드 스크립트로 생성합니다.
- commit·push·라이선스·공개 설정 변경은 사용자 요청이 있을 때만 수행합니다.

## 변경과 검증

1. 문서와 `EXPORT_MANIFEST.json`의 SHA-256을 함께 갱신합니다.
2. `npm run build`로 공개 인덱스를 다시 만듭니다.
3. `validation/latest-validation.json`을 현재 결과에 맞춥니다.
4. `npm run check`를 통과시킵니다.
