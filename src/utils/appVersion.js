// 배포 버전 감지 — SPA 는 탭을 열어 둔 동안 예전 JS 를 계속 쓰므로,
// 서버의 index.html 이 가리키는 진입 스크립트(/assets/index-<hash>.js)와
// 지금 실행 중인 스크립트를 비교해 새 배포가 있는지 판단한다.
const ENTRY_SCRIPT_PATTERN = /<script[^>]+type="module"[^>]+src="([^"]*\/assets\/[^"]+\.js)"/;

const getCurrentEntryScript = () => {
  const script = document.querySelector('script[type="module"][src*="/assets/"]');
  return script ? new URL(script.src, window.location.origin).pathname : null;
};

// 새 배포가 있으면 true. 개발 서버(npm run dev)이거나 요청이 실패하면 false.
export async function isNewVersionAvailable() {
  const current = getCurrentEntryScript();
  if (!current) return false;

  try {
    const res = await fetch("/index.html", { cache: "no-store" });
    if (!res.ok) return false;
    const match = (await res.text()).match(ENTRY_SCRIPT_PATTERN);
    if (!match) return false;
    return new URL(match[1], window.location.origin).pathname !== current;
  } catch {
    return false;
  }
}
