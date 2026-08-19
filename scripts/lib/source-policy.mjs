import { ALLOWED_URL_HOSTS, scanUrlHosts } from './boundary.mjs';

const COMMIT_PATTERN = /^[0-9a-f]{40}$/;

// 이 저장소의 근거 문서는 실제 사례뿐이다. 합성으로 선언된 문서는 게시되지 않지만,
// 잘못 선언된 문서가 공개 출처를 남기지 못하도록 여기서도 막는다.
export function checkSourceUrl(url, { synthetic }) {
  const [urlBoundaryFinding] = scanUrlHosts(url);
  if (urlBoundaryFinding !== undefined) {
    return `공개 출처 URL 경계 위반(${urlBoundaryFinding.rule}): ${urlBoundaryFinding.sample}`;
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return `해석할 수 없는 공개 출처 URL: ${url}`;
  }

  const host = parsed.host;
  const segments = parsed.pathname.split('/').filter((segment) => segment !== '');
  if (!ALLOWED_URL_HOSTS.includes(host)) {
    return `allowlist 밖 공개 출처 호스트: ${host}`;
  }

  if (synthetic) {
    return `합성으로 선언된 문서는 공개 출처를 가질 수 없다: ${url}`;
  }

  if (host !== 'github.com') {
    return `실제 근거 문서의 공개 출처는 github.com만 허용한다: ${url}`;
  }
  if (segments[2] === 'blob') {
    if (segments.length < 5 || !COMMIT_PATTERN.test(segments[3] ?? '')) {
      return `blob URL은 40자리 commit SHA에 고정해야 한다: ${url}`;
    }
    return null;
  }

  const repositoryReference = segments.length === 2;
  const issueOrPullReference = segments.length === 4
    && ['issues', 'pull'].includes(segments[2])
    && /^\d+$/.test(segments[3]);
  if (!repositoryReference && !issueOrPullReference) {
    return `허용하지 않는 github.com 참조 형태: ${url}`;
  }
  return null;
}
