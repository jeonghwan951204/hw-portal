import { useEffect } from "react";

export function useTabletScreen(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return;
    let lock;
    let pending = false;
    let stopped = false;

    const keepScreenOn = async () => {
      if (document.hidden || stopped || pending || (lock && !lock.released)) return;
      pending = true;
      try {
        const acquired = await navigator.wakeLock.request("screen");
        if (stopped || document.hidden) await acquired.release();
        else lock = acquired;
      } catch {
        // 절전 설정 등으로 거절되어도 태블릿 업무를 계속한다.
      } finally {
        pending = false;
      }
    };

    keepScreenOn();
    document.addEventListener("visibilitychange", keepScreenOn);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", keepScreenOn);
      if (lock && !lock.released) lock.release().catch(() => {});
    };
  }, [active]);
}
