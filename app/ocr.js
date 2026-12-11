/* Workink web - reconocimiento de escritura (OCR), como la variante con OCR de Android:
 *  - Lazo > "Tarea OCR": tarea mecanografiada con el texto reconocido (se puede corregir).
 *  - Lazo > "Texto": muestra el texto de lo rodeado para copiarlo o enviarlo.
 *  - Ajustes > "Exportar texto": una, varias o todas las paginas, respetando renglones, columnas,
 *    tablas y, en las reuniones, primero las tareas (TextExport/TextTable de Android).
 * Safari no tiene reconocimiento de escritura propio: se usa el servicio de escritura a mano de
 * Google (el de Google Translate). Necesita conexion; los trazos se envian a Google.
 */
'use strict';

Object.assign(TR, {
  'Tarea OCR': ['Tarea OCR', 'OCR task', 'Tâche OCR', 'Attività OCR', 'OCR-Aufgabe'],
  'Texto': ['Texto', 'Text', 'Texte', 'Testo', 'Text'],
  'Exportar texto': ['Exportar texto', 'Export text', 'Exporter le texte', 'Esporta testo', 'Text exportieren'],
  'Texto reconocido': ['Texto reconocido', 'Recognized text', 'Texte reconnu', 'Testo riconosciuto', 'Erkannter Text'],
  'Copiar texto': ['Copiar', 'Copy', 'Copier', 'Copia', 'Kopieren'],
  'Enviar por email': ['Enviar por email', 'Send by email', 'Envoyer par e-mail', 'Invia per email', 'Per E-Mail senden'],
  'Cerrar': ['Cerrar', 'Close', 'Fermer', 'Chiudi', 'Schließen'],
  'Reconociendo': ['Reconociendo', 'Recognizing', 'Reconnaissance', 'Riconoscimento', 'Erkenne'],
  ' renglones…': [' renglones…', ' lines…', ' lignes…', ' righe…', ' Zeilen…'],
  'No he reconocido texto': ['No he reconocido texto', 'No text recognized', 'Aucun texte reconnu', 'Nessun testo riconosciuto', 'Kein Text erkannt'],
  'OCR sin conexión': ['El reconocimiento necesita conexión a internet', 'Recognition needs an internet connection',
    'La reconnaissance nécessite une connexion Internet', 'Il riconoscimento richiede internet', 'Die Erkennung braucht Internet'],
  'Error al reconocer: ': ['Error al reconocer: ', 'Recognition error: ', 'Erreur de reconnaissance : ', 'Errore di riconoscimento: ', 'Erkennungsfehler: '],
  'Nueva tarea': ['Nueva tarea', 'New task', 'Nouvelle tâche', 'Nuova attività', 'Neue Aufgabe'],
  'Texto reconocido (puedes corregirlo):': ['Texto reconocido (puedes corregirlo):', 'Recognized text (you can correct it):',
    'Texte reconnu (vous pouvez le corriger) :', 'Testo riconosciuto (puoi correggerlo):', 'Erkannter Text (du kannst ihn korrigieren):'],
  'Tarea añadida al To Do': ['Tarea añadida al To Do', 'Task added to To Do', 'Tâche ajoutée au To Do', 'Attività aggiunta al To Do', 'Aufgabe zum To Do hinzugefügt'],
  'Exportar texto (OCR)': ['Exportar texto (OCR)', 'Export text (OCR)', 'Exporter le texte (OCR)', 'Esporta testo (OCR)', 'Text exportieren (OCR)'],
  'Esta página': ['Esta página', 'This page', 'Cette page', 'Questa pagina', 'Diese Seite'],
  'Esta reunión (todas sus páginas)': ['Esta reunión (todas sus páginas)', 'This meeting (all its pages)', 'Cette réunion (toutes ses pages)',
    'Questa riunione (tutte le pagine)', 'Dieses Meeting (alle Seiten)'],
  'Elegir páginas…': ['Elegir páginas…', 'Choose pages…', 'Choisir les pages…', 'Scegli pagine…', 'Seiten wählen…'],
  'Todas las páginas con escritura': ['Todas las páginas con escritura', 'All pages with writing', 'Toutes les pages écrites',
    'Tutte le pagine scritte', 'Alle beschriebenen Seiten'],
  'Solo la agenda (con escritura)': ['Solo la agenda (con escritura)', 'Only the planner (with writing)', 'Seulement l\'agenda (écrit)',
    'Solo l\'agenda (scritta)', 'Nur der Planer (beschrieben)'],
  'Solo las reuniones (con escritura)': ['Solo las reuniones (con escritura)', 'Only meetings (with writing)', 'Seulement les réunions (écrites)',
    'Solo le riunioni (scritte)', 'Nur Meetings (beschrieben)'],
  'Elegir páginas': ['Elegir páginas', 'Choose pages', 'Choisir les pages', 'Scegli pagine', 'Seiten wählen'],
  'Exportar': ['Exportar', 'Export', 'Exporter', 'Esporta', 'Exportieren'],
  'Todas / ninguna': ['Todas / ninguna', 'All / none', 'Toutes / aucune', 'Tutte / nessuna', 'Alle / keine'],
  'No hay páginas con escritura': ['No hay páginas con escritura', 'No pages with writing', 'Aucune page écrite', 'Nessuna pagina scritta', 'Keine beschriebenen Seiten'],
  'No has marcado ninguna página': ['No has marcado ninguna página', 'No page selected', 'Aucune page cochée', 'Nessuna pagina selezionata', 'Keine Seite markiert'],
  'No hay escritura que reconocer': ['No hay escritura que reconocer', 'Nothing to recognize', 'Rien à reconnaître', 'Niente da riconoscere', 'Nichts zu erkennen'],
  'Tareas:\n': ['Tareas:\n', 'Tasks:\n', 'Tâches :\n', 'Attività:\n', 'Aufgaben:\n'],
  '(tarea manuscrita)': ['(tarea manuscrita)', '(handwritten task)', '(tâche manuscrite)', '(attività scritta a mano)', '(handschriftliche Aufgabe)'],
  'Asistentes: ': ['Asistentes: ', 'Attendees: ', 'Participants : ', 'Partecipanti: ', 'Teilnehmer: '],
  'Notas:\n': ['Notas:\n', 'Notes:\n', 'Notes :\n', 'Note:\n', 'Notizen:\n'],
  '(sin texto reconocido)\n': ['(sin texto reconocido)\n', '(no text recognized)\n', '(aucun texte reconnu)\n', '(nessun testo riconosciuto)\n', '(kein Text erkannt)\n'],
  'Lbl Año ': ['Año ', 'Year ', 'Année ', 'Anno ', 'Jahr '],
  'Lbl Mes ': ['Mes ', 'Month ', 'Mois ', 'Mese ', 'Monat '],
  'Lbl Semana del ': ['Semana del ', 'Week of ', 'Semaine du ', 'Settimana del ', 'Woche vom '],
  'Lbl Día ': ['Día ', 'Day ', 'Jour ', 'Giorno ', 'Tag '],
  'Lbl Notas ': ['Notas ', 'Notes ', 'Notes ', 'Note ', 'Notizen '],
  'Lbl Reunión «': ['Reunión «', 'Meeting «', 'Réunion «', 'Riunione «', 'Meeting «'],
  'Lbl · pág. ': [' · pág. ', ' · p. ', ' · p. ', ' · pag. ', ' · S. '],
  'Haz primero un lazo': ['Haz primero un lazo alrededor de lo escrito', 'First draw a lasso around the writing',
    'Entourez d\'abord l\'écriture au lasso', 'Prima cerchia la scrittura con il lazo', 'Zuerst die Schrift mit dem Lasso einkreisen'],
});

// ---------------------------------------------------------------- reconocimiento (servicio de Google)
const OCR_LANG = { es: 'es', en: 'en', fr: 'fr', it: 'it', de: 'de' }[LOC] || 'es';

/** Reconoce un grupo de trazos (unidades de pagina). Devuelve el texto o '' si no hay nada. */
async function recognizeStrokes(strokes) {
  const ink = [];
  let tms = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const a of strokes) {
    if (!a.length || a[2] < 0) continue;
    const xs = [], ys = [], ts = [];
    for (let i = 0; i < a.length; i += 3) {
      xs.push(Math.round(a[i] * 4)); ys.push(Math.round(a[i + 1] * 4)); ts.push(tms);
      tms += 8;
      x0 = Math.min(x0, a[i]); x1 = Math.max(x1, a[i]); y0 = Math.min(y0, a[i + 1]); y1 = Math.max(y1, a[i + 1]);
    }
    tms += 150;
    ink.push([xs, ys, ts]);
  }
  if (!ink.length) return '';
  if (!navigator.onLine) throw new Error(t('OCR sin conexión'));
  const body = JSON.stringify({
    options: 'enable_pre_space',
    requests: [{
      writing_guide: { writing_area_width: Math.round((x1 + 20) * 4), writing_area_height: Math.round((y1 + 20) * 4) },
      ink, language: OCR_LANG, max_num_results: 1, max_completions: 0,
    }],
  });
  let r;
  try {
    r = await fetch('https://inputtools.google.com/request?ime=handwriting&app=mobilesearch&cs=1&oe=UTF-8', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
    });
  } catch (e) {
    throw new Error(navigator.onLine ? t('Error al reconocer: ') + e.message : t('OCR sin conexión'));
  }
  if (!r.ok) throw new Error(t('Error al reconocer: ') + r.status);
  const j = await r.json();
  if (!Array.isArray(j) || j[0] !== 'SUCCESS') throw new Error(t('Error al reconocer: ') + JSON.stringify(j).slice(0, 80));
  const cands = j[1] && j[1][0] && j[1][0][1];
  return cands && cands.length ? String(cands[0]) : '';
}

/** Reconoce varios grupos con pocas peticiones a la vez. */
async function recognizeMany(jobs, onProgress) {
  const out = new Array(jobs.length).fill('');
  let next = 0, done = 0, failed = null;
  async function worker() {
    while (next < jobs.length && !failed) {
      const i = next++;
      try { out[i] = await recognizeStrokes(jobs[i]); } catch (e) { failed = e; }
      done++;
      if (onProgress) onProgress(done, jobs.length);
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (failed) throw failed;
  return out;
}

// ---------------------------------------------------------------- lazo: tarea OCR y texto
async function ocrTask() {
  const sel = S.sel;
  if (!sel || !sel.length) { toast(t('Haz primero un lazo')); return; }
  toast(t('Reconociendo') + '…', 6000);
  let text = '';
  try {
    text = await recognizeStrokes(sel);
  } catch (e) {
    toast(e.message, 3500);
    return;
  }
  toast(t('Texto reconocido'), 800);
  dialog(t('Nueva tarea'), text, '', t('Crear'), (v) => {
    if (!S.sel) S.sel = sel;
    lassoAction('task', v.trim() ? v : ' ');
  }, t('Texto reconocido (puedes corregirlo):'));
}

async function ocrSelection() {
  const sel = S.sel;
  if (!sel || !sel.length) { toast(t('Haz primero un lazo')); return; }
  toast(t('Reconociendo') + '…', 6000);
  try {
    const lines = ocrLayout(sel);
    const jobs = [];
    for (const ln of lines) jobs.push(...ln.segs);
    const res = await recognizeMany(jobs);
    let k = 0;
    const text = lines.map((ln) => ln.segs.map(() => res[k++].trim()).filter((x) => x).join('   ')).filter((x) => x).join('\n');
    showRecognized(text || t('No he reconocido texto'), M.title && S.ref.kind === 'meet' ? M.title(S.ref.sid) : t('Notas'));
  } catch (e) {
    toast(e.message, 3500);
  }
}

function showRecognized(text, subject) {
  const pre = el('pre', { textContent: text });
  if (text.indexOf(' | ') >= 0) pre.className = 'mono';
  modal(t('Texto reconocido'), pre, [
    { label: t('Cerrar') },
    { label: t('Enviar por email'), keep: true, fn: () => {
      location.href = 'mailto:?subject=' + encodeURIComponent('Workink – ' + (subject || '')) + '&body=' + encodeURIComponent(text);
    } },
    { label: t('Copiar texto'), primary: true, keep: true, fn: async () => {
      try { await navigator.clipboard.writeText(text); toast(t('Copiado')); } catch (e) {
        const r = document.createRange(); r.selectNodeContents(pre);
        const s0 = getSelection(); s0.removeAllRanges(); s0.addRange(r);
      }
    } },
  ]);
}

// ---------------------------------------------------------------- renglones y columnas (TextExport de Android)
const MAX_TEXT_H = 75, COLUMN_GAP = 40;

function ocrLayout(strokes) {
  const all = [];
  for (const a of strokes) {
    if (!a.length || a[2] < 0) continue;
    const b = bbox(a);
    all.push({ s: a, minX: b[0], maxX: b[2], top: b[1], bottom: b[3], cy: (b[1] + b[3]) / 2 });
  }
  // rayas verticales de tablas
  const cand = all.filter((it) => { const h = it.bottom - it.top, w = it.maxX - it.minX; return h > MAX_TEXT_H || (h > 45 && w < 0.35 * h); })
    .sort((a, b) => a.top - b.top);
  const rules0 = [], groups = [];
  for (const it of cand) {
    const x = (it.minX + it.maxX) / 2;
    let hi = rules0.findIndex((r) => Math.abs(r.x - x) < 14 && it.top <= r.bottom + 25);
    if (hi < 0) { rules0.push({ x, top: it.top, bottom: it.bottom }); groups.push([it]); }
    else {
      const r = rules0[hi];
      r.x = (r.x + x) / 2; r.top = Math.min(r.top, it.top); r.bottom = Math.max(r.bottom, it.bottom);
      groups[hi].push(it);
    }
  }
  const rules = [], ruleItems = new Set();
  rules0.forEach((r, i) => { if (r.bottom - r.top >= 70) { rules.push(r); groups[i].forEach((g) => ruleItems.add(g)); } });
  const ink = all.filter((it) => {
    const hRule = it.maxX - it.minX > 120 && it.bottom - it.top < 8;
    return !ruleItems.has(it) && !hRule && it.bottom - it.top <= MAX_TEXT_H;
  }).sort((a, b) => a.cy - b.cy);
  const rows = [];
  let cur = null, mean = 0;
  for (const it of ink) {
    const joins = cur && (Math.abs(it.cy - mean) <= 16 || (it.top <= mean + 4 && it.bottom >= mean - 4));
    if (!joins) { cur = []; rows.push(cur); mean = it.cy; } else mean = (mean * cur.length + it.cy) / (cur.length + 1);
    cur.push(it);
  }
  return rows.map((row) => {
    row.sort((a, b) => a.minX - b.minX);
    const rowY = row.reduce((x, it) => x + it.cy, 0) / row.length;
    const cross = rules.filter((r) => rowY >= r.top - 40 && rowY <= r.bottom + 15).map((r) => r.x).sort((a, b) => a - b);
    const line = { x: row[0].minX, y: rowY, ruled: cross.length > 0, nCols: cross.length + 1, segs: [], cols: [], starts: [] };
    let seg = null, runMax = 0, segCol = -1;
    for (const it of row) {
      const cx = (it.minX + it.maxX) / 2;
      const col = cross.filter((x) => x < cx).length;
      if (!seg || col !== segCol || it.minX - runMax > COLUMN_GAP) {
        seg = []; line.segs.push(seg); line.cols.push(col); line.starts.push(it.minX);
        segCol = col; runMax = it.maxX;
      } else runMax = Math.max(runMax, it.maxX);
      seg.push(it.s);
    }
    return line;
  });
}

/** Tablas: alinea celdas en columnas (TextTable de Android). */
function tableRender(colIdx, cells, cols) {
  const grid = colIdx.map(() => new Array(cols).fill(''));
  const width = new Array(cols).fill(0);
  colIdx.forEach((row, r) => {
    row.forEach((c0, j) => {
      const c = Math.min(cols - 1, c0), tx = cells[r][j].trim();
      grid[r][c] = grid[r][c] ? grid[r][c] + ' ' + tx : tx;
    });
    for (let c = 0; c < cols; c++) width[c] = Math.max(width[c], grid[r][c].length);
  });
  return grid.map((row) => row.map((x, c) => x.padEnd(width[c])).join(' | ').replace(/\s+$/, ''));
}
function tableAlign(xs, cells) {
  const sorted = xs.flat().sort((a, b) => a - b);
  const colX = [];
  let sum = 0, n = 0, prev = 0;
  for (const v of sorted) {
    if (n > 0 && v - prev > 35) { colX.push(sum / n); sum = 0; n = 0; }
    sum += v; n++; prev = v;
  }
  if (n) colX.push(sum / n);
  const idx = xs.map((row) => row.map((x) => {
    let best = 0;
    for (let c = 1; c < colX.length; c++) if (Math.abs(colX[c] - x) < Math.abs(colX[best] - x)) best = c;
    return best;
  }));
  return tableRender(idx, cells, colX.length);
}

// ---------------------------------------------------------------- exportar texto de paginas
const RANK = { day: 0, notes: 1, week: 2, month: 3, meet: 4 };
function pagesWithInk(agenda, meetings) {
  const out = [];
  for (const k of Store.keys()) {
    const r = refFromKey(k);
    if (!r || r.kind === 'todo') continue;
    const isMeet = r.kind === 'meet';
    if ((isMeet && meetings) || (!isMeet && agenda)) out.push(r);
  }
  return out.sort((a, b) => (iso(a.date) !== iso(b.date) ? (iso(a.date) < iso(b.date) ? -1 : 1)
    : (RANK[a.kind] - RANK[b.kind]) || (a.sid - b.sid) || (a.n - b.n)));
}
function pageLabel(r) {
  const d = r.date, ds = d.getDate() + ' ' + MES3[d.getMonth()] + ' ' + d.getFullYear();
  switch (r.kind) {
    case 'month': return t('Lbl Mes ') + MES3[d.getMonth()] + ' ' + d.getFullYear();
    case 'week': return t('Lbl Semana del ') + ds;
    case 'day': return t('Lbl Día ') + ds;
    case 'notes': return t('Lbl Notas ') + ds + ' · ' + r.n;
    case 'meet': return t('Lbl Reunión «') + M.title(r.sid) + '» ' + ds + t('Lbl · pág. ') + r.n;
    default: return keyOf(r) || r.kind;
  }
}
const sameRef = (a, b) => keyOf(a) === keyOf(b);

function ocrExportDialog() {
  savePage();
  const r = S.ref;
  const onMeet = r.kind === 'meet';
  const opts = [[t('Esta página'), () => (keyOf(r) ? exportText([r]) : toast(t('No hay escritura que reconocer')))]];
  if (onMeet) {
    opts.push([t('Esta reunión (todas sus páginas)'), () => {
      const l = pagesWithInk(false, true).filter((x) => x.sid === r.sid && iso(x.date) === iso(r.date));
      exportText(l.length ? l : [r]);
    }]);
  }
  opts.push([t('Elegir páginas…'), choosePages]);
  const many = (a, m) => () => { const l = pagesWithInk(a, m); if (!l.length) toast(t('No hay páginas con escritura')); else exportText(l); };
  opts.push([t('Todas las páginas con escritura'), many(true, true)]);
  opts.push([t('Solo la agenda (con escritura)'), many(true, false)]);
  opts.push([t('Solo las reuniones (con escritura)'), many(false, true)]);
  const list = el('div', { className: 'list' });
  for (const [label, fn] of opts) {
    const b = el('button', { className: 'opt', textContent: label });
    b.addEventListener('click', () => { closeModal(); fn(); });
    list.appendChild(b);
  }
  modal(t('Exportar texto (OCR)'), list, [{ label: t('Cancelar') }]);
}

function choosePages() {
  const all = pagesWithInk(true, true);
  if (!all.length) { toast(t('No hay páginas con escritura')); return; }
  const list = el('div', { className: 'list' });
  const boxes = all.map((r) => {
    const cb = el('input', { type: 'checkbox', checked: sameRef(r, S.ref) });
    list.appendChild(el('label', { className: 'opt' }, [cb, pageLabel(r)]));
    return cb;
  });
  modal(t('Elegir páginas'), list, [
    { label: t('Todas / ninguna'), keep: true, fn: () => { const any = boxes.some((b) => b.checked); boxes.forEach((b) => { b.checked = !any; }); } },
    { label: t('Cancelar') },
    { label: t('Exportar'), primary: true, fn: () => {
      const sel = all.filter((_, i) => boxes[i].checked);
      if (!sel.length) toast(t('No has marcado ninguna página')); else exportText(sel);
    } },
  ]);
}

/** Reconoce las paginas respetando renglones y columnas; en reuniones, primero las tareas. */
async function exportText(pages) {
  const jobs = [], keys = [], pl = [], full = [], seen = new Set();
  pages.forEach((r, p) => {
    const d = Store.get(keyOf(r));
    const lines = d ? ocrLayout(d.strokes) : [];
    pl.push(lines);
    full.push(r.kind === 'meet' && ((r.n === 1) !== (d ? chkGet(d.checks, FLIP_BIT) : false)));
    lines.forEach((ln, l) => ln.segs.forEach((sg, g) => { jobs.push(sg); keys.push(p + ':' + l + ':' + g); }));
    if (r.kind === 'meet' && !seen.has(r.sid + '_' + iso(r.date))) {
      seen.add(r.sid + '_' + iso(r.date));
      meetTasks(r).forEach((tk, k) => {
        if (!(tk.text && tk.text.trim()) && tk.strokes.length) { jobs.push(tk.strokes); keys.push(p + ':T:' + k); }
      });
    }
  });
  if (!jobs.length) { toast(t('No hay escritura que reconocer')); return; }
  let res;
  try {
    res = await recognizeMany(jobs, (i, n) => toast(t('Reconociendo') + ' ' + i + '/' + n + t(' renglones…'), 4000));
  } catch (e) {
    toast(e.message, 4000);
    return;
  }
  const byKey = new Map(keys.map((k, i) => [k, res[i]]));
  let out = '';
  const done = new Set();
  pages.forEach((r, p) => {
    out += '== ' + pageLabel(r) + ' ==\n';
    if (r.kind === 'meet' && !done.has(r.sid + '_' + iso(r.date))) {
      done.add(r.sid + '_' + iso(r.date));
      const ts = meetTasks(r);
      if (ts.length) {
        out += t('Tareas:\n');
        ts.forEach((tk, k) => {
          const txt = tk.text && tk.text.trim() ? tk.text.trim() : byKey.get(p + ':T:' + k);
          out += (tk.done ? '  [x] ' : '  [ ] ') + (txt && txt.trim() ? txt.trim().replace(/\n/g, ' ') : t('(tarea manuscrita)')) + '\n';
        });
        out += '\n';
      }
    }
    const lines = pl[p];
    const asistY = HS + 148 + 40;
    const leftX = Math.min(...lines.map((ln) => ln.x), Infinity);
    let asist = '', notes = '';
    const rows = [];
    lines.forEach((ln, l) => {
      const xs = [], cs = [], cols = [];
      ln.segs.forEach((sg, g) => {
        const tx = byKey.get(p + ':' + l + ':' + g);
        if (tx && tx.trim()) { xs.push(ln.starts[g]); cs.push(tx.trim().replace(/\n/g, ' ')); cols.push(ln.cols[g]); }
      });
      if (!cs.length) return;
      if (full[p] && ln.y < asistY) { asist += (asist ? ' ' : '') + cs.join(' '); return; }
      rows.push({ ln, xs, cs, cols });
    });
    let i = 0;
    while (i < rows.length) {
      if (rows[i].ln.ruled) {
        let j = i, ncols = 1;
        while (j < rows.length && rows[j].ln.ruled) { ncols = Math.max(ncols, rows[j].ln.nCols); j++; }
        for (const row of tableRender(rows.slice(i, j).map((x) => x.cols), rows.slice(i, j).map((x) => x.cs), ncols)) notes += row + '\n';
        i = j;
        continue;
      }
      let j = i;
      while (j < rows.length && !rows[j].ln.ruled && rows[j].cs.length >= 2) j++;
      if (j - i >= 2) {
        for (const row of tableAlign(rows.slice(i, j).map((x) => x.xs), rows.slice(i, j).map((x) => x.cs))) notes += row + '\n';
        i = j;
      } else {
        const indent = Math.min(20, Math.round((rows[i].ln.x - leftX) / 18));
        notes += ' '.repeat(Math.max(0, indent)) + rows[i].cs.join('   ') + '\n';
        i++;
      }
    }
    if (asist) out += t('Asistentes: ') + asist + '\n\n';
    if (notes) out += (full[p] ? t('Notas:\n') : '') + notes;
    else if (!asist) out += t('(sin texto reconocido)\n');
    out += '\n';
  });
  const subject = pages.length === 1 && pages[0].kind === 'meet' ? M.title(pages[0].sid) + ' – ' + iso(pages[0].date) : t('Notas');
  showRecognized(out.trim(), subject);
}
