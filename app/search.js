/* Workink web - buscador de palabras en lo escrito a mano (como Android y el Kindle).
 * Usa el indice "search_index.json" que genera la app de Android (reconoce la escritura) y que sube a Drive:
 * la sincronizacion lo baja aqui. Se ignoran mayusculas, acentos y signos; una palabra coincide si contiene el
 * termino o se le parece (fallos del reconocimiento); una linea sirve si contiene todos los terminos.
 * Al abrir un resultado la hoja sale con la palabra enmarcada y una fila para ir al anterior/siguiente.
 */
'use strict';

Object.assign(TR, {
  'Buscar': ['Buscar', 'Search', 'Rechercher', 'Cerca', 'Suchen'],
  'Buscar en lo escrito': ['Buscar en lo escrito', 'Search handwriting', 'Rechercher dans l\'écriture', 'Cerca nella scrittura', 'Handschrift durchsuchen'],
  'Palabra o palabras': ['Palabra o palabras', 'Word or words', 'Mot ou mots', 'Parola o parole', 'Wort oder Wörter'],
  'Sin resultados': ['Sin resultados', 'No results', 'Aucun résultat', 'Nessun risultato', 'Keine Ergebnisse'],
  'Anterior': ['Anterior', 'Previous', 'Précédent', 'Precedente', 'Zurück'],
  'Siguiente': ['Siguiente', 'Next', 'Suivant', 'Successivo', 'Weiter'],
  'Lista': ['Lista', 'List', 'Liste', 'Elenco', 'Liste'],
  'Todo': ['Todo', 'All', 'Tout', 'Tutto', 'Alle'],
  'Día': ['Día', 'Day', 'Jour', 'Giorno', 'Tag'],
  'Notas': ['Notas', 'Notes', 'Notes', 'Note', 'Notizen'],
  'Reuniones': ['Reuniones', 'Meetings', 'Réunions', 'Riunioni', 'Meetings'],
  'Otros': ['Otros', 'Other', 'Autres', 'Altri', 'Andere'],
  'Reunión · ': ['Reunión · ', 'Meeting · ', 'Réunion · ', 'Riunione · ', 'Meeting · '],
  'hoja ': ['hoja ', 'sheet ', 'feuille ', 'foglio ', 'Blatt '],
  'Sin índice de búsqueda': ['Aún no hay índice de búsqueda. Abre Workink en Android, espera a que indexe y sincroniza; luego sincroniza aquí.',
    'No search index yet. Open Workink on Android, let it index and sync; then sync here.',
    'Pas encore d\'index. Ouvrez Workink sur Android, laissez-le indexer et synchronisez ; puis synchronisez ici.',
    'Nessun indice ancora. Apri Workink su Android, lascia che indicizzi e sincronizza; poi sincronizza qui.',
    'Noch kein Suchindex. Öffne Workink auf Android, lass es indexieren und synchronisieren; dann hier synchronisieren.'],
  'Hojas indexadas: ': ['Hojas indexadas: ', 'Indexed sheets: ', 'Feuilles indexées : ', 'Fogli indicizzati: ', 'Indexierte Blätter: '],
});

const Search = (() => {
  const ACC = { á: 'a', à: 'a', â: 'a', ä: 'a', ã: 'a', å: 'a', é: 'e', è: 'e', ê: 'e', ë: 'e', í: 'i', ì: 'i', î: 'i', ï: 'i',
    ó: 'o', ò: 'o', ô: 'o', ö: 'o', õ: 'o', ú: 'u', ù: 'u', û: 'u', ü: 'u', ñ: 'n', ç: 'c' };
  const norm = (s) => String(s || '').toLowerCase().replace(/[^\u0000-\u007f]/g, (c) => ACC[c] || '').replace(/[^a-z0-9]/g, '');

  function lev(a, b) {
    let prev = [], cur = [];
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      cur[0] = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), cur[j - 1] + 1, prev[j] + 1);
      }
      [prev, cur] = [cur, prev];
    }
    return prev[b.length];
  }
  function similar(w, q) {
    if (!w || !q) return false;
    if (w.indexOf(q) >= 0) return true;
    if (q.length >= 5 && Math.abs(w.length - q.length) <= 2) return lev(w, q) <= (q.length >= 8 ? 2 : 1);
    return false;
  }

  let idx = null, loaded = false;
  async function load() {
    if (loaded) return idx;
    try {
      const buf = await DB.get('base', 'search_index.json');
      idx = buf ? JSON.parse(utf8dec.decode(buf)).pages || null : null;
    } catch (e) { idx = null; }
    loaded = true;
    return idx;
  }
  const count = () => (idx ? Object.keys(idx).length : 0);

  const dateOf = (k) => { const m = /(\d{4}-\d{2}-\d{2})/.exec(k); return m ? m[1] : ''; };
  const typeOf = (k) => (/^day_/.test(k) ? 1 : /^notes_/.test(k) ? 2 : /^meet_/.test(k) ? 3 : 4);

  /** Lineas del indice que contienen todos los terminos: [{key, text, rects, type}]. */
  function find(query) {
    const terms = String(query || '').split(/\s+/).map(norm).filter(Boolean);
    const out = [];
    if (!idx || !terms.length) return out;
    for (const key of Object.keys(idx)) {
      for (const ln of idx[key].l || []) {
        const ws = ln.w || [];
        const rects = [];
        let all = true;
        for (const q of terms) {
          let hit = false;
          for (const w of ws) {
            if (w._n === undefined) w._n = norm(w[0]);
            if (similar(w._n, q)) { rects.push([w[1], w[2], w[3], w[4]]); hit = true; }
          }
          if (!hit) { all = false; break; }
        }
        if (all) out.push({ key, text: ln.t, rects, r: ln.r, type: typeOf(key), y: ln.r ? ln.r[1] : 0 });
      }
    }
    out.sort((a, b) => {
      const da = dateOf(a.key), db = dateOf(b.key);
      if (da !== db) return da < db ? 1 : -1;
      if (a.key !== b.key) return a.key < b.key ? -1 : 1;
      return a.y - b.y;
    });
    return out;
  }

  // -------- estado y pantalla
  const st = { q: '', filter: 0, all: [], list: [], pos: 0 };
  const FILTERS = [['Todo', 0], ['Día', 1], ['Notas', 2], ['Reuniones', 3], ['Otros', 4]];

  function labelOf(h) {
    const d = parseIso(dateOf(h.key));
    const f = d ? fecha(d) + ' ' + d.getFullYear() : '';
    let m;
    if (/^day_/.test(h.key)) return f + ' · ' + t('Día');
    if ((m = /^notes_.*_(\d+)$/.exec(h.key))) return f + ' · ' + t('Notas') + ' · ' + t('hoja ') + m[1];
    if ((m = /^meet_(\d+)_.*_(\d+)$/.exec(h.key))) return f + ' · ' + M.title(+m[1]) + ' · ' + t('hoja ') + m[2];
    if ((m = /^todo_(\d+)$/.exec(h.key))) return 'To Do · ' + t('hoja ') + m[1];
    if (/^week_/.test(h.key)) return t('Semana') + ' · ' + f;
    if (/^month_/.test(h.key)) return t('Mes') + ' · ' + h.key.slice(6);
    return h.key;
  }

  /** Miniatura de lo escrito en la linea (recorte de los trazos de la hoja) con las palabras encontradas enmarcadas. */
  function thumb(h) {
    const cv = document.createElement('canvas');
    const d = Store.get(h.key);
    if (!h.r || !d) return null;
    const pad = 6, x0 = h.r[0] - pad, y0 = h.r[1] - pad, x1 = h.r[2] + pad, y1 = h.r[3] + pad;
    const maxW = 150, maxH = 40, k = Math.min(maxW / (x1 - x0), maxH / (y1 - y0), 1.2);
    const dp = window.devicePixelRatio || 1;
    cv.width = Math.max(1, Math.round((x1 - x0) * k * dp)); cv.height = Math.max(1, Math.round((y1 - y0) * k * dp));
    cv.style.cssText = 'width:' + cv.width / dp + 'px;height:' + cv.height / dp + 'px;flex:none;margin-left:10px;border:1px solid #ddd;background:#fff';
    const c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#000';
    c.lineWidth = Math.max(1, 1.3 * k * dp);
    for (const a of d.strokes) {
      const n = a.length / 3;
      if (n < 1 || a[2] < 0) continue;
      c.strokeStyle = inkColor(a);
      let any = false;
      for (let j = 0; j < n; j++) {
        const x = a[j * 3], y = a[j * 3 + 1];
        if (x >= x0 && x <= x1 && y >= y0 && y <= y1) { any = true; break; }
      }
      if (!any) continue;
      c.beginPath();
      for (let j = 0; j < n; j++) {
        const X = (a[j * 3] - x0) * k * dp, Y = (a[j * 3 + 1] - y0) * k * dp;
        if (j === 0) c.moveTo(X, Y); else c.lineTo(X, Y);
      }
      c.stroke();
    }
    c.strokeStyle = '#000'; c.lineWidth = 2 * dp;
    for (const r of h.rects) c.strokeRect((r[0] - 3 - x0) * k * dp, (r[1] - 2 - y0) * k * dp, (r[2] - r[0] + 6) * k * dp, (r[3] - r[1] + 4) * k * dp);
    return cv;
  }

  function run(q) {
    st.q = q; st.filter = 0; st.all = [];
    const terms = String(q || '').split(/\s+/).map(norm).filter(Boolean);
    if (!terms.length) return;
    for (const x of S.meet.series) {
      const n = norm(x.title);
      if (terms.every((tt) => similar(n, tt))) st.all.push({ title: true, sid: x.id, text: M.title(x.id), type: 3 });
    }
    for (const h of find(q)) st.all.push(h);
  }

  function showDialog() {
    const inp = el('input', { type: 'text', value: st.q, placeholder: t('Palabra o palabras'), autocomplete: 'off' });
    const chips = el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 6px' });
    const info = el('p', { style: 'margin:0 0 6px' });
    const list = el('div', { className: 'list' });
    const body = el('div', {}, [inp, chips, info, list]);

    function fill() {
      const shown = st.filter ? st.all.filter((h) => h.type === st.filter) : st.all;
      const cnt = [st.all.length, 0, 0, 0, 0];
      for (const h of st.all) cnt[h.type]++;
      chips.innerHTML = '';
      for (const [name, code] of FILTERS) {
        const b = el('button', { textContent: t(name) + ' ' + cnt[code], type: 'button' });
        b.style.cssText = 'font-size:14px;padding:5px 10px;border:1px solid #000;' +
          (st.filter === code ? 'background:#000;color:#fff' : 'background:#fff;color:#000');
        b.addEventListener('click', () => { st.filter = code; fill(); });
        chips.appendChild(b);
      }
      info.textContent = !count() ? t('Sin índice de búsqueda')
        : (st.q && !shown.length ? t('Sin resultados') : t('Hojas indexadas: ') + count());
      list.innerHTML = '';
      list.style.display = shown.length ? '' : 'none';
      const nav = shown.filter((h) => !h.title);
      for (const h of shown.slice(0, 200)) {
        const b = el('button', { className: 'opt', type: 'button' });
        b.style.display = 'flex'; b.style.alignItems = 'center';
        const a = el('div', { textContent: h.title ? t('Reunión · ') + h.text : labelOf(h) });
        a.style.cssText = 'font-weight:bold;font-size:15px';
        const c = el('div', { textContent: h.title ? '›' : h.text });
        c.style.cssText = 'font-size:13px;color:#666;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
        const left = el('div', { style: 'flex:1;min-width:0' }, [a, c]);
        b.appendChild(left);
        if (!h.title) { const th = thumb(h); if (th) b.appendChild(th); }
        b.addEventListener('click', () => {
          closeModal();
          if (h.title) { go(ref('mser', today(), 1, h.sid)); return; }
          st.list = nav; open(nav.indexOf(h));
        });
        list.appendChild(b);
      }
    }
    const doSearch = () => { run(inp.value); fill(); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); doSearch(); } });
    modal(t('Buscar en lo escrito'), body, [
      { label: t('Cerrar') },
      { label: t('Buscar'), primary: true, keep: true, fn: doSearch },
    ]);
    fill();
    setTimeout(() => inp.focus(), 50);
  }

  /** Abre la hoja del resultado pos y enmarca la palabra. */
  function open(pos) {
    const h = st.list[pos];
    if (!h) return;
    st.pos = pos;
    savePage();
    const r = refFromKey(h.key);
    if (!r) { toast(t('Sin resultados')); return; }
    S.keepMarks = true;
    go(r);
    S.keepMarks = false;
    S.marks = h.rects;
    drawOverlay();
    navRow();
  }
  function navRow() {
    if (!S.marks) return;
    rowButtons([
      { icon: 'prev', label: t('Anterior'), fn: () => step(-1) },
      { icon: 'next', label: t('Siguiente'), fn: () => step(1) },
      { icon: 'list', label: (st.pos + 1) + '/' + st.list.length, fn: () => { clear(); showDialog(); } },
      { icon: 'cancel', label: t('Cerrar'), fn: clear },
    ]);
  }
  function step(d) {
    if (!st.list.length) return;
    open((st.pos + d + st.list.length) % st.list.length);
  }
  function clear() { S.marks = null; hideRow(); drawOverlay(); }

  /** Recuadro negro en cada palabra encontrada (unidades de pagina). */
  function paintMarks(ctx) {
    if (!S.marks) return;
    ctx.save();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#000'; ctx.lineWidth = 2.5 * dpr;
    for (const r of S.marks) {
      const x0 = PX(r[0] - 4), y0 = PY(r[1] - 3), x1 = PX(r[2] + 4), y1 = PY(r[3] + 3);
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    }
    ctx.restore();
  }

  return {
    load, norm, similar, find, paintMarks, navRow, clear,
    reset() { loaded = false; idx = null; },
    async show() { await load(); if (!st.all.length && st.q) run(st.q); showDialog(); },
  };
})();

document.getElementById('tSearch').addEventListener('click', () => { hideSizes(); Search.show(); });
