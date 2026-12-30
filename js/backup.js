/* Full backup and restore points.
   Full backup: one .zip holding the Excel workbook, an exact copy of the data (backup.json) and every progress photo.
   Restore points: a few automatic copies of the data kept inside the app (IndexedDB), so a bad import or an
   accidental erase can be undone. Nothing here is uploaded anywhere. */
(function (root) {
  const isNode = typeof require !== "undefined" && typeof module !== "undefined" && module.exports;
  const FT = isNode ? {} : root.FT || (root.FT = {});
  const X = isNode ? require("./xlsx.js") : FT;
  const Store = isNode ? require("./store.js") : FT.Store;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const FORMAT = "fitness-tracker-full-backup";
  const safe = (s) => String(s).replace(/[^A-Za-z0-9_-]/g, "_");

  /* data: the app's data object. getPhoto(id) -> Promise<Uint8Array|null>.
     Returns { bytes, photoCount, missing } where missing counts photos listed in the log but not found on the phone. */
  async function buildFull(data, today, getPhoto, nowIso) {
    const files = [], manifest = {}, used = new Set();
    let missing = 0;
    for (const p of data.photos || []) {
      let b = null;
      try { b = await getPhoto(p.id); } catch (e) { b = null; }
      if (!b || !b.length) { missing++; continue; }
      let path = "photos/" + safe(p.id) + ".jpg";
      for (let i = 2; used.has(path); i++) path = "photos/" + safe(p.id) + "-" + i + ".jpg";
      used.add(path); manifest[p.id] = path; files.push({ name: path, data: b });
    }
    const readme = "Fitness Tracker full backup, saved " + nowIso + "\r\n\r\n" +
      "Fitness-Tracker-" + today + ".xlsx   Your daily summary, food log, workouts, weight, steps and goals. Open it in Excel.\r\n" +
      "photos/                              Your progress photos.\r\n" +
      "backup.json                          An exact copy of your data. The app reads this to restore everything.\r\n\r\n" +
      "To restore: open Fitness Tracker, go to Settings, tap Import backup and choose this .zip file. Keep it zipped.\r\n";
    const meta = { format: FORMAT, version: 1, createdAt: nowIso, photos: manifest, data };
    const all = [
      { name: "README.txt", data: enc.encode(readme) },
      { name: "backup.json", data: enc.encode(JSON.stringify(meta)) },
      { name: "Fitness-Tracker-" + today + ".xlsx", data: Store.exportBytes(data, today) },
      ...files,
    ];
    return { bytes: X.zipStore(all), photoCount: files.length, missing };
  }

  /* Returns null when the file is not a full backup (for example a plain Excel workbook). */
  async function readFull(bytes) {
    const e = await X.unzip(bytes);
    if (!e["backup.json"]) return null;
    let meta;
    try { meta = JSON.parse(dec.decode(e["backup.json"])); } catch (err) { throw new Error("This backup file is damaged."); }
    if (!meta || meta.format !== FORMAT || !meta.data || typeof meta.data !== "object") throw new Error("This backup file is damaged or not from this app.");
    if (meta.version > 1) throw new Error("This backup was made by a newer version of the app. Update the app first.");
    const photos = [];
    let missing = 0;
    for (const id of Object.keys(meta.photos || {})) {
      const b = e[meta.photos[id]];
      if (b && b.length) photos.push({ id, bytes: b }); else missing++;
    }
    return { data: Store.normalize(meta.data), photos, missing, createdAt: meta.createdAt || null };
  }

  // ---------- restore points (browser only) ----------
  const DB = "ft.backups", ST = "snaps", KEEP = { auto: 6, "before-restore": 2 };
  let dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      if (!root.indexedDB) { reject(new Error("This browser cannot keep restore points.")); return; }
      let req;
      try { req = root.indexedDB.open(DB, 1); } catch (e) { reject(new Error("This browser cannot keep restore points.")); return; }
      req.onupgradeneeded = () => { req.result.createObjectStore(ST, { keyPath: "id" }); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(new Error("Restore points are not available here."));
      req.onblocked = () => reject(new Error("Restore points are busy. Close other tabs of this app."));
    });
    dbp.catch(() => { dbp = null; });
    return dbp;
  }
  function run(mode, fn) {
    return open().then((db) => new Promise((resolve, reject) => {
      const t = db.transaction(ST, mode), req = fn(t.objectStore(ST));
      t.oncomplete = () => resolve(req && req.result);
      t.onerror = () => reject(t.error || new Error("Could not use restore points."));
      t.onabort = () => reject(t.error || new Error("Could not save a restore point. The phone may be out of space."));
    }));
  }
  async function snapList() { return ((await run("readonly", (s) => s.getAll())) || []).sort((a, b) => (a.id < b.id ? 1 : -1)); }
  async function snapAdd(rec) {
    await run("readwrite", (s) => s.put(rec));
    const all = await snapList(), drop = [];
    for (const kind of Object.keys(KEEP)) all.filter((r) => r.kind === kind).slice(KEEP[kind]).forEach((r) => drop.push(r.id));
    if (drop.length) await run("readwrite", (s) => { drop.forEach((id) => s.delete(id)); });
  }
  const snapClear = () => run("readwrite", (s) => s.clear());

  const api = { FORMAT, buildFull, readFull, snapList, snapAdd, snapClear };
  if (isNode) module.exports = api; else FT.Backup = api;
})(typeof self !== "undefined" ? self : this);
