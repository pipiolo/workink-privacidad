/* Workink web (iPad + Apple Pencil) - v0.1
 * Hoja del dia con la plantilla "Tareas", con las mismas medidas y el mismo formato de tinta
 * que la app Android (unidades de pagina 595 x 868, archivos .ink version 2), para poder
 * sincronizar mas adelante con Drive.
 */
'use strict';

const VERSION = 'web 0.2.1';

// ---------------------------------------------------------------- medidas (iguales a Android)
const PAGE_W = 595, PAGE_H = 868, MAX_PAGE_W = 720;
const HS = 26, HDR = HS + 36;
const DAY_HOUR = 61.71;
const GRAY = 'rgb(110,110,110)';
const gridY = (j) => 145 + DAY_HOUR / 2 * j;

const PEN_MUL = [1, 1.8, 0.6, 1.4, 2.4];
const HL_WIDTH = [18, 30, 44, 12, 60];
const PEN_ORDER = [2, 0, 3, 1, 4];   // de fino a grueso
const HL_ORDER = [3, 0, 1, 2, 4];

function widthFor(p) {
  let lv = Math.max(0, Math.min(4, Math.floor(p / 10)));
  const q = Math.max(0.65, Math.min(1.9, p - 10 * lv + 0.35));
  return 3.5 * q * PEN_MUL[lv];
}

// ---------------------------------------------------------------- idioma (como Android)
const LANGS = ['es', 'en', 'fr', 'it', 'de'];
const navLang = (navigator.language || 'en').slice(0, 2).toLowerCase();
const LI = LANGS.indexOf(navLang) >= 0 ? LANGS.indexOf(navLang) : 1;
const LOC = LANGS[LI];
const T = {
  'Año': ['Año', 'Year', 'Année', 'Anno', 'Jahr'],
  'Mes': ['Mes', 'Month', 'Mois', 'Mese', 'Monat'],
  'Semana': ['Semana', 'Week', 'Semaine', 'Settimana', 'Woche'],
  'Reuniones': ['Reuniones', 'Meetings', 'Réunions', 'Riunioni', 'Meetings'],
  'HORARIO': ['HORARIO', 'SCHEDULE', 'HORAIRE', 'ORARIO', 'ZEITPLAN'],
  'NOTAS RAPIDAS': ['NOTAS RAPIDAS', 'QUICK NOTES', 'NOTES RAPIDES', 'NOTE RAPIDE', 'SCHNELLNOTIZEN'],
  'TODO': ['TO DO MASTER - PENDIENTES', 'TO DO MASTER - PENDING', 'TO DO MASTER - EN ATTENTE',
    'TO DO MASTER - IN SOSPESO', 'TO DO MASTER - OFFEN'],
  'soon': ['Disponible en la próxima versión', 'Coming in the next version',
    'Disponible dans la prochaine version', 'Disponibile nella prossima versione',
    'In der nächsten Version verfügbar'],
};
const t = (k) => (T[k] ? T[k][LI] : k);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const MONTHS = [...Array(12)].map((_, i) =>
  cap(new Intl.DateTimeFormat(LOC, { month: 'long' }).format(new Date(2026, i, 1))));
const DAYS = [...Array(7)].map((_, i) =>   // lunes..domingo
  cap(new Intl.DateTimeFormat(LOC, { weekday: 'long' }).format(new Date(2026, 0, 5 + i))));

// ---------------------------------------------------------------- fechas
function iso(d) {
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };

// ---------------------------------------------------------------- almacen (IndexedDB, formato .ink)
const MAGIC = 0x41474E44, INK_VERSION = 2;

function encodeInk(strokes, checks) {
  let size = 4 + 4 + 8 + 4;
  for (const s of strokes) size += 4 + s.length * 4;
  const buf = new ArrayBuffer(size);
  const v = new DataView(buf);
  let o = 0;
  v.setInt32(o, MAGIC); o += 4;
  v.setInt32(o, INK_VERSION); o += 4;
  v.setBigInt64(o, BigInt(checks || 0)); o += 8;
  v.setInt32(o, strokes.length); o += 4;
  for (const s of strokes) {
    v.setInt32(o, s.length / 3); o += 4;
    for (let i = 0; i < s.length; i++) { v.setFloat32(o, s[i]); o += 4; }
  }
  return buf;
}

function decodeInk(buf) {
  try {
    const v = new DataView(buf);
    let o = 0;
    if (v.getInt32(o) !== MAGIC) return null; o += 4;
    if (v.getInt32(o) !== INK_VERSION) return null; o += 4;
    const checks = Number(v.getBigInt64(o)); o += 8;
    const ns = v.getInt32(o); o += 4;
    const strokes = [];
    for (let i = 0; i < ns; i++) {
      const n = v.getInt32(o); o += 4;
      const a = new Float32Array(n * 3);
      for (let j = 0; j < n * 3; j++) { a[j] = v.getFloat32(o); o += 4; }
      strokes.push(a);
    }
    return { strokes, checks };
  } catch (e) {
    return null;
  }
}

let dbp = null;
function db() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open('workink', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('pages');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  return dbp;
}
async function idb(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction('pages', mode);
    const req = fn(tx.objectStore('pages'));
    tx.oncomplete = () => res(req && req.result);
    tx.onerror = () => rej(tx.error);
  });
}
const loadPage = (key) => idb('readonly', (s) => s.get(key));
const savePage = (key, buf) => idb('readwrite', (s) => buf ? s.put(buf, key) : s.delete(key));

// ---------------------------------------------------------------- estado
const state = {
  date: today(),
  strokes: [],          // Float32Array(x, y, presion, ...)
  checks: 0,
  tool: 'pen',          // pen | hl | eraser
  penLevel: 0,
  hlLevel: 0,
  undo: [],
  redo: [],
  dirty: false,
};
const key = () => 'day_' + iso(state.date);

try {
  const s = JSON.parse(localStorage.getItem('workink.tools') || '{}');
  if (Number.isInteger(s.penLevel)) state.penLevel = s.penLevel;
  if (Number.isInteger(s.hlLevel)) state.hlLevel = s.hlLevel;
} catch (e) { /* sin almacenamiento */ }
function saveTools() {
  try {
    localStorage.setItem('workink.tools', JSON.stringify({ penLevel: state.penLevel, hlLevel: state.hlLevel }));
  } catch (e) { /* nada */ }
}

// ---------------------------------------------------------------- lienzos y geometria
const bar = document.getElementById('bar');
const stage = document.getElementById('stage');
const base = document.getElementById('base');
const live = document.getElementById('live');
const bctx = base.getContext('2d');
const lctx = live.getContext('2d');
const tpl = document.createElement('canvas');
const tctx = tpl.getContext('2d');

let W = 0, H = 0, dpr = 1, pw = PAGE_W, s = 1, ox = 0, S = 1;

// ---------------------------------------------------------------- solo vertical en el iPad
// Safari no deja bloquear la orientacion: si el iPad esta en horizontal a pantalla completa,
// la app gira su contenido para seguir en vertical respecto al iPad. En Split View (ventana
// mas estrecha que la pantalla) se usa la ventana tal cual.
const root = document.getElementById('root');
let rot = 0;            // 0, -90 (giro antihorario) o 90 (horario)
let LW = 0, LH = 0;     // tamano de la app en su propia orientacion (css px)

function deviceAngle() {
  if (typeof window.orientation === 'number') return window.orientation;   // iOS: 0, 90, -90, 180
  const a = screen.orientation && screen.orientation.angle;
  if (a === 90) return -90;
  if (a === 270) return 90;
  return 0;
}

function computeRotation() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const big = Math.max(screen.width, screen.height);
  const touch = navigator.maxTouchPoints > 1;
  if (touch && vw > vh && vw >= big * 0.95) {
    const a = deviceAngle();
    rot = a === -90 ? 90 : -90;
  } else {
    rot = 0;
  }
  if (rot === 0) {
    LW = vw; LH = vh;
    root.style.width = '100%';
    root.style.height = '100%';
    root.style.transform = '';
  } else {
    LW = vh; LH = vw;
    root.style.width = LW + 'px';
    root.style.height = LH + 'px';
    root.style.transform = rot === -90
      ? 'translateY(' + LW + 'px) rotate(-90deg)'
      : 'translateX(' + LH + 'px) rotate(90deg)';
  }
}

/** Punto de la pantalla (clientX, clientY) a coordenadas de la app (sin giro). */
function toLocal(cx, cy) {
  if (rot === -90) return [LW - cy, cx];
  if (rot === 90) return [cy, LH - cx];
  return [cx, cy];
}

let stageTop = 0;
function layout() {
  computeRotation();
  const top = bar.offsetHeight;
  stageTop = top;
  stage.style.top = top + 'px';
  W = LW;
  H = LH - top;
  dpr = window.devicePixelRatio || 1;
  for (const c of [base, live, tpl]) {
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    c.style.width = W + 'px';
    c.style.height = H + 'px';
  }
  pw = Math.max(PAGE_W, Math.min(MAX_PAGE_W, W * PAGE_H / H));
  s = Math.min(W / pw, H / PAGE_H);
  ox = Math.round((W - pw * s) / 2);
  S = s * dpr;
  drawTemplate();
  redraw();
}

// pagina -> pixeles del lienzo
const PX = (u) => (ox + u * s) * dpr;
const PY = (u) => u * S;            // tinta: y de pagina
const TY = (u) => (u - HS) * S;      // plantilla: y del cuerpo (sube HS)

// ---------------------------------------------------------------- plantilla "Tareas" del dia
let hot = [];   // zonas tactiles {x0,y0,x1,y1 (css px), fn}

function drawTemplate() {
  const c = tctx;
  hot = [];
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, tpl.width, tpl.height);
  const boxPx = Math.max(1, Math.round(1 * S));
  const rulePx = Math.max(2, Math.round(1.4 * S));
  const thinPx = Math.max(1, Math.round(0.8 * S));
  const snap = (v, w) => Math.round(v - w / 2) + w / 2;

  function ln(x0, y0, x1, y1, w, col) {
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'butt';
    let X0 = PX(x0), X1 = PX(x1), Y0 = TY(y0), Y1 = TY(y1);
    if (y0 === y1) { Y0 = Y1 = snap(Y0, w); X0 = Math.round(X0); X1 = Math.round(X1); }
    if (x0 === x1) { X0 = X1 = snap(X0, w); Y0 = Math.round(Y0); Y1 = Math.round(Y1); }
    c.beginPath(); c.moveTo(X0, Y0); c.lineTo(X1, Y1); c.stroke();
  }
  const box = (x0, y0, x1, y1) => ln(x0, y0, x1, y1, boxPx, '#000');
  const hline = (x0, x1, y) => ln(x0, y, x1, y, thinPx, GRAY);
  function rc(x0, y0, x1, y1) {
    c.strokeStyle = '#000'; c.lineWidth = boxPx;
    const a = snap(PX(x0), boxPx), b = snap(TY(y0), boxPx);
    const d = snap(PX(x1), boxPx), e = snap(TY(y1), boxPx);
    c.strokeRect(a, b, d - a, e - b);
  }
  function text(str, x, y, size, align, bold) {
    c.fillStyle = '#000';
    c.font = (bold ? 'bold ' : '') + (size * S) + 'px -apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif';
    c.textAlign = align || 'left';
    c.textBaseline = 'alphabetic';
    c.fillText(str, PX(x), TY(y));
    return c.measureText(str).width / S;
  }
  function tw(str, size) {
    c.font = (size * S) + 'px -apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif';
    return c.measureText(str).width / S;
  }
  function labelBox(x0, y0, x1, y1, label) {
    rc(x0, y0, x1, y1);
    text(label, x0 + 5, y0 + (y1 - y0) / 2 + 4, 11);
  }
  function chevron(cx, cy, dir) {
    c.strokeStyle = '#000'; c.lineWidth = 2 * S; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(PX(cx - dir * 4), TY(cy - 12));
    c.lineTo(PX(cx + dir * 4), TY(cy));
    c.lineTo(PX(cx - dir * 4), TY(cy + 12));
    c.stroke();
  }
  function link(x0, y0, x1, y1, fn) {
    hot.push({ x0: ox + x0 * s, y0: (y0 - HS) * s, x1: ox + x1 * s, y1: (y1 - HS) * s, fn });
  }

  const d = state.date;
  const rx = pw - 14;

  // cabecera del dia
  chevron(19, HS + 31, -1);
  chevron(186, HS + 31, 1);
  link(4, HS + 8, 44, HS + 54, () => go(addDays(state.date, -1)));
  link(166, HS + 8, 208, HS + 54, () => go(addDays(state.date, 1)));
  text(String(d.getDate()), 76, HS + 41, 24, 'right');
  box(81, HS + 19, 81, HS + 43);
  text(DAYS[(d.getDay() + 6) % 7], 90, HS + 31, 13);
  text(MONTHS[d.getMonth()] + ' ' + d.getFullYear(), 90, HS + 42, 10);

  // barra de navegacion (Ano | Mes | Semana ... Reuniones ToDo)
  const fs = 16, g = 11, y = HDR;
  const wA = tw(t('Año'), fs), wB = tw('|', fs), wM = tw(t('Mes'), fs), wT = tw('ToDo', fs), wR = tw(t('Reuniones'), fs);
  const xA = 232, xB1 = xA + wA + g, xM = xB1 + wB + g, xB2 = xM + wM + g, xS = xB2 + wB + g;
  text(t('Año'), xA, y, fs);
  text('|', xB1, y, fs);
  text(t('Mes'), xM, y, fs);
  text('|', xB2, y, fs);
  text(t('Semana'), xS, y, fs);
  text('ToDo', rx, y, fs, 'right');
  const xR = rx - wT - g - wR;
  text(t('Reuniones'), xR, y, fs);
  ln(14, HS + 58, rx, HS + 58, rulePx, '#000');
  link(xA - 8, HS + 8, rx + 6, HS + 62, () => toast(t('soon')));

  // horario
  labelBox(14, 108, 156, 127, t('HORARIO'));
  for (let i = 0; i < 12; i++) {
    box(14, gridY(2 * i), 156, gridY(2 * i));
    hline(14, 156, gridY(2 * i + 1));
    text(String(7 + i).padStart(2, '0'), 15, gridY(2 * i) + 20, 13);
  }
  box(14, gridY(24), 156, gridY(24));
  if (iso(d) === iso(today())) {         // franja de media hora actual
    const now = new Date();
    const slot = Math.floor((now.getHours() * 60 + now.getMinutes() - 7 * 60) / 30);
    if (slot >= 0 && slot < 24) {
      const ys = 145 + DAY_HOUR / 2 * slot;
      c.fillStyle = '#000';
      c.fillRect(PX(4), TY(ys + 1), 8 * S, (DAY_HOUR / 2 - 2) * S);
    }
  }

  // To Do Master (pendientes): 11 filas
  labelBox(172, 108, rx, 127, t('TODO'));
  for (let r = 0; r < 11; r++) {
    const yy = gridY(1 + r);
    hline(173 + 24, rx, yy);
    rc(173, yy - 18, 173 + 18, yy);
  }

  // notas rapidas
  labelBox(172, gridY(12), rx, gridY(12) + 19, t('NOTAS RAPIDAS'));
  for (let j = 14; gridY(j) <= 886; j++) hline(172, rx, gridY(j));
}

// ---------------------------------------------------------------- dibujo de la tinta
function drawStroke(c, a) {
  const n = a.length / 3;
  if (n === 0) return;
  if (a[2] < 0) {                        // resaltado: una sola pasada en multiplicar
    if (n < 2) return;
    const lv = Math.max(0, Math.min(4, Math.round(-a[2]) - 1));
    c.save();
    c.globalCompositeOperation = 'multiply';
    c.strokeStyle = '#c4c4c4';
    c.lineWidth = HL_WIDTH[lv] * S;
    c.lineCap = 'butt';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(PX(a[0]), PY(a[1]));
    for (let i = 1; i < n; i++) c.lineTo(PX(a[i * 3]), PY(a[i * 3 + 1]));
    c.stroke();
    c.restore();
    return;
  }
  c.strokeStyle = '#000';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (n === 1) {
    seg(c, a[0], a[1], a[0], a[1], a[2]);
    return;
  }
  for (let i = 1; i < n; i++) {
    seg(c, a[(i - 1) * 3], a[(i - 1) * 3 + 1], a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
  }
}

function seg(c, x1, y1, x2, y2, p) {
  c.lineWidth = widthFor(p) * S;
  c.beginPath();
  c.moveTo(PX(x1), PY(y1));
  c.lineTo(PX(x2), PY(y2));
  c.stroke();
}

function redraw() {
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.globalCompositeOperation = 'source-over';
  bctx.drawImage(tpl, 0, 0);
  for (const a of state.strokes) drawStroke(bctx, a);
}

// ---------------------------------------------------------------- entrada: lapiz, raton y dedos
let cur = null;          // trazo en curso {pts: [], pointerId, tool}
const touches = new Map();
let gesture = null;      // {y0, x0, t} gesto con dos dedos
let tapCandidate = null;

function toPage(e) {
  const [x, y] = toLocal(e.clientX, e.clientY);
  return [(x - ox) / s, (y - stageTop) / s];
}

function pressureOf(e) {
  let p = e.pressure;
  if (e.pointerType !== 'pen' || !(p > 0)) p = 0.5;
  return Math.max(0, Math.min(1, p));
}

function encodedPressure(e) {
  if (cur.tool === 'hl') return -(state.hlLevel + 1);
  return pressureOf(e) + 10 * state.penLevel;
}

function inkPointer(e) {
  return e.pointerType === 'pen' || e.pointerType === 'mouse';
}

base.addEventListener('pointerdown', (e) => {
  hideSizes();
  if (inkPointer(e)) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    base.setPointerCapture(e.pointerId);
    const [x, y] = toPage(e);
    if (hitHot(e)) { tapCandidate = { id: e.pointerId, x: e.clientX, y: e.clientY }; }
    cur = { pts: [], pointerId: e.pointerId, tool: state.tool, lastX: x, lastY: y };
    if (cur.tool === 'eraser') {
      eraseAt(x, y);
    } else {
      addPoint(x, y, encodedPressure(e));
    }
    return;
  }
  // dedos
  { const [lx, ly] = toLocal(e.clientX, e.clientY); touches.set(e.pointerId, { x: lx, y: ly }); }
  if (touches.size === 2) {
    const [a, b] = [...touches.values()];
    gesture = { x0: (a.x + b.x) / 2, y0: (a.y + b.y) / 2, t: performance.now() };
    tapCandidate = null;
  } else if (touches.size === 1) {
    tapCandidate = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
}, { passive: false });

base.addEventListener('pointermove', (e) => {
  if (cur && e.pointerId === cur.pointerId) {
    e.preventDefault();
    const evs = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
    const list = evs && evs.length ? evs : [e];
    for (const ev of list) {
      const [x, y] = toPage(ev);
      if (cur.tool === 'eraser') {
        eraseAt(x, y);
      } else {
        addPoint(x, y, encodedPressure(ev));
      }
    }
    if (tapCandidate && Math.hypot(e.clientX - tapCandidate.x, e.clientY - tapCandidate.y) > 8) {
      tapCandidate = null;
    }
    return;
  }
  const tp = touches.get(e.pointerId);
  if (tp) {
    [tp.x, tp.y] = toLocal(e.clientX, e.clientY);
    if (tapCandidate && tapCandidate.id === e.pointerId
        && Math.hypot(e.clientX - tapCandidate.x, e.clientY - tapCandidate.y) > 12) {
      tapCandidate = null;
    }
  }
}, { passive: false });

function endPointer(e) {
  if (cur && e.pointerId === cur.pointerId) {
    const wasTap = tapCandidate && tapCandidate.id === e.pointerId && cur.pts.length <= 3 * 4;
    finishStroke(wasTap);
    if (wasTap) fireHot(e);
    tapCandidate = null;
    return;
  }
  if (touches.has(e.pointerId)) {
    if (gesture && touches.size === 2) {
      const [a, b] = [...touches.values()];
      const dy = (a.y + b.y) / 2 - gesture.y0;
      const dx = (a.x + b.x) / 2 - gesture.x0;
      if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) {
        go(addDays(state.date, dy < 0 ? 1 : -1));   // subir = dia siguiente
      }
      gesture = null;
    } else if (tapCandidate && tapCandidate.id === e.pointerId && touches.size === 1 && !gesture) {
      fireHot(e);
    }
    touches.delete(e.pointerId);
    if (touches.size === 0) { gesture = null; tapCandidate = null; }
  }
}
base.addEventListener('pointerup', endPointer);
base.addEventListener('pointercancel', endPointer);

// Evita que Safari desplace, amplie o active Scribble con el lapiz o los dedos
for (const ev of ['touchstart', 'touchmove']) {
  document.addEventListener(ev, (e) => {
    if (e.target.closest && e.target.closest('#bar, #sizes')) return;
    e.preventDefault();
  }, { passive: false });
}
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());

function hitHot(e) {
  const [lx, ly] = toLocal(e.clientX, e.clientY);
  const x = lx, y = ly - stageTop;
  return hot.find((h) => x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1);
}
function fireHot(e) {
  const h = hitHot(e);
  if (h) h.fn();
}

// ---------------------------------------------------------------- trazo en curso
function addPoint(x, y, p) {
  const pts = cur.pts;
  const n = pts.length / 3;
  if (n > 0) {
    const lx = pts[pts.length - 3], ly = pts[pts.length - 2];
    if (Math.abs(x - lx) < 0.25 && Math.abs(y - ly) < 0.25) return;
  }
  pts.push(x, y, p);
  if (cur.tool === 'hl') {
    drawLiveHighlight();
  } else {
    bctx.strokeStyle = '#000';
    bctx.lineCap = 'round';
    bctx.lineJoin = 'round';
    if (n === 0) {
      seg(bctx, x, y, x, y, p);
    } else {
      seg(bctx, pts[pts.length - 6], pts[pts.length - 5], x, y, p);
    }
  }
}

function drawLiveHighlight() {
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.clearRect(0, 0, live.width, live.height);
  const a = cur.pts;
  if (a.length < 6) return;
  const lv = Math.max(0, Math.min(4, Math.round(-a[2]) - 1));
  lctx.strokeStyle = '#c4c4c4';
  lctx.lineWidth = HL_WIDTH[lv] * S;
  lctx.lineCap = 'butt';
  lctx.lineJoin = 'round';
  lctx.beginPath();
  lctx.moveTo(PX(a[0]), PY(a[1]));
  for (let i = 3; i < a.length; i += 3) lctx.lineTo(PX(a[i]), PY(a[i + 1]));
  lctx.stroke();
}

function finishStroke(discard) {
  const c = cur;
  cur = null;
  if (c.tool === 'eraser') {
    if (c.erased && c.erased.length) {
      pushUndo({ type: 'erase', items: c.erased });
      markDirty();
    }
    return;
  }
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.clearRect(0, 0, live.width, live.height);
  if (discard || c.pts.length === 0 || (c.tool === 'hl' && c.pts.length < 6)) {
    redraw();
    return;
  }
  const a = Float32Array.from(c.pts);
  state.strokes.push(a);
  if (c.tool === 'hl') drawStroke(bctx, a);
  pushUndo({ type: 'add', stroke: a });
  markDirty();
}

// ---------------------------------------------------------------- borrador (trazo entero, como Android)
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  let u = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  u = Math.max(0, Math.min(1, u));
  return Math.hypot(px - (ax + u * dx), py - (ay + u * dy));
}

function eraseAt(x, y) {
  const r = 16 / s;
  let changed = false;
  for (let i = state.strokes.length - 1; i >= 0; i--) {
    const a = state.strokes[i];
    const n = a.length / 3;
    const extra = a[2] < 0 ? HL_WIDTH[Math.max(0, Math.min(4, Math.round(-a[2]) - 1))] / 2 : 0;
    let hit = false;
    for (let k = 0; k < n && !hit; k++) {
      const j = k === 0 ? 0 : k - 1;
      if (distSeg(x, y, a[j * 3], a[j * 3 + 1], a[k * 3], a[k * 3 + 1]) <= r + extra) hit = true;
    }
    if (hit) {
      (cur.erased = cur.erased || []).push({ index: i, stroke: a });
      state.strokes.splice(i, 1);
      changed = true;
    }
  }
  if (changed) redraw();
}

// ---------------------------------------------------------------- deshacer / rehacer
function pushUndo(op) {
  state.undo.push(op);
  if (state.undo.length > 200) state.undo.shift();
  state.redo = [];
}
function applyOp(op, inverse) {
  if (op.type === 'add') {
    if (inverse) {
      const i = state.strokes.lastIndexOf(op.stroke);
      if (i >= 0) state.strokes.splice(i, 1);
    } else {
      state.strokes.push(op.stroke);
    }
  } else {
    if (inverse) {   // devolver lo borrado a su sitio, en orden inverso al borrado
      for (let k = op.items.length - 1; k >= 0; k--) {
        const it = op.items[k];
        state.strokes.splice(Math.min(it.index, state.strokes.length), 0, it.stroke);
      }
    } else {
      for (const it of op.items) {
        const i = state.strokes.indexOf(it.stroke);
        if (i >= 0) state.strokes.splice(i, 1);
      }
    }
  }
  redraw();
  markDirty();
}
function undo() {
  const op = state.undo.pop();
  if (!op) return;
  applyOp(op, true);
  state.redo.push(op);
}
function redo() {
  const op = state.redo.pop();
  if (!op) return;
  applyOp(op, false);
  state.undo.push(op);
}

// ---------------------------------------------------------------- guardado
let saveTimer = 0;
function markDirty() {
  state.dirty = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 600);
}
async function flush() {
  clearTimeout(saveTimer);
  if (!state.dirty) return;
  state.dirty = false;
  const k = key();
  const empty = state.strokes.length === 0 && !state.checks;
  try {
    await savePage(k, empty ? null : encodeInk(state.strokes, state.checks));
  } catch (e) {
    state.dirty = true;
    toast('No se pudo guardar');
  }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
window.addEventListener('pagehide', flush);

// ---------------------------------------------------------------- cambio de hoja
let loading = 0;
async function go(date) {
  if (cur) return;
  await flush();
  const my = ++loading;
  state.date = date;
  state.undo = [];
  state.redo = [];
  let page = null;
  try {
    const buf = await loadPage(key());
    page = buf ? decodeInk(buf) : null;
  } catch (e) { /* sin datos */ }
  if (my !== loading) return;
  state.strokes = page ? page.strokes : [];
  state.checks = page ? page.checks : 0;
  try { localStorage.setItem('workink.date', iso(date)); } catch (e) { /* nada */ }
  drawTemplate();
  redraw();
}

// ---------------------------------------------------------------- barra de herramientas
const $ = (id) => document.getElementById(id);
const sizes = $('sizes');

function setTool(tool) {
  const same = state.tool === tool;
  state.tool = tool;
  paintTools();
  if (same && tool !== 'eraser') {
    if (sizes.style.display === 'flex') hideSizes(); else showSizes(tool);
  } else {
    hideSizes();
  }
}

function paintTools() {
  const tool = state.tool;
  $('tPen').classList.toggle('on', tool === 'pen');
  $('tHl').classList.toggle('on', tool === 'hl');
  $('tEr').classList.toggle('on', tool === 'eraser');
}

function showSizes(tool) {
  const btn = $(tool === 'pen' ? 'tPen' : 'tHl');
  const order = tool === 'pen' ? PEN_ORDER : HL_ORDER;
  const curLv = tool === 'pen' ? state.penLevel : state.hlLevel;
  sizes.innerHTML = '';
  for (const lv of order) {
    const b = document.createElement('button');
    const sp = document.createElement('span');
    const px = tool === 'pen' ? Math.max(2, widthFor(0.65 + 10 * lv) * 1.2) : Math.max(5, HL_WIDTH[lv] * 0.45);
    sp.style.height = px + 'px';
    if (tool === 'hl') sp.className = 'hl';
    b.appendChild(sp);
    if (lv === curLv) b.className = 'on';
    b.addEventListener('click', () => {
      if (tool === 'pen') state.penLevel = lv; else state.hlLevel = lv;
      saveTools();
      hideSizes();
    });
    sizes.appendChild(b);
  }
  sizes.style.left = btn.offsetLeft + 'px';
  sizes.style.top = (bar.offsetHeight + 4) + 'px';
  sizes.style.display = 'flex';
}
function hideSizes() { sizes.style.display = 'none'; }

$('tPen').addEventListener('click', () => setTool('pen'));
$('tHl').addEventListener('click', () => setTool('hl'));
$('tEr').addEventListener('click', () => setTool('eraser'));
$('tUndo').addEventListener('click', () => { hideSizes(); undo(); });
$('tRedo').addEventListener('click', () => { hideSizes(); redo(); });
$('tToday').addEventListener('click', () => { hideSizes(); go(today()); });
$('ver').textContent = VERSION;

let toastTimer = 0;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = 'none'; }, 1800);
}

// ---------------------------------------------------------------- arranque
function relayout() { hideSizes(); if (!cur) layout(); }
window.addEventListener('resize', relayout);
window.addEventListener('orientationchange', () => setTimeout(relayout, 250));
if (screen.orientation) screen.orientation.addEventListener('change', () => setTimeout(relayout, 250));
setInterval(() => {    // la marca de la hora actual avanza sola
  if (!cur && iso(state.date) === iso(today())) { drawTemplate(); redraw(); }
}, 5 * 60 * 1000);

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});

paintTools();
layout();
go(today());
