// The last 30 alerts, kept on this phone only.
const store = (() => {
  const open = () => new Promise((yes, no) => {
    const r = indexedDB.open("trick", 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("alerts", { autoIncrement: true }); r.result.createObjectStore("flags"); };
    r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error);
  });
  const run = async (name, mode, work) => {
    const db = await open();
    return new Promise((yes, no) => {
      const t = db.transaction(name, mode), r = work(t.objectStore(name));
      t.oncomplete = () => { db.close(); yes(r && r.result); }; t.onerror = () => { db.close(); no(t.error); };
    });
  };
  return {
    all: () => run("alerts", "readonly", s => s.getAll()).then(a => a.reverse()).catch(() => []),
    add: async a => {
      await run("alerts", "readwrite", s => s.add(a));
      const keys = await run("alerts", "readonly", s => s.getAllKeys());
      if (keys.length > 30) await run("alerts", "readwrite", s => s.delete(IDBKeyRange.upperBound(keys[keys.length - 31])));
    },
    clear: () => run("alerts", "readwrite", s => s.clear()),
    flag: (k, v) => v === undefined ? run("flags", "readonly", s => s.get(k)).catch(() => false) : run("flags", "readwrite", s => s.put(v, k)),
    drop: k => run("flags", "readwrite", s => s.delete(k)).catch(() => { }),
  };
})();
