// What the PC is doing, read from the shared mailbox and unlocked on this phone.
const pc = { on: false, data: null, skew: 0, ready: false };
const link = (() => {
  let mail = null, key = null, ear = null, ear2 = null, seen = 0, tell = () => {};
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
  async function lock(o) {
    const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(o))));
    let s = ""; for (const x of [...iv, ...c]) s += String.fromCharCode(x);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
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
    // The last refresh of the iPhone's own apps. The PC, the widget and the Shortcut use the same date.
    ear2 = new EventSource(mail.u + "/rooms/" + mail.w + "/apps.json");
    const news = e => { try { const d = JSON.parse(e.data), k = d.path.slice(1); apps.take(k ? { ...apps.data, [k]: d.data } : e.type === "patch" ? { ...apps.data, ...d.data } : d.data); } catch { } };
    ear2.addEventListener("put", news); ear2.addEventListener("patch", news);
  }
  function close() { if (ear) { ear.close(); ear = null; } if (ear2) { ear2.close(); ear2 = null; } }
  document.addEventListener("visibilitychange", () => document.hidden ? close() : open());
  setInterval(() => { if (mail && !document.hidden) check(); }, 5000);
  return {
    async start(fn) {
      tell = fn; const m = await store.flag("mail");
      if (!m) return false;
      if (!mail || mail.r !== m.r || mail.k !== m.k) { close(); mail = m; key = await crypto.subtle.importKey("raw", bin(m.k), "AES-GCM", false, ["encrypt", "decrypt"]); pc.data = null; }
      open(); return true;
    },
    ask: w => put(mail.w + "/ask", { w, at: stamp }),
    now: () => Date.now() + pc.skew,
    get place() { return mail ? mail.u + "/rooms/" + mail.w + "/apps/at.json" : ""; },
    refreshed: at => put(mail.w + "/apps/at", at || stamp),
    // Talking to him. Both ways it is locked, and it only lies in the mailbox until it is read.
    get tied() { return !!key; },
    tell: async o => put(mail.r + "/talk/q", { c: await lock(o), s: stamp }),
    hear(fn) {
      const e = new EventSource(mail.u + "/rooms/" + mail.r + "/talk/a.json");
      e.addEventListener("put", async m => { const d = JSON.parse(m.data).data; if (d && d.c) try { fn(await unlock(d)); } catch { } });
      return () => e.close();
    },
    // A photo for the PC. It goes in pieces, each one locked and marked with its place, and the PC empties the mailbox after it.
    async photo(file, step) {
      const all = new Uint8Array(await file.arrayBuffer()), id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => (b % 36).toString(36)).join("");
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", all)), b => b.toString(16).padStart(2, "0")).join("");
      const b64 = u => new Promise((y, n) => { const f = new FileReader(); f.onload = () => y(f.result.slice(f.result.indexOf(",") + 1).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")); f.onerror = n; f.readAsDataURL(new Blob([u])); });
      let part = 180 * 1024, where = "photo", n = 0, next = 0, ok = 0, gone = null;
      const send = async i => {
        const head = new TextEncoder().encode(id + "|" + String(i).padStart(5, "0")), cut = all.subarray(i * part, (i + 1) * part), plain = new Uint8Array(22 + cut.length); plain.set(head); plain.set(cut, 22);
        const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain)), box = new Uint8Array(12 + c.length); box.set(iv); box.set(c, 12);
        const r = await fetch(mail.u + "/rooms/" + mail.r + "/" + where + "/" + id + "/" + i + ".json?print=silent", { method: "PUT", body: JSON.stringify({ c: await b64(box), s: stamp }) }); if (!r.ok) throw Object.assign(new Error("mailbox " + r.status), { code: r.status });
      };
      // The first piece shows what the mailbox takes: the place, and how much at once.
      for (const [w, p] of [["photo", 180], ["talk/p", 180], ["photo", 36], ["talk/p", 36]]) { where = w; part = p * 1024; try { await send(0); gone = null; break; } catch (e) { gone = e; if (!e.code || e.code >= 500) break; } }
      if (gone) throw gone;
      n = Math.ceil(all.length / part); next = 1; ok = 1; step(ok / n);
      const drop = () => put(mail.r + "/" + where + "/" + id, null).catch(() => { });
      try {
        await Promise.all([0, 1, 2].map(async () => { while (next < n) { const i = next++; for (let go = 0; ; go++) try { await send(i); break; } catch (e) { if (go > 2) throw e; await new Promise(y => setTimeout(y, 700)); } step(++ok / n); } }));
        return await new Promise((yes, no) => {
          let late = 0; const off = this.hear(a => { if (a.id !== id) return; clearTimeout(late); off(); a.st === "done" ? yes(String(a.x || "Got it.")) : no(new Error(String(a.x || "lost"))); });
          late = setTimeout(() => { off(); no(new Error("no answer")); }, 60000 + n * 400);
          this.tell({ id, x: "photo", at: Math.round(Date.now() + pc.skew), pic: { id, type: file.type, size: all.length, n, hash, where, when: file.lastModified || 0 } }).catch(e => { clearTimeout(late); off(); no(e); });
        });
      } catch (e) { drop(); throw e; }
    },
    // What the PC sent. It lies in the mailbox in locked pieces until this phone has all of them, then the mailbox is emptied.
    box(fn) {
      let busy = false, again = false;
      const look = async () => { if (busy) { again = true; return; } busy = true; do { again = false; try { const d = await (await fetch(mail.u + "/rooms/" + mail.r + "/photo/box.json")).json(), l = []; for (const k in d || {}) try { const a = await unlock(d[k]); if (a.id === k && /^[a-z0-9]{16}$/.test(k) && a.n > 0 && a.n < 400 && a.size > 0 && a.size <= 45e6) l.push({ ...a, s: d[k].s }); } catch { } if (l.length) await fn(l.sort((a, b) => a.s - b.s)); } catch { } } while (again); busy = false; };
      const e = new EventSource(mail.u + "/rooms/" + mail.r + "/photo/box.json"), news = m => { try { if (JSON.parse(m.data).data) look(); } catch { } };
      e.addEventListener("put", news); e.addEventListener("patch", news); return () => e.close();
    },
    async grab(a, step) {
      const all = new Uint8Array(a.size), part = 180 * 1024; let next = 0, ok = 0;
      const one = async i => {
        const r = await fetch(mail.u + "/rooms/" + mail.r + "/photo/" + a.id + "/" + i + ".json"); if (!r.ok) throw new Error("mailbox " + r.status); const d = await r.json(); if (!d || !d.c) throw new Error("a piece is missing");
        const raw = bin(d.c), p = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.subarray(0, 12) }, key, raw.subarray(12)));
        if (new TextDecoder().decode(p.subarray(0, 22)) !== a.id + "|" + String(i).padStart(5, "0") || i * part + p.length - 22 > a.size) throw new Error("a piece is wrong"); all.set(p.subarray(22), i * part);
      };
      await Promise.all([0, 1, 2, 3].map(async () => { while (next < a.n) { const i = next++; for (let go = 0; ; go++) try { await one(i); break; } catch (e) { if (go > 2 || e.message.startsWith("a piece")) throw e; await new Promise(y => setTimeout(y, 700)); } step(++ok / a.n); } }));
      if (Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", all)), b => b.toString(16).padStart(2, "0")).join("") !== a.hash) throw new Error("a piece is wrong");
      return new Blob([all], { type: a.type });
    },
    toss: id => Promise.all([put(mail.r + "/photo/box/" + id, null), put(mail.r + "/photo/" + id, null)]).catch(() => { }),
    wipe: () => put(mail.r + "/talk", null).catch(() => { }),
  };
})();
