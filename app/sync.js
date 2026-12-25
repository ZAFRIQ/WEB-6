/* ════════════════════════════════════════════════════════════
   Zafriq app: phone and laptop sync through Supabase (free plan).
   Talks to Supabase's own web addresses directly, so no extra library
   has to load. The database address and public key are typed in
   Settings on each device; nothing about the business is stored in
   this code.
   ════════════════════════════════════════════════════════════ */
const Sync = (() => {
  const CFG_KEY = 'zafriq_sync_v2';
  let cfg = read();

  function read(){ try{ return JSON.parse(localStorage.getItem(CFG_KEY)) || {}; }catch(e){ return {}; } }
  function write(){ localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); }
  function base(){ return (cfg.url || '').replace(/\/+$/, ''); }

  async function call(path, opts = {}, auth = true){
    const headers = Object.assign({ apikey: cfg.key, 'Content-Type': 'application/json' }, opts.headers || {});
    if (auth){ await ensureFresh(); headers.Authorization = 'Bearer ' + cfg.session.access_token; }
    const resp = await fetch(base() + path, Object.assign({}, opts, { headers }));
    const text = await resp.text();
    let body = null; try{ body = text ? JSON.parse(text) : null; }catch(e){ body = text; }
    if (!resp.ok){
      const msg = (body && (body.error_description || body.msg || body.message || body.error)) || ('Error ' + resp.status);
      const err = new Error(msg); err.status = resp.status; throw err;
    }
    return body;
  }

  function keepSession(s){
    cfg.session = {
      access_token: s.access_token,
      refresh_token: s.refresh_token,
      expires_at: Date.now() + (s.expires_in || 3600) * 1000,
      user_id: s.user && s.user.id,
      email: s.user && s.user.email
    };
    write();
  }

  async function ensureFresh(){
    if (!cfg.session) throw new Error('Not signed in');
    if (Date.now() < cfg.session.expires_at - 60000) return;
    const s = await call('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', body: JSON.stringify({ refresh_token: cfg.session.refresh_token })
    }, false);
    keepSession(s);
  }

  return {
    configured(){ return !!(cfg.url && cfg.key); },
    signedIn(){ return !!(cfg.session && cfg.session.access_token); },
    email(){ return cfg.session && cfg.session.email; },
    url(){ return cfg.url || ''; },
    key(){ return cfg.key || ''; },

    async signIn(url, key, email, password){
      cfg.url = url.trim(); cfg.key = key.trim(); write();
      const s = await call('/auth/v1/token?grant_type=password', {
        method: 'POST', body: JSON.stringify({ email: email.trim(), password })
      }, false);
      keepSession(s);
    },

    signOut(){ delete cfg.session; write(); },

    /* Signed-in call to the database, used for Edward's leads. */
    api(path, opts){ return call(path, opts || {}, true); },

    userId(){ return cfg.session && cfg.session.user_id; },

    /* Receipt photos in the private "receipts" storage folder. */
    async storageUpload(bucket, path, blob, type){
      await ensureFresh();
      const resp = await fetch(base() + '/storage/v1/object/' + bucket + '/' + path, {
        method: 'POST',
        headers: { apikey: cfg.key, Authorization: 'Bearer ' + cfg.session.access_token, 'Content-Type': type || 'image/jpeg', 'x-upsert': 'true' },
        body: blob
      });
      if (!resp.ok){
        let msg = 'Error ' + resp.status;
        try{ const b = await resp.json(); msg = b.message || b.error || msg; }catch(e){}
        const err = new Error(msg); err.status = resp.status; throw err;
      }
    },
    async storageSign(bucket, path, seconds){
      const b = await call('/storage/v1/object/sign/' + bucket + '/' + path, { method: 'POST', body: JSON.stringify({ expiresIn: seconds || 3600 }) });
      const rel = b && (b.signedURL || b.signedUrl);
      if (!rel) throw new Error('No photo link');
      return base() + '/storage/v1' + (rel.startsWith('/') ? rel : '/' + rel);
    },
    async storageDelete(bucket, path){
      await ensureFresh();
      // No Content-Type header here: Supabase refuses an empty JSON body.
      const resp = await fetch(base() + '/storage/v1/object/' + bucket + '/' + path, {
        method: 'DELETE', headers: { apikey: cfg.key, Authorization: 'Bearer ' + cfg.session.access_token }
      });
      if (!resp.ok && resp.status !== 404){ const err = new Error('Error ' + resp.status); err.status = resp.status; throw err; }
    },

    /* Returns {data, updated_at} or null when nothing is saved online yet. */
    async pull(){
      const rows = await call('/rest/v1/zafriq_store?select=data,updated_at&user_id=eq.' + encodeURIComponent(cfg.session.user_id));
      return rows && rows.length ? rows[0] : null;
    },

    async push(data, updatedAt){
      await call('/rest/v1/zafriq_store?on_conflict=user_id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ user_id: cfg.session.user_id, data, updated_at: updatedAt })
      });
    }
  };
})();
