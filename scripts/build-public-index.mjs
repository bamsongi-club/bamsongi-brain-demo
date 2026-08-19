#!/usr/bin/env node
// EXPORT_MANIFEST.json이 published로 선언하고 frontmatter 게이트도 통과한 문서만 공개 인덱스에 넣는다.
// manifest에 없는 content 파일이나 해시 불일치가 있으면 빌드를 중단한다(fail-closed).

import fs from 'node:fs';

import {
  INDEX_PATH,
  REPO_ROOT,
  absolute,
  isMainModule,
  loadContentDocuments,
  manifestEntryMismatches,
  readManifest,
  readUtf8,
  stableStringify,
} from './lib/documents.mjs';
import { scanRepositoryLinks, scanText } from './lib/boundary.mjs';
import { buildIndexPayload } from './lib/retrieval.mjs';
import { checkSourceUrl } from './lib/source-policy.mjs';

export function buildIndex({
  manifest = readManifest(),
  documents = loadContentDocuments(),
} = {}) {
  const manifestByPath = new Map(manifest.files.map((entry) => [entry.path, entry]));
  const errors = [];

  for (const document of documents) {
    const entry = manifestByPath.get(document.path);
    if (entry === undefined) {
      errors.push(`manifest에 없는 content 파일: ${document.path}`);
      continue;
    }
    for (const mismatch of manifestEntryMismatches(entry, document)) {
      errors.push(`${document.path}: manifest ${mismatch}`);
    }
  }

  const documentPaths = new Set(documents.map((document) => document.path));
  for (const entry of manifest.files) {
    if (!documentPaths.has(entry.path)) {
      errors.push(`manifest가 가리키는 파일이 없다: ${entry.path}`);
    }
  }

  for (const document of documents) {
    const findings = [
      ...scanText(document.text),
      ...scanRepositoryLinks(document.text, {
        sourcePath: document.path,
        repositoryRoot: REPO_ROOT,
      }),
    ];
    for (const finding of findings) {
      errors.push(`${document.path}: 공개 경계 위반(${finding.rule}) -> ${finding.sample}`);
    }
    for (const source of document.publicSources) {
      const failure = checkSourceUrl(source, {
      });
      if (failure !== null) errors.push(`${document.path}: ${failure}`);
    }
  }

  if (errors.length > 0) {
    throw new Error(['공개 인덱스 빌드 실패', ...errors.map((error) => ` - ${error}`)].join('\n'));
  }

  const published = documents.filter((document) => document.publicationState === 'published');
  return { payload: buildIndexPayload(published), documents, manifest };
}

export function renderIndex() {
  return stableStringify(buildIndex().payload);
}

function main(argv) {
  const rendered = renderIndex();
  const checkOnly = argv.includes('--check');
  const current = fs.existsSync(absolute(INDEX_PATH)) ? readUtf8(INDEX_PATH) : null;

  if (checkOnly) {
    if (current !== rendered) {
      console.error(`공개 인덱스가 원본과 다르다. 'node scripts/build-public-index.mjs'를 다시 실행하라: ${INDEX_PATH}`);
      process.exit(1);
    }
    console.log(`공개 인덱스가 원본과 일치한다: ${INDEX_PATH}`);
    return;
  }

  fs.mkdirSync(absolute('indexes'), { recursive: true });
  fs.writeFileSync(absolute(INDEX_PATH), rendered, 'utf8');
  const payload = JSON.parse(rendered);
  console.log(`공개 인덱스를 만들었다: ${INDEX_PATH}`);
  console.log(`게시 문서: ${payload.document_count}건`);
  for (const document of payload.documents) {
    console.log(` - ${document.path} (${document.decision_state} / ${document.delivery_state})`);
  }
}

if (isMainModule(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
