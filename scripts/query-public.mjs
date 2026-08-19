#!/usr/bin/env node
// 공개 인덱스만 검색한다. 게시 게이트를 통과하지 않은 문서는 인덱스에 없으므로 답변 후보가 될 수 없다.
// 근거가 부족하면 내용을 만들지 않고 insufficient_evidence를 반환한다.

import fs from 'node:fs';

import { INDEX_PATH, absolute, isMainModule, readUtf8 } from './lib/documents.mjs';
import { queryIndex } from './lib/retrieval.mjs';

export function parseArguments(argv) {
  const options = { question: null, limit: 5, json: false };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--question' || token === '-q') {
      options.question = argv[index + 1] ?? null;
      index += 1;
    } else if (token === '--limit') {
      options.limit = Number(argv[index + 1]);
      index += 1;
    } else if (token === '--json') {
      options.json = true;
    } else {
      throw new Error(`알 수 없는 인자: ${token}`);
    }
  }
  if (!Number.isInteger(options.limit) || options.limit < 1 || options.limit > 20) {
    throw new Error('--limit은 1 이상 20 이하의 정수여야 한다');
  }
  return options;
}

export function runQuery(question, { limit = 5 } = {}) {
  if (!fs.existsSync(absolute(INDEX_PATH))) {
    throw new Error(`공개 인덱스가 없다. 'node scripts/build-public-index.mjs'를 먼저 실행하라: ${INDEX_PATH}`);
  }
  return queryIndex(JSON.parse(readUtf8(INDEX_PATH)), question, { limit });
}

function printHuman(result) {
  console.log(`질문: ${result.question}`);
  console.log(`검색한 게시 문서: ${result.indexed_documents}건`);
  console.log(`근거 판정: ${result.evidence_assessment.status}`);
  console.log(`  이유: ${result.evidence_assessment.reason}`);
  console.log(`  최고 점수 ${result.evidence_assessment.top_score} / 기준 ${result.evidence_assessment.minimum_score}`);

  if (result.answer_candidates.length === 0) {
    console.log('');
    console.log('답변 후보 없음. 이 데모는 근거가 부족할 때 답을 만들지 않는다.');
    return;
  }

  for (const [order, candidate] of result.answer_candidates.entries()) {
    console.log('');
    console.log(`[${order + 1}] ${candidate.title}`);
    console.log(`    문서: ${candidate.path} (점수 ${candidate.score})`);
    console.log(`    의사결정 상태: ${candidate.decision_state}`);
    console.log(`    전달 상태: ${candidate.delivery_state}`);
    console.log(`    검증일: ${candidate.verified_at || '없음'} (기준 ${candidate.verified_ref || '없음'})`);
    console.log(`    공개 승인일: ${candidate.approved_at || '없음'}`);
    if (candidate.best_section !== null) {
      console.log(`    근거 위치: ${candidate.path}:${candidate.best_section.line} · ${candidate.best_section.heading}`);
      console.log(`    발췌: ${candidate.best_section.snippet}`);
    }
    console.log('    공개 출처:');
    for (const source of candidate.public_sources) console.log(`      - ${source}`);
  }
}

function main(argv) {
  const options = parseArguments(argv);
  if (options.question === null || options.question.trim() === '') {
    console.error('사용법: node scripts/query-public.mjs --question "<질문>" [--limit 5] [--json]');
    process.exit(2);
  }

  const result = runQuery(options.question, { limit: options.limit });
  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  printHuman(result);
}

if (isMainModule(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
}
