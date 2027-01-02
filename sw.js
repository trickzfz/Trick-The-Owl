importScripts("store.js");
const FILES = ["./", "store.js", "owl.js", "link.js", "apps.js", "talk.js", "days.js", "shows.js", "recipes.js", "kitchen.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"], CACHE = "trick-27";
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
  const m = d.m;
  e.waitUntil((async () => {
    // Only the PC that holds the key can send this. It tells the app where the mailbox is.
    if (m && /^https:\/\/[a-z0-9.-]+\.firebasedatabase\.app$/.test(m.u) && [m.r, m.w].every(x => /^[\w-]{40,}$/.test(x)) && /^[\w-]{22}$/.test(m.k)) await store.flag("mail", { u: m.u, r: m.r, w: m.w, k: m.k }).catch(() => { });
    try { await store.add({ t, b, at: Date.now() }); await store.flag("linked", true); } catch { }
    await self.registration.showNotification(t, { body: b, icon: "icon-192.png", data: t === "From your PC" ? "talk" : "" });
    for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage("news");
  })());
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const go = e.notification.data === "talk";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(a => { if (!a.length) return self.clients.openWindow(go ? "./#talk" : "./"); if (go) a[0].postMessage("talk"); return a[0].focus(); }));
});
