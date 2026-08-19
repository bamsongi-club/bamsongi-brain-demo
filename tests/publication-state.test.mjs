// 게시 게이트가 닫혀 있는지 확인한다.
// 게이트 조건 하나를 빼면 published가 되지 않아야 한다.

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DECISION_STATES,
  DELIVERY_STATES,
  derivePublicationState,
  loadContentDocuments,
  readManifest,
} from '../scripts/lib/documents.mjs';
import { buildIndex } from '../scripts/build-public-index.mjs';
import { verifyExportManifest } from '../scripts/verify-export-manifest.mjs';
import { verifyRelationReferences } from '../scripts/verify-public.mjs';

const APPROVED = Object.freeze({
  doc_kind: 'case-study',
  synthetic: false,
  visibility: 'public',
  status: 'reviewed',
  review_state: 'human-approved',
  approved_at: '2026-08-19',
  authored_by: 'claude-code-agent',
  reviewed_by: ['vanilalatte03'],
  public_sources: ['https://github.com/bamsongi-club/albam-mate'],
});

test('게시 조건을 모두 만족하면 published다', () => {
  assert.equal(derivePublicationState({ ...APPROVED }), 'published');
});

test('게이트 조건 하나를 빼면 published가 되지 않는다', () => {
  const breakages = [
    ['visibility가 public이 아님', { visibility: 'internal' }],
    ['status가 reviewed가 아님', { status: 'draft' }],
    ['사람 승인 상태가 아님', { review_state: 'draft-for-human-review' }],
    ['승인 날짜 없음', { approved_at: '' }],
    ['작성자 없음', { authored_by: '' }],
    ['검수자 없음', { reviewed_by: [] }],
    ['자기 검수', { reviewed_by: ['claude-code-agent'] }],
    ['공개 출처 없음', { public_sources: [] }],
    ['근거 문서가 아닌 doc_kind', { doc_kind: 'case-note' }],
  ];

  for (const [label, override] of breakages) {
    const state = derivePublicationState({ ...APPROVED, ...override });
    assert.notEqual(state, 'published', `${label}인데도 published가 됐다`);
  }
});

test('사람 검수 대기는 다른 게시 조건을 모두 채워도 published가 아니다', () => {
  const state = derivePublicationState({
    ...APPROVED,
    status: 'draft',
    review_state: 'draft-for-human-review',
    approved_at: '',
  });
  assert.equal(state, 'pending_human_review');
});

// 이 저장소의 근거는 실제 사례뿐이다. 합성으로 선언하면 다른 조건을 모두 채워도 게시되지 않는다.
test('합성으로 선언된 문서는 어떤 조건에서도 published가 아니다', () => {
  assert.equal(derivePublicationState({ ...APPROVED, synthetic: true }), 'pending_human_review');
});

test('작성자가 검수자 목록에 함께 있으면 자기 검수로 막힌다', () => {
  const state = derivePublicationState({
    ...APPROVED,
    reviewed_by: ['vanilalatte03', 'claude-code-agent'],
  });
  assert.equal(state, 'pending_human_review');
});

test('에이전트가 만든 근거 문서는 사람 검수 대기 상태로 남는다', () => {
  const state = derivePublicationState({
    doc_kind: 'case-study',
    synthetic: false,
    visibility: 'public',
    status: 'draft',
    review_state: 'draft-for-human-review',
    authored_by: 'claude-code-agent',
    reviewed_by: [],
    public_sources: ['https://github.com/bamsongi-club/albam-mate'],
  });
  assert.equal(state, 'pending_human_review');
});

test('안내 문서는 게시 대상이 아니다', () => {
  assert.equal(derivePublicationState({ doc_kind: 'navigation' }), 'navigation');
});

test('manifest 게시 상태를 위조하면 빌드가 실패한다', () => {
  const manifest = structuredClone(readManifest());
  const target = manifest.files.find((entry) => (
    entry.path === 'cases/albam-mate-postgresql-outbox-before-broker.md'
  ));
  assert.ok(target !== undefined);
  target.publication_state = 'pending_human_review';
  assert.throws(() => buildIndex({ manifest }), /manifest 게시 상태/);
});

test('manifest 승인 날짜가 frontmatter와 다르면 검증이 실패한다', () => {
  const manifest = structuredClone(readManifest());
  const target = manifest.files.find((entry) => entry.publication_state === 'published');
  assert.ok(target !== undefined);
  target.approved_at = '2099-12-31';
  assert.throws(
    () => verifyExportManifest({ manifest, log: () => {} }),
    /approved_at이 frontmatter와 다르다/,
  );
});

test('manifest 공개 출처 배열은 길이와 원소가 정확히 같아야 한다', () => {
  const manifest = structuredClone(readManifest());
  const target = manifest.files.find((entry) => entry.public_sources.length >= 2);
  assert.ok(target !== undefined);
  target.public_sources = [target.public_sources.join('|')];
  assert.throws(
    () => verifyExportManifest({ manifest, log: () => {} }),
    /public_sources가 frontmatter와 다르다/,
  );

  const rootsManifest = structuredClone(readManifest());
  rootsManifest.content_roots = ['cases-invalid'];
  assert.throws(
    () => verifyExportManifest({ manifest: rootsManifest, log: () => {} }),
    /content_roots가 스크립트의 CONTENT_ROOTS와 다르다/,
  );
});

test('공개 인덱스에는 published 문서만 들어간다', () => {
  const { payload, documents } = buildIndex();
  const published = documents
    .filter((document) => document.publicationState === 'published')
    .map((document) => document.path)
    .sort((left, right) => left.localeCompare(right, 'en'));

  assert.equal(payload.document_count, published.length);
  assert.deepEqual(payload.documents.map((entry) => entry.path), published);

  for (const entry of payload.documents) {
    assert.equal(entry.approved_at.length, 10);
    assert.ok(entry.reviewed_by.length > 0);
    assert.ok(!entry.reviewed_by.includes(entry.authored_by));
    assert.ok(entry.public_sources.length > 0);
    assert.ok(DECISION_STATES.includes(entry.decision_state));
    assert.ok(DELIVERY_STATES.includes(entry.delivery_state));
  }
});

test('승인된 사례는 인덱스에 있고 안내 문서는 없다', () => {
  const { payload } = buildIndex();
  const indexed = new Set(payload.documents.map((entry) => entry.path));
  for (const path of [
    'cases/albam-mate-postgresql-outbox-before-broker.md',
    'cases/albam-mate-game-search-index-measurement.md',
    'cases/albam-mate-redis-session-connection-storm.md',
    'cases/albam-mate-room09-bounded-processing.md',
    'cases/albam-mate-waitlist-atomic-promotion.md',
    'cases/albam-mate-waitlist-conditional-transition.md',
    'cases/albam-mate-search-corpus-versioning.md',
  ]) {
    assert.equal(indexed.has(path), true, `${path}가 공개 인덱스에 없다`);
  }
  for (const path of [
    'cases/README.md',
  ]) {
    assert.equal(indexed.has(path), false, `${path}가 공개 인덱스에 들어갔다`);
  }
});

test('사람 검수 대기 문서에는 승인 날짜가 없다', () => {
  for (const document of loadContentDocuments()) {
    if (document.frontMatter.review_state !== 'draft-for-human-review') continue;
    assert.equal(document.frontMatter.approved_at ?? '', '');
  }
});

// 게시 문서는 자기 목록(안내 문서)으로 돌아갈 수 있지만,
// 승인되지 않은 문서를 근거처럼 끌어올 수는 없다.
function linkFixture(targetState) {
  return [
    {
      path: 'group/published.md',
      text: '본문 [목록](index.md) 과 [대상](target.md) 링크',
      publicationState: 'published',
      frontMatter: {},
    },
    {
      path: 'group/index.md',
      text: '',
      publicationState: 'navigation',
      frontMatter: {},
    },
    {
      path: 'group/target.md',
      text: '',
      publicationState: targetState,
      frontMatter: {},
    },
  ];
}

test('게시 문서는 안내 문서를 링크할 수 있다', () => {
  const errors = [];
  verifyRelationReferences(linkFixture('navigation'), errors);
  assert.deepEqual(errors, []);
});

for (const blocked of ['pending_human_review']) {
  test(`게시 문서가 ${blocked} 문서를 링크하면 실패한다`, () => {
    const errors = [];
    verifyRelationReferences(linkFixture(blocked), errors);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /게시되지 않은 문서를 링크한다 -> group\/target\.md/);
  });
}

test('게시 문서는 안내 문서를 supersedes로 참조할 수 없다', () => {
  const errors = [];
  verifyRelationReferences([
    {
      path: 'group/published.md',
      text: '',
      publicationState: 'published',
      frontMatter: { supersedes: ['group/index.md'] },
    },
    {
      path: 'group/index.md',
      text: '',
      publicationState: 'navigation',
      frontMatter: {},
    },
  ], errors);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /supersedes로 참조한다/);
});
