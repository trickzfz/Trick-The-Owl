// Prayer times (JAKIM, sent by your PC once a day and kept on this phone) and festive days.
const days = (() => {
  let zone = "", birth = "", on = true, map = new Map(), at = 0, busy = false;
  const MIN = 60000, SLOTS = [3, 5, 6, 7, 8], NAMES = { 3: "Subuh", 5: "Zohor", 6: "Asar", 7: "Maghrib", 8: "Isyak" };
  const MOON = { 20270206: "cny", 20270207: "cny", 20280126: "cny", 20280127: "cny", 20290213: "cny", 20290214: "cny", 20271028: "lights", 20281017: "lights", 20291105: "lights" };
  const FIXED = { "08-31": "merdeka", "09-16": "malaysia", "01-01": "year", "12-24": "xmas", "12-25": "xmas" };
  const two = n => String(n).padStart(2, "0"), keyOf = d => d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate();
  const clock = m => (Math.floor(m / 60) % 12 || 12) + ":" + two(m % 60) + (m < 720 ? " AM" : " PM");
  // The times are in Malaysian time, wherever the phone is.
  const local = (now = Date.now()) => { const d = new Date(now + 480 * MIN); return { key: d.getUTCFullYear() * 1e4 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(), week: d.getUTCDay(), zero: Math.floor((now + 480 * MIN) / 864e5) * 864e5 - 480 * MIN, now }; };
  function read(j) {
    if (!j || typeof j.d !== "string") return;
    zone = j.z || ""; birth = /^\d\d-\d\d$/.test(j.b) ? j.b : ""; on = j.pray !== false; map = new Map();
    for (const row of j.d.split(";")) { const p = row.split(",").map(Number); if (p.length === 9 && p.every(Number.isFinite)) map.set(p[0], p); }
  }
  const name = (slot, week) => slot === 5 && week === 5 ? "Jumaat" : NAMES[slot];
  return {
    async load() { read(await store.flag("days")); },
    // Asks the mailbox at most every 3 hours.
    async fresh(get) {
      if (busy || Date.now() - at < 3 * 36e5) return;
      busy = true;
      try { const j = await get(); at = Date.now(); if (j) { read(j); await store.flag("days", j); } } catch { at = Date.now() - 3 * 36e5 + 60000; } finally { busy = false; }
    },
    today() {
      const l = local(), t = map.get(l.key); if (!t || !on) return null;
      const list = SLOTS.map(i => ({ name: name(i, l.week), at: l.zero + t[i] * MIN, text: clock(t[i]) }));
      let next = list.find(p => p.at > l.now);
      if (!next) { const n = local(l.zero + 30 * 36e5), u = map.get(n.key); if (u) next = { name: "Subuh", at: n.zero + u[3] * MIN, text: clock(u[3]), tomorrow: true }; }
      const last = list.filter(p => p.at <= l.now).pop();
      return { list, next, now: last && l.now - last.at < 5 * MIN ? last : null, fast: Math.floor(t[1] / 100) % 100 === 9, imsak: l.zero + t[2] * MIN, imsakText: clock(t[2]), iftar: l.zero + t[7] * MIN, zone };
    },
    quiet() { const t = this.today(); return !!(t && t.now); },
    fest(d) {
      const day = two(d.getMonth() + 1) + "-" + two(d.getDate()), key = keyOf(d);
      if (birth && day === birth) return "birth";
      const t = map.get(key), h = t ? t[1] % 1e4 : 0;
      return h >= 1001 && h <= 1003 ? "raya" : h === 1210 ? "haji" : MOON[key] || FIXED[day] || "";
    },
  };
})();
