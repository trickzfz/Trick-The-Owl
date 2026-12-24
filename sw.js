importScripts("store.js");
const FILES = ["./", "store.js", "owl.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"], CACHE = "trick-1";
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data.json(); } catch { }
  const t = String(d.t || "Hoo!").slice(0, 80), b = String(d.b || "Something is done.").slice(0, 200);
  e.waitUntil((async () => {
    try { await store.add({ t, b, at: Date.now() }); await store.flag("linked", true); } catch { }
    await self.registration.showNotification(t, { body: b, icon: "icon-192.png" });
    for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage("news");
  })());
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(a => a.length ? a[0].focus() : self.clients.openWindow("./")));
});
