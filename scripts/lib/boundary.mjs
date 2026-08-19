import fs from 'node:fs';
import path from 'node:path';

// 공개 경계 탐지 규칙의 단일 정의 위치다.
// 이 파일은 자기 자신의 패턴 문자열을 담기 때문에 저장소 전체 스캔 대상에서 제외된다.
// 제외 목록은 EXCLUDED_FROM_SCAN에만 존재하고 verify-public.mjs가 그 값을 그대로 출력한다.

export const EXCLUDED_FROM_SCAN = Object.freeze([
  'scripts/lib/boundary.mjs',
  'tests/public-boundary.test.mjs',
]);

// 각 항목은 [이름, 정규식]이다. 하나라도 일치하면 공개를 막는다.
export const FORBIDDEN_PATTERNS = Object.freeze([
  ['Windows 절대 경로', /\b[A-Za-z]:\\[^\s"'`]/],
  ['Windows 드라이브 슬래시 경로', /(?<![A-Za-z0-9])[A-Za-z]:\/(?!\/)[^\s"'`]/],
  ['Windows UNC 경로', /(?:^|[\s"'`(=])\\\\[^\\\s"'`]+\\[^\\\s"'`]+/m],
  ['Windows UNC 슬래시 경로', /(?:^|[\s"'`(=])\/\/[^/\s"'`]+\/[^/\s"'`]+/m],
  ['Unix 홈·시스템 절대 경로', /(?:^|[\s"'`(=])\/(?:home|Users|root|var|etc|mnt|opt)\/[A-Za-z0-9._-]/m],
  ['Private 지식 경로', /knowledge\/private/],
  ['회의 원문 경로', /sources\/(?:meetings|research|retrospectives)/],
  ['회의 정제본 경로', /meeting-digests/],
  ['프롬프트 원문 경로', /(?:^|[\s"'`(/])prompts\//m],
  ['미분류 입력 경로', /(?:^|[\s"'`(/])inbox\//m],
  ['Private 탐색 인덱스 경로', /indexes\/private/],
  ['이메일 주소', /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/],
  ['공인 IPv4 주소', /(?<![\d.])(?!0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|255\.)(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?![\d.])/],
  ['AWS 계정 ARN', /arn:aws[a-z-]*:/],
  ['AWS 계정 ID 선언', /\b(?:aws_)?account_id\s*[:=]/i],
  ['ECR 레지스트리 호스트', /\b\d{12}\.dkr\.ecr\./],
  ['AWS 액세스 키 형태', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['GitHub 토큰 형태', /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/],
  ['OpenAI 키 형태', /\bsk-[A-Za-z0-9_-]{20,}\b/],
  ['비밀 값 선언', /\b(?:password|passwd|secret|api[_-]?key|access[_-]?token|client[_-]?secret)\s*[:=]\s*\S{8,}/i],
  ['쿠키 헤더', /\bSet-Cookie\s*:\s*\S/i],
  ['인증 헤더', /\bAuthorization\s*:\s*(?:Bearer|Basic)\s+\S/i],
  ['private key 블록', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['Slack webhook URL', /https:\/\/hooks\.slack\.com\//],
  ['Discord webhook URL', /https:\/\/discord(?:app)?\.com\/api\/webhooks\//],
  ['데이터베이스 연결 URL', /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp):\/\//],
  ['Markdown reference 링크 정의', /^(?: {0,3})\[[^\r\n]*\]:/m],
  ['Raw HTML 태그', /<\/?(?:a|abbr|address|area|article|aside|audio|b|base|bdi|bdo|blockquote|body|br|button|canvas|caption|cite|code|col|colgroup|data|datalist|dd|del|details|dfn|dialog|div|dl|dt|em|embed|fieldset|figcaption|figure|footer|form|h[1-6]|head|header|hgroup|hr|html|i|iframe|img|input|ins|kbd|label|legend|li|link|main|map|mark|math|menu|meta|meter|nav|noscript|object|ol|optgroup|option|output|p|picture|pre|progress|q|rp|rt|ruby|s|samp|script|search|section|select|slot|small|source|span|strong|style|sub|summary|sup|svg|table|tbody|td|template|textarea|tfoot|th|thead|time|title|tr|track|u|ul|use|var|video|wbr)\b[^>]*>/i],
  ['허용하지 않는 Markdown 링크 scheme', /!?\[[^\]]*\]\(\s*(?!https:|#)[A-Za-z][A-Za-z0-9+.-]*:/i],
]);

// 이 데모는 어떤 Private 저장소 이름도 담지 않기 때문에 기본값이 비어 있다.
// 이 구조를 자기 팀에 적용하는 사람이 자신의 비공개 저장소 이름을 여기에 넣는다.
// 이름 자체가 공개 신호가 될 수 있으므로 이 목록은 하드코딩하지 않고 설정으로 둔다.
export const PRIVATE_REPOSITORY_NAMES = Object.freeze([]);

function escapeForRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// 공개 문서와 저장소 문서가 참조할 수 있는 호스트 allowlist다.
export const ALLOWED_URL_HOSTS = Object.freeze(['github.com', 'example.com', 'nodejs.org']);
export const ALLOWED_GITHUB_REPOSITORIES = Object.freeze(['bamsongi-club/albam-mate']);
export const ALLOWED_URL_PROTOCOLS = Object.freeze(['https:']);

const URL_PATTERN = /[A-Za-z][A-Za-z0-9+.-]*:\/\/[^\s"'`)<>\]]+/gi;
const INLINE_LINK_PATTERN = /!?\[[^\]]*\]\(\s*(?:<([^>\r\n]+)>|([^\s)]+))/g;

export function scanForbiddenPatterns(text, { privateRepositoryNames = PRIVATE_REPOSITORY_NAMES } = {}) {
  const findings = [];
  const rules = [
    ...FORBIDDEN_PATTERNS,
    ...privateRepositoryNames.map((name) => ['Private 저장소 이름', new RegExp(escapeForRegExp(name))]),
  ];
  for (const [name, pattern] of rules) {
    const probe = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
    const match = probe.exec(text);
    if (match) {
      findings.push({ rule: name, sample: match[0].slice(0, 60) });
    }
  }
  return findings;
}

export function collectUrls(text) {
  return [...text.matchAll(URL_PATTERN)].map((match) => match[0].replace(/[.,;:]+$/, ''));
}

function decodeNestedUrlText(value) {
  let decoded = value;
  for (let count = 0; count <= value.length; count += 1) {
    let next;
    try {
      next = decodeURIComponent(decoded);
    } catch (error) {
      throw new Error(`percent encoding을 해석할 수 없다: ${error.message}`);
    }
    if (next === decoded) return decoded;
    decoded = next;
  }
  throw new Error('percent encoding 해제 깊이가 입력 길이를 넘었다');
}

function rawUrlHasDotSegment(url) {
  const authorityStart = url.indexOf('://');
  if (authorityStart === -1) return false;
  const afterAuthority = url.slice(authorityStart + 3);
  const pathStart = afterAuthority.indexOf('/');
  if (pathStart === -1) return false;
  const pathAndSuffix = afterAuthority.slice(pathStart);
  const suffixStart = pathAndSuffix.search(/[?#]/);
  const rawPath = pathAndSuffix.slice(0, suffixStart === -1 ? undefined : suffixStart);
  return decodeNestedUrlText(rawPath)
    .split(/[\\/]/)
    .some((segment) => segment === '.' || segment === '..');
}

function nestedAbsoluteReference(parsed) {
  const candidates = [
    ...parsed.searchParams.keys(),
    ...parsed.searchParams.values(),
    parsed.hash === '' ? '' : parsed.hash.slice(1),
  ];
  for (const candidate of candidates) {
    const decoded = decodeNestedUrlText(candidate);
    if (/(?:[A-Za-z][A-Za-z0-9+.-]*:|\/\/)/.test(decoded)) return decoded;
  }
  return null;
}

export function scanUrlHosts(
  text,
  { allowedGithubRepositories = ALLOWED_GITHUB_REPOSITORIES } = {},
) {
  const findings = [];
  const allowedRepositories = new Set(
    allowedGithubRepositories.map((repository) => repository.toLowerCase()),
  );
  for (const url of collectUrls(text)) {
    let hasDotSegment;
    try {
      hasDotSegment = rawUrlHasDotSegment(url);
    } catch (error) {
      findings.push({ rule: '해석할 수 없는 URL 인코딩', sample: `${url} (${error.message})` });
      continue;
    }
    if (hasDotSegment) {
      findings.push({ rule: 'URL 경로 순회', sample: url });
      continue;
    }
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      findings.push({ rule: '해석할 수 없는 URL', sample: url });
      continue;
    }
    if (!ALLOWED_URL_PROTOCOLS.includes(parsed.protocol)) {
      findings.push({ rule: '허용하지 않는 URL 프로토콜', sample: `${parsed.protocol} (${url})` });
      continue;
    }
    if (parsed.username !== '' || parsed.password !== '') {
      findings.push({ rule: 'URL 사용자 정보', sample: url });
      continue;
    }
    let nestedReference;
    try {
      nestedReference = nestedAbsoluteReference(parsed);
    } catch (error) {
      findings.push({ rule: '해석할 수 없는 URL 인코딩', sample: `${url} (${error.message})` });
      continue;
    }
    if (nestedReference !== null) {
      findings.push({ rule: 'URL query·fragment 내 중첩 절대 URL', sample: nestedReference });
      continue;
    }
    const host = parsed.host.toLowerCase();
    if (!ALLOWED_URL_HOSTS.includes(host)) {
      findings.push({ rule: 'allowlist 밖 URL 호스트', sample: `${host} (${url})` });
      continue;
    }
    if (host === 'github.com') {
      const segments = parsed.pathname.split('/').filter((segment) => segment !== '');
      const repository = segments.length >= 2
        ? `${segments[0]}/${segments[1]}`.toLowerCase()
        : '';
      if (!allowedRepositories.has(repository)) {
        findings.push({
          rule: 'allowlist 밖 GitHub 저장소',
          sample: `${repository || '(저장소 없음)'} (${url})`,
        });
      }
    }
  }
  return findings;
}

export function scanText(text, options = {}) {
  return [...scanForbiddenPatterns(text, options), ...scanUrlHosts(text, options)];
}

export function isInsideRepository(target, repositoryRoot) {
  const relative = path.relative(repositoryRoot, target);
  return relative === ''
    || (relative !== '..'
      && !relative.startsWith(`..${path.sep}`)
      && !path.isAbsolute(relative));
}

export function scanRepositoryLinks(text, { sourcePath, repositoryRoot }) {
  const findings = [];
  const sourceDirectory = path.dirname(path.resolve(repositoryRoot, sourcePath));
  for (const match of text.matchAll(INLINE_LINK_PATTERN)) {
    const linkTarget = match[1] ?? match[2];
    if (linkTarget.startsWith('#') || linkTarget.startsWith('?')) continue;
    if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(linkTarget)) continue;
    let pathTarget;
    try {
      pathTarget = decodeNestedUrlText(linkTarget.split(/[?#]/, 1)[0]);
    } catch (error) {
      findings.push({ rule: '해석할 수 없는 상대 링크', sample: `${linkTarget} (${error.message})` });
      continue;
    }
    const target = path.resolve(sourceDirectory, pathTarget);
    if (!isInsideRepository(target, repositoryRoot)) {
      findings.push({ rule: '저장소 밖 상대 링크', sample: linkTarget });
    } else if (!fs.existsSync(target)) {
      findings.push({ rule: '깨진 상대 링크', sample: linkTarget });
    }
  }
  return findings;
}
