#!/usr/bin/env node
// EXPORT_MANIFEST.json이 공개 입력의 유일한 allowlist인지 확인한다.
// manifest에 없는 content 파일, 해시 불일치, 게시 상태 위조, content 경계 위반을 모두 실패로 만든다.

import {
  CONTENT_ROOTS,
  MANIFEST_PATH,
  REPO_ROOT,
  isMainModule,
  listContentFiles,
  loadContentDocuments,
  manifestEntryMismatches,
  readManifest,
} from './lib/documents.mjs';
import { scanRepositoryLinks, scanText } from './lib/boundary.mjs';
import { checkSourceUrl } from './lib/source-policy.mjs';

const REQUIRED_ENTRY_FIELDS = ['path', 'content_type', 'sha256', 'publication_state', 'review_state', 'approved_at', 'public_sources'];
const SHA256_PATTERN = /^[0-9a-f]{64}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_CONTENT_TYPES = new Set(['text/markdown']);

export function verifyExportManifest({
  log = console.log,
  manifest = readManifest(),
  documents = loadContentDocuments(),
} = {}) {
  const errors = [];

  if (manifest.schema_version !== 1) {
    errors.push(`${MANIFEST_PATH}: schema_version이 1이 아니다`);
  }
  if (!Array.isArray(manifest.files)) {
    throw new Error(`${MANIFEST_PATH}: files 배열이 없다`);
  }
  if (!Array.isArray(manifest.content_roots)
    || manifest.content_roots.length !== CONTENT_ROOTS.length
    || manifest.content_roots.some((root, index) => root !== CONTENT_ROOTS[index])) {
    errors.push(`${MANIFEST_PATH}: content_roots가 스크립트의 CONTENT_ROOTS와 다르다`);
  }

  const seen = new Set();
  const documentsByPath = new Map(documents.map((document) => [document.path, document]));
  if (documentsByPath.size !== documents.length) {
    errors.push('content 문서 경로가 중복됐다');
  }
  const paths = manifest.files.map((entry) => entry.path);
  const allPathsAreStrings = paths.every((entryPath) => typeof entryPath === 'string');
  const sorted = allPathsAreStrings
    ? [...paths].sort((left, right) => left.localeCompare(right, 'en'))
    : [];
  if (allPathsAreStrings && paths.some((entryPath, index) => entryPath !== sorted[index])) {
    errors.push(`${MANIFEST_PATH}: files 항목이 경로 순으로 정렬되어 있지 않다`);
  }

  for (const entry of manifest.files) {
    const at = `${MANIFEST_PATH}[${entry.path ?? '?'}]`;

    for (const field of REQUIRED_ENTRY_FIELDS) {
      if (!Object.hasOwn(entry, field)) errors.push(`${at}: 필수 항목 누락 -> ${field}`);
    }
    for (const field of Object.keys(entry)) {
      if (!REQUIRED_ENTRY_FIELDS.includes(field)) {
        errors.push(`${at}: 허용하지 않는 manifest 항목 -> ${field}`);
      }
    }

    if (typeof entry.path !== 'string' || entry.path === '') {
      errors.push(`${at}: path가 비어 있다`);
      continue;
    }
    if (entry.path.includes('..') || entry.path.startsWith('/') || /^[A-Za-z]:/.test(entry.path)) {
      errors.push(`${at}: 상대 공개 경로만 허용한다`);
    }
    if (!CONTENT_ROOTS.some((root) => entry.path.startsWith(`${root}/`))) {
      errors.push(`${at}: content_roots 밖의 경로다`);
    }
    if (seen.has(entry.path)) errors.push(`${at}: 중복 경로`);
    seen.add(entry.path);

    if (!ALLOWED_CONTENT_TYPES.has(entry.content_type)) {
      errors.push(`${at}: 허용하지 않는 콘텐츠 유형 -> ${entry.content_type}`);
    }
    if (!SHA256_PATTERN.test(entry.sha256 ?? '')) {
      errors.push(`${at}: SHA-256 형식이 아니다`);
    }
    if (!Array.isArray(entry.public_sources)) {
      errors.push(`${at}: public_sources는 배열이어야 한다`);
    }

    const document = documentsByPath.get(entry.path);
    if (document === undefined) {
      errors.push(`${at}: 문서를 읽을 수 없다`);
      continue;
    }

    for (const mismatch of manifestEntryMismatches(entry, document)) {
      errors.push(`${at}: ${mismatch}`);
    }
    for (const finding of [
      ...scanText(document.text),
      ...scanRepositoryLinks(document.text, {
        sourcePath: document.path,
        repositoryRoot: REPO_ROOT,
      }),
    ]) {
      errors.push(`${at}: 공개 경계 위반(${finding.rule}) -> ${finding.sample}`);
    }
    for (const source of document.publicSources) {
      const failure = checkSourceUrl(source, {
        synthetic: document.frontMatter.synthetic === true,
      });
      if (failure !== null) errors.push(`${at}: ${failure}`);
    }

    if (entry.publication_state === 'published') {
      if (!DATE_PATTERN.test(entry.approved_at ?? '')) {
        errors.push(`${at}: 게시 항목에 승인 날짜가 없다`);
      }
      if (Array.isArray(entry.public_sources) && entry.public_sources.length === 0) {
        errors.push(`${at}: 게시 항목에 공개 출처가 없다`);
      }
    } else if ((entry.approved_at ?? '') !== '') {
      errors.push(`${at}: 게시되지 않은 항목에 승인 날짜가 있다`);
    }
  }

  for (const contentPath of listContentFiles()) {
    if (!seen.has(contentPath)) {
      errors.push(`${MANIFEST_PATH}: allowlist에 없는 content 파일 -> ${contentPath}`);
    }
  }

  if (errors.length > 0) {
    throw new Error(['export manifest 검증 실패', ...errors.map((error) => ` - ${error}`)].join('\n'));
  }

  const counts = {};
  for (const entry of manifest.files) {
    counts[entry.publication_state] = (counts[entry.publication_state] ?? 0) + 1;
  }

  log('export manifest 검증 통과');
  log(`allowlist 항목: ${manifest.files.length}건`);
  for (const state of Object.keys(counts).sort((left, right) => left.localeCompare(right, 'en'))) {
    log(` - ${state}: ${counts[state]}건`);
  }

  return { entries: manifest.files.length, counts };
}

if (isMainModule(import.meta.url)) {
  try {
    verifyExportManifest();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
