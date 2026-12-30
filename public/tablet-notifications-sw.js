const tabletPath = "/tablet";
const notificationTag = "transport-tablet-arrival";

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));

self.addEventListener("push", event => {
  event.waitUntil(self.registration.showNotification("새 운송확인증 도착", {
    body: "알림을 누르면 운송확인증 작성 화면이 열립니다.",
    tag: notificationTag,
    icon: "/favicon.svg",
  }));
});

self.addEventListener("notificationclick", event => {
  if (event.notification.tag !== notificationTag) return;
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const tablet = windows.find(client => new URL(client.url).pathname.replace(/\/$/, "") === tabletPath);
    return tablet ? tablet.focus() : self.clients.openWindow(tabletPath);
  })());
});
