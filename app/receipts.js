/* ════════════════════════════════════════════════════════════
   Zafriq app: receipt photos.
   A photo is shrunk on the device (longest side 1400 px, JPEG), kept on the
   device first, and sent to a private "receipts" folder in your own Supabase
   project once you are signed in and online. Only your login can see it.
   At roughly 150 KB a photo, Supabase's free 1 GB holds several thousand.
   No receipt or business detail is stored in this file.
   ════════════════════════════════════════════════════════════ */
const Receipts = (() => {
  const DB_NAME = 'zafriq_receipts', STORE = 'photos', BUCKET = 'receipts';
  const MAX_SIDE = 1400, QUALITY = 0.7, MAX_PDF = 3 * 1024 * 1024;
  const FREE_BYTES = 1024 * 1024 * 1024;
  let dbp = null, uploading = false, lastError = '';
  const urls = {};   // id -> {url, until}

  function idb(){
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      if (!('indexedDB' in window)) { rej(new Error('This browser cannot keep photos')); return; }
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function tx(mode, fn){
    const db = await idb();
    return new Promise((res, rej) => {
      const t = db.transaction(STORE, mode), s = t.objectStore(STORE);
      const out = fn(s);
      t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
      t.onerror = () => rej(t.error);
    });
  }
  const putLocal = rec => tx('readwrite', s => s.put(rec));
  const getLocal = id => tx('readonly', s => s.get(id));
  const delLocal = id => tx('readwrite', s => s.delete(id));

  function shrink(file){
    return new Promise((res, rej) => {
      const img = new Image(), u = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u);
        c.toBlob(b => b ? res(b) : rej(new Error('Could not read that photo')), 'image/jpeg', QUALITY);
      };
      img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('Could not read that photo')); };
      img.src = u;
    });
  }

  function remotePath(r){ return (typeof Sync !== 'undefined' && Sync.userId() ? Sync.userId() : 'me') + '/' + r.id + (r.type === 'application/pdf' ? '.pdf' : '.jpg'); }

  return {
    FREE_BYTES,
    error(){ return lastError; },

    /* Takes a picked file and returns the small record kept on the expense. */
    async add(file){
      const isPdf = file.type === 'application/pdf';
      if (isPdf && file.size > MAX_PDF) throw new Error('That PDF is over 3 MB');
      if (!isPdf && !/^image\//.test(file.type)) throw new Error('Please choose a photo or a PDF');
      const blob = isPdf ? file : await shrink(file);
      const rec = { id: uid(), type: isPdf ? 'application/pdf' : 'image/jpeg', size: blob.size, added: isoToday() };
      await putLocal({ id: rec.id, blob, type: rec.type });
      return rec;
    },

    /* A link that shows the photo: from this device if it is here, otherwise a short-lived link from Supabase. */
    async url(r){
      try{ const loc = await getLocal(r.id); if (loc && loc.blob) return URL.createObjectURL(loc.blob); }catch(e){}
      if (!r.path) return '';
      if (urls[r.id] && urls[r.id].until > Date.now()) return urls[r.id].url;
      if (typeof Sync === 'undefined' || !Sync.signedIn() || !navigator.onLine) return '';
      const u = await Sync.storageSign(BUCKET, r.path, 3600);
      urls[r.id] = { url: u, until: Date.now() + 50 * 60000 };
      return u;
    },

    async remove(r){
      try{ await delLocal(r.id); }catch(e){}
      if (r.path && typeof Sync !== 'undefined' && Sync.signedIn() && navigator.onLine){
        try{ await Sync.storageDelete(BUCKET, r.path); }catch(e){}
      }
    },

    /* Sends photos that are only on this device. Returns true if any record changed. */
    async uploadPending(expenses){
      if (uploading || typeof Sync === 'undefined' || !Sync.signedIn() || !navigator.onLine) return false;
      uploading = true; let changed = false;
      try{
        for (const e of expenses){
          for (const r of (e.receipts || [])){
            if (r.path) continue;
            const loc = await getLocal(r.id);
            if (!loc || !loc.blob) continue;          // taken on another device and not sent yet
            const path = remotePath(r);
            await Sync.storageUpload(BUCKET, path, loc.blob, r.type);
            r.path = path; changed = true;
          }
        }
        lastError = '';
      }catch(err){
        const m = String(err && err.message || err);
        lastError = /bucket not found|not found|row-level security|policy/i.test(m) ? 'not_on' : m;
      }finally{ uploading = false; }
      return changed;
    },

    async localIds(){ try{ const db = await idb(); return await new Promise(res=>{ const q=db.transaction(STORE).objectStore(STORE).getAllKeys(); q.onsuccess=()=>res(q.result||[]); q.onerror=()=>res([]); }); }catch(e){ return []; } }
  };
})();
