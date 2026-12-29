/* Workink web - sincronizacion con la carpeta privada de la app en Drive (appDataFolder).
 * Misma logica que Android (Sync/SyncPlan/PageMerge/LineMerge) y que el Kindle (workink_sync.lua):
 * por cada archivo se comparan local, remoto y "base" (lo que quedo igual la ultima vez).
 * Acceso: OAuth de Google por redireccion (sin secretos en la pagina). Google vuelve a cb.html,
 * que reenvia el permiso a la app.
 */
'use strict';

// Cliente OAuth "Aplicacion web" del proyecto de Google Cloud "workink" (el mismo que usa el Kindle).
const OAUTH_CLIENT_ID = '125647898121-pmsm7l5ol9mvkcm68gs9o5alfccdqeea.apps.googleusercontent.com';
const OAUTH_REDIRECT = 'https://pipiolo.github.io/workink-privacidad/cb.html';
const OAUTH_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

const Auth = {
  get token() {
    try {
      const t = JSON.parse(localStorage.getItem('workink.token') || 'null');
      return t && t.exp > Date.now() + 60000 ? t.value : null;
    } catch (e) { return null; }
  },
  get connected() { return localStorage.getItem('workink.connected') === '1'; },
  get needsReconnect() { return localStorage.getItem('workink.reconnect') === '1'; },
  clientId() { return OAUTH_CLIENT_ID || localStorage.getItem('workink.clientId') || ''; },

  /** Va a Google. silent: sin preguntar (si ya se dio permiso antes). */
  start(silent) {
    const nonce = Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('workink.nonce', nonce);
    localStorage.setItem('workink.silent', silent ? '1' : '0');
    const q = new URLSearchParams({
      client_id: this.clientId(),
      redirect_uri: OAUTH_REDIRECT,
      response_type: 'token',
      scope: OAUTH_SCOPE,
      include_granted_scopes: 'true',
      state: 'workinkweb-' + nonce,
    });
    if (silent) q.set('prompt', 'none');
    const hint = localStorage.getItem('workink.hint');
    if (hint) q.set('login_hint', hint);
    location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + q.toString();
  },

  /** Al volver de Google: recoge el permiso del fragmento de la direccion. Devuelve 'ok', 'error' o null. */
  takeFromUrl() {
    if (!location.hash || location.hash.indexOf('state=workinkweb-') < 0) return null;
    const p = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, '', location.pathname + location.search);
    const nonce = localStorage.getItem('workink.nonce');
    const silent = localStorage.getItem('workink.silent') === '1';
    localStorage.removeItem('workink.nonce');
    if (!nonce || p.get('state') !== 'workinkweb-' + nonce) return 'error';
    if (p.get('access_token')) {
      const exp = Date.now() + (Number(p.get('expires_in')) || 3600) * 1000;
      localStorage.setItem('workink.token', JSON.stringify({ value: p.get('access_token'), exp }));
      localStorage.setItem('workink.connected', '1');
      localStorage.removeItem('workink.reconnect');
      return 'ok';
    }
    if (silent) localStorage.setItem('workink.reconnect', '1');
    return 'error:' + (p.get('error') || '?');
  },

  disconnect() {
    for (const k of ['workink.token', 'workink.connected', 'workink.reconnect']) localStorage.removeItem(k);
  },
};

// ---------------------------------------------------------------- Drive
function driveApi(token) {
  const API = 'https://www.googleapis.com/drive/v3/files';
  const auth = (h) => Object.assign({ Authorization: 'Bearer ' + token }, h || {});
  async function check(r) {
    if (r.status === 401) { localStorage.removeItem('workink.token'); throw new Error('caducado'); }
    if (!r.ok) throw new Error('Drive ' + r.status + ': ' + (await r.text()).slice(0, 200));
    return r;
  }
  return {
    async list() {
      const out = new Map();
      let page = null;
      do {
        const q = new URLSearchParams({ spaces: 'appDataFolder', pageSize: '1000',
          fields: 'nextPageToken,files(id,name,md5Checksum)' });
        if (page) q.set('pageToken', page);
        const r = await check(await fetch(API + '?' + q, { headers: auth() }));
        const o = await r.json();
        for (const f of o.files || []) out.set(f.name, { id: f.id, md5: f.md5Checksum || '' });
        page = o.nextPageToken;
      } while (page);
      return out;
    },
    async download(id) {
      const r = await check(await fetch(API + '/' + id + '?alt=media', { headers: auth(), cache: 'no-store' }));
      return r.arrayBuffer();
    },
    async upload(name, id, data) {
      const boundary = 'wk' + Date.now() + Math.floor(Math.random() * 1e6);
      const meta = { name };
      if (!id) meta.parents = ['appDataFolder'];
      const body = new Blob([
        '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) +
        '\r\n--' + boundary + '\r\nContent-Type: application/octet-stream\r\n\r\n',
        new Uint8Array(data),
        '\r\n--' + boundary + '--',
      ]);
      const u = 'https://www.googleapis.com/upload/drive/v3/files' + (id ? '/' + id : '') + '?uploadType=multipart&fields=id';
      const r = await check(await fetch(u, { method: id ? 'PATCH' : 'POST', body,
        headers: auth({ 'Content-Type': 'multipart/related; boundary=' + boundary }) }));
      return (await r.json()).id;
    },
    async remove(id) {
      const r = await fetch(API + '/' + id, { method: 'DELETE', headers: auth() });
      if (r.status === 401) throw new Error('caducado');
      if (r.status >= 400 && r.status !== 404) throw new Error('Drive ' + r.status);
    },
  };
}

// ---------------------------------------------------------------- decisiones y combinaciones
function syncDecide(l, r, b) {
  if (l === r) return 'NONE';
  if (r === b) return l == null ? 'DELETE_REMOTE' : 'UPLOAD';
  if (l === b) return r == null ? 'DELETE_LOCAL' : 'DOWNLOAD';
  if (l == null) return 'DOWNLOAD';
  if (r == null) return 'UPLOAD';
  return 'MERGE';
}

const bkey = (u8) => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return s; };

function samePage(a, b) {
  const ca = a ? bkey(a.checks) : '\0'.repeat(8), cb = b ? bkey(b.checks) : '\0'.repeat(8);
  if (ca !== cb) return false;
  const sa = a ? a.strokes : [], sb = b ? b.strokes : [];
  if (sa.length !== sb.length) return false;
  for (let i = 0; i < sa.length; i++) if (bkey(sa[i]) !== bkey(sb[i])) return false;
  return true;
}

/** Combina dos versiones de una hoja trazo a trazo (como PageMerge). */
function pageMerge(base, loc, rem) {
  if (samePage(rem, base)) return loc;
  if (samePage(loc, base)) return rem;
  const set = (p) => new Set(p ? p.strokes.map(bkey) : []);
  const inB = set(base), inL = set(loc), inR = set(rem);
  const out = [], placed = new Set();
  for (const s of loc.strokes) {
    const k = bkey(s);
    if (!(inB.has(k) && !inR.has(k)) && !placed.has(k)) { placed.add(k); out.push(s); }
  }
  for (const s of rem.strokes) {
    const k = bkey(s);
    if (!(inB.has(k) && !inL.has(k)) && !placed.has(k)) { placed.add(k); out.push(s); }
  }
  const bc = base ? base.checks : new Uint8Array(8);
  const checks = new Uint8Array(8);
  for (let i = 0; i < 8; i++) {
    for (let bit = 0; bit < 8; bit++) {
      const m = 1 << bit;
      const bv = bc[i] & m, lv = loc.checks[i] & m, rv = rem.checks[i] & m;
      checks[i] |= (lv !== bv) ? lv : rv;
    }
  }
  return { checks, strokes: out };
}

/** Une tres versiones de un archivo de lineas (reuniones) como conjuntos de lineas (como LineMerge). */
function lineMerge(base, loc, rem) {
  const lines = (t) => (t || '').split('\n').filter((l) => /\S/.test(l));
  const b = lines(base), l = lines(loc), r = lines(rem);
  const sb = new Set(b), sl = new Set(l), sr = new Set(r);
  const out = [], seen = new Set();
  for (const x of l) if (!(sb.has(x) && !sr.has(x)) && !seen.has(x)) { seen.add(x); out.push(x); }
  for (const x of r) if (!(sb.has(x) && !sl.has(x)) && !seen.has(x)) { seen.add(x); out.push(x); }
  return out.length ? out.join('\n') + '\n' : '';
}

// ---------------------------------------------------------------- sincronizar
const Sync = {
  running: false,
  last: Number(localStorage.getItem('workink.lastSync') || 0),

  /** Devuelve {up, down, merged, del_local, del_remote, errors, first_error}. */
  async run(progress) {
    const token = Auth.token;
    if (!token) throw new Error('caducado');
    if (this.running) return null;
    this.running = true;
    try {
      const drive = driveApi(token);
      const res = { up: 0, down: 0, merged: 0, del_local: 0, del_remote: 0, errors: 0, first_error: null };
      const remote = await drive.list();
      const base = await DB.all('base');
      const valid = (n) => n === 'tasks.dat' || n === 'meetings.txt' || /^p_[\w-]+\.ink$/.test(n);
      const names = new Set();
      for (const k of Store.keys()) names.add('p_' + k + '.ink');
      for (const k of base.keys()) names.add(k);
      for (const k of remote.keys()) names.add(k);
      names.add('tasks.dat'); names.add('meetings.txt');
      const list = [...names].filter(valid).sort();
      const enc = (t) => utf8enc.encode(t).buffer;

      const localOf = (name) => {
        if (name === 'tasks.dat') return Store.tasksBuf;
        if (name === 'meetings.txt') return Store.meetText ? enc(Store.meetText) : null;
        return Store.raw.get(name.slice(2, -4)) || null;
      };
      const writeLocal = async (name, data) => {
        if (name === 'tasks.dat') return Store.setTasksRaw(data);
        if (name === 'meetings.txt') return Store.setMeetingsRaw(utf8dec.decode(data));
        return Store.putRaw(name.slice(2, -4), data);
      };
      const setBase = (name, data) => data ? DB.put('base', name, data) : DB.del('base', name);
      const sum = (buf) => buf ? md5(new Uint8Array(buf)) : null;

      for (let i = 0; i < list.length; i++) {
        const name = list[i];
        if (progress) progress(i + 1, list.length);
        try {
          const ldata = localOf(name);
          const l = sum(ldata);
          const bdata = base.get(name) || null;
          const b = sum(bdata);
          const rem = remote.get(name);
          let r = rem ? (rem.md5 || '?') : null;
          const op = syncDecide(l, r, b);
          const isFile = name === 'tasks.dat' || name === 'meetings.txt';
          if (op === 'NONE') {
            if (l && l !== b) await setBase(name, ldata);
            else if (!l && b) await setBase(name, null);
          } else if (op === 'UPLOAD') {
            await drive.upload(name, rem ? rem.id : null, ldata);
            await setBase(name, ldata);
            res.up++;
          } else if (op === 'DOWNLOAD') {
            const data = await drive.download(rem.id);
            if (name === 'tasks.dat' && !tasksParse(data)) throw new Error('tareas remotas ilegibles');
            if (!isFile && !inkParseRaw(data)) throw new Error('hoja remota ilegible');
            await writeLocal(name, data);
            await setBase(name, data);
            res.down++;
          } else if (isFile && (op === 'DELETE_LOCAL' || op === 'DELETE_REMOTE')) {
            // la lista de tareas y las reuniones nunca se borran
          } else if (op === 'DELETE_LOCAL') {
            await writeLocal(name, null);
            await setBase(name, null);
            res.del_local++;
          } else if (op === 'DELETE_REMOTE') {
            await drive.remove(rem.id);
            await setBase(name, null);
            res.del_remote++;
          } else if (op === 'MERGE') {
            const theirs = await drive.download(rem.id);
            let data;
            if (name === 'meetings.txt') {
              data = enc(lineMerge(bdata ? utf8dec.decode(bdata) : '', Store.meetText, utf8dec.decode(theirs)));
            } else if (name === 'tasks.dat') {
              const rt = tasksParse(theirs), lt = tasksParse(ldata);
              if (!rt || !lt) throw new Error('tareas ilegibles, no se combinan');
              tasksMerge(lt, rt);
              data = tasksEncode(lt);
            } else {
              const pr = inkParseRaw(theirs), pl = inkParseRaw(ldata);
              if (!pr || !pl) throw new Error('hoja ilegible, no se combina');
              const m = pageMerge(bdata ? inkParseRaw(bdata) : null, pl, pr);
              data = inkEncodeRaw(m.checks, m.strokes);
            }
            await writeLocal(name, data);
            await drive.upload(name, rem.id, data);
            await setBase(name, data);
            res.merged++;
          }
        } catch (e) {
          if (String(e.message).indexOf('caducado') >= 0) throw e;
          res.errors++;
          if (!res.first_error) res.first_error = name + ': ' + e.message;
        }
      }
      // indice de busqueda (lo genera Android): solo se baja
      try {
        const ir = remote.get('search_index.json');
        if (ir && ir.md5 && ir.md5 !== localStorage.getItem('workink.idxmd5')) {
          const data = await drive.download(ir.id);
          await DB.put('base', 'search_index.json', data);
          localStorage.setItem('workink.idxmd5', ir.md5);
          if (typeof Search !== 'undefined') Search.reset();
          res.index = true;
        }
      } catch (e) {
        if (String(e.message).indexOf('caducado') >= 0) throw e;
      }
      this.last = Date.now();
      localStorage.setItem('workink.lastSync', String(this.last));
      Store.changes = 0;
      return res;
    } finally {
      this.running = false;
    }
  },
};
