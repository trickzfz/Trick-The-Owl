// What the PC is doing, read from the shared mailbox and unlocked on this phone.
const pc = { on: false, data: null, skew: 0, ready: false };
const link = (() => {
  let mail = null, key = null, ear = null, seen = 0, tell = () => {};
  const bin = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
  const put = (path, body) => fetch(mail.u + "/rooms/" + path + ".json", { method: "PUT", body: JSON.stringify(body) }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const stamp = { ".sv": "timestamp" };
  async function clock() {
    let best = 1e9;
    for (let i = 0; i < 3; i++) {
      const a = Date.now(), s = await put(mail.w + "/ping", stamp), b = Date.now();
      if (b - a < best) { best = b - a; pc.skew = s - (a + b) / 2; pc.ready = true; }
    }
  }
  async function unlock(d) {
    const raw = bin(d.c), text = await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12) }, key, raw.slice(12));
    return JSON.parse(new TextDecoder().decode(text));
  }
  async function take(d) {
    if (!d || !d.c) return;
    try { pc.data = await unlock(d); seen = d.s; check(); } catch { }
  }
  async function year() {
    const r = await fetch(mail.u + "/rooms/" + mail.r + "/days.json"); if (!r.ok) throw new Error(r.status);
    const d = await r.json(); return d && d.c ? unlock(d) : null;
  }
  function check() { pc.on = !!(pc.data && pc.data.on && Date.now() + pc.skew - seen < 115000); tell(); }
  function open() {
    if (!mail || ear) return;
    clock().catch(() => { }).then(check);
    days.fresh(year).then(() => tell());
    ear = new EventSource(mail.u + "/rooms/" + mail.r + "/state.json");
    ear.addEventListener("put", e => take(JSON.parse(e.data).data));
  }
  function close() { if (ear) { ear.close(); ear = null; } }
  document.addEventListener("visibilitychange", () => document.hidden ? close() : open());
  setInterval(() => { if (mail && !document.hidden) check(); }, 5000);
  return {
    async start(fn) {
      tell = fn; const m = await store.flag("mail");
      if (!m) return false;
      if (!mail || mail.r !== m.r || mail.k !== m.k) { close(); mail = m; key = await crypto.subtle.importKey("raw", bin(m.k), "AES-GCM", false, ["decrypt"]); pc.data = null; }
      open(); return true;
    },
    ask: w => put(mail.w + "/ask", { w, at: stamp }),
    now: () => Date.now() + pc.skew,
  };
})();
