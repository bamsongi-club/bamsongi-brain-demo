// 이 저장소의 고정된 frontmatter 스키마만 읽는 최소 파서다.
// 지원 형태: `key: scalar`, `key: [a, b]`, `key:` 뒤에 오는 `  - item` 목록.
// 일반 YAML을 지원하지 않는다. 알 수 없는 형태는 오류로 만든다.

const DELIMITER = '---';

function stripQuotes(value) {
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) return value.slice(1, -1);
  if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1);
  return value;
}

function parseScalar(raw) {
  const value = stripQuotes(raw.trim());
  if (value === '') return '';
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}

function parseInlineList(raw) {
  const inner = raw.trim().slice(1, -1).trim();
  if (inner === '') return [];
  return inner.split(',').map((item) => parseScalar(item));
}

export function parseFrontMatter(text, { file = '<memory>' } = {}) {
  const lines = text.split(/\r?\n/);
  if (lines[0] !== DELIMITER) {
    throw new Error(`${file}: frontmatter가 '---'로 시작하지 않는다`);
  }

  const closing = lines.indexOf(DELIMITER, 1);
  if (closing === -1) {
    throw new Error(`${file}: frontmatter 종료 '---'가 없다`);
  }

  const data = {};
  let pendingListKey = null;

  for (let index = 1; index < closing; index += 1) {
    const line = lines[index];
    if (line.trim() === '') continue;

    const listItem = /^ {2}- (.*)$/.exec(line);
    if (listItem) {
      if (pendingListKey === null) {
        throw new Error(`${file}:${index + 1}: 목록 항목의 상위 키가 없다`);
      }
      data[pendingListKey].push(parseScalar(listItem[1]));
      continue;
    }

    const pair = /^([a-z0-9_]+):(.*)$/.exec(line);
    if (!pair) {
      throw new Error(`${file}:${index + 1}: 지원하지 않는 frontmatter 형태 -> ${line}`);
    }

    const [, key, rest] = pair;
    if (Object.hasOwn(data, key)) {
      throw new Error(`${file}:${index + 1}: 중복 키 -> ${key}`);
    }

    const trimmed = rest.trim();
    if (trimmed === '') {
      data[key] = [];
      pendingListKey = key;
      continue;
    }

    pendingListKey = null;
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      data[key] = parseInlineList(trimmed);
      continue;
    }
    data[key] = parseScalar(trimmed);
  }

  return {
    data,
    body: lines.slice(closing + 1).join('\n'),
    bodyStartLine: closing + 2,
  };
}
