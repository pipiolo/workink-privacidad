/* Workink web - datos con los mismos formatos que Android y el Kindle:
 *   pages2/<clave>.ink  (hojas)      MAGIC 0x41474E44, version 2, 8 bytes "checks", trazos
 *   tasks.dat           (tareas)     MAGIC 0x41475453, version 4
 *   meetings.txt        (reuniones)  lineas "S\tid\ttitulo", "A\tid", "M\tid\tfecha\thora"
 * Todo vive en memoria (rapido y sincrono) y se guarda en IndexedDB.
 */
'use strict';

const INK_MAGIC = 0x41474E44, INK_VERSION = 2;
const TASK_MAGIC = 0x41475453, TASK_VERSION = 4;

// ---------------------------------------------------------------- hojas (.ink)
function inkParse(buf) {
  try {
    const v = new DataView(buf);
    if (buf.byteLength < 20 || v.getInt32(0) !== INK_MAGIC || v.getInt32(4) !== INK_VERSION) return null;
    const checks = new Uint8Array(buf.slice(8, 16));
    const ns = v.getInt32(16);
    let o = 20;
    const strokes = [];
    for (let i = 0; i < ns; i++) {
      const n = v.getInt32(o); o += 4;
      if (n < 0 || o + n * 12 > buf.byteLength) return null;
      const a = new Float32Array(n * 3);
      for (let j = 0; j < n * 3; j++) { a[j] = v.getFloat32(o); o += 4; }
      strokes.push(a);
    }
    return { checks, strokes };
  } catch (e) {
    return null;
  }
}

function inkEncode(checks, strokes) {
  let size = 20;
  for (const s of strokes) size += 4 + s.length * 4;
  const buf = new ArrayBuffer(size);
  const v = new DataView(buf);
  v.setInt32(0, INK_MAGIC);
  v.setInt32(4, INK_VERSION);
  new Uint8Array(buf, 8, 8).set(checks || new Uint8Array(8));
  v.setInt32(16, strokes.length);
  let o = 20;
  for (const s of strokes) {
    v.setInt32(o, s.length / 3); o += 4;
    for (let i = 0; i < s.length; i++) { v.setFloat32(o, s[i]); o += 4; }
  }
  return buf;
}

/** Trazos como trozos de bytes (para combinar sin tocar los numeros). */
function inkParseRaw(buf) {
  if (!buf || buf.byteLength < 20) return null;
  const v = new DataView(buf);
  if (v.getInt32(0) !== INK_MAGIC || v.getInt32(4) !== INK_VERSION) return null;
  const ns = v.getInt32(16);
  const u8 = new Uint8Array(buf);
  let o = 20;
  const strokes = [];
  for (let i = 0; i < ns; i++) {
    if (o + 4 > buf.byteLength) return null;
    const n = v.getInt32(o);
    const len = 4 + n * 12;
    if (n < 0 || o + len > buf.byteLength) return null;
    strokes.push(u8.slice(o, o + len));
    o += len;
  }
  return { checks: u8.slice(8, 16), strokes };
}

function inkEncodeRaw(checks, strokes) {
  let size = 20;
  for (const s of strokes) size += s.length;
  const out = new Uint8Array(size);
  const v = new DataView(out.buffer);
  v.setInt32(0, INK_MAGIC);
  v.setInt32(4, INK_VERSION);
  out.set(checks, 8);
  v.setInt32(16, strokes.length);
  let o = 20;
  for (const s of strokes) { out.set(s, o); o += s.length; }
  return out.buffer;
}

// casillas: bit k de los 8 bytes (long big-endian)
function chkGet(checks, k) {
  if (!checks) return false;
  const b = checks[7 - Math.floor(k / 8)];
  return ((b >> (k % 8)) & 1) === 1;
}
function chkToggle(checks, k) {
  const c = new Uint8Array(checks || new Uint8Array(8));
  c[7 - Math.floor(k / 8)] ^= (1 << (k % 8));
  return c;
}
function chkAny(checks) {
  return !!checks && checks.some((b) => b !== 0);
}

// ---------------------------------------------------------------- tareas (tasks.dat)
const utf8enc = new TextEncoder();
const utf8dec = new TextDecoder();

function tasksParse(buf) {
  try {
    if (!buf || buf.byteLength < 12) return null;
    const v = new DataView(buf);
    if (v.getInt32(0) !== TASK_MAGIC) return null;
    const ver = v.getInt32(4);
    if (ver < 1 || ver > TASK_VERSION) return null;
    const n = v.getInt32(8);
    if (n < 0 || n > 100000) return null;
    let o = 12;
    const list = [];
    const i64 = () => { const x = Number(v.getBigInt64(o)); o += 8; return x; };
    const utf = () => {
      const l = v.getUint16(o); o += 2;
      const s = utf8dec.decode(new Uint8Array(buf, o, l)); o += l;
      return s;
    };
    for (let i = 0; i < n; i++) {
      const t = {};
      t.id = i64(); t.created = i64(); t.doneAt = i64();
      t.done = v.getUint8(o) !== 0; o += 1;
      t.origin = utf();
      t.w = v.getFloat32(o); t.h = v.getFloat32(o + 4); o += 8;
      t.ox = -1; t.oy = -1;
      if (ver >= 2) { t.ox = v.getFloat32(o); t.oy = v.getFloat32(o + 4); o += 8; }
      const ns = v.getInt32(o); o += 4;
      if (ns < 0 || ns > 100000) return null;
      t.strokes = [];
      for (let j = 0; j < ns; j++) {
        const c = v.getInt32(o); o += 4;
        if (c < 0 || o + c * 12 > buf.byteLength) return null;
        const a = new Float32Array(c * 3);
        for (let k = 0; k < c * 3; k++) { a[k] = v.getFloat32(o); o += 4; }
        t.strokes.push(a);
      }
      t.typed = false; t.text = '';
      if (ver >= 3) { t.typed = v.getUint8(o) !== 0; o += 1; t.text = utf(); }
      if (ver >= 4) t.modified = i64();
      else t.modified = t.doneAt > 0 ? Math.max(t.doneAt, t.created) : t.created;
      list.push(t);
    }
    return list;
  } catch (e) {
    return null;
  }
}

function tasksEncode(list) {
  const parts = [];
  let size = 12;
  for (const t of list) {
    const ob = utf8enc.encode(t.origin || '');
    const tb = utf8enc.encode(t.text || '');
    let ss = 0;
    for (const s of t.strokes) ss += 4 + s.length * 4;
    const len = 8 * 3 + 1 + 2 + ob.length + 16 + 4 + ss + 1 + 2 + tb.length + 8;
    parts.push({ t, ob, tb, len });
    size += len;
  }
  const buf = new ArrayBuffer(size);
  const v = new DataView(buf);
  const u8 = new Uint8Array(buf);
  v.setInt32(0, TASK_MAGIC); v.setInt32(4, TASK_VERSION); v.setInt32(8, list.length);
  let o = 12;
  for (const { t, ob, tb } of parts) {
    v.setBigInt64(o, BigInt(Math.round(t.id))); o += 8;
    v.setBigInt64(o, BigInt(Math.round(t.created || 0))); o += 8;
    v.setBigInt64(o, BigInt(Math.round(t.doneAt || 0))); o += 8;
    v.setUint8(o, t.done ? 1 : 0); o += 1;
    v.setUint16(o, ob.length); o += 2; u8.set(ob, o); o += ob.length;
    v.setFloat32(o, t.w); v.setFloat32(o + 4, t.h); v.setFloat32(o + 8, t.ox); v.setFloat32(o + 12, t.oy); o += 16;
    v.setInt32(o, t.strokes.length); o += 4;
    for (const s of t.strokes) {
      v.setInt32(o, s.length / 3); o += 4;
      for (let k = 0; k < s.length; k++) { v.setFloat32(o, s[k]); o += 4; }
    }
    v.setUint8(o, t.typed ? 1 : 0); o += 1;
    v.setUint16(o, tb.length); o += 2; u8.set(tb, o); o += tb.length;
    v.setBigInt64(o, BigInt(Math.round(t.modified || t.created || 0))); o += 8;
  }
  return buf;
}

/** Une las tareas de otra copia (como TaskStore.mergeFrom): nuevas se anaden, manda el cambio mas reciente. */
function tasksMerge(mine, other) {
  let added = 0;
  const byId = new Map(mine.map((t) => [t.id, t]));
  for (const o of other) {
    const m = byId.get(o.id);
    if (!m) { mine.push(o); byId.set(o.id, o); added++; continue; }
    const om = o.modified || 0, mm = m.modified || 0;
    if (om > mm || (om === mm && o.done && !m.done)) {
      m.done = o.done; m.doneAt = o.doneAt; m.text = o.text; m.typed = o.typed; m.modified = o.modified;
    }
  }
  return added;
}

// ---------------------------------------------------------------- reuniones (meetings.txt)
function meetingsParse(text) {
  const d = { series: [], sessions: [], archived: new Set() };
  for (let line of (text || '').split('\n')) {
    line = line.replace(/\r$/, '');
    const p = line.split('\t');
    if (p[0] === 'S' && p.length >= 3 && /^-?\d+$/.test(p[1])) d.series.push({ id: Number(p[1]), title: p[2] });
    else if (p[0] === 'A' && /^-?\d+$/.test(p[1])) d.archived.add(Number(p[1]));
    else if (p[0] === 'M' && p.length >= 4 && /^-?\d+$/.test(p[1]) && /^\d{4}-\d{2}-\d{2}$/.test(p[2])) {
      d.sessions.push({ sid: Number(p[1]), date: p[2], time: p[3] });
    }
  }
  return d;
}

function meetingsEncode(d) {
  let out = '';
  for (const s of d.series) out += 'S\t' + s.id + '\t' + s.title + '\n';
  for (const id of [...d.archived].sort((a, b) => a - b)) out += 'A\t' + id + '\n';
  for (const m of d.sessions) out += 'M\t' + m.sid + '\t' + m.date + '\t' + m.time + '\n';
  return out;
}

// ---------------------------------------------------------------- md5 (para comparar con Drive)
const md5 = (() => {
  const K = new Int32Array(64), R = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
  return function (bytes) {
    const n = bytes.length;
    const words = ((n + 8) >>> 6) + 1;
    const w = new Int32Array(words * 16);
    for (let i = 0; i < n; i++) w[i >> 2] |= bytes[i] << ((i % 4) * 8);
    w[n >> 2] |= 0x80 << ((n % 4) * 8);
    w[words * 16 - 2] = (n * 8) | 0;
    w[words * 16 - 1] = Math.floor(n / 536870912);
    let a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476;
    for (let blk = 0; blk < words * 16; blk += 16) {
      let a = a0, b = b0, c = c0, d = d0;
      for (let i = 0; i < 64; i++) {
        let f, g;
        if (i < 16) { f = (b & c) | (~b & d); g = i; }
        else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
        else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
        else { f = c ^ (b | ~d); g = (7 * i) % 16; }
        const tmp = d; d = c; c = b;
        const x = (a + f + K[i] + w[blk + g]) | 0;
        const r = R[(i >> 4) * 4 + (i % 4)];
        b = (b + ((x << r) | (x >>> (32 - r)))) | 0;
        a = tmp;
      }
      a0 = (a0 + a) | 0; b0 = (b0 + b) | 0; c0 = (c0 + c) | 0; d0 = (d0 + d) | 0;
    }
    let hex = '';
    for (const x of [a0, b0, c0, d0]) {
      for (let i = 0; i < 4; i++) hex += ((x >>> (i * 8)) & 255).toString(16).padStart(2, '0');
    }
    return hex;
  };
})();

// ---------------------------------------------------------------- IndexedDB
const DB = (() => {
  let p = null;
  function open() {
    if (!p) {
      p = new Promise((res, rej) => {
        const r = indexedDB.open('workink', 2);
        r.onupgradeneeded = () => {
          const db = r.result;
          for (const s of ['pages', 'files', 'base']) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
        };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
    }
    return p;
  }
  async function tx(store, mode, fn) {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode);
      const req = fn(t.objectStore(store));
      t.oncomplete = () => res(req && req.result);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  }
  return {
    get: (store, k) => tx(store, 'readonly', (s) => s.get(k)),
    put: (store, k, v) => tx(store, 'readwrite', (s) => s.put(v, k)),
    del: (store, k) => tx(store, 'readwrite', (s) => s.delete(k)),
    keys: (store) => tx(store, 'readonly', (s) => s.getAllKeys()),
    async all(store) {
      const db = await open();
      return new Promise((res, rej) => {
        const out = new Map();
        const t = db.transaction(store, 'readonly');
        const r = t.objectStore(store).openCursor();
        r.onsuccess = () => {
          const c = r.result;
          if (c) { out.set(c.key, c.value); c.continue(); }
        };
        t.oncomplete = () => res(out);
        t.onerror = () => rej(t.error);
      });
    },
  };
})();

// ---------------------------------------------------------------- almacen en memoria
const Store = {
  raw: new Map(),       // clave -> ArrayBuffer (.ink)
  dec: new Map(),       // clave -> {checks, strokes} ya leido
  tasksBuf: null,       // ArrayBuffer de tasks.dat
  meetText: '',         // meetings.txt
  changes: 0,           // cambios locales desde la ultima sincronizacion

  async load() {
    this.raw = await DB.all('pages');
    this.dec.clear();
    const files = await DB.all('files');
    this.tasksBuf = files.get('tasks.dat') || null;
    const m = files.get('meetings.txt');
    this.meetText = m ? utf8dec.decode(m) : '';
    // version 0.1 guardaba la hoja del dia en la base de datos v1: ya esta en 'pages' (misma clave)
  },

  keys() { return [...this.raw.keys()]; },
  exists(k) { return this.raw.has(k); },

  get(k) {
    if (this.dec.has(k)) return this.dec.get(k);
    const b = this.raw.get(k);
    const d = b ? inkParse(b) : null;
    if (d) this.dec.set(k, d);
    return d;
  },

  /** Guarda una hoja (o la borra si esta vacia). */
  put(k, strokes, checks) {
    this.changes++;
    if (strokes.length === 0 && !chkAny(checks)) {
      this.raw.delete(k); this.dec.delete(k);
      DB.del('pages', k).catch(() => {});
      return;
    }
    const buf = inkEncode(checks, strokes);
    this.raw.set(k, buf);
    this.dec.set(k, { checks: new Uint8Array(checks || new Uint8Array(8)), strokes: strokes.slice() });
    return DB.put('pages', k, buf);
  },

  /** Escribe bytes tal cual (sincronizacion). */
  putRaw(k, buf) {
    this.dec.delete(k);
    if (buf) { this.raw.set(k, buf); return DB.put('pages', k, buf); }
    this.raw.delete(k);
    return DB.del('pages', k);
  },

  seqCount(prefix) {
    let n = 0;
    while (this.raw.has(prefix + (n + 1))) n++;
    return n;
  },

  /** Borra la hoja n de una secuencia y renumera las siguientes (como Android). */
  async seqDelete(prefix, n) {
    const count = this.seqCount(prefix);
    this.changes++;
    for (let i = n; i <= count; i++) {
      const next = this.raw.get(prefix + (i + 1));
      this.dec.delete(prefix + i);
      if (next) { this.raw.set(prefix + i, next); await DB.put('pages', prefix + i, next); }
      else { this.raw.delete(prefix + i); await DB.del('pages', prefix + i); }
    }
  },

  saveTasks(list) {
    this.changes++;
    this.tasksBuf = tasksEncode(list);
    return DB.put('files', 'tasks.dat', this.tasksBuf);
  },
  setTasksRaw(buf) {
    this.tasksBuf = buf;
    return DB.put('files', 'tasks.dat', buf);
  },
  saveMeetings(d) {
    this.changes++;
    this.meetText = meetingsEncode(d);
    return DB.put('files', 'meetings.txt', utf8enc.encode(this.meetText).buffer);
  },
  setMeetingsRaw(text) {
    this.meetText = text;
    return DB.put('files', 'meetings.txt', utf8enc.encode(text).buffer);
  },
};

/** Pasa los datos de la version 0.1 (base 'workink' v1 con almacen 'pages') - misma base, nada que hacer. */
