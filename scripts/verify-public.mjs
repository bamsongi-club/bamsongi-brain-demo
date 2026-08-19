#!/usr/bin/env node
// fail-closed 공개 검증기. 규칙을 만족하는 것이 확인되지 않으면 실패한다.
// 검사 대상은 저장소의 모든 텍스트 파일이며, 패턴 정의 파일과 sentinel 테스트만 제외한다.

import fs from 'node:fs';
import path from 'node:path';

import {
  DECISION_STATES,
  DELIVERY_STATES,
  DOC_KINDS,
  VALIDATION_PATH,
  INDEX_PATH,
  MANIFEST_PATH,
  PUBLICATION_STATES,
  REPO_ROOT,
  REVIEW_STATES,
  absolute,
  isMainModule,
  loadContentDocuments,
  manifestEntryMismatches,
  readManifest,
  readUtf8,
  sha256,
  toPosix,
} from './lib/documents.mjs';
import { EXCLUDED_FROM_SCAN, scanRepositoryLinks, scanText } from './lib/boundary.mjs';
import { renderIndex } from './build-public-index.mjs';
import { checkSourceUrl } from './lib/source-policy.mjs';

const ALLOWED_EXTENSIONS = new Set(['.md', '.mjs', '.json', '.yml']);
const ALLOWED_EXTENSIONLESS = new Set(['.gitignore', '.gitattributes', 'LICENSE']);
const SKIPPED_DIRECTORIES = new Set(['.git', 'node_modules']);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const COMMIT_PATTERN = /^[0-9a-f]{40}$/;

function listRepositoryEntries() {
  const entries = [];
  const stack = [REPO_ROOT];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const child = path.join(current, entry.name);
      const relative = toPosix(path.relative(REPO_ROOT, child));
      if (entry.isSymbolicLink()) {
        entries.push({ relative, kind: 'symlink' });
        continue;
      }
      if (entry.isDirectory()) {
        if (!SKIPPED_DIRECTORIES.has(entry.name)) stack.push(child);
        continue;
      }
      if (entry.isFile()) {
        entries.push({ relative, kind: 'file' });
        continue;
      }
      entries.push({ relative, kind: 'other' });
    }
  }
  return entries.sort((left, right) => left.relative.localeCompare(right.relative, 'en'));
}

function verifyDocumentFrontMatter(document, errors) {
  const frontMatter = document.frontMatter;
  const at = document.path;
  const required = ['id', 'title', 'doc_kind', 'synthetic', 'visibility', 'status', 'review_state'];
  for (const field of required) {
    if (frontMatter[field] === undefined || frontMatter[field] === '') {
      errors.push(`${at}: 필수 frontmatter 누락 -> ${field}`);
    }
  }

  if (!DOC_KINDS.includes(frontMatter.doc_kind)) {
    errors.push(`${at}: 허용하지 않는 doc_kind -> ${frontMatter.doc_kind}`);
  }
  if (typeof frontMatter.synthetic !== 'boolean') {
    errors.push(`${at}: synthetic은 true 또는 false여야 한다`);
  }
  if (!REVIEW_STATES.includes(frontMatter.review_state)) {
    errors.push(`${at}: 허용하지 않는 review_state -> ${frontMatter.review_state}`);
  }
  if (frontMatter.doc_kind === 'navigation') {
    if (frontMatter.synthetic !== false) {
      errors.push(`${at}: navigation 문서는 synthetic: false여야 한다`);
    }
    if (frontMatter.review_state !== 'not-applicable') {
      errors.push(`${at}: navigation 문서의 review_state는 not-applicable이어야 한다`);
    }
  } else if (frontMatter.doc_kind === 'case-study') {
    if (frontMatter.synthetic !== false) {
      errors.push(`${at}: case-study는 synthetic: false여야 한다`);
    }
    if (!['human-approved', 'draft-for-human-review'].includes(frontMatter.review_state)) {
      errors.push(`${at}: case-study에 허용하지 않는 review_state -> ${frontMatter.review_state}`);
    }
  }
  if (!PUBLICATION_STATES.includes(document.publicationState)) {
    errors.push(`${at}: 허용하지 않는 게시 상태 -> ${document.publicationState}`);
  }

  if (frontMatter.doc_kind !== 'navigation') {
    if (!DECISION_STATES.includes(frontMatter.decision_state)) {
      errors.push(`${at}: 허용하지 않는 decision_state -> ${frontMatter.decision_state}`);
    }
    if (!DELIVERY_STATES.includes(frontMatter.delivery_state)) {
      errors.push(`${at}: 허용하지 않는 delivery_state -> ${frontMatter.delivery_state}`);
    }
    if (document.topics.length === 0) {
      errors.push(`${at}: topics가 비어 있다`);
    }
  }

  if (frontMatter.approved_at !== undefined && frontMatter.approved_at !== ''
    && !DATE_PATTERN.test(frontMatter.approved_at)) {
    errors.push(`${at}: approved_at 형식이 YYYY-MM-DD가 아니다 -> ${frontMatter.approved_at}`);
  }
  if (frontMatter.verified_at !== undefined && frontMatter.verified_at !== ''
    && !DATE_PATTERN.test(frontMatter.verified_at)) {
    errors.push(`${at}: verified_at 형식이 YYYY-MM-DD가 아니다 -> ${frontMatter.verified_at}`);
  }

  const reference = frontMatter.verified_ref ?? '';
  if (frontMatter.doc_kind === 'case-study' && !COMMIT_PATTERN.test(reference)) {
    errors.push(`${at}: 실제 근거 사례의 verified_ref는 40자리 commit SHA여야 한다 -> ${reference || '없음'}`);
  }
  if (frontMatter.synthetic === true && reference !== '' && !reference.startsWith('synthetic-')) {
    errors.push(`${at}: 합성 문서의 verified_ref는 'synthetic-'으로 시작해야 한다 -> ${reference}`);
  }

  for (const url of document.publicSources) {
    const failure = checkSourceUrl(url, { synthetic: frontMatter.synthetic === true });
    if (failure !== null) errors.push(`${at}: ${failure}`);
  }

  if (document.publicationState !== 'published' && (frontMatter.approved_at ?? '') !== '') {
    errors.push(`${at}: 게시되지 않은 문서에 approved_at이 있다`);
  }

  if (document.publicationState === 'published') {
    const expectedReviewState = frontMatter.synthetic === true
      ? 'synthetic-fixture-approved'
      : 'human-approved';
    if (frontMatter.visibility !== 'public') errors.push(`${at}: 게시 문서의 visibility가 public이 아니다`);
    if (frontMatter.status !== 'reviewed') errors.push(`${at}: 게시 문서의 status가 reviewed가 아니다`);
    if (frontMatter.review_state !== expectedReviewState) {
      errors.push(`${at}: 게시 문서의 review_state가 ${expectedReviewState}가 아니다`);
    }
    if (!DATE_PATTERN.test(frontMatter.approved_at ?? '')) errors.push(`${at}: 게시 문서에 approved_at이 없다`);
    if ((frontMatter.authored_by ?? '') === '') errors.push(`${at}: 게시 문서에 작성자가 없다`);
    if (document.reviewers.length === 0) errors.push(`${at}: 게시 문서에 reviewed_by가 없다`);
    if (document.reviewers.includes(frontMatter.authored_by)) {
      errors.push(`${at}: 작성자와 검수자가 같다`);
    }
    if (document.publicSources.length === 0) errors.push(`${at}: 게시 문서에 public_sources가 없다`);
  }
}

const RELATIVE_LINK_PATTERN = /\[[^\]]*\]\((?![A-Za-z][A-Za-z0-9+.-]*:|#|\/)([^)#\s]+)(?:#[^)]*)?\)/g;

// 안내 문서는 근거가 아니라 목차다. 게시 문서가 자기 목록으로 돌아가는 링크는 허용하고,
// 근거로 읽힐 수 있는 초안과 검수 대기 문서는 계속 막는다.
const LINKABLE_FROM_PUBLISHED = Object.freeze(['published', 'navigation']);

export function verifyRelationReferences(documents, errors) {
  const byPath = new Map(documents.map((document) => [document.path, document]));

  for (const document of documents) {
    if (document.publicationState !== 'published') continue;
    const directory = path.posix.dirname(document.path);
    for (const match of document.text.matchAll(RELATIVE_LINK_PATTERN)) {
      const target = path.posix.normalize(path.posix.join(directory, match[1]));
      const linked = byPath.get(target);
      if (linked !== undefined && !LINKABLE_FROM_PUBLISHED.includes(linked.publicationState)) {
        errors.push(`${document.path}: 게시 문서가 게시되지 않은 문서를 링크한다 -> ${target}`);
      }
    }
  }

  for (const document of documents) {
    if (document.publicationState !== 'published') continue;
    for (const key of ['related', 'supersedes', 'superseded_by']) {
      const values = document.frontMatter[key];
      if (!Array.isArray(values)) continue;
      for (const value of values) {
        const target = byPath.get(value);
        if (target === undefined) {
          errors.push(`${document.path}: ${key}가 가리키는 문서가 없다 -> ${value}`);
          continue;
        }
        if (target.publicationState !== 'published') {
          errors.push(`${document.path}: 게시 문서가 게시되지 않은 문서를 ${key}로 참조한다 -> ${value}`);
        }
      }
    }
  }
}

export function verifyPublic({ log = console.log } = {}) {
  const errors = [];
  const entries = listRepositoryEntries();

  for (const entry of entries) {
    if (entry.kind === 'symlink') {
      errors.push(`승인되지 않은 symlink: ${entry.relative}`);
      continue;
    }
    if (entry.kind !== 'file') {
      errors.push(`알 수 없는 파일 유형: ${entry.relative}`);
      continue;
    }
    const base = path.basename(entry.relative);
    const extension = path.extname(base);
    const allowed = extension === ''
      ? ALLOWED_EXTENSIONLESS.has(base)
      : ALLOWED_EXTENSIONS.has(extension);
    if (!allowed) {
      errors.push(`승인되지 않은 파일 형식(binary 가능): ${entry.relative}`);
    }
  }

  const textFiles = entries
    .filter((entry) => entry.kind === 'file')
    .map((entry) => entry.relative)
    .filter((relative) => {
      const extension = path.extname(relative);
      return extension === '' ? true : ALLOWED_EXTENSIONS.has(extension);
    });

  for (const relative of textFiles) {
    const text = readUtf8(relative);
    if (text.includes('\u0000')) {
      errors.push(`NUL 바이트가 포함된 파일: ${relative}`);
      continue;
    }
    if (EXCLUDED_FROM_SCAN.includes(relative)) continue;
    for (const finding of scanText(text)) {
      errors.push(`${relative}: 공개 경계 위반(${finding.rule}) -> ${finding.sample}`);
    }
  }

  for (const relative of textFiles.filter((candidate) => candidate.endsWith('.md'))) {
    const text = readUtf8(relative);
    for (const finding of scanRepositoryLinks(text, {
      sourcePath: relative,
      repositoryRoot: REPO_ROOT,
    })) {
      errors.push(`${relative}: ${finding.rule} -> ${finding.sample}`);
    }
  }

  const documents = loadContentDocuments();
  for (const document of documents) verifyDocumentFrontMatter(document, errors);
  verifyRelationReferences(documents, errors);

  const manifest = readManifest();
  const manifestByPath = new Map(manifest.files.map((entry) => [entry.path, entry]));
  for (const document of documents) {
    const entry = manifestByPath.get(document.path);
    if (entry === undefined) {
      errors.push(`${document.path}: allowlist manifest에 없는 content 파일`);
      continue;
    }
    for (const mismatch of manifestEntryMismatches(entry, document)) {
      errors.push(`${document.path}: manifest ${mismatch}`);
    }
  }

  let rendered = null;
  try {
    rendered = renderIndex();
  } catch (error) {
    errors.push(`공개 인덱스를 다시 만들 수 없다: ${error.message}`);
  }

  if (rendered !== null) {
    if (!fs.existsSync(absolute(INDEX_PATH))) {
      errors.push(`생성 인덱스가 없다: ${INDEX_PATH}`);
    } else if (readUtf8(INDEX_PATH) !== rendered) {
      errors.push(`생성 인덱스가 원본과 불일치한다: ${INDEX_PATH}`);
    }
  }

  if (!fs.existsSync(absolute(VALIDATION_PATH))) {
    errors.push(`검증 기록이 없다: ${VALIDATION_PATH}`);
  } else {
    let evidence = null;
    try {
      evidence = JSON.parse(readUtf8(VALIDATION_PATH));
    } catch (error) {
      errors.push(`${VALIDATION_PATH}: JSON을 읽을 수 없다 -> ${error.message}`);
    }
    if (evidence !== null) {
      for (const field of ['recorded_at', 'commands', 'public_index_sha256', 'published_documents']) {
        if (evidence[field] === undefined) errors.push(`${VALIDATION_PATH}: 필수 항목 누락 -> ${field}`);
      }
      if (fs.existsSync(absolute(INDEX_PATH))) {
        const actual = sha256(readUtf8(INDEX_PATH));
        if (evidence.public_index_sha256 !== actual) {
          errors.push(`${VALIDATION_PATH}: 기록된 인덱스 SHA-256이 현재 인덱스와 다르다`);
        }
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(['공개 검증 실패', ...errors.map((error) => ` - ${error}`)].join('\n'));
  }

  const published = documents.filter((document) => document.publicationState === 'published');
  const pending = documents.filter((document) => document.publicationState === 'pending_human_review');

  log('공개 검증 통과');
  log(`검사한 파일: ${textFiles.length}건`);
  log(`allowlist manifest 항목: ${manifest.files.length}건 (${MANIFEST_PATH})`);
  log(`게시 문서: ${published.length}건 · 사람 검수 대기: ${pending.length}건`);
  log(`패턴 스캔 제외 파일: ${EXCLUDED_FROM_SCAN.join(', ')}`);

  return {
    scannedFiles: textFiles.length,
    manifestEntries: manifest.files.length,
    published: published.map((document) => document.path),
    pending: pending.map((document) => document.path),
  };
}

if (isMainModule(import.meta.url)) {
  try {
    verifyPublic();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
