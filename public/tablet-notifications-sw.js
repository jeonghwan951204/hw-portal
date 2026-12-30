const tabletPath = "/tablet";

self.addEventListener("notificationclick", event => {
  if (event.notification.tag !== "transport-tablet-arrival") return;
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const tablet = windows.find(client => new URL(client.url).pathname.replace(/\/$/, "") === tabletPath);
    return tablet ? tablet.focus() : self.clients.openWindow(tabletPath);
  })());
});
