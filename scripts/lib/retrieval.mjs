// 어휘 기반 결정적 검색기다. 임베딩, 벡터 DB, LLM API를 사용하지 않는다.
// 한글은 형태소 분석 대신 문자 bigram으로 근사한다. 한계는 docs/limitations.md에 적는다.

const HANGUL_RUN = /[가-힣]{2,}/g;
const LATIN_RUN = /[a-z][a-z0-9+#.-]{1,}/g;

export const FIELD_WEIGHTS = Object.freeze({ title: 3, topics: 3, heading: 2, body: 1 });
export const MAX_TERMS_PER_DOCUMENT = 600;
export const MINIMUM_SCORE = 0.16;
export const MINIMUM_STRONG_TERMS = 3;

export function extractTerms(text) {
  const lowered = String(text ?? '').toLowerCase();
  const terms = [];

  for (const match of lowered.matchAll(LATIN_RUN)) {
    const token = match[0].replace(/[.-]+$/, '');
    if (token.length >= 2) terms.push(token);
  }

  for (const match of lowered.matchAll(HANGUL_RUN)) {
    const run = match[0];
    for (let index = 0; index + 2 <= run.length; index += 1) {
      terms.push(run.slice(index, index + 2));
    }
  }

  return terms;
}

function accumulate(target, text, weight) {
  for (const term of extractTerms(text)) {
    target.set(term, (target.get(term) ?? 0) + weight);
  }
}

// 문서 하나의 가중 term frequency와 strong term 집합을 만든다.
// strong term은 제목·주제·소제목에만 등장하는 term으로, 근거 충분 판정의 추가 조건이다.
export function documentTerms(document) {
  const weighted = new Map();
  const strong = new Set();

  const title = document.frontMatter.title ?? '';
  accumulate(weighted, title, FIELD_WEIGHTS.title);
  for (const term of extractTerms(title)) strong.add(term);

  for (const topic of document.topics) {
    accumulate(weighted, topic, FIELD_WEIGHTS.topics);
    for (const term of extractTerms(topic)) strong.add(term);
  }

  for (const section of document.sections) {
    accumulate(weighted, section.heading, FIELD_WEIGHTS.heading);
    for (const term of extractTerms(section.heading)) strong.add(term);
  }

  const bodyWithoutHeadings = document.body
    .split('\n')
    .filter((line) => !/^#{1,6}\s/.test(line))
    .join('\n');
  accumulate(weighted, bodyWithoutHeadings, FIELD_WEIGHTS.body);

  const ranked = [...weighted.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0], 'en'))
    .slice(0, MAX_TERMS_PER_DOCUMENT);

  const termWeights = {};
  for (const [term, weight] of ranked.sort((left, right) => left[0].localeCompare(right[0], 'en'))) {
    termWeights[term] = Number(weight.toFixed(6));
  }

  return {
    termWeights,
    strongTerms: [...strong].sort((left, right) => left.localeCompare(right, 'en')),
  };
}

export function buildIndexPayload(documents) {
  const entries = documents.map((document) => {
    const { termWeights, strongTerms } = documentTerms(document);
    return {
      approved_at: document.frontMatter.approved_at ?? '',
      authored_by: document.frontMatter.authored_by ?? '',
      decision_state: document.frontMatter.decision_state ?? '',
      delivery_state: document.frontMatter.delivery_state ?? '',
      doc_kind: document.frontMatter.doc_kind ?? '',
      id: document.frontMatter.id ?? '',
      path: document.path,
      public_sources: document.publicSources,
      reviewed_by: document.reviewers,
      sections: document.sections,
      sha256: document.sha256,
      strong_terms: strongTerms,
      term_weights: termWeights,
      title: document.frontMatter.title ?? '',
      topics: document.topics,
      verified_at: document.frontMatter.verified_at ?? '',
      verified_ref: document.frontMatter.verified_ref ?? '',
    };
  }).sort((left, right) => left.path.localeCompare(right.path, 'en'));

  const documentFrequency = {};
  for (const entry of entries) {
    for (const term of Object.keys(entry.term_weights)) {
      documentFrequency[term] = (documentFrequency[term] ?? 0) + 1;
    }
  }

  return {
    schema_version: 1,
    generator: 'scripts/build-public-index.mjs',
    retrieval: {
      mode: 'lexical-tfidf',
      field_weights: FIELD_WEIGHTS,
      max_terms_per_document: MAX_TERMS_PER_DOCUMENT,
      minimum_score: MINIMUM_SCORE,
      minimum_strong_terms: MINIMUM_STRONG_TERMS,
    },
    document_count: entries.length,
    document_frequency: documentFrequency,
    documents: entries,
  };
}

function inverseDocumentFrequency(index, term) {
  const frequency = index.document_frequency[term] ?? 0;
  if (frequency === 0) return 0;
  return Math.log(1 + index.document_count / frequency);
}

function vectorNorm(vector) {
  let total = 0;
  for (const value of vector.values()) total += value * value;
  return Math.sqrt(total);
}

export function queryIndex(index, question, { limit = 5 } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
    throw new Error('limit은 1 이상 20 이하의 정수여야 한다');
  }
  const questionTerms = extractTerms(question);
  const questionCounts = new Map();
  for (const term of questionTerms) {
    questionCounts.set(term, (questionCounts.get(term) ?? 0) + 1);
  }

  const questionVector = new Map();
  for (const [term, count] of questionCounts) {
    const idf = inverseDocumentFrequency(index, term);
    if (idf > 0) questionVector.set(term, count * idf);
  }
  const questionNorm = vectorNorm(questionVector);

  const scored = index.documents.map((document) => {
    const documentVector = new Map();
    for (const [term, weight] of Object.entries(document.term_weights)) {
      documentVector.set(term, weight * inverseDocumentFrequency(index, term));
    }
    const documentNorm = vectorNorm(documentVector);

    let dot = 0;
    const matchedTerms = [];
    for (const [term, value] of questionVector) {
      const documentValue = documentVector.get(term);
      if (documentValue === undefined) continue;
      dot += value * documentValue;
      matchedTerms.push(term);
    }

    const score = questionNorm === 0 || documentNorm === 0 ? 0 : dot / (questionNorm * documentNorm);
    const strongMatches = matchedTerms.filter((term) => document.strong_terms.includes(term));

    return {
      document,
      score: Number(score.toFixed(6)),
      matched_terms: matchedTerms.sort((left, right) => left.localeCompare(right, 'en')),
      strong_matched_terms: strongMatches.sort((left, right) => left.localeCompare(right, 'en')),
    };
  }).sort((left, right) => right.score - left.score
    || left.document.path.localeCompare(right.document.path, 'en'));

  const qualified = scored.filter((candidate) => candidate.score >= MINIMUM_SCORE
    && candidate.strong_matched_terms.length >= MINIMUM_STRONG_TERMS);

  const bestSection = (candidate) => {
    let best = null;
    for (const section of candidate.document.sections) {
      const sectionTerms = new Set(extractTerms(`${section.heading} ${section.snippet}`));
      const hits = candidate.matched_terms.filter((term) => sectionTerms.has(term)).length;
      if (best === null || hits > best.hits) best = { ...section, hits };
    }
    return best === null ? null : { heading: best.heading, line: best.line, snippet: best.snippet };
  };

  const answerCandidates = qualified.slice(0, limit).map((candidate) => ({
    path: candidate.document.path,
    title: candidate.document.title,
    score: candidate.score,
    matched_terms: candidate.matched_terms,
    strong_matched_terms: candidate.strong_matched_terms,
    best_section: bestSection(candidate),
    decision_state: candidate.document.decision_state,
    delivery_state: candidate.document.delivery_state,
    verified_at: candidate.document.verified_at,
    verified_ref: candidate.document.verified_ref,
    approved_at: candidate.document.approved_at,
    public_sources: candidate.document.public_sources,
  }));

  const top = scored[0];
  const sufficient = answerCandidates.length > 0;

  return {
    question,
    indexed_documents: index.document_count,
    answer_candidates: answerCandidates,
    evidence_assessment: {
      status: sufficient ? 'sufficient' : 'insufficient_evidence',
      reason: sufficient
        ? '게시 게이트를 통과한 공개 문서에서 점수와 strong term 조건을 모두 만족하는 후보를 찾았다.'
        : '공개 인덱스에서 점수 또는 strong term 조건을 만족하는 문서가 없다. 내용을 추측하지 않는다.',
      top_score: top === undefined ? 0 : top.score,
      minimum_score: MINIMUM_SCORE,
      minimum_strong_terms: MINIMUM_STRONG_TERMS,
    },
  };
}
