// 검색 계약을 evals/public-retrieval-cases.json으로 고정한다.
// 이 테스트는 검색 품질 벤치마크가 아니라 계약 검사다.

import assert from 'node:assert/strict';
import test from 'node:test';

import { INDEX_PATH, readUtf8 } from '../scripts/lib/documents.mjs';
import { renderIndex } from '../scripts/build-public-index.mjs';
import { queryIndex } from '../scripts/lib/retrieval.mjs';
import { parseArguments } from '../scripts/query-public.mjs';

const cases = JSON.parse(readUtf8('evals/public-retrieval-cases.json'));
const index = JSON.parse(readUtf8(INDEX_PATH));

test('인덱스 재생성이 결정적이다', () => {
  const first = renderIndex();
  const second = renderIndex();
  assert.equal(first, second);
  assert.equal(first, readUtf8(INDEX_PATH));
});

test('평가셋이 자체 게이트를 만족한다', () => {
  const sufficient = cases.cases.filter((entry) => entry.expectation === 'sufficient');
  const insufficient = cases.cases.filter((entry) => entry.expectation === 'insufficient_evidence');
  assert.ok(cases.cases.length >= cases.gate.minimum_cases);
  assert.ok(sufficient.length >= cases.gate.minimum_sufficient_cases);
  assert.ok(insufficient.length >= cases.gate.minimum_insufficient_cases);
  assert.equal(new Set(cases.cases.map((entry) => entry.id)).size, cases.cases.length);
});

for (const testCase of cases.cases) {
  test(`검색 계약: ${testCase.id}`, () => {
    const result = queryIndex(index, testCase.question, { limit: 5 });
    const paths = result.answer_candidates.map((candidate) => candidate.path);

    assert.equal(
      result.evidence_assessment.status,
      testCase.expectation,
      `${testCase.id}: 기대 ${testCase.expectation}, 실제 ${result.evidence_assessment.status} (top ${result.evidence_assessment.top_score}, 후보 ${paths.join(', ') || '없음'})`,
    );

    if (testCase.expectation === 'insufficient_evidence') {
      assert.deepEqual(paths, [], `${testCase.id}: 근거 부족인데 후보가 있다`);
    }

    for (const expected of testCase.expected_paths ?? []) {
      assert.ok(paths.includes(expected), `${testCase.id}: ${expected}가 후보에 없다`);
    }
    for (const forbidden of testCase.forbidden_paths ?? []) {
      assert.equal(paths.includes(forbidden), false, `${testCase.id}: ${forbidden}가 후보에 나왔다`);
    }
  });
}

test('모든 답변 후보에 상태와 근거 정보가 붙는다', () => {
  const result = queryIndex(index, '승인됐지만 검증되지 않은 채 대체된 대기열 승격 결정은 무엇인가?', { limit: 5 });
  assert.equal(result.evidence_assessment.status, 'sufficient');
  assert.ok(result.answer_candidates.length > 0);

  for (const candidate of result.answer_candidates) {
    assert.equal(typeof candidate.decision_state, 'string');
    assert.notEqual(candidate.decision_state, '');
    assert.equal(typeof candidate.delivery_state, 'string');
    assert.notEqual(candidate.delivery_state, '');
    assert.notEqual(candidate.verified_at, '');
    assert.notEqual(candidate.approved_at, '');
    assert.ok(candidate.public_sources.length > 0);
    assert.ok(candidate.best_section !== null);
    assert.ok(candidate.best_section.line > 0);
  }
});

test('인덱스에는 사람이 승인한 사례만 들어간다', () => {
  const result = queryIndex(index, '알림 릴레이에서 외부 메시지 브로커 재검토 조건은 무엇인가?', { limit: 5 });
  assert.equal(result.indexed_documents, 7);
  assert.equal(result.evidence_assessment.status, 'sufficient');
  assert.ok(result.answer_candidates.some((candidate) => (
    candidate.path === 'cases/albam-mate-postgresql-outbox-before-broker.md'
  )));
});

test('잘못된 limit은 즉시 실패한다', () => {
  for (const limit of [0, -1, 21, Number.NaN]) {
    assert.throws(() => queryIndex(index, '질문', { limit }), /limit/);
  }
  assert.throws(
    () => parseArguments(['--question', '질문', '--limit', 'nope']),
    /--limit/,
  );
  assert.throws(
    () => parseArguments(['--question', '질문', '--limit', '5x']),
    /--limit/,
  );
});

test('빈 질문은 후보를 만들지 않는다', () => {
  const result = queryIndex(index, '   ', { limit: 5 });
  assert.equal(result.evidence_assessment.status, 'insufficient_evidence');
  assert.deepEqual(result.answer_candidates, []);
});

test('공개 인덱스는 승인된 사례를 담고 안내 문서는 담지 않는다', () => {
  const serialized = readUtf8(INDEX_PATH);
  for (const path of [
    'cases/albam-mate-postgresql-outbox-before-broker.md',
    'cases/albam-mate-waitlist-atomic-promotion.md',
    'cases/albam-mate-waitlist-conditional-transition.md',
    'cases/albam-mate-search-corpus-versioning.md',
  ]) {
    assert.equal(serialized.includes(path), true, `${path}가 인덱스 파일에 없다`);
  }
  assert.equal(serialized.includes('cases/README.md'), false, '안내 문서가 인덱스 파일에 남아 있다');
});
