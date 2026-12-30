/* Progress photos: pictures are kept in the phone's own database (IndexedDB), never uploaded.
   Each photo is stored twice: a full-size copy (long edge 1280 px) and a small thumbnail (long edge 360 px). */
(function (root) {
  const DB = "ft.photos", STORE = "blobs";
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      if (!root.indexedDB) { reject(new Error("This browser cannot store photos.")); return; }
      let req;
      try { req = root.indexedDB.open(DB, 1); } catch (e) { reject(new Error("This browser cannot store photos.")); return; }
      req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(new Error("Photo storage is not available here."));
      req.onblocked = () => reject(new Error("Photo storage is busy. Close other tabs of this app."));
    });
    dbp.catch(() => { dbp = null; });
    return dbp;
  }
  function run(mode, fn) {
    return open().then((db) => new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode), store = t.objectStore(STORE), req = fn(store);
      t.oncomplete = () => resolve(req && req.result);
      t.onerror = () => reject(t.error || new Error("Could not use photo storage."));
      t.onabort = () => reject(t.error || new Error("Could not save the photo. The phone may be out of space."));
    }));
  }
  const put = (key, blob) => run("readwrite", (s) => s.put(blob, key));
  const get = (key) => run("readonly", (s) => s.get(key));
  const del = (keys) => run("readwrite", (s) => { keys.forEach((k) => s.delete(k)); });
  const clear = () => run("readwrite", (s) => s.clear());
  const count = () => run("readonly", (s) => s.count());
  const keys = () => run("readonly", (s) => s.getAllKeys());

  /* Read a picture file and scale it down. Returns a JPEG blob. */
  function shrink(file, edge, quality) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        try {
          const w = img.naturalWidth, h = img.naturalHeight;
          if (!w || !h) throw new Error("empty");
          const k = Math.min(1, edge / Math.max(w, h)), c = root.document.createElement("canvas");
          c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          c.toBlob((b) => { URL.revokeObjectURL(url); b ? resolve(b) : reject(new Error("Could not process that photo.")); }, "image/jpeg", quality);
        } catch (e) { URL.revokeObjectURL(url); reject(new Error("Could not process that photo.")); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That file is not a photo this browser can read.")); };
      img.src = url;
    });
  }
  /* Save a picture under an id. Rolls back if the second copy fails. */
  async function save(id, file) {
    const full = await shrink(file, 1280, 0.82), thumb = await shrink(file, 360, 0.78);
    await put(id, full);
    try { await put("t:" + id, thumb); } catch (e) { await del([id]).catch(() => {}); throw e; }
    return { bytes: full.size + thumb.size };
  }
  /* Put back a full-size picture exactly as it was saved (used by a full-backup restore) and rebuild its thumbnail. */
  async function restore(id, blob) {
    const thumb = await shrink(blob, 360, 0.78);
    await put(id, blob);
    try { await put("t:" + id, thumb); } catch (e) { await del([id]).catch(() => {}); throw e; }
  }
  const remove = (id) => del([id, "t:" + id]);

  root.FT = Object.assign(root.FT || {}, { Photos: { open, put, get, del, clear, count, keys, shrink, save, restore, remove } });
})(self);
