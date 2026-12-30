import { useCallback, useEffect, useState } from "react";

const tabletPath = "/tablet";
const notificationTag = "transport-tablet-arrival";
const isBackground = () => document.hidden || !document.hasFocus();

async function notificationWorker() {
  const scope = new URL(tabletPath, window.location.origin).href;
  let registration = await navigator.serviceWorker.getRegistration(tabletPath);
  if (registration?.scope !== scope) {
    registration = await navigator.serviceWorker.register("/tablet-notifications-sw.js", { scope: tabletPath });
  }
  return registration.active ? registration : navigator.serviceWorker.ready;
}

export function useTabletNotifications() {
  const supported = window.isSecureContext && "Notification" in window && "serviceWorker" in navigator &&
    typeof window.ServiceWorkerRegistration?.prototype.showNotification === "function";
  const [permission, setPermission] = useState(() => supported ? Notification.permission : null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supported) return;
    const onVisible = () => {
      if (isBackground()) return;
      setPermission(Notification.permission);
      navigator.serviceWorker.getRegistration(tabletPath)
        .then(registration => registration?.getNotifications({ tag: notificationTag }))
        .then(notifications => notifications?.forEach(notification => notification.close()))
        .catch(() => {});
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [supported]);

  const enable = async () => {
    setError("");
    try {
      const result = Notification.permission === "default"
        ? await Notification.requestPermission()
        : Notification.permission;
      setPermission(result);
      if (result === "granted") await notificationWorker();
      else if (result === "denied") setError("브라우저 사이트 설정에서 알림을 허용해 주세요.");
    } catch {
      setError("수신 알림을 켜지 못했습니다.");
    }
  };

  const show = useCallback(async () => {
    if (!supported || Notification.permission !== "granted" || !isBackground()) return;
    try {
      const registration = await notificationWorker();
      if (!isBackground()) return;
      await registration.showNotification("새 운송확인증 도착", {
        body: "알림을 누르면 운송확인증 작성 화면이 열립니다.",
        tag: notificationTag,
        icon: "/favicon.svg",
        silent: true,
      });
      setError("");
    } catch {
      setError("수신 알림을 표시하지 못했습니다.");
    }
  }, [supported]);

  return { supported, permission, error, enable, show };
}
