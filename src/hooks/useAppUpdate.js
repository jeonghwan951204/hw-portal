import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { isNewVersionAvailable } from "../utils/appVersion";

const CHECK_INTERVAL_MS = 5 * 60 * 1000;

// 새 배포 감지 훅 — 탭으로 돌아올 때와 5분마다 확인하고,
// 새 버전이 있으면 다음 페이지 이동 때 이동한 주소로 전체 새로고침한다.
//   const { updateAvailable, reload } = useAppUpdate();
export function useAppUpdate() {
  const { pathname } = useLocation();
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const updateAvailableRef = useRef(false);
  const isFirstPath = useRef(true);

  useEffect(() => {
    updateAvailableRef.current = updateAvailable;
    if (updateAvailable) return undefined;

    const check = async () => {
      if (await isNewVersionAvailable()) setUpdateAvailable(true);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };

    const timer = setInterval(check, CHECK_INTERVAL_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [updateAvailable]);

  // 페이지 이동 시: 이미 새 버전을 확인했으면 바로, 아니면 한 번 확인한 뒤 새로고침한다.
  useEffect(() => {
    if (isFirstPath.current) {
      isFirstPath.current = false;
      return;
    }
    if (updateAvailableRef.current) {
      window.location.reload();
      return;
    }
    isNewVersionAvailable().then((available) => {
      if (available) window.location.reload();
    });
  }, [pathname]);

  return { updateAvailable, reload: () => window.location.reload() };
}
