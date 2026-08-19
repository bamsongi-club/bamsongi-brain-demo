// 이 파일은 공개 경계 탐지가 실제로 작동하는지 확인한다.
// sentinel 문자열은 정규식을 통과하지만 사람이 읽으면 즉시 가짜임을 알 수 있는 값만 쓴다.
// 실제 토큰 형태처럼 보이는 값을 만들지 않는다.
// 이 파일은 sentinel을 담기 때문에 저장소 전체 패턴 스캔에서 제외된다.

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ALLOWED_GITHUB_REPOSITORIES,
  ALLOWED_URL_HOSTS,
  ALLOWED_URL_PROTOCOLS,
  EXCLUDED_FROM_SCAN,
  FORBIDDEN_PATTERNS,
  PRIVATE_REPOSITORY_NAMES,
  scanRepositoryLinks,
  scanForbiddenPatterns,
  scanText,
  scanUrlHosts,
} from '../scripts/lib/boundary.mjs';
import {
  REPO_ROOT,
  loadContentDocuments,
  readManifest,
  sha256,
} from '../scripts/lib/documents.mjs';
import { buildIndex } from '../scripts/build-public-index.mjs';
import { checkSourceUrl } from '../scripts/lib/source-policy.mjs';
import { verifyPublic } from '../scripts/verify-public.mjs';
import { verifyExportManifest } from '../scripts/verify-export-manifest.mjs';

function encodeRepeated(value, count) {
  let encoded = value;
  for (let index = 0; index < count; index += 1) encoded = encodeURIComponent(encoded);
  return encoded;
}

const SENTINELS = [
  ['Windows 절대 경로', 'C:\\Users\\EXAMPLE-SENTINEL\\notes.md'],
  ['Windows 드라이브 슬래시 경로', 'D:/Projects/EXAMPLE-SENTINEL/notes.md'],
  ['Windows UNC 경로', '\\\\EXAMPLE-SERVER\\EXAMPLE-SHARE\\notes.md'],
  ['Windows UNC 슬래시 경로', '//EXAMPLE-SERVER/EXAMPLE-SHARE/notes.md'],
  ['Unix 홈·시스템 절대 경로', '경로는 /home/example-sentinel/notes.md 였다'],
  ['Private 지식 경로', 'knowledge/private/EXAMPLE-SENTINEL.md'],
  ['회의 원문 경로', 'sources/meetings/2026/01/EXAMPLE-SENTINEL.md'],
  ['회의 정제본 경로', 'meeting-digests/EXAMPLE-SENTINEL.md'],
  ['프롬프트 원문 경로', ' prompts/example-sentinel/2026-01-01.md'],
  ['미분류 입력 경로', ' inbox/EXAMPLE-SENTINEL.md'],
  ['Private 탐색 인덱스 경로', 'indexes/private/catalog.jsonl'],
  ['이메일 주소', 'sentinel-person@example.invalid'],
  ['공인 IPv4 주소', '203.0.113.7'],
  ['AWS 계정 ARN', 'arn:aws:iam::EXAMPLE-SENTINEL:role/none'],
  ['AWS 계정 ID 선언', 'aws_account_id: EXAMPLE-SENTINEL'],
  ['ECR 레지스트리 호스트', '000000000001.dkr.ecr.example-sentinel'],
  ['AWS 액세스 키 형태', 'ASIAEXAMPLESENTINEL0'],
  ['GitHub 토큰 형태', 'ghp_EXAMPLE_SENTINEL_NOT_A_REAL_TOKEN'],
  ['OpenAI 키 형태', 'sk-EXAMPLE-SENTINEL-NOT-A-REAL-KEY'],
  ['비밀 값 선언', 'password = EXAMPLE-SENTINEL-NOT-A-REAL-VALUE'],
  ['쿠키 헤더', 'Set-Cookie: EXAMPLE-SENTINEL=not-a-real-session'],
  ['인증 헤더', 'Authorization: Bearer EXAMPLE-SENTINEL-NOT-A-REAL-TOKEN'],
  ['private key 블록', '-----BEGIN EXAMPLE SENTINEL PRIVATE KEY-----'],
  ['Slack webhook URL', 'https://hooks.slack.com/services/EXAMPLE/SENTINEL'],
  ['Discord webhook URL', 'https://discord.com/api/webhooks/EXAMPLE/SENTINEL'],
  ['데이터베이스 연결 URL', 'postgresql://example-sentinel/none'],
  ['Markdown reference 링크 정의', '[EXAMPLE-REF]: docs/example.md'],
  ['Raw HTML 태그', '<a href="docs/example.md">example</a>'],
  ['허용하지 않는 Markdown 링크 scheme', '[example](javascript:EXAMPLE-SENTINEL)'],
];

test('열거된 공개 경계 범주가 sentinel 입력에서 모두 탐지된다', () => {
  for (const [rule, sentinel] of SENTINELS) {
    const findings = scanForbiddenPatterns(sentinel);
    assert.ok(
      findings.some((finding) => finding.rule === rule),
      `${rule} 규칙이 sentinel을 탐지하지 못했다: ${sentinel} -> ${JSON.stringify(findings)}`,
    );
  }
});

test('sentinel 목록이 탐지 규칙 전체를 덮는다', () => {
  const covered = [...new Set(SENTINELS.map(([rule]) => rule))]
    .sort((left, right) => left.localeCompare(right, 'en'));
  const defined = FORBIDDEN_PATTERNS.map(([rule]) => rule)
    .sort((left, right) => left.localeCompare(right, 'en'));
  assert.deepEqual(covered, defined);
});

test('AWS 장기·임시 액세스 키 prefix를 모두 탐지한다', () => {
  for (const sentinel of ['AKIAEXAMPLESENTINEL0', 'ASIAEXAMPLESENTINEL0']) {
    assert.ok(scanForbiddenPatterns(sentinel)
      .some((finding) => finding.rule === 'AWS 액세스 키 형태'));
  }
});

test('정상 본문에는 아무 규칙도 걸리지 않는다', () => {
  const clean = [
    '이 데모는 공개 인덱스만 검색한다.',
    '공개 출처: https://github.com/bamsongi-club/albam-mate/blob/097e1f73c569bb4c1ec12d0ca4bf673bf7595bd7/docs/adr/README.md',
    '합성 출처: https://example.com/example-org/example-service/blob/synthetic-commit-a1b2c3d/docs/review-policy.md',
    'Node.js 20 이상에서 실행된다.',
  ].join('\n');
  assert.deepEqual(scanText(clean), []);
});

test('allowlist 밖 호스트는 차단된다', () => {
  const findings = scanUrlHosts('참고: https://internal-wiki.example.invalid/page');
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, 'allowlist 밖 URL 호스트');
  assert.deepEqual(ALLOWED_URL_HOSTS, ['github.com', 'example.com', 'nodejs.org']);
});

test('URL scheme 대소문자와 GitHub 저장소 allowlist를 검사한다', () => {
  assert.equal(scanUrlHosts('HTTPS://internal-wiki.example.invalid/page')[0]?.rule,
    'allowlist 밖 URL 호스트');
  assert.deepEqual(scanUrlHosts('HTTPS://github.com/bamsongi-club/albam-mate'), []);
  assert.equal(
    scanUrlHosts('https://github.com/example-private/example-secret/blob/main/notes.md')[0]?.rule,
    'allowlist 밖 GitHub 저장소',
  );
  assert.deepEqual(ALLOWED_GITHUB_REPOSITORIES, ['bamsongi-club/albam-mate']);
  assert.deepEqual(ALLOWED_URL_PROTOCOLS, ['https:']);
  for (const url of ['ftp://example.com/archive', 'http://example.com/archive']) {
    assert.equal(scanUrlHosts(url)[0]?.rule, '허용하지 않는 URL 프로토콜');
  }
  for (const url of [
    'https://example.com/redirect?next=http://internal.example.invalid/private',
    'https://example.com/redirect?next=http%3A%2F%2Finternal.example.invalid%2Fprivate',
    'https://example.com/redirect?next=http%253A%252F%252Finternal.example.invalid%252Fprivate',
    `https://example.com/redirect?next=${encodeRepeated('http://internal.example.invalid/private', 5)}`,
  ]) {
    assert.equal(scanUrlHosts(url)[0]?.rule, 'URL query·fragment 내 중첩 절대 URL');
  }
  assert.deepEqual(scanUrlHosts('https://example.com/docs?tab=public'), []);
});

test('저장소 밖 상대 링크를 대상 존재 여부와 무관하게 차단한다', () => {
  for (const markdown of [
    '[외부](../outside-repository/INDEX.md)',
    '[외부](<../outside-repository/INDEX.md>)',
    '[외부](\n../outside-repository/INDEX.md)',
    '[루트](/outside-repository/INDEX.md)',
  ]) {
    const outside = scanRepositoryLinks(markdown, {
      sourcePath: 'README.md',
      repositoryRoot: REPO_ROOT,
    });
    assert.equal(outside[0]?.rule, '저장소 밖 상대 링크', markdown);
  }

  const inside = scanRepositoryLinks('[내부](docs/privacy-boundary.md)', {
    sourcePath: 'README.md',
    repositoryRoot: REPO_ROOT,
  });
  assert.deepEqual(inside, []);
});

test('GitHub blob 출처는 정규화 뒤에도 commit SHA에 고정돼야 한다', () => {
  const commit = '097e1f73c569bb4c1ec12d0ca4bf673bf7595bd7';
  const valid = `https://github.com/bamsongi-club/albam-mate/blob/${commit}/README.md`;
  assert.equal(checkSourceUrl(valid, { synthetic: false }), null);

  for (const suffix of [
    '../../main/README.md',
    '%2e%2e/%2e%2e/main/README.md',
    `${encodeRepeated('../..', 4)}/main/README.md`,
  ]) {
    const failure = checkSourceUrl(
      `https://github.com/bamsongi-club/albam-mate/blob/${commit}/${suffix}`,
      { synthetic: false },
    );
    assert.match(failure, /URL 경계 위반\(URL 경로 순회\)/);
  }
});

test('인덱스 빌드도 모든 지원 경계 문법을 먼저 검사한다', () => {
  const documents = loadContentDocuments();
  const target = documents.find((document) => document.publicationState === 'published');
  assert.ok(target !== undefined);
  const attacks = [
    ['ASIAEXAMPLESENTINEL0', /AWS 액세스 키 형태/],
    ['[EXAMPLE-REF]: ..\/outside-repository\/INDEX.md', /Markdown reference 링크 정의/],
    ['[foo\\]bar]: ..\/outside-repository\/INDEX.md', /Markdown reference 링크 정의/],
    ['<a href="..\/outside-repository\/INDEX.md">outside<\/a>', /Raw HTML 태그/],
    ['<img srcset="..\/outside-repository\/private.png 1x">', /Raw HTML 태그/],
    ['<form action="..\/outside-repository\/submit">', /Raw HTML 태그/],
    ['[internal](ftp:\/\/example.com\/archive)', /허용하지 않는 URL 프로토콜/],
    [
      'https:\/\/example.com\/redirect?next=http%3A%2F%2Finternal.example.invalid%2Fprivate',
      /URL query·fragment 내 중첩 절대 URL/,
    ],
    [
      'https:\/\/github.com\/bamsongi-club\/albam-mate\/blob\/097e1f73c569bb4c1ec12d0ca4bf673bf7595bd7\/..\/..\/main\/README.md',
      /URL 경로 순회/,
    ],
    [
      `https://example.com/redirect?next=${encodeRepeated('http://internal.example.invalid/private', 5)}`,
      /URL query·fragment 내 중첩 절대 URL/,
    ],
    [
      `https://github.com/bamsongi-club/albam-mate/blob/097e1f73c569bb4c1ec12d0ca4bf673bf7595bd7/${encodeRepeated('../..', 4)}/main/README.md`,
      /URL 경로 순회/,
    ],
  ];

  for (const [attack, expected] of attacks) {
    const text = `${target.text}\n${attack}`;
    const tampered = { ...target, text, sha256: sha256(text) };
    const tamperedDocuments = documents.map((document) => (
      document.path === target.path ? tampered : document
    ));
    const manifest = structuredClone(readManifest());
    manifest.files.find((entry) => entry.path === target.path).sha256 = tampered.sha256;

    assert.throws(
      () => buildIndex({ documents: tamperedDocuments, manifest }),
      expected,
      `빌드가 공개 경계 입력을 거절하지 않았다: ${attack}`,
    );
    assert.throws(
      () => verifyExportManifest({
        documents: tamperedDocuments,
        manifest,
        log: () => {},
      }),
      expected,
      `manifest 검증이 공개 경계 입력을 거절하지 않았다: ${attack}`,
    );
  }

  const actualDocument = documents.find((document) => document.frontMatter.synthetic === false
    && document.frontMatter.doc_kind === 'case-study');
  assert.ok(actualDocument !== undefined);
  const branchSource = 'https://github.com/bamsongi-club/albam-mate/blob/main/README.md';
  const sourceTampered = {
    ...actualDocument,
    frontMatter: { ...actualDocument.frontMatter, public_sources: [branchSource] },
    publicSources: [branchSource],
  };
  const sourceDocuments = documents.map((document) => (
    document.path === actualDocument.path ? sourceTampered : document
  ));
  const sourceManifest = structuredClone(readManifest());
  sourceManifest.files.find((entry) => entry.path === actualDocument.path).public_sources = [branchSource];
  assert.throws(
    () => buildIndex({ documents: sourceDocuments, manifest: sourceManifest }),
    /blob URL은 40자리 commit SHA에 고정/,
  );
  assert.throws(
    () => verifyExportManifest({
      documents: sourceDocuments,
      manifest: sourceManifest,
      log: () => {},
    }),
    /blob URL은 40자리 commit SHA에 고정/,
  );
});

test('Private 저장소 이름 규칙은 설정으로 주입된다', () => {
  assert.deepEqual(PRIVATE_REPOSITORY_NAMES, []);
  const findings = scanForbiddenPatterns('경로: example-private-brain/notes.md', {
    privateRepositoryNames: ['example-private-brain'],
  });
  assert.ok(findings.some((finding) => finding.rule === 'Private 저장소 이름'));
});

test('스캔 제외 목록은 두 파일로 고정된다', () => {
  assert.deepEqual(EXCLUDED_FROM_SCAN, [
    'scripts/lib/boundary.mjs',
    'tests/public-boundary.test.mjs',
  ]);
});

test('저장소 전체 공개 검증이 통과한다', () => {
  const result = verifyPublic({ log: () => {} });
  assert.ok(result.scannedFiles > 0);
  assert.deepEqual(result.pending, []);
});

test('export manifest 검증이 통과한다', () => {
  const result = verifyExportManifest({ log: () => {} });
  assert.equal(result.entries, 8);
  assert.equal(result.counts.published, 7);
  assert.equal(result.counts.pending_human_review ?? 0, 0);
});
