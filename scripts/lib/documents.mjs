import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseFrontMatter } from './frontmatter.mjs';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// content 입력이 존재할 수 있는 경로는 이 목록뿐이다. 여기 밖의 Markdown은 저장소 문서로 취급한다.
export const CONTENT_ROOTS = Object.freeze(['cases']);

export const MANIFEST_PATH = 'EXPORT_MANIFEST.json';
export const INDEX_PATH = 'indexes/public-index.json';
export const VALIDATION_PATH = 'validation/latest-validation.json';

export const PUBLICATION_STATES = Object.freeze([
  'published',
  'pending_human_review',
  'navigation',
]);

export const DECISION_STATES = Object.freeze([
  'proposed',
  'current',
  'conflict',
  'deferred',
  'rejected',
  'superseded',
  'evidence-only',
]);

export const DELIVERY_STATES = Object.freeze([
  'documented',
  'implemented',
  'verified',
  'deployed',
  'measured',
]);

export const DOC_KINDS = Object.freeze(['case-study', 'navigation']);

export const REVIEW_STATES = Object.freeze([
  'human-approved',
  'draft-for-human-review',
  'not-applicable',
]);

export function isMainModule(moduleUrl) {
  const entry = process.argv[1];
  if (entry === undefined) return false;
  return path.resolve(fileURLToPath(moduleUrl)) === path.resolve(entry);
}

export function toPosix(relativePath) {
  return relativePath.split(path.sep).join('/');
}

export function absolute(relativePath) {
  return path.join(REPO_ROOT, ...relativePath.split('/'));
}

export function readUtf8(relativePath) {
  return fs.readFileSync(absolute(relativePath), 'utf8');
}

export function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

export function walkFiles(relativeDirectory) {
  const start = absolute(relativeDirectory);
  if (!fs.existsSync(start)) return [];
  const found = [];
  const stack = [start];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const child = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(child);
      else found.push(toPosix(path.relative(REPO_ROOT, child)));
    }
  }
  return found.sort((left, right) => left.localeCompare(right, 'en'));
}

export function listContentFiles() {
  return CONTENT_ROOTS.flatMap((root) => walkFiles(root))
    .filter((candidate) => candidate.endsWith('.md'))
    .sort((left, right) => left.localeCompare(right, 'en'));
}

function asList(value) {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

export function collectSections(body, bodyStartLine) {
  const lines = body.split('\n');
  const sections = [];
  for (let index = 0; index < lines.length; index += 1) {
    const heading = /^(#{2,3})\s+(.*)$/.exec(lines[index]);
    if (!heading) continue;
    let snippet = '';
    for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
      const candidate = lines[cursor].trim();
      if (candidate === '') continue;
      if (candidate.startsWith('#')) break;
      snippet = candidate.replace(/^[-*]\s+/, '').slice(0, 140);
      break;
    }
    sections.push({ heading: heading[2].trim(), line: bodyStartLine + index, snippet });
  }
  return sections;
}

// 게시 상태는 frontmatter에서만 파생한다. manifest가 선언한 값과 비교해 위조를 막는다.
export function derivePublicationState(frontMatter) {
  if (frontMatter.doc_kind === 'navigation') return 'navigation';

  const reviewers = asList(frontMatter.reviewed_by).filter((item) => item !== '');
  const sources = asList(frontMatter.public_sources).filter((item) => item !== '');
  const author = frontMatter.authored_by ?? '';
  // 근거 문서는 실제 사례뿐이다. 합성으로 선언된 문서는 어떤 조건에서도 게시되지 않는다.
  const isEvidenceDocument = frontMatter.doc_kind === 'case-study' && frontMatter.synthetic === false;

  const gatePassed = frontMatter.visibility === 'public'
    && frontMatter.status === 'reviewed'
    && isEvidenceDocument
    && frontMatter.review_state === 'human-approved'
    && typeof frontMatter.approved_at === 'string'
    && frontMatter.approved_at !== ''
    && author !== ''
    && reviewers.length > 0
    && !reviewers.includes(author)
    && sources.length > 0;

  if (gatePassed) return 'published';
  return 'pending_human_review';
}

export function loadDocument(relativePath) {
  const text = readUtf8(relativePath);
  const { data, body, bodyStartLine } = parseFrontMatter(text, { file: relativePath });
  return {
    path: relativePath,
    text,
    sha256: sha256(text),
    frontMatter: data,
    body,
    sections: collectSections(body, bodyStartLine),
    topics: asList(data.topics),
    publicSources: asList(data.public_sources),
    reviewers: asList(data.reviewed_by),
    publicationState: derivePublicationState(data),
  };
}

export function loadContentDocuments() {
  return listContentFiles().map((relativePath) => loadDocument(relativePath));
}

export function manifestEntryMismatches(entry, document) {
  const mismatches = [];
  if (entry.sha256 !== document.sha256) mismatches.push('SHA-256이 파일과 다르다');
  if (entry.publication_state !== document.publicationState) {
    mismatches.push(`게시 상태가 frontmatter 파생값(${document.publicationState})과 다르다`);
  }
  if (entry.review_state !== document.frontMatter.review_state) {
    mismatches.push('review_state가 frontmatter와 다르다');
  }
  if (entry.approved_at !== (document.frontMatter.approved_at ?? '')) {
    mismatches.push('approved_at이 frontmatter와 다르다');
  }
  if (!Array.isArray(entry.public_sources)
    || entry.public_sources.length !== document.publicSources.length
    || entry.public_sources.some((source, index) => source !== document.publicSources[index])) {
    mismatches.push('public_sources가 frontmatter와 다르다');
  }
  return mismatches;
}

export function readManifest() {
  const parsed = JSON.parse(readUtf8(MANIFEST_PATH));
  return parsed;
}

// 결정적 직렬화: 키를 정렬하고 2칸 들여쓰기와 LF, 마지막 개행을 고정한다.
export function stableStringify(value) {
  const seen = new WeakSet();
  const normalize = (input) => {
    if (input === null || typeof input !== 'object') return input;
    if (seen.has(input)) throw new Error('순환 참조는 직렬화할 수 없다');
    seen.add(input);
    if (Array.isArray(input)) return input.map(normalize);
    const sorted = {};
    for (const key of Object.keys(input).sort((left, right) => left.localeCompare(right, 'en'))) {
      sorted[key] = normalize(input[key]);
    }
    return sorted;
  };
  return `${JSON.stringify(normalize(value), null, 2)}\n`;
}
