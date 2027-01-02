/* Workink web (iPad + Apple Pencil)
 * Agenda manuscrita con las mismas hojas, medidas y datos que Workink para Android y el Kindle:
 * dia, notas, semana, mes, ano, To Do Master, completadas y reuniones; lazo (tarea, borrar, mover,
 * copiar, pegar) y sincronizacion con Drive.
 */
'use strict';

const VERSION = 'web 1.9';

// ---------------------------------------------------------------- medidas (iguales a Android)
const PAGE_W = 595, PAGE_H = 868, MAX_PAGE_W = 720;
const HS = 26, HDR = HS + 36;
const DAY_HOUR = 61.71;
const GRAY = 'rgb(110,110,110)';
const gridY = (j) => 145 + DAY_HOUR / 2 * j;
const PEN_MUL = [1, 1.8, 0.6, 1.4, 2.4];
const HL_WIDTH = [18, 30, 44, 12, 60];
const PEN_ORDER = [2, 0, 3, 1, 4];
const HL_ORDER = [3, 0, 1, 2, 4];
const TODO_ROWS = 23, TODO_ROW_H = 33.94, TODO_FIRST = 106 - 12 - HS;
const DATE_W = 56;
const FLIP_BIT = 62;
const PALM_MS = 600;

// grosor global del boli (100 / 75 / 50 %): en pantallas grandes y nitidas la letra sale gruesa
const PEN_SCALES = [1, 0.75, 0.5];
let penScale = 0.5;   // por defecto 50 %: en el iPad se parece al trazo de la Viwoods
try { const v = parseFloat(localStorage.getItem('workink.penscale')); if (PEN_SCALES.includes(v)) penScale = v; } catch (e) { /* */ }

function widthFor(p) {
  const lv = Math.max(0, Math.min(4, Math.floor(p / 10)));
  const q = Math.max(0.65, Math.min(1.9, p - 10 * lv + 0.35));
  return 3.5 * q * PEN_MUL[lv] * penScale;
}
const hlLevelOf = (p) => Math.max(0, Math.min(4, Math.round(-p) - 1));

// ---------------------------------------------------------------- colores
// 0 es el de siempre (negro / gris). El numero de color se guarda DENTRO de la presion, en decimales que no cambian el
// grosor: las versiones que no conocen los colores abren la hoja igual (en negro o gris) y no lo pierden al guardarla.
// No cambiar el orden ni los numeros: estan en las hojas guardadas. Igual que InkColor en Android.
const PEN_COLORS = ['#000000', '#1f4fd8', '#d32f2f', '#1e8e3e', '#e8710a', '#7b3fb5'];
const HL_COLORS = ['#c4c4c4', '#fff176', '#b4f0a0', '#ffb8d9', '#a8dcff', '#ffd29a'];
const PEN_COLOR_NAMES = ['Negro', 'Azul', 'Rojo', 'Verde', 'Naranja', 'Morado'];
const HL_COLOR_NAMES = ['Gris', 'Amarillo', 'Verde', 'Rosa', 'Azul', 'Naranja'];
const INK_UNIT = 262144, INK_SIG = [0x55, 0x2A];   // 2^18: exacto en float32 hasta 64

/** Boli: presion en pasos de 1/128 + una marca de 11 bits (firma que alterna en cada punto, y color). */
function penTag(p, i, color) {
  if (!color) return p;
  const lv = Math.max(0, Math.min(4, Math.floor(p / 10)));
  return 10 * lv + Math.round((p - 10 * lv) * 128) / 128 + (INK_SIG[i % 2] * 16 + color) / INK_UNIT;
}
/** Resaltador: -(nivel + 1) menos color / 32 (al redondear sale el mismo nivel). */
const hlTag = (level, color) => -(level + 1) - color / 32;

/** Numero de color de un trazo guardado. Un color que esta version no conoce se ve como el de siempre. */
function colorOf(a) {
  const n = a.length / 3;
  if (n < 2) return 0;
  if (a[2] < 0) {
    const c = Math.round((-a[2] - Math.round(-a[2])) * 32);
    return c > 0 && c < HL_COLORS.length ? c : 0;
  }
  let color = 0;
  for (let i = 0; i < n; i++) {
    const v = a[i * 3 + 2] * INK_UNIT;
    if (v !== Math.floor(v)) return 0;
    const tag = v % 2048;
    if (tag >> 4 !== INK_SIG[i % 2]) return 0;
    if (i === 0) color = tag & 15; else if ((tag & 15) !== color) return 0;
  }
  return color < PEN_COLORS.length ? color : 0;
}
const inkColor = (a) => (a[2] < 0 ? HL_COLORS : PEN_COLORS)[colorOf(a)];

// ---------------------------------------------------------------- idiomas (como Android)
const LANGS = ['es', 'en', 'fr', 'it', 'de'];
const LANG0 = (navigator.language || 'en').slice(0, 2).toLowerCase();
const LI = LANGS.indexOf(LANG0) >= 0 ? LANGS.indexOf(LANG0) : 1;
const LOC = LANGS[LI];
const TR = {
  'Negro': ['Negro', 'Black', 'Noir', 'Nero', 'Schwarz'],
  'Gris': ['Gris', 'Grey', 'Gris', 'Grigio', 'Grau'],
  'Azul': ['Azul', 'Blue', 'Bleu', 'Blu', 'Blau'],
  'Rojo': ['Rojo', 'Red', 'Rouge', 'Rosso', 'Rot'],
  'Verde': ['Verde', 'Green', 'Vert', 'Verde', 'Grün'],
  'Naranja': ['Naranja', 'Orange', 'Orange', 'Arancione', 'Orange'],
  'Morado': ['Morado', 'Purple', 'Violet', 'Viola', 'Lila'],
  'Amarillo': ['Amarillo', 'Yellow', 'Jaune', 'Giallo', 'Gelb'],
  'Rosa': ['Rosa', 'Pink', 'Rose', 'Rosa', 'Rosa'],
  'Año': ['Año', 'Year', 'Année', 'Anno', 'Jahr'],
  'Mes': ['Mes', 'Month', 'Mois', 'Mese', 'Monat'],
  'Semana': ['Semana', 'Week', 'Semaine', 'Settimana', 'Woche'],
  'Reuniones': ['Reuniones', 'Meetings', 'Réunions', 'Riunioni', 'Meetings'],
  'HORARIO': ['HORARIO', 'SCHEDULE', 'HORAIRE', 'ORARIO', 'ZEITPLAN'],
  'NOTAS RAPIDAS': ['NOTAS RAPIDAS', 'QUICK NOTES', 'NOTES RAPIDES', 'NOTE RAPIDE', 'SCHNELLNOTIZEN'],
  'NOTAS': ['NOTAS', 'NOTES', 'NOTES', 'NOTE', 'NOTIZEN'],
  ' - NOTAS ': [' - NOTAS ', ' - NOTES ', ' - NOTES ', ' - NOTE ', ' - NOTIZEN '],
  'TODO_P': ['TO DO MASTER - PENDIENTES', 'TO DO MASTER - PENDING', 'TO DO MASTER - EN ATTENTE',
    'TO DO MASTER - IN SOSPESO', 'TO DO MASTER - OFFEN'],
  'TO DO MASTER - ': ['TO DO MASTER - ', 'TO DO MASTER - ', 'TO DO MASTER - ', 'TO DO MASTER - ', 'TO DO MASTER - '],
  'COMPLETADAS - ': ['COMPLETADAS - ', 'COMPLETED - ', 'TERMINÉES - ', 'COMPLETATE - ', 'ERLEDIGT - '],
  'Completadas': ['Completadas', 'Completed', 'Terminées', 'Completate', 'Erledigt'],
  'INDICE ANUAL ': ['INDICE ANUAL ', 'YEAR INDEX ', 'INDEX ANNUEL ', 'INDICE ANNUALE ', 'JAHRESINDEX '],
  'SEM.': ['SEM.', 'WK', 'SEM.', 'SETT.', 'KW'],
  'AGENDA DE LA SEMANA': ['AGENDA DE LA SEMANA', 'WEEK AGENDA', 'AGENDA DE LA SEMAINE', 'AGENDA DELLA SETTIMANA', 'WOCHENAGENDA'],
  'TO DO MASTER': ['TO DO MASTER', 'TO DO MASTER', 'TO DO MASTER', 'TO DO MASTER', 'TO DO MASTER'],
  ' pendientes': [' pendientes', ' pending', ' en attente', ' in sospeso', ' offen'],
  ' más  >': [' más  >', ' more  >', ' de plus  >', ' altre  >', ' weitere  >'],
  'OBJETIVOS DEL MES': ['OBJETIVOS DEL MES', 'MONTH GOALS', 'OBJECTIFS DU MOIS', 'OBIETTIVI DEL MESE', 'MONATSZIELE'],
  'PROYECTOS CLAVE': ['PROYECTOS CLAVE', 'KEY PROJECTS', 'PROJETS CLÉS', 'PROGETTI CHIAVE', 'SCHLÜSSELPROJEKTE'],
  'NOTAS DEL MES': ['NOTAS DEL MES', 'MONTH NOTES', 'NOTES DU MOIS', 'NOTE DEL MESE', 'MONATSNOTIZEN'],
  'No hay tareas completadas': ['No hay tareas completadas', 'No completed tasks', 'Aucune tâche terminée',
    'Nessuna attività completata', 'Keine erledigten Aufgaben'],
  'REUNIONES': ['REUNIONES', 'MEETINGS', 'RÉUNIONS', 'RIUNIONI', 'MEETINGS'],
  'ARCHIVADAS': ['ARCHIVADAS', 'ARCHIVED', 'ARCHIVÉES', 'ARCHIVIATE', 'ARCHIVIERT'],
  'Archivadas': ['Archivadas', 'Archived', 'Archivées', 'Archiviate', 'Archiviert'],
  'Archivar': ['Archivar', 'Archive', 'Archiver', 'Archivia', 'Archivieren'],
  'Desarchivar': ['Desarchivar', 'Unarchive', 'Désarchiver', 'Ripristina', 'Wiederherstellen'],
  '< Todas': ['◂ Todas', '◂ All', '◂ Toutes', '◂ Tutte', '◂ Alle'],
  'REUNIÓN': ['REUNIÓN', 'MEETING', 'RÉUNION', 'RIUNIONE', 'MEETING'],
  'Reunión ': ['Reunión ', 'Meeting ', 'Réunion ', 'Riunione ', 'Meeting '],
  'TAREAS': ['TAREAS', 'TASKS', 'TÂCHES', 'ATTIVITÀ', 'AUFGABEN'],
  'sin reuniones': ['Todavía no hay reuniones. Usa el botón Reunión de la barra.', 'No meetings yet. Use the Meeting button in the bar.',
    'Pas encore de réunions. Utilisez le bouton Réunion de la barre.', 'Ancora nessuna riunione. Usa il pulsante Riunione nella barra.',
    'Noch keine Meetings. Benutze die Meeting-Taste in der Leiste.'],
  'sin archivadas': ['No hay reuniones archivadas.', 'No archived meetings.', 'Aucune réunion archivée.',
    'Nessuna riunione archiviata.', 'Keine archivierten Meetings.'],
  ' sesión': [' sesión', ' session', ' séance', ' sessione', ' Sitzung'],
  ' sesiones': [' sesiones', ' sessions', ' séances', ' sessioni', ' Sitzungen'],
  ' · última ': [' · última ', ' · last ', ' · dernière ', ' · ultima ', ' · zuletzt '],
  ' página': [' página', ' page', ' page', ' pagina', ' Seite'],
  ' páginas': [' páginas', ' pages', ' pages', ' pagine', ' Seiten'],
  'más >': ['más ▸', 'more ▸', 'plus ▸', 'altre ▸', 'mehr ▸'],
  '< anteriores': ['◂ anteriores', '◂ previous', '◂ précédentes', '◂ precedenti', '◂ vorherige'],
  'Hoja inicial': ['Hoja inicial ⇅', 'First page ⇅', 'Page initiale ⇅', 'Pagina iniziale ⇅', 'Startseite ⇅'],
  'Hoja de notas': ['Hoja de notas ⇅', 'Notes page ⇅', 'Page de notes ⇅', 'Pagina di note ⇅', 'Notizseite ⇅'],
  'Día ': ['Día ', 'Day ', 'Jour ', 'Giorno ', 'Tag '],
  'Nombre': ['Nombre', 'Name', 'Nom', 'Nome', 'Name'],
  'Asistentes': ['Asistentes', 'Attendees', 'Participants', 'Partecipanti', 'Teilnehmer'],
  'Notas': ['Notas', 'Notes', 'Notes', 'Note', 'Notizen'],
  '  ·  pág. ': ['  ·  pág. ', '  ·  p. ', '  ·  p. ', '  ·  pag. ', '  ·  S. '],
  'pág. ': ['pág. ', 'p. ', 'p. ', 'pag. ', 'S. '],
  'TAREAS PENDIENTES (': ['TAREAS PENDIENTES (', 'PENDING TASKS (', 'TÂCHES EN ATTENTE (', 'ATTIVITÀ IN SOSPESO (', 'OFFENE AUFGABEN ('],
  ' hecha': [' hecha', ' done', ' faite', ' fatta', ' erledigt'],
  ' hechas': [' hechas', ' done', ' faites', ' fatte', ' erledigt'],
  'No quedan tareas pendientes.': ['No quedan tareas pendientes.', 'No pending tasks left.', 'Plus de tâches en attente.',
    'Nessuna attività in sospeso.', 'Keine offenen Aufgaben.'],
  'aun sin tareas panel': ['Aún no hay tareas: rodea una con el lazo y pulsa Tarea.', 'No tasks yet: circle one with the lasso and tap Task.',
    'Pas encore de tâches : entourez-en une au lasso et touchez Tâche.', 'Ancora nessuna attività: cerchiala col lazo e tocca Attività.',
    'Noch keine Aufgaben: mit dem Lasso einkreisen und Aufgabe tippen.'],
  'aun sin tareas': ['Aún no hay tareas. Rodea una con el lazo y pulsa Tarea.', 'No tasks yet. Circle one with the lasso and tap Task.',
    'Pas encore de tâches. Entourez-en une au lasso et touchez Tâche.', 'Ancora nessuna attività. Cerchiala col lazo e tocca Attività.',
    'Noch keine Aufgaben. Mit dem Lasso einkreisen und Aufgabe tippen.'],
  'Lista completa (': ['Lista completa (', 'Full list (', 'Liste complète (', 'Elenco completo (', 'Ganze Liste ('],
  '< Reunión': ['◂ Reunión', '◂ Meeting', '◂ Réunion', '◂ Riunione', '◂ Meeting'],
  ' más (en el To Do Master)': [' más (en el To Do Master)', ' more (in To Do Master)', ' de plus (dans To Do Master)',
    ' altre (nel To Do Master)', ' weitere (im To Do Master)'],
  'Reunión del ': ['Reunión del ', 'Meeting on ', 'Réunion du ', 'Riunione del ', 'Meeting am '],
  ': elige una o crea una nueva': [': elige una o crea una nueva', ': choose one or create a new one', ' : choisissez-en une ou créez-en une',
    ': scegline una o creane una nuova', ': eines wählen oder neu anlegen'],
  '+ Nueva reunión': ['+ Nueva reunión', '+ New meeting', '+ Nouvelle réunion', '+ Nuova riunione', '+ Neues Meeting'],
  '(última ': ['(última ', '(last ', '(dernière ', '(ultima ', '(zuletzt '],
  'Nueva reunión': ['Nueva reunión', 'New meeting', 'Nouvelle réunion', 'Nuova riunione', 'Neues Meeting'],
  'Nombre de la reunión': ['Nombre de la reunión', 'Meeting name', 'Nom de la réunion', 'Nome della riunione', 'Name des Meetings'],
  'Título (opcional)': ['Título (opcional; también puedes escribirlo a mano)', 'Title (optional; you can also write it by hand)',
    'Titre (facultatif ; vous pouvez aussi l\'écrire à la main)', 'Titolo (facoltativo; puoi anche scriverlo a mano)',
    'Titel (optional; du kannst ihn auch von Hand schreiben)'],
  'Cancelar': ['Cancelar', 'Cancel', 'Annuler', 'Annulla', 'Abbrechen'],
  'Crear': ['Crear', 'Create', 'Créer', 'Crea', 'Erstellen'],
  'Guardar': ['Guardar', 'Save', 'Enregistrer', 'Salva', 'Speichern'],
  'Tarea': ['Tarea', 'Task', 'Tâche', 'Attività', 'Aufgabe'],
  'Borrar': ['Borrar', 'Delete', 'Supprimer', 'Elimina', 'Löschen'],
  'Mover': ['Mover', 'Move', 'Déplacer', 'Sposta', 'Verschieben'],
  'Copiar': ['Copiar', 'Copy', 'Copier', 'Copia', 'Kopieren'],
  'Pegar': ['Pegar', 'Paste', 'Coller', 'Incolla', 'Einfügen'],
  'Toca con el lápiz donde quieras dejarlo': ['Toca con el lápiz donde quieras dejarlo', 'Tap with the pencil where you want it',
    'Touchez avec le stylet à l\'endroit voulu', 'Tocca con la penna dove vuoi metterlo', 'Mit dem Stift dort tippen, wo es hin soll'],
  'Copiado': ['Copiado', 'Copied', 'Copié', 'Copiato', 'Kopiert'],
  'Tarea creada': ['Tarea creada', 'Task created', 'Tâche créée', 'Attività creata', 'Aufgabe erstellt'],
  'es una tarea': ['Esa escritura es una tarea y no se borra ni se mueve', 'That writing is a task and cannot be deleted or moved',
    'Cette écriture est une tâche : elle ne peut être ni supprimée ni déplacée', 'Quella scrittura è un\'attività e non si cancella né si sposta',
    'Diese Schrift ist eine Aufgabe und kann nicht gelöscht oder verschoben werden'],
  'Conectar con Drive': ['Conectar con Drive', 'Connect to Drive', 'Connecter à Drive', 'Collega a Drive', 'Mit Drive verbinden'],
  'Desconectar': ['Desconectar', 'Disconnect', 'Déconnecter', 'Scollega', 'Trennen'],
  'Sincronizar': ['Sincronizar', 'Sync', 'Synchroniser', 'Sincronizza', 'Synchronisieren'],
  'Auto: sí': ['Auto: sí', 'Auto: on', 'Auto : oui', 'Auto: sì', 'Auto: an'],
  'Auto: no': ['Auto: no', 'Auto: off', 'Auto : non', 'Auto: no', 'Auto: aus'],
  'Sincronizando': ['Sincronizando', 'Syncing', 'Synchronisation', 'Sincronizzazione', 'Synchronisiere'],
  'Sincronizado': ['Sincronizado', 'Synced', 'Synchronisé', 'Sincronizzato', 'Synchronisiert'],
  'Drive: vuelve a conectar': ['Drive: hay que volver a conectar (Ajustes)', 'Drive: please connect again (Settings)',
    'Drive : reconnectez-vous (Réglages)', 'Drive: ricollega (Impostazioni)', 'Drive: bitte neu verbinden (Einstellungen)'],
  'Drive conectado': ['Drive conectado', 'Drive connected', 'Drive connecté', 'Drive collegato', 'Drive verbunden'],
  'Desconectado de Drive': ['Desconectado de Drive', 'Disconnected from Drive', 'Déconnecté de Drive', 'Scollegato da Drive', 'Von Drive getrennt'],
  'Toca otra vez para desconectar': ['Toca otra vez para desconectar', 'Tap again to disconnect', 'Touchez à nouveau pour déconnecter',
    'Tocca di nuovo per scollegare', 'Zum Trennen nochmals tippen'],
  'Falta el ID de cliente': ['Falta configurar el ID de cliente de Google', 'Google client ID missing', 'ID client Google manquant',
    'Manca l\'ID client Google', 'Google-Client-ID fehlt'],
  'Sin conexión': ['Sin conexión: se sincronizará más tarde', 'Offline: will sync later', 'Hors ligne : synchronisation plus tard',
    'Offline: si sincronizzerà più tardi', 'Offline: wird später synchronisiert'],
  'Última: ': ['Última: ', 'Last: ', 'Dernière : ', 'Ultima: ', 'Zuletzt: '],
  'nunca': ['nunca', 'never', 'jamais', 'mai', 'nie'],
};
Object.assign(TR, {
  'Estás en una sesión anterior.': ['Estás en una sesión anterior.', 'You are in an earlier session.', 'Vous êtes dans une séance précédente.', 'Sei in una sessione precedente.', 'Du bist in einer früheren Sitzung.'],
  'Sesión anterior': ['Sesión anterior', 'Earlier session', 'Séance précédente', 'Sessione precedente', 'Frühere Sitzung'],
  'INICIO': ['INICIO', 'HOME', 'ACCUEIL', 'HOME', 'START'],
  'Sin tareas pendientes.': ['Sin tareas pendientes.', 'No pending tasks.', 'Aucune tâche en attente.', 'Nessuna attività in sospeso.', 'Keine offenen Aufgaben.'],
  'Todavía no hay reuniones.': ['Todavía no hay reuniones.', 'No meetings yet.', 'Pas encore de réunions.', 'Ancora nessuna riunione.', 'Noch keine Meetings.'],
  'Ver todas': ['Ver todas', 'See all', 'Voir toutes', 'Vedi tutte', 'Alle ansehen'],
  '+ Nueva reunión': ['+ Nueva reunión', '+ New meeting', '+ Nouvelle réunion', '+ Nuova riunione', '+ Neues Meeting'],
  'Abrir la sesión de hoy': ['Abrir la sesión de hoy', 'Open today\'s session', 'Ouvrir la séance du jour', 'Apri la sessione di oggi', 'Heutige Sitzung öffnen'],
  'Nueva sesión de hoy': ['Nueva sesión de hoy', 'New session today', 'Nouvelle séance aujourd\'hui', 'Nuova sessione di oggi', 'Neue Sitzung heute'],
  'Continuar la del ': ['Continuar la del ', 'Continue the one of ', 'Continuer celle du ', 'Continua quella del ', 'Die vom fortsetzen: '],
  'Ver todas las sesiones': ['Ver todas las sesiones', 'See all sessions', 'Voir toutes les séances', 'Vedi tutte le sessioni', 'Alle Sitzungen ansehen'],
});
const t = (k) => (TR[k] ? TR[k][LI] : k);
const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
const MES = [...Array(12)].map((_, i) => cap(new Intl.DateTimeFormat(LOC, { month: 'long' }).format(new Date(2026, i, 1))));
const MES3 = [...Array(12)].map((_, i) => new Intl.DateTimeFormat(LOC, { month: 'short' }).format(new Date(2026, i, 1))
  .toLowerCase().replace('.', ''));
const DIA = [...Array(7)].map((_, i) => cap(new Intl.DateTimeFormat(LOC, { weekday: 'long' }).format(new Date(2026, 0, 5 + i))));
const LMX = [['L', 'M', 'X', 'J', 'V', 'S', 'D'], ['M', 'T', 'W', 'T', 'F', 'S', 'S'], ['L', 'M', 'M', 'J', 'V', 'S', 'D'],
  ['L', 'M', 'M', 'G', 'V', 'S', 'D'], ['M', 'D', 'M', 'D', 'F', 'S', 'S']][LI];

// ---------------------------------------------------------------- fechas
const pad2 = (n) => String(n).padStart(2, '0');
const iso = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
function parseIso(x) { const m = /^(\d+)-(\d+)-(\d+)$/.exec(x || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);
const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
const mondayOf = (d) => addDays(d, -((d.getDay() + 6) % 7));
function isoWeek(d) {
  const thu = addDays(mondayOf(d), 3);
  const first = new Date(thu.getFullYear(), 0, 1);
  return [Math.floor(Math.round((thu - first) / 86400000) / 7) + 1, thu.getFullYear()];
}
const nowHHMM = () => { const n = new Date(); return pad2(n.getHours()) + ':' + pad2(n.getMinutes()); };
const fecha = (d) => DIA[(d.getDay() + 6) % 7].slice(0, 3) + ' ' + d.getDate() + ' ' + MES3[d.getMonth()];

// ---------------------------------------------------------------- hojas (como PageRef de Android)
function ref(kind, date, n, sid, arch) {
  return { kind, date: date || today(), n: n || 1, sid: sid || 0, arch: !!arch };
}
function keyOf(r) {
  switch (r.kind) {
    case 'day': return 'day_' + iso(r.date);
    case 'notes': return 'notes_' + iso(r.date) + '_' + r.n;
    case 'week': return 'week_' + iso(mondayOf(r.date));
    case 'month': return 'month_' + iso(r.date).slice(0, 7);
    case 'todo': return 'todo_' + r.n;
    case 'meet': return 'meet_' + r.sid + '_' + iso(r.date) + '_' + r.n;
    default: return null;
  }
}
const INKABLE = { day: 1, notes: 1, week: 1, month: 1, todo: 1, meet: 1 };
const MEETK = { meet: 1, meets: 1, mser: 1, mtask: 1, mpick: 1 };
function prefixOf(r) {
  return r.kind === 'meet' ? 'meet_' + r.sid + '_' + iso(r.date) + '_' : 'notes_' + iso(r.date) + '_';
}
function refFromKey(k) {
  let m;
  if ((m = /^day_(\d+-\d+-\d+)$/.exec(k))) return ref('day', parseIso(m[1]));
  if ((m = /^week_(\d+-\d+-\d+)$/.exec(k))) return ref('week', parseIso(m[1]));
  if ((m = /^month_(\d+)-(\d+)$/.exec(k))) return ref('month', new Date(+m[1], +m[2] - 1, 1));
  if ((m = /^notes_(\d+-\d+-\d+)_(\d+)$/.exec(k))) return ref('notes', parseIso(m[1]), +m[2]);
  if ((m = /^todo_(\d+)$/.exec(k))) return ref('todo', null, +m[1]);
  if ((m = /^meet_(\d+)_(\d+-\d+-\d+)_(\d+)$/.exec(k))) return ref('meet', parseIso(m[2]), +m[3], +m[1]);
  return null;
}

// ---------------------------------------------------------------- estado
const S = {
  ref: ref('day', today()),
  strokes: [],
  checks: new Uint8Array(8),
  tool: 'pen',            // pen | hl | eraser | lasso
  penLevel: 0,
  hlLevel: 0,
  penColor: 0,            // indice en PEN_COLORS / HL_COLORS
  hlColor: 0,
  hist: [], redo: [],
  sel: null,
  place: null,
  clip: null,
  tasks: [],
  meet: { series: [], sessions: [], archived: new Set() },
  openPanels: new Set(),
  dirty: false,
  autoSync: localStorage.getItem('workink.auto') !== '0',
  settingsOpen: false,
};
try {
  const p = JSON.parse(localStorage.getItem('workink.tools') || '{}');
  if (Number.isInteger(p.penLevel)) S.penLevel = p.penLevel;
  if (Number.isInteger(p.hlLevel)) S.hlLevel = p.hlLevel;
  if (PEN_COLORS[p.penColor]) S.penColor = p.penColor;
  if (HL_COLORS[p.hlColor]) S.hlColor = p.hlColor;
} catch (e) { /* nada */ }
const saveTools = () => {
  try { localStorage.setItem('workink.tools', JSON.stringify({ penLevel: S.penLevel, hlLevel: S.hlLevel,
    penColor: S.penColor, hlColor: S.hlColor })); } catch (e) { /* */ }
};

function loadTasks() {
  S.tasks = (Store.tasksBuf && tasksParse(Store.tasksBuf)) || [];
  S.meet = meetingsParse(Store.meetText);
}
const pending = () => S.tasks.filter((x) => !x.done);
const completed = () => S.tasks.filter((x) => x.done).sort((a, b) => (b.doneAt - a.doneAt) || (b.id - a.id));
const saveTasks = () => Store.saveTasks(S.tasks);

// ---------------------------------------------------------------- reuniones
const M = {
  series: (id) => S.meet.series.find((x) => x.id === id),
  title(id) { const x = this.series(id); return x && x.title ? x.title : t('Reunión ') + id; },
  archived: (id) => S.meet.archived.has(id),
  setArchived(id, on) { if (on) S.meet.archived.add(id); else S.meet.archived.delete(id); Store.saveMeetings(S.meet); },
  session: (sid, ds) => S.meet.sessions.find((m) => m.sid === sid && m.date === ds),
  hasPage: (m) => Store.exists('meet_' + m.sid + '_' + m.date + '_1'),
  addSeries(title) {
    let id = Math.floor(Date.now() / 1000) - 1767225600;
    for (const x of S.meet.series) id = Math.max(id, x.id + 1);
    S.meet.series.push({ id, title: (title || '').replace(/[\t\r\n]/g, ' ').trim() });
    Store.saveMeetings(S.meet);
    return id;
  },
  addSession(sid, ds, hhmm) {
    const old = this.session(sid, ds);
    if (old) return old;
    const m = { sid, date: ds, time: hhmm };
    S.meet.sessions.push(m);
    Store.saveMeetings(S.meet);
    return m;
  },
  on(ds) {
    return S.meet.sessions.filter((m) => m.date === ds && this.hasPage(m)).sort((a, b) => (a.time < b.time ? -1 : 1));
  },
  sessionsOf(sid) {
    return S.meet.sessions.filter((m) => m.sid === sid && this.hasPage(m))
      .sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1));
  },
  last(sid) { const l = this.sessionsOf(sid); return l.length ? l[0].date : null; },
  withContent(arch) {
    return S.meet.series.filter((x) => this.last(x.id) && this.archived(x.id) === arch)
      .sort((a, b) => (this.last(a.id) !== this.last(b.id) ? (this.last(a.id) > this.last(b.id) ? -1 : 1) : b.id - a.id));
  },
  allSeries() {
    return S.meet.series.filter((x) => !this.archived(x.id)).sort((a, b) => {
      const la = this.last(a.id), lb = this.last(b.id);
      if (la && lb) return la !== lb ? (la > lb ? -1 : 1) : b.id - a.id;
      if (la) return -1;
      if (lb) return 1;
      return b.id - a.id;
    });
  },
  neighbour(sid, ds, dir) {
    let best = null;
    for (const m of S.meet.sessions) {
      if (m.sid !== sid || !this.hasPage(m)) continue;
      if (dir < 0 && m.date < ds && (!best || m.date > best.date)) best = m;
      if (dir > 0 && m.date > ds && (!best || m.date < best.date)) best = m;
    }
    return best;
  },
  pages: (m) => Store.seqCount('meet_' + m.sid + '_' + m.date + '_'),
};

// ---------------------------------------------------------------- lienzos, giro y geometria
const root = document.getElementById('root');
const bar = document.getElementById('bar');
const rowEl = document.getElementById('row');
const stage = document.getElementById('stage');
const base = document.getElementById('base');
const live = document.getElementById('live');
const over = document.getElementById('over');
const bctx = base.getContext('2d');
const lctx = live.getContext('2d');
const octx = over.getContext('2d');
const tpl = document.createElement('canvas');
const tctx = tpl.getContext('2d');

let W = 0, H = 0, dpr = 1, pw = PAGE_W, s = 1, ox = 0, S2 = 1;   // S2 = s * dpr
let rot = 0, LW = 0, LH = 0, stageTop = 0;

function deviceAngle() {
  if (typeof window.orientation === 'number') return window.orientation;
  const a = screen.orientation && screen.orientation.angle;
  return a === 90 ? -90 : a === 270 ? 90 : 0;
}
function computeRotation() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const big = Math.max(screen.width, screen.height);
  if (navigator.maxTouchPoints > 1 && vw > vh && vw >= big * 0.95) rot = deviceAngle() === -90 ? 90 : -90;
  else rot = 0;
  if (rot === 0) {
    LW = vw; LH = vh;
    root.style.width = '100%'; root.style.height = '100%'; root.style.transform = '';
  } else {
    LW = vh; LH = vw;
    root.style.width = LW + 'px'; root.style.height = LH + 'px';
    root.style.transform = rot === -90 ? 'translateY(' + LW + 'px) rotate(-90deg)' : 'translateX(' + LH + 'px) rotate(90deg)';
  }
}
function toLocal(cx, cy) {
  if (rot === -90) return [LW - cy, cx];
  if (rot === 90) return [cy, LH - cx];
  return [cx, cy];
}

function layout() {
  computeRotation();
  stageTop = bar.offsetHeight;
  stage.style.top = stageTop + 'px';
  W = LW; H = LH - stageTop;
  dpr = window.devicePixelRatio || 1;
  for (const c of [base, live, over, tpl]) {
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    c.style.width = W + 'px'; c.style.height = H + 'px';
  }
  pw = Math.max(PAGE_W, Math.min(MAX_PAGE_W, W * PAGE_H / H));
  s = Math.min(W / pw, H / PAGE_H);
  ox = Math.round((W - pw * s) / 2);
  S2 = s * dpr;
  render();
}

const PX = (u) => (ox + u * s) * dpr;
const PY = (u) => u * S2;           // y de pagina (tinta)
const TY = (u) => (u - HS) * S2;    // y de plantilla
const rx = () => pw - 14;

// ---------------------------------------------------------------- utilidades de dibujo (plantilla)
let C = tctx;
let hot = [];
let panelHot = [];
let drags = [];
let titleEnd = 200;
const FONT = '-apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif';
const snap = (v, w) => Math.round(v - w / 2) + w / 2;
const pxW = (kind) => (kind === 'rule' ? Math.max(2, Math.round(1.4 * S2)) : kind === 'thin'
  ? Math.max(1, Math.round(0.8 * S2)) : Math.max(1, Math.round(1 * S2)));

function ln(x0, y0, x1, y1, kind, color) {
  const w = pxW(kind || 'box');
  C.strokeStyle = color || (kind === 'thin' ? GRAY : '#000');
  C.lineWidth = w; C.lineCap = 'butt';
  let X0 = PX(x0), X1 = PX(x1), Y0 = TY(y0), Y1 = TY(y1);
  if (y0 === y1) { Y0 = Y1 = snap(Y0, w); X0 = Math.round(X0); X1 = Math.round(X1); }
  if (x0 === x1) { X0 = X1 = snap(X0, w); Y0 = Math.round(Y0); Y1 = Math.round(Y1); }
  C.beginPath(); C.moveTo(X0, Y0); C.lineTo(X1, Y1); C.stroke();
}
const hline = (x0, x1, y) => ln(x0, y, x1, y, 'thin');
function rc(x0, y0, x1, y1, kind) {
  const w = pxW(kind || 'box');
  C.strokeStyle = '#000'; C.lineWidth = w;
  const a = snap(PX(x0), w), b = snap(TY(y0), w), c = snap(PX(x1), w), d = snap(TY(y1), w);
  C.strokeRect(a, b, c - a, d - b);
}
function fillRc(x0, y0, x1, y1, color) {
  C.fillStyle = color || '#000';
  C.fillRect(Math.round(PX(x0)), Math.round(TY(y0)), Math.round(PX(x1)) - Math.round(PX(x0)),
    Math.round(TY(y1)) - Math.round(TY(y0)));
}
function rrect(x0, y0, x1, y1, r) {
  const a = PX(x0), b = TY(y0), c = PX(x1), d = TY(y1), rr = Math.min(r * S2, (d - b) / 2);
  C.beginPath();
  C.moveTo(a + rr, b); C.lineTo(c - rr, b); C.arcTo(c, b, c, b + rr, rr); C.lineTo(c, d - rr);
  C.arcTo(c, d, c - rr, d, rr); C.lineTo(a + rr, d); C.arcTo(a, d, a, d - rr, rr); C.lineTo(a, b + rr);
  C.arcTo(a, b, a + rr, b, rr); C.closePath();
  C.fillStyle = '#fff'; C.fill();
  C.strokeStyle = '#000'; C.lineWidth = pxW('box'); C.stroke();
}
function setFont(size, bold) { C.font = (bold ? 'bold ' : '') + (size * S2) + 'px ' + FONT; }
function text(str, x, y, size, bold, align, color) {
  setFont(size, bold);
  C.fillStyle = color || '#000';
  C.textAlign = align || 'left';
  C.textBaseline = 'alphabetic';
  C.fillText(str, PX(x), TY(y));
  return C.measureText(str).width / S2;
}
function tw(str, size, bold) { setFont(size, bold); return C.measureText(str).width / S2; }
function fit(str, size, bold, maxW) {
  if (tw(str, size, bold) <= maxW) return str;
  while (str.length > 1 && tw(str + '…', size, bold) > maxW) str = str.slice(0, -1);
  return str + '…';
}
function labelBox(x0, y0, x1, y1, label) {
  rc(x0, y0, x1, y1);
  text(label, x0 + 5, y0 + (y1 - y0) / 2 + 4, 11);
}
function chevron(cx, cy, dir) {
  C.strokeStyle = '#000'; C.lineWidth = 2 * S2; C.lineCap = 'round'; C.lineJoin = 'round';
  C.beginPath();
  C.moveTo(PX(cx - dir * 4), TY(cy - 12)); C.lineTo(PX(cx + dir * 4), TY(cy)); C.lineTo(PX(cx - dir * 4), TY(cy + 12));
  C.stroke();
}
function check(points, width) {
  C.strokeStyle = '#000'; C.lineWidth = (width || 2.8) * S2; C.lineCap = 'round'; C.lineJoin = 'round';
  C.beginPath();
  C.moveTo(PX(points[0]), TY(points[1]));
  for (let i = 2; i < points.length; i += 2) C.lineTo(PX(points[i]), TY(points[i + 1]));
  C.stroke();
}
function starAt(px0, py0, r) {   // en pixeles del lienzo
  C.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 === 0 ? r : r * 0.42;
    const x = px0 + Math.cos(ang) * rr, y = py0 + Math.sin(ang) * rr;
    if (i === 0) C.moveTo(x, y); else C.lineTo(x, y);
  }
  C.closePath(); C.fillStyle = '#000'; C.fill();
}
function link(x0, y0, x1, y1, fn) {
  hot.push({ x0: ox + x0 * s, y0: (y0 - HS) * s, x1: ox + x1 * s, y1: (y1 - HS) * s, fn });
}
function plink(x0, y0, x1, y1, fn) {
  panelHot.push({ x0: ox + x0 * s, y0: (y0 - HS) * s, x1: ox + x1 * s, y1: (y1 - HS) * s, fn });
}
function chip(xRight, y, label, fn) {
  const w = tw(label, 11, true) + 14;
  const x0 = xRight - w;
  rrect(x0, y, xRight, y + 18, 9);
  text(label, x0 + 7, y + 13, 11, true);
  if (fn) link(x0 - 3, y - 3, xRight + 3, y + 21, fn);
  return x0 - 6;
}

// ---------------------------------------------------------------- cabecera (como Android)
function title(str) { titleEnd = 14 + text(str, 14, HDR, 16, true); }
function arrows() {
  const a = pw - 197, b = pw - 161;
  chevron(a, HS + 29, -1); chevron(b, HS + 29, 1);
  link(a - 18, HS + 8, a + 18, HS + 52, () => shiftPage(-1));
  link(b - 18, HS + 8, b + 18, HS + 52, () => shiftPage(1));
}
function dayHeader(d) {
  chevron(19, HS + 31, -1); chevron(186, HS + 31, 1);
  link(4, HS + 8, 44, HS + 54, () => go(ref('day', addDays(d, -1))));
  link(166, HS + 8, 208, HS + 54, () => go(ref('day', addDays(d, 1))));
  text(String(d.getDate()), 76, HS + 41, 24, false, 'right');
  ln(81, HS + 19, 81, HS + 43);
  text(DIA[(d.getDay() + 6) % 7], 90, HS + 31, 13);
  text(MES[d.getMonth()] + ' ' + d.getFullYear(), 90, HS + 42, 10);
}
function navBar() {
  const r = S.ref, k = r.kind;
  const nx = k === 'day' ? 232 : titleEnd + 26;
  const fs = 16, y = HDR, g = 11;
  const wA = tw(t('Año'), fs), wB = tw('|', fs), wM = tw(t('Mes'), fs), wS = tw(t('Semana'), fs);
  const wT = tw('ToDo', fs), wR = tw(t('Reuniones'), fs);
  const xA = nx, xB1 = xA + wA + g, xM = xB1 + wB + g, xB2 = xM + wM + g, xS = xB2 + wB + g;
  const R = rx();
  text(t('Año'), xA, y, fs); text('|', xB1, y, fs); text(t('Mes'), xM, y, fs); text('|', xB2, y, fs);
  text(t('Semana'), xS, y, fs);
  text('ToDo', R, y, fs, false, 'right');
  const xR = R - wT - g - wR;
  text(t('Reuniones'), xR, y, fs);
  const uy = y + 5;
  if (k === 'year') ln(xA, uy, xA + wA, uy, 'rule');
  else if (k === 'month') ln(xM, uy, xM + wM, uy, 'rule');
  else if (k === 'week') ln(xS, uy, xS + wS, uy, 'rule');
  else if (k === 'todo' || k === 'done') ln(R - wT, uy, R, uy, 'rule');
  else if (MEETK[k]) ln(xR, uy, xR + wR, uy, 'rule');
  if (k === 'todo') {
    const wC = tw(t('Completadas'), 14), bx1 = xR - 16, bx0 = bx1 - wC - 16;
    rc(bx0, HS + 14, bx1, HS + 46);
    text(t('Completadas'), bx0 + 8, y - 1, 14);
    link(bx0 - 4, HS + 8, bx1 + 4, HS + 52, () => go(ref('done', r.date, 1)));
  }
  if (k === 'meets' || k === 'mser') {
    const onArch = k === 'meets' && r.arch;
    const la = t('Archivadas'), wC = tw(la, 14, onArch), bx1 = xR - 16, bx0 = bx1 - wC - 16;
    rc(bx0, HS + 14, bx1, HS + 46);
    text(la, bx0 + 8, y - 1, 14, onArch);
    link(bx0 - 4, HS + 8, bx1 + 4, HS + 52, () => go(ref('meets', r.date, 1, 0, true)));
  }
  ln(14, HS + 58, R, HS + 58, 'rule');
  const ctx = r.date;
  link(xA - 8, HS + 8, xA + wA + 8, HS + 62, () => go(ref('year', new Date(ctx.getFullYear(), 0, 1))));
  link(xM - 8, HS + 8, xM + wM + 8, HS + 62, () => go(ref('month', new Date(ctx.getFullYear(), ctx.getMonth(), 1))));
  link(xS - 8, HS + 8, xS + wS + 8, HS + 62, () => go(ref('week', mondayOf(ctx))));
  link(R - wT - 10, HS + 8, R + 6, HS + 62, () => go(ref('todo', ctx, 1)));
  link(xR - 6, HS + 8, xR + wR + 5, HS + 62, () => go(ref('meets', ctx, 1)));
}

// ---------------------------------------------------------------- tareas en la hoja
/**
 * Como se apoya la escritura de una tarea: feet, altura (desde arriba) de la linea imaginaria de las letras, la mediana de
 * los puntos mas bajos de sus trazos, para que los rabos de p, g, j no cuenten; con varias lineas, la ultima (one = false).
 * Igual que Task.measure en Android.
 */
function taskShape(tk) {
  if (tk._shape) return tk._shape;
  const h = tk.h, turn = Math.min(4, 0.12 * h), lows = [], ends = [];
  for (const a of tk.strokes) {
    if (a.length < 6 || a[2] < 0) continue;
    let lo = a[1], hi = a[1], dir = 0, top = a[1], bottom = a[1];      // dir 1: bajando; -1: subiendo
    for (let i = 4; i < a.length; i += 3) {
      const y = a[i];
      top = Math.min(top, y); bottom = Math.max(bottom, y);
      lo = Math.min(lo, y); hi = Math.max(hi, y);
      if (dir >= 0 && hi - y >= turn) { lows.push(hi); dir = -1; lo = y; }
      else if (dir <= 0 && y - lo >= turn) { dir = 1; hi = y; }
    }
    if (dir === 1) lows.push(hi);
    if (bottom - top >= 5) ends.push([top, bottom]);
  }
  const mid = (from) => { const l = lows.filter((y) => y > from).sort((x, y) => x - y); return l.length ? l[l.length >> 1] : h; };
  const m = mid(0.2 * h);
  // otra linea: al menos dos trazos enteros por debajo de las letras, o muy por encima (un rabo sale de su letra)
  const one = h <= 45 || (ends.filter((e) => e[0] > m + 6).length < 2 && ends.filter((e) => e[1] < m - 22).length < 2);
  tk._shape = { one, feet: one ? m : mid(h - 28) };
  return tk._shape;
}
function drawTask(tk, x0, baseline, maxW, maxH) {
  maxH = maxH || 37;
  if (tk.typed && tk.text && tk.text.trim()) {
    const str = tk.text.trim().replace(/\n/g, ' ');
    let size = Math.min(maxH * 0.62, 17);
    while (size > 8 && tw(str, size) > maxW) size -= 1;
    text(fit(str, size, false, maxW), x0, baseline - 2, size);
    return;
  }
  // el tamano de la hoja original, en proporcion a la altura de la fila: ampliado mas, las filas se pisan
  // y solo se reduce si no cabe a lo ancho (o si son varias lineas)
  const sh = taskShape(tk);
  const sc = Math.min(maxH >= 37 ? 1.1 : 1, maxW / Math.max(1, tk.w), sh.one ? 9 : maxH / Math.max(1, tk.h));
  const y0 = baseline - sh.feet * sc; // las letras en la linea y los rabos por debajo, como en su hoja
  const wf = Math.max(0.75, sc);
  C.strokeStyle = '#000'; C.lineCap = 'round'; C.lineJoin = 'round';
  for (const a of tk.strokes) {
    const n = a.length / 3;
    if (n === 0 || a[2] < 0) continue;
    C.strokeStyle = inkColor(a);
    const segs = Math.max(1, n - 1);
    for (let i = 0; i < segs; i++) {
      const j = Math.min(i + 1, n - 1);
      C.lineWidth = widthFor(a[j * 3 + 2]) * wf * S2;
      C.beginPath();
      C.moveTo(PX(x0 + a[i * 3] * sc), TY(y0 + a[i * 3 + 1] * sc));
      C.lineTo(PX(x0 + a[j * 3] * sc), TY(y0 + a[j * 3 + 1] * sc));
      C.stroke();
    }
  }
}
function taskDate(tk, xRight, baseline) {
  if (!(tk.created > 0)) return;
  const d = new Date(tk.created);
  text(pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + pad2(d.getFullYear() % 100), xRight, baseline, 11, false, 'right', GRAY);
}
function meetTag(tk, xRight, baseline, maxW) {
  const o = refFromKey(tk.origin || '');
  if (!o || o.kind !== 'meet') return 0;
  const sx = fit(M.title(o.sid), 9, true, maxW - 10);
  const w = tw(sx, 9, true) + 10;
  rrect(xRight - w, baseline - 11, xRight, baseline + 3, 7);
  text(sx, xRight - w + 5, baseline - 1, 9, true);
  return w + 4;
}
function inTaskList(kind, b) {
  if (kind === 'todo') return b[1] >= 90;
  if (kind === 'day') return b[0] >= 165 && b[1] >= 100 && b[3] <= 490;
  if (kind === 'week') return b[1] >= 454 && b[3] <= 890;
  return false;
}
const bornInList = (tk) => tk.ox >= 0 && tk.origin === keyOf(S.ref) &&
  inTaskList(S.ref.kind, [tk.ox, tk.oy, tk.ox + tk.w, tk.oy + tk.h]);

function taskLine(tk, x0, x1, j, dateW) {
  const y = gridY(j);
  hline(x0 + 24, x1, y);
  rc(x0, y - 18, x0 + 18, y);
  if (!tk) return;
  const star = bornInList(tk);
  const tagW = meetTag(tk, x1 - dateW - 2 - (star ? 14 : 0), y - 3, 52);
  drawTask(tk, x0 + 28, y, x1 - dateW - (x0 + 28) - (star ? 16 : 0) - tagW, 30);
  taskDate(tk, x1 - 2, y - 3);
  if (star) starAt(PX(x1 - dateW - 6), TY(y - 13), 6.5 * S2);
  link(x0 - 8, y - 30, x0 + 34, y + 1, () => setDone(tk.id, true));
  if (tk.origin) link(x0 + 36, y - 30, x1 - dateW, y, () => openKey(tk.origin));
  drags.push({ x0: ox + (x0 - 8) * s, y0: (y - 30.855 - HS) * s, x1: ox + x1 * s, y1: (y - HS) * s, id: tk.id, row: j - 1, rowh: 30.855 });
}

/** Estrella (pendiente) o casilla con check (hecha) junto a la escritura de cada tarea nacida en esta hoja. */
function paintMarks() {
  const k = keyOf(S.ref);
  if (!k) return;
  const rad = 0.4 * 30.855;
  for (const tk of S.tasks) {
    if (!(tk.ox >= 0) || tk.origin !== k || inTaskList(S.ref.kind, [tk.ox, tk.oy, tk.ox + tk.w, tk.oy + tk.h])) continue;
    let cx = tk.ox - 4 - rad;
    if (cx - rad < 2) cx = tk.ox + tk.w + 4 + rad;
    const cy = tk.oy + tk.h / 2;
    const px0 = PX(cx), py0 = PY(cy), r = rad * S2;
    if (tk.done) {
      const h = r * 0.95;
      C.strokeStyle = '#000'; C.lineWidth = pxW('box') * 1.5;
      C.strokeRect(px0 - h, py0 - h, 2 * h, 2 * h);
      C.lineWidth = 2.2 * S2; C.lineCap = 'round'; C.lineJoin = 'round';
      C.beginPath();
      C.moveTo(px0 - h * 0.55, py0 + h * 0.05); C.lineTo(px0 - h * 0.1, py0 + h * 0.55); C.lineTo(px0 + h * 0.65, py0 - h * 0.5);
      C.stroke();
    } else {
      starAt(px0, py0, r);
    }
  }
}
const protectedTasks = () => {
  const k = keyOf(S.ref);
  return k ? S.tasks.filter((tk) => tk.ox >= 0 && tk.origin === k &&
    !inTaskList(S.ref.kind, [tk.ox, tk.oy, tk.ox + tk.w, tk.oy + tk.h])) : [];
};
function bbox(a) {
  if (a._b) return a._b;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < a.length; i += 3) {
    x0 = Math.min(x0, a[i]); x1 = Math.max(x1, a[i]); y0 = Math.min(y0, a[i + 1]); y1 = Math.max(y1, a[i + 1]);
  }
  a._b = [x0, y0, x1, y1];
  return a._b;
}
function isProtected(a, pt) {
  if (!pt.length || !a.length) return false;
  const b = bbox(a);
  return pt.some((tk) => b[0] >= tk.ox - 2 && b[2] <= tk.ox + tk.w + 2 && b[1] >= tk.oy - 2 && b[3] <= tk.oy + tk.h + 2);
}

// ---------------------------------------------------------------- To Do Master (filas libres y ocupadas)
const todoRowOf = (y) => { const r = Math.floor((y - TODO_FIRST) / TODO_ROW_H); return r >= 0 && r < TODO_ROWS ? r : -1; };
function todoOcc(sheet) {
  const d = (S.ref.kind === 'todo' && S.ref.n === sheet) ? { strokes: S.strokes, checks: S.checks } : Store.get('todo_' + sheet);
  const occ = new Array(TODO_ROWS).fill(false);
  if (!d) return occ;
  for (const a of d.strokes) {
    const n = a.length / 3;
    if (!n) continue;
    let sum = 0;
    for (let i = 0; i < n; i++) sum += a[i * 3 + 1];
    const r = todoRowOf(sum / n);
    if (r >= 0) occ[r] = true;
  }
  for (let r = 0; r < TODO_ROWS; r++) if (chkGet(d.checks, r)) occ[r] = true;
  return occ;
}
function todoAssign(sheet, pend) {
  const out = [];
  let idx = 0;
  for (let sh = 1; sh <= sheet && idx < pend.length; sh++) {
    const occ = todoOcc(sh);
    for (let r = 0; r < TODO_ROWS && idx < pend.length; r++) {
      if (!occ[r]) { if (sh === sheet) out[r] = pend[idx]; idx++; }
    }
  }
  return out;
}
function todoSheets() {
  const pend = pending();
  let maxInk = 1;
  for (let sh = 1; sh <= 60; sh++) if (Store.exists('todo_' + sh)) maxInk = sh;
  let idx = 0;
  for (let sh = 1; sh <= 200; sh++) {
    const occ = todoOcc(sh);
    for (let r = 0; r < TODO_ROWS; r++) if (idx < pend.length && !occ[r]) idx++;
    if (idx >= pend.length && sh >= maxInk) return Math.max(sh, S.ref.kind === 'todo' ? S.ref.n : 1);
  }
  return 200;
}
const doneSheets = () => Math.max(1, Math.ceil(completed().length / TODO_ROWS));

// ---------------------------------------------------------------- plantillas
function drawTemplate() {
  C = tctx;
  hot = []; drags = [];
  C.setTransform(1, 0, 0, 1, 0, 0);
  C.fillStyle = '#fff';
  C.fillRect(0, 0, tpl.width, tpl.height);
  const r = S.ref;
  switch (r.kind) {
    case 'home': tHome(r); break;
    case 'year': tYear(r); break;
    case 'month': tMonth(r); break;
    case 'week': tWeek(r); break;
    case 'notes': tNotes(r); break;
    case 'todo': tTodo(r); break;
    case 'done': tDone(r); break;
    case 'meets': tMeets(r); break;
    case 'mser': tMser(r); break;
    case 'mtask': tMtask(r); break;
    case 'meet': tMeet(r); break;
    case 'mpick': tMpick(r); break;
    default: tDay(r);
  }
  navBar();
  paintMarks();
}

function tDay(r) {
  const d = r.date, R = rx();
  dayHeader(d);
  labelBox(14, 108, 156, 127, t('HORARIO'));
  for (let i = 0; i < 12; i++) {
    ln(14, gridY(2 * i), 156, gridY(2 * i));
    hline(14, 156, gridY(2 * i + 1));
    text(pad2(7 + i), 15, gridY(2 * i) + 20, 13);
  }
  ln(14, gridY(24), 156, gridY(24));
  if (iso(d) === iso(today())) {
    const now = new Date();
    const slot = Math.floor((now.getHours() * 60 + now.getMinutes() - 420) / 30);
    if (slot >= 0 && slot < 24) {
      const ys = 145 + DAY_HOUR / 2 * slot;
      fillRc(4, ys + 1, 12, ys + DAY_HOUR / 2 - 1);
    }
  }
  dayMeets(d, 34, 154);
  const pend = pending();
  const rows = 11, n = pend.length;
  labelBox(172, 108, R, 127, t('TODO_P'));
  if (n > rows) {
    text('+ ' + (n - rows) + t(' más  >'), R - 8, 108 + 13, 10, false, 'right');
    link(R - 90, 108, R, 127, () => go(ref('todo', r.date, 1)));
  }
  for (let i = 0; i < rows; i++) taskLine(pend[i], 173, R, 1 + i, 56);
  labelBox(172, gridY(12), R, gridY(12) + 19, t('NOTAS RAPIDAS'));
  for (let j = 14; gridY(j) <= 886; j++) hline(172, R, gridY(j));
}

// ---------------------------------------------------------------- inicio (calendario + To Do + reuniones)
function tHome(r) {
  const R = rx(), first = new Date(r.date.getFullYear(), r.date.getMonth(), 1);
  title(t('INICIO'));
  arrows();
  const cx1 = 340;
  text(MES[first.getMonth()].toUpperCase() + ' ' + first.getFullYear(), 14, 112, 13, true);
  chip(cx1, 98, '>', () => go(ref('home', addMonths(first, 1))));
  chip(cx1 - 30, 98, '<', () => go(ref('home', addMonths(first, -1))));
  const gx0 = 14, gy0 = 136, rh = 34, cw = (cx1 - gx0) / 7;
  for (let k = 0; k < 7; k++) text(LMX[k], gx0 + cw * (k + 0.5), gy0 - 6, 10.5, true, 'center');
  const off = (first.getDay() + 6) % 7, len = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const rows = Math.ceil((off + len) / 7), ink = inkDays(), tnow = iso(today());
  for (let rr = 0; rr < rows; rr++) {
    for (let k = 0; k < 7; k++) {
      const x0 = gx0 + k * cw, y0 = gy0 + rr * rh, idx = rr * 7 + k - off;
      rc(x0, y0, x0 + cw, y0 + rh);
      if (idx < 0 || idx >= len) continue;
      const day = addDays(first, idx);
      text(String(idx + 1), x0 + cw / 2, y0 + rh / 2 + 5, 14, false, 'center');
      if (ink.has(iso(day))) fillRc(x0 + cw - 10, y0 + rh - 10, x0 + cw - 5, y0 + rh - 5);
      if (iso(day) === tnow) rc(x0 + 3, y0 + 3, x0 + cw - 3, y0 + rh - 3, 'rule');
      link(x0, y0, x0 + cw, y0 + rh, () => go(ref('day', day)));
    }
  }
  // To Do a la derecha
  const tx0 = cx1 + 18, pend = pending();
  text('TO DO', tx0, 112, 13, true);
  chip(R, 98, t('Todo') + ' >', () => go(ref('todo', r.date, 1)));
  if (!pend.length) text(t('Sin tareas pendientes.'), tx0, 146, 11, false, 'left', GRAY);
  for (let k = 0; k < Math.min(pend.length, 9); k++) {
    const top = 140 + 30 * k, tk = pend[k], ax = R - DATE_W;
    rc(tx0, top - 4, tx0 + 14, top + 10);
    ln(tx0 + 20, top + 10, R, top + 10, 'thin');
    drawTask(tk, tx0 + 20, top + 10, ax - tx0 - 24, 26);
    taskDate(tk, R - 2, top + 8);
    link(tx0 - 4, top - 12, tx0 + 20, top + 14, () => setDone(tk.id, true));
    if (tk.origin) link(tx0 + 20, top - 12, ax, top + 14, () => openKey(tk.origin));
  }
  if (pend.length > 9) text('+' + (pend.length - 9), R, 140 + 30 * 9 + 6, 10, false, 'right', GRAY);
  // reuniones
  ln(14, 424, R, 424, 'rule');
  text(t('REUNIONES'), 14, 448, 13, true);
  const xl = chip(R, 434, t('Ver todas') + ' >', () => go(ref('meets', r.date, 1)));
  chip(xl, 434, t('+ Nueva reunión'), () => newMeeting(today()));
  const all = M.allSeries();
  if (!all.length) text(t('Todavía no hay reuniones.'), 14, 490, 12, false, 'left', GRAY);
  const gap = 8, cardW = (R - 14 - 3 * gap) / 4, cardH = 190, kk = (cardW - 12) / 595;
  for (let i = 0; i < Math.min(8, all.length); i++) {
    const se = all[i], x0 = 14 + (i % 4) * (cardW + gap), y0 = 466 + Math.floor(i / 4) * (cardH + gap);
    rc(x0, y0, x0 + cardW, y0 + cardH);
    const last = M.last(se.id);
    for (let yy = 60; 174 + yy <= 850; yy += 30) {
      const ly = y0 + 44 + yy * kk;
      if (ly < y0 + cardH - 3) hline(x0 + 6, x0 + cardW - 6, ly);
    }
    const dd = last ? Store.get('meet_' + se.id + '_' + last + '_1') : null;
    if (dd && dd.strokes.length) {
      C.save();
      C.beginPath();
      C.rect(PX(x0 + 2), TY(y0 + 44), PX(x0 + cardW - 2) - PX(x0 + 2), TY(y0 + cardH - 2) - TY(y0 + 44));
      C.clip();
      C.strokeStyle = '#000'; C.lineCap = 'round'; C.lineJoin = 'round'; C.lineWidth = Math.max(1, 1.1 * S2);
      for (const a of dd.strokes) {
        const n = a.length / 3;
        if (n < 1 || a[2] < 0) continue;
        C.strokeStyle = inkColor(a);
        C.beginPath();
        for (let j = 0; j < n; j++) {
          const X = PX(x0 + 6 + a[j * 3] * kk), Y = TY(y0 + 44 + (a[j * 3 + 1] - 148) * kk);
          if (j === 0) C.moveTo(X, Y); else C.lineTo(X, Y);
        }
        C.stroke();
      }
      C.restore();
    }
    fillWhite(x0 + 1, y0 + 1, x0 + cardW - 1, y0 + 42);
    text(fit(M.title(se.id), 11, true, cardW - 14), x0 + 8, y0 + 16, 11, true);
    if (last) text(fecha(parseIso(last)), x0 + 8, y0 + 36, 9, false, 'left', GRAY);
    link(x0, y0, x0 + cardW, y0 + cardH, () => homeMeetMenu(se.id));
  }
}
function fillWhite(x0, y0, x1, y1) { fillRc(x0, y0, x1, y1, '#fff'); }

/** Al tocar una reunion del Inicio: abrir la sesion de hoy, continuar la ultima o ver todas. */
function homeMeetMenu(sid) {
  const tds = iso(today()), td = today(), last = M.last(sid);
  const body = el('div', { className: 'list' });
  const add = (label, fn) => {
    const b = el('button', { className: 'opt', type: 'button', textContent: label });
    b.addEventListener('click', () => { closeModal(); fn(); });
    body.appendChild(b);
  };
  add((M.session(sid, tds) ? t('Abrir la sesión de hoy') : t('Nueva sesión de hoy')) + ' (' + td.getDate() + '/' + (td.getMonth() + 1) + ')',
    () => meetStart(sid, td));
  if (last && last !== tds) {
    const ld = parseIso(last);
    add(t('Continuar la del ') + ld.getDate() + '/' + (ld.getMonth() + 1), () => go(ref('meet', ld, 1, sid)));
  }
  add(t('Ver todas las sesiones'), () => go(ref('mser', today(), 1, sid)));
  modal(M.title(sid), body, [{ label: t('Cerrar') }]);
}

function meetChip(x0, y, x1, label, fn) {
  rrect(x0, y, x1, y + 16, 8);
  text(fit(label, 9.5, true, x1 - x0 - 12), x0 + 6, y + 11.5, 9.5, true);
  if (fn) link(x0, y - 2, x1, y + 18, fn);
}
const meetLabel = (m) => m.time.slice(0, 5) + ' ' + M.title(m.sid);
function dayMeets(d, x0, x1) {
  const used = [];
  for (const m of M.on(iso(d))) {
    const hm = /^(\d+):(\d+)/.exec(m.time) || [0, 7, 0];
    let slot = Math.floor((+hm[1] * 60 + +hm[2] - 420) / 30);
    slot = Math.max(0, Math.min(23, slot));
    while (slot < 23 && used[slot]) slot++;
    used[slot] = true;
    meetChip(x0, gridY(slot) + 4, x1, meetLabel(m), () => go(ref('meet', parseIso(m.date), 1, m.sid)));
  }
}

function tWeek(r) {
  const mon = mondayOf(r.date), sun = addDays(mon, 6), [wk, wy] = isoWeek(mon), R = rx();
  title('S' + wk + ' - ' + mon.getDate() + ' ' + MES3[mon.getMonth()] + ' - ' + sun.getDate() + ' ' + MES3[sun.getMonth()] + ' ' + wy);
  arrows();
  labelBox(14, 108, R, 127, t('AGENDA DE LA SEMANA'));
  const top = 134, bottom = 448, colW = (R - 14) / 5;
  rc(14, top, R, bottom);
  for (let k = 0; k < 5; k++) {
    const x0 = 14 + colW * k;
    if (k > 0) ln(x0, top, x0, bottom);
    const day = addDays(mon, k);
    const now = iso(day) === iso(today());
    if (now) fillRc(x0, top, x0 + colW, top + 30);
    text(DIA[k] + ' ' + day.getDate(), x0 + colW / 2, top + 21, 13, now, 'center', now ? '#fff' : '#000');
    link(x0, top, x0 + colW, top + 30, () => go(ref('day', day)));
    ln(x0, top + 30, x0 + colW, top + 30);
    const dm = M.on(iso(day));
    const shown = Math.min(dm.length, Math.floor((bottom - 6 - (top + 34)) / 18));
    for (let i = 0; i < shown; i++) {
      const m = dm[i];
      meetChip(x0 + 4, top + 34 + 18 * i, x0 + colW - 4, meetLabel(m), () => go(ref('meet', parseIso(m.date), 1, m.sid)));
    }
    const freeFrom = top + 34 + 18 * shown + 4;
    for (let y = top + 80; y < bottom - 4; y += 28.4) if (y >= freeFrom) hline(x0 + 8, x0 + colW - 8, y);
  }
  const pend = pending(), rows = 13, n = pend.length;
  labelBox(14, 454, R, 473, t('TO DO MASTER'));
  text(n > rows ? '+ ' + (n - rows) + t(' más  >') : n + t(' pendientes'), R - 8, 454 + 13, 10, false, 'right');
  if (n > rows) link(R - 90, 454, R, 473, () => go(ref('todo', r.date, 1)));
  for (let i = 0; i < rows; i++) taskLine(pend[i], 14, R, 12 + i, 54);
}

function tNotes(r) {
  const d = r.date;
  title((d.getDate() + ' ' + MES3[d.getMonth()] + ' ' + d.getFullYear()).toUpperCase() + t(' - NOTAS ') + r.n);
  labelBox(14, 108, rx(), 126, t('NOTAS'));
  for (let j = 1; gridY(j) <= 886; j++) hline(14, rx(), gridY(j));
}

function inkDays() {
  const out = new Set();
  for (const k of Store.keys()) {
    const m = /^day_(\d{4}-\d\d-\d\d)$/.exec(k) || /^notes_(\d{4}-\d\d-\d\d)_/.exec(k);
    if (m) out.add(m[1]);
  }
  return out;
}

function tYear(r) {
  const year = r.date.getFullYear();
  title(t('INDICE ANUAL ') + year);
  arrows();
  const ink = inkDays(), tnow = iso(today());
  const bw = (rx() - 14 - 16) / 3, fx = bw / 184;
  for (let m = 1; m <= 12; m++) {
    const col = (m - 1) % 3, row = Math.floor((m - 1) / 3);
    const left = 14 + (bw + 8) * col, bx = left + 5, by = 96 + 180 * row;
    rc(left, by, left + bw, by + 175);
    text(MES[m - 1].toUpperCase(), bx + 87 * fx, by + 17, 12, true, 'center');
    link(bx, by + 2, bx + 174 * fx, by + 21, () => go(ref('month', new Date(year, m - 1, 1))));
    text(t('SEM.'), bx + 12 * fx, by + 36, 8, true, 'center');
    for (let k = 0; k < 7; k++) text(LMX[k], bx + (36.5 + 21 * k) * fx, by + 36, 10.5, true, 'center');
    const first = new Date(year, m - 1, 1);
    const off = (first.getDay() + 6) % 7;
    const len = new Date(year, m, 0).getDate();
    const rows = Math.ceil((off + len) / 7);
    for (let rr = 0; rr < rows; rr++) {
      const ty = by + 44 + 21 * rr;
      const rowMon = addDays(first, 7 * rr - off);
      text(String(isoWeek(rowMon)[0]), bx + 12 * fx, ty + 12, 11.5, false, 'center');
      link(bx + 2 * fx, ty - 3, bx + 23 * fx, ty + 17, () => go(ref('week', rowMon)));
    }
    for (let day = 1; day <= len; day++) {
      const pos = off + day - 1;
      const cx = bx + (36.5 + 21 * (pos % 7)) * fx, ty = by + 44 + 21 * Math.floor(pos / 7);
      const date = new Date(year, m - 1, day);
      text(String(day), cx, ty + 12, 12, false, 'center');
      if (ink.has(iso(date))) fillRc(cx - 5, ty + 14.5, cx + 5, ty + 16.5);
      if (iso(date) === tnow) rc(cx - 9.5 * fx, ty - 2, cx + 9.5 * fx, ty + 18, 'rule');
      link(cx - 10 * fx, ty - 3, cx + 10 * fx, ty + 17, () => go(ref('day', date)));
    }
  }
}

function tMonth(r) {
  const first = new Date(r.date.getFullYear(), r.date.getMonth(), 1);
  title(MES[first.getMonth()].toUpperCase() + ' ' + first.getFullYear());
  arrows();
  const off = (first.getDay() + 6) % 7;
  const len = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const rows = Math.ceil((off + len) / 7);
  const R = rx(), mid = (14 + R) / 2, gx0 = 62, gy0 = 128, gy1 = 420;
  const cw = (R - gx0) / 7, rh = (gy1 - gy0) / rows;
  for (let k = 0; k < 7; k++) text(LMX[k], gx0 + cw * (k + 0.5), 120, 11, true, 'center');
  const ink = inkDays(), tnow = iso(today()), gridStart = addDays(first, -off);
  for (let rr = 0; rr < rows; rr++) {
    const y0 = gy0 + rr * rh, rowMon = addDays(gridStart, 7 * rr);
    text(String(isoWeek(rowMon)[0]), 38, y0 + rh / 2 + 3.5, 9, false, 'center');
    link(14, y0, 60, y0 + rh, () => go(ref('week', rowMon)));
    for (let k = 0; k < 7; k++) {
      const x0 = gx0 + k * cw;
      rc(x0, y0, x0 + cw, y0 + rh);
      const idx = rr * 7 + k - off;
      if (idx < 0 || idx >= len) continue;
      const day = addDays(first, idx);
      text(String(idx + 1), x0 + cw / 2, y0 + rh / 2 + 5.5, 16, false, 'center');
      if (ink.has(iso(day))) fillRc(x0 + cw - 12, y0 + rh - 11, x0 + cw - 6, y0 + rh - 5);
      if (iso(day) === tnow) rc(x0 + 2, y0 + 2, x0 + cw - 2, y0 + rh - 2, 'rule');
      link(x0, y0, x0 + cw, y0 + rh, () => go(ref('day', day)));
    }
  }
  labelBox(14, 472, R, 494, t('OBJETIVOS DEL MES'));
  for (let k = 0; k < 5; k++) hline(14, R, 508 + 31.6 * k);
  labelBox(14, 668, mid - 8, 689, t('PROYECTOS CLAVE'));
  labelBox(mid + 8, 668, R, 689, t('NOTAS DEL MES'));
  for (let k = 0; k < 6; k++) { const y = 710 + 32.8 * k; hline(14, mid - 8, y); hline(mid + 8, R, y); }
}

function tTodo(r) {
  title(t('TO DO MASTER - ') + r.n);
  const rows = todoAssign(r.n, pending()), R = rx();
  for (let k = 0; k < TODO_ROWS; k++) {
    const top = 106 + TODO_ROW_H * k;
    rc(14, top - 6, 32, top + 12);
    ln(40, top + 12, R, top + 12, 'thin');
    const tk = rows[k];
    if (tk) {
      const ax = R - DATE_W;
      const tagW = meetTag(tk, ax - 4, top + 10, 90);
      drawTask(tk, 40, top + 12, ax - 44 - tagW);
      taskDate(tk, R - 2, top + 10);
      link(2, top - 12, 46, top + 20, () => setDone(tk.id, true));
      if (tk.origin) link(48, top - 10, ax, top + 14, () => openKey(tk.origin));
      drags.push({ x0: ox + 2 * s, y0: (top + 3 - TODO_ROW_H / 2 - HS) * s, x1: ox + R * s, y1: (top + 3 + TODO_ROW_H / 2 - HS) * s,
        id: tk.id, row: k, rowh: TODO_ROW_H });
    } else {
      if (chkGet(S.checks, k)) check([17, top + 3, 22, top + 9, 30, top - 4], 2);
      link(2, top - 12, 46, top + 20, () => { S.checks = chkToggle(S.checks, k); markDirty(); render(); });
    }
  }
}

function tDone(r) {
  title(t('COMPLETADAS - ') + r.n);
  const list = completed(), from = (r.n - 1) * TODO_ROWS, R = rx();
  if (!list.length) { text(t('No hay tareas completadas'), 40, 106 + 12, 14, false, 'left', GRAY); return; }
  for (let k = 0; k < TODO_ROWS; k++) {
    const tk = list[from + k];
    if (!tk) continue;
    const top = 106 + TODO_ROW_H * k;
    rc(14, top - 6, 32, top + 12);
    check([17.5, top + 3.5, 22, top + 8.5, 29.5, top - 3.5]);
    ln(40, top + 12, R, top + 12, 'thin');
    const tagW = meetTag(tk, R - DATE_W - 4, top + 10, 90);
    drawTask(tk, 40, top + 12, R - 44 - DATE_W - tagW);
    taskDate(tk, R - 2, top + 10);
    link(2, top - 12, 46, top + 20, () => setDone(tk.id, false));
    if (tk.origin) link(48, top - 10, R - DATE_W, top + 14, () => openKey(tk.origin));
  }
}

function pager(r, prev, next, y) {
  let x = rx();
  if (next) x = chip(x, y, t('más >'), () => go(Object.assign({}, r, { n: r.n + 1 })));
  if (prev) chip(x, y, t('< anteriores'), () => go(Object.assign({}, r, { n: r.n - 1 })));
}

function tMeets(r) {
  title(r.arch ? t('ARCHIVADAS') : t('REUNIONES'));
  const R = rx(), all = M.withContent(r.arch), per = 17, from = (r.n - 1) * per;
  if (!all.length) { text(r.arch ? t('sin archivadas') : t('sin reuniones'), 14, HS + 90, 13, false, 'left', GRAY); return; }
  for (let i = from; i < Math.min(all.length, from + per); i++) {
    const se = all[i], top = 106 + 42 * (i - from);
    rc(14, top, R, top + 36);
    text(fit(M.title(se.id), 15, true, 330), 24, top + 23, 15, true);
    const ses = M.sessionsOf(se.id);
    text(ses.length + (ses.length === 1 ? t(' sesión') : t(' sesiones')) + t(' · última ') + fecha(parseIso(ses[0].date)),
      R - 10, top + 22, 11, false, 'right', GRAY);
    link(14, top, R, top + 36, () => go(ref('mser', r.date, 1, se.id)));
  }
  pager(r, from > 0, from + per < all.length, 826);
}

function tMser(r) {
  title(t('REUNIONES'));
  const R = rx();
  text(fit(M.title(r.sid), 15, true, 380), 14, HS + 79, 15, true);
  const isArch = M.archived(r.sid);
  const xa = chip(R, HS + 62, t('< Todas'), () => go(ref('meets', r.date, 1, 0, isArch)));
  chip(xa, HS + 62, isArch ? t('Desarchivar') : t('Archivar'), () => {
    M.setArchived(r.sid, !isArch);
    go(ref('meets', r.date, 1, 0, !isArch));
  });
  const ses = M.sessionsOf(r.sid), per = 16, from = (r.n - 1) * per;
  for (let i = from; i < Math.min(ses.length, from + per); i++) {
    const m = ses[i], top = 138 + 42 * (i - from), d = parseIso(m.date);
    rc(14, top, R, top + 36);
    text(fecha(d) + ' ' + d.getFullYear() + '  ·  ' + m.time.slice(0, 5), 24, top + 23, 15, true);
    const pg = M.pages(m);
    text(pg + (pg === 1 ? t(' página') : t(' páginas')), R - 10, top + 22, 11, false, 'right', GRAY);
    link(14, top, R, top + 36, () => go(ref('meet', d, 1, m.sid)));
  }
  pager(r, from > 0, from + per < ses.length, 826);
}

function meetTasks(r) {
  const prefix = prefixOf(r);
  const mine = S.tasks.filter((tk) => (tk.origin || '').startsWith(prefix));
  return mine.filter((x) => !x.done).concat(mine.filter((x) => x.done));
}

function tMtask(r) {
  title(t('TAREAS'));
  const R = rx();
  text(fit(M.title(r.sid), 15, true, 300), 14, HS + 79, 15, true);
  text(fecha(r.date) + ' ' + r.date.getFullYear(), 14, HS + 97, 12);
  chip(R, HS + 84, t('< Reunión'), () => go(ref('meet', r.date, 1, r.sid)));
  const list = meetTasks(r);
  if (!list.length) { text(t('aun sin tareas'), 14, 150, 13, false, 'left', GRAY); return; }
  let shown = 0;
  for (let k = 0; k < list.length; k++) {
    const top = 138 + TODO_ROW_H * k;
    if (top + 24 > 866) break;
    shown++;
    const tk = list[k];
    rc(14, top - 6, 32, top + 12);
    if (tk.done) check([17.5, top + 3.5, 22, top + 8.5, 29.5, top - 3.5]);
    ln(40, top + 12, R, top + 12, 'thin');
    drawTask(tk, 40, top + 12, R - 44 - DATE_W);
    taskDate(tk, R - 2, top + 10);
    link(2, top - 12, 46, top + 20, () => setDone(tk.id, !tk.done));
    if (tk.origin) link(40, top - 10, R - DATE_W, top + 14, () => openKey(tk.origin));
  }
  if (shown < list.length) text('+ ' + (list.length - shown) + t(' más (en el To Do Master)'), R, 862, 10, false, 'right', GRAY);
}

function tMeet(r) {
  title(t('REUNIÓN'));
  const R = rx(), ds = iso(r.date);
  const flipped = chkGet(S.checks, FLIP_BIT);
  const full = (r.n === 1) !== flipped;
  const name = M.title(r.sid), ss = M.session(r.sid, ds);
  const base0 = HS + 79;
  const date = fecha(r.date) + ' ' + r.date.getFullYear() + (ss ? ' · ' + ss.time.slice(0, 5) : '');
  if (full) {
    text(fit(name, 16, true, 350), 14, base0, 16, true);
    text(date, R, base0, 16, false, 'right');
  } else {
    text(fit(name, 14, false, 400) + t('  ·  pág. ') + r.n, 14, base0, 14, false, 'left', GRAY);
  }
  const cy = HS + 90;
  let cx = chip(R, cy, full ? t('Hoja inicial') : t('Hoja de notas'), () => {
    S.checks = chkToggle(S.checks, FLIP_BIT); markDirty(); render();
  });
  cx = chip(cx, cy, t('Día ') + r.date.getDate() + ' ▸', () => go(ref('day', r.date)));
  cx = chip(cx, cy, t('Nombre'), () => askTitle(r.sid));
  const nx = M.neighbour(r.sid, ds, 1), pv = M.neighbour(r.sid, ds, -1);
  if (nx) cx = chip(cx, cy, fecha(parseIso(nx.date)) + ' ▸', () => go(ref('meet', parseIso(nx.date), 1, nx.sid)));
  if (pv) cx = chip(cx, cy, '◂ ' + fecha(parseIso(pv.date)), () => go(ref('meet', parseIso(pv.date), 1, pv.sid)));
  if (ss && ds !== iso(today())) {
    // sesion de otro dia: aviso y boton para abrir la de hoy (no copia nada de esta); a la izquierda, que esta libre
    const lbl = t('Nueva sesión de hoy'), bw = tw(lbl, 11, true) + 14, free = cx - 14 - 6;
    let msg = t('Estás en una sesión anterior.');
    if (tw(msg, 10) + bw + 14 > free) msg = t('Sesión anterior');
    let x0 = 14;
    if (tw(msg, 10) + bw + 14 <= free) { text(msg, 14, cy + 13, 10, false, 'left', GRAY); x0 = 14 + tw(msg, 10) + 14; }
    chip(x0 + bw, cy, lbl, () => meetStart(r.sid, today()));
  }
  const y = HS + 148;
  if (full) {
    text(t('Asistentes'), 14, y + 26, 16);
    hline(14, R, y + 30);
    text(t('Notas'), 14, y + 56, 16);
    for (let yy = y + 60; yy <= 850; yy += 30) hline(14, R, yy);
  } else {
    for (let yy = y + 30; yy <= 850; yy += 30) hline(14, R, yy);
  }
}

/** Panel plegable (por encima de la tinta) con las tareas pendientes de la reunion. */
function meetPanel(r, y) {
  panelHot = [];
  const all = meetTasks(r), list = all.filter((x) => !x.done), done = all.length - list.length;
  const key = r.sid + '_' + iso(r.date);
  const open = S.openPanels.has(key);
  const R = rx(), ROWH = 40, PHDR = 26;
  const rows = open ? Math.min(6, list.length) : 0, more = open && list.length > 6;
  const h = PHDR + (open ? (list.length === 0 ? 28 : ROWH * rows + (more ? 22 : 0)) : 0);
  fillRc(14, y, R, y + h, '#fff');
  rc(14, y, R, y + h);
  text((open ? '▾ ' : '▸ ') + t('TAREAS PENDIENTES (') + list.length + ')', 22, y + 18, 16, true);
  text(done + (done === 1 ? t(' hecha') : t(' hechas')), R - 8, y + 18, 14, false, 'right', GRAY);
  plink(14, y, R, y + PHDR, () => { if (open) S.openPanels.delete(key); else S.openPanels.add(key); redraw(); });
  if (!open) return;
  if (!list.length) {
    text(done > 0 ? t('No quedan tareas pendientes.') : t('aun sin tareas panel'), 22, y + 40, 13, false, 'left', GRAY);
    plink(14, y, R, y + h, () => {});
    return;
  }
  for (let i = 0; i < rows; i++) {
    const tk = list[i], top = y + PHDR + ROWH * i;
    ln(14, top, R, top, 'thin');
    rc(22, top + 10, 42, top + 30);
    drawTask(tk, 52, top + 30, R - 52 - 56, 30);
    const o = refFromKey(tk.origin || '');
    if (o && o.kind === 'meet') {
      text(t('pág. ') + o.n, R - 8, top + 24, 9, false, 'right', GRAY);
      plink(50, top, R - 50, top + ROWH, () => go(o));
    }
    plink(14, top, 50, top + ROWH, () => setDone(tk.id, true));
  }
  if (more) {
    const top = y + PHDR + ROWH * rows;
    text(t('Lista completa (') + all.length + ') ▸', R - 8, top + 15, 10, true, 'right');
    plink(R - 160, top, R, top + 22, () => go(ref('mtask', r.date, 1, r.sid)));
  }
  plink(14, y, R, y + h, () => {});    // el panel tapa la hoja: no se escribe debajo
}

function tMpick(r) {
  title(t('REUNIÓN'));
  const R = rx(), d = r.date;
  text(t('Reunión del ') + d.getDate() + '/' + (d.getMonth() + 1) + t(': elige una o crea una nueva'), 14, HS + 90, 12, true);
  const rows = [{ id: 'new', title: t('+ Nueva reunión') }];
  for (const se of M.allSeries().slice(0, 15)) {
    const last = M.last(se.id);
    let label = M.title(se.id);
    if (last) { const ld = parseIso(last); label += '   ' + t('(última ') + ld.getDate() + '/' + (ld.getMonth() + 1) + ')'; }
    rows.push({ id: se.id, title: label });
  }
  rows.forEach((row, i) => {
    const top = 130 + 42 * i;
    rc(14, top, R, top + 36);
    text(fit(row.title, 14, row.id === 'new', R - 40), 24, top + 23, 14, row.id === 'new');
    link(14, top, R, top + 36, () => (row.id === 'new' ? newMeeting(d) : meetStart(row.id, d)));
  });
}

// ---------------------------------------------------------------- dibujo de la tinta
function seg(c, x1, y1, x2, y2, p) {
  c.lineWidth = widthFor(p) * S2;
  c.beginPath(); c.moveTo(PX(x1), PY(y1)); c.lineTo(PX(x2), PY(y2)); c.stroke();
}
function drawStroke(c, a) {
  const n = a.length / 3;
  if (!n) return;
  if (a[2] < 0) {
    if (n < 2) return;
    c.save();
    c.globalCompositeOperation = 'darken'; // una sola capa: pasar varias veces no oscurece
    c.strokeStyle = inkColor(a); c.lineWidth = HL_WIDTH[hlLevelOf(a[2])] * S2; c.lineCap = 'butt'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(PX(a[0]), PY(a[1]));
    for (let i = 1; i < n; i++) c.lineTo(PX(a[i * 3]), PY(a[i * 3 + 1]));
    c.stroke();
    c.restore();
    return;
  }
  c.strokeStyle = inkColor(a); c.lineCap = 'round'; c.lineJoin = 'round';
  if (n === 1) { seg(c, a[0], a[1], a[0], a[1], a[2]); return; }
  for (let i = 1; i < n; i++) seg(c, a[(i - 1) * 3], a[(i - 1) * 3 + 1], a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
}

/** Pinta la hoja: plantilla + tinta + panel de reunion; y encima la seleccion del lazo. */
function redraw() {
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.globalCompositeOperation = 'source-over';
  bctx.drawImage(tpl, 0, 0);
  for (const a of S.strokes) drawStroke(bctx, a);
  panelHot = [];
  if (S.ref.kind === 'meet') { C = bctx; meetPanel(S.ref, HS + 114); C = tctx; }
  drawOverlay();
}
function render() { drawTemplate(); redraw(); updateBar(); }

function drawOverlay() {
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.clearRect(0, 0, over.width, over.height);
  if (S.sel && S.sel.length) {
    const b = selBox(S.sel);
    const x0 = PX(b[0]) - 8 * dpr, y0 = PY(b[1]) - 8 * dpr, x1 = PX(b[2]) + 8 * dpr, y1 = PY(b[3]) + 8 * dpr;
    octx.strokeStyle = '#555'; octx.lineWidth = 2 * dpr; octx.setLineDash([8 * dpr, 6 * dpr]);
    octx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    octx.setLineDash([]);
  }
  if (typeof Search !== 'undefined') Search.paintMarks(octx);
}

// ---------------------------------------------------------------- navegacion entre hojas
function go(r) {
  if (cur) return;
  savePage();
  S.ref = r;
  S.hist = []; S.redo = []; S.sel = null; S.place = null;
  if (r.kind === 'meet' && r.sid && iso(r.date) === iso(today()) && !M.session(r.sid, iso(r.date))) {
    M.addSession(r.sid, iso(r.date), nowHHMM());   // la sesion de hoy se crea al llegar a ella
  }
  if (!S.keepMarks) S.marks = null;
  const k = keyOf(r);
  const d = k ? Store.get(k) : null;
  S.strokes = d ? d.strokes.slice() : [];
  S.checks = d ? new Uint8Array(d.checks) : new Uint8Array(8);
  try {
    localStorage.setItem('workink.ref', JSON.stringify({ kind: r.kind, date: iso(r.date), n: r.n, sid: r.sid, arch: r.arch }));
  } catch (e) { /* */ }
  if (!S.settingsOpen) { if (S.tool === 'lasso') showLassoRow(); else hideRow(); }
  render();
}
function shiftPage(dir) {
  const r = S.ref;
  if (r.kind === 'home') go(ref('home', addMonths(r.date, dir)));
  else if (r.kind === 'month') go(ref('month', addMonths(r.date, dir)));
  else if (r.kind === 'week') go(ref('week', addDays(mondayOf(r.date), 7 * dir)));
  else if (r.kind === 'year') go(ref('year', new Date(r.date.getFullYear() + dir, 0, 1)));
  else if (r.kind === 'day' || r.kind === 'notes') go(ref('day', addDays(r.date, dir)));
  else if (r.kind === 'meets' || r.kind === 'mser') { if (r.n + dir >= 1) go(Object.assign({}, r, { n: r.n + dir })); }
  else if (dir > 0) nextSheet(); else prevSheet();
}
function openKey(k) { const r = refFromKey(k); if (r) go(r); }

function sheetInfo() {
  const r = S.ref;
  if (r.kind === 'notes') return [r.n + 1, Math.max(Store.seqCount(prefixOf(r)), r.n) + 1];
  if (r.kind === 'day') return [1, 1 + Store.seqCount(prefixOf(r))];
  if (r.kind === 'todo') return [r.n, todoSheets()];
  if (r.kind === 'done') return [r.n, doneSheets()];
  if (r.kind === 'meet') return [r.n, Math.max(r.n, Store.seqCount(prefixOf(r)))];
  return [1, 1];
}
/** Destino de pasar de hoja en una reunion (como Android y el Kindle): atras desde la hoja 1 va a la ultima hoja de la
 *  sesion anterior; adelante desde la ultima, a la primera de la siguiente o, si no hay y no es hoy, a la sesion de hoy
 *  (que se crea). Hojas nuevas solo en la fecha de hoy. Devuelve una ref o null. */
function meetTarget(forward) {
  const r = S.ref, ds = iso(r.date), tds = iso(today());
  if (!forward) {
    if (r.n > 1) return ref('meet', r.date, r.n - 1, r.sid);
    const pv = M.neighbour(r.sid, ds, -1);
    return pv ? ref('meet', parseIso(pv.date), Math.max(1, M.pages(pv)), r.sid) : null;
  }
  if (r.n < Store.seqCount(prefixOf(r))) return ref('meet', r.date, r.n + 1, r.sid);
  const nx = M.neighbour(r.sid, ds, 1);
  if (nx) return ref('meet', parseIso(nx.date), 1, r.sid);
  if (ds !== tds) return ref('meet', today(), 1, r.sid);
  if (S.strokes.length) return ref('meet', r.date, r.n + 1, r.sid);
  return null;
}
function nextSheet() {
  const r = S.ref;
  if (r.kind === 'meet') { const g = meetTarget(true); if (g) go(g); return; }
  if (r.kind === 'done') { if (r.n < doneSheets()) go(ref('done', r.date, r.n + 1)); return; }
  if (r.kind === 'meet') {
    if (r.n < Store.seqCount(prefixOf(r)) || S.strokes.length) go(ref('meet', r.date, r.n + 1, r.sid));
    return;
  }
  if (r.kind === 'todo') { if (r.n < todoSheets() || S.strokes.length) go(ref('todo', r.date, r.n + 1)); return; }
  if (r.kind === 'day') {
    if (Store.seqCount(prefixOf(r)) >= 1 || S.strokes.length) go(ref('notes', r.date, 1));
    return;
  }
  if (r.kind === 'notes') {
    if (r.n < Store.seqCount(prefixOf(r)) || S.strokes.length) go(ref('notes', r.date, r.n + 1));
  }
}
function prevSheet() {
  const r = S.ref;
  if ((r.kind === 'todo' || r.kind === 'done') && r.n > 1) go(Object.assign({}, r, { n: r.n - 1 }));
  else if (r.kind === 'meet') { const g = meetTarget(false); if (g) go(g); }
  else if (r.kind === 'notes') go(r.n > 1 ? ref('notes', r.date, r.n - 1) : ref('day', r.date));
}

// ---------------------------------------------------------------- guardado
let saveTimer = 0;
function markDirty() {
  S.dirty = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(savePage, 600);
}
function savePage() {
  clearTimeout(saveTimer);
  if (!S.dirty) return;
  S.dirty = false;
  const r = S.ref, k = keyOf(r);
  if (!k) return;
  if (!S.strokes.length && !chkAny(S.checks)) {
    if (r.kind === 'notes' || r.kind === 'meet') Store.seqDelete(prefixOf(r), r.n);
    else Store.put(k, [], S.checks);
  } else {
    Store.put(k, S.strokes, S.checks);
  }
}

// ---------------------------------------------------------------- tareas
function setDone(id, done) {
  const tk = S.tasks.find((x) => x.id === id);
  if (!tk) return;
  savePage();
  tk.done = done;
  tk.doneAt = done ? Date.now() : 0;
  tk.modified = Math.max(Date.now(), (tk.modified || 0) + 1);
  saveTasks();
  if (S.ref.kind === 'done' && S.ref.n > doneSheets()) { go(ref('done', S.ref.date, doneSheets())); return; }
  render();
}
function moveTask(id, steps) {
  const slots = [], order = [];
  let p = -1;
  S.tasks.forEach((tk, k) => {
    if (!tk.done) { if (tk.id === id) p = order.length; slots.push(k); order.push(tk); }
  });
  if (p < 0 || !steps) return false;
  const q = Math.max(0, Math.min(order.length - 1, p + steps));
  if (q === p) return false;
  const [tk] = order.splice(p, 1);
  order.splice(q, 0, tk);
  slots.forEach((k, i) => { S.tasks[k] = order[i]; });
  saveTasks();
  return true;
}
function dragTask(x, y, dy) {
  const d = drags.find((z) => x >= z.x0 && x < z.x1 && y >= z.y0 && y < z.y1);
  if (!d) return false;
  let steps = Math.round(dy / (d.rowh * s));
  if (S.ref.kind === 'todo') {
    const upY = y + dy;
    if (upY < (106 - 12 - HS) * s) steps = Math.min(steps, -(d.row + 1));
    else if (upY > (106 + TODO_ROW_H * (TODO_ROWS - 1) + 20 - HS) * s) steps = Math.max(steps, TODO_ROWS - d.row);
  }
  if (steps && moveTask(d.id, steps)) render();
  return true;
}

// ---------------------------------------------------------------- reuniones
function meetStart(sid, date) {
  const ds = iso(date);
  if (!M.session(sid, ds)) M.addSession(sid, ds, nowHHMM());
  go(ref('meet', date, 1, sid));
}
function newMeeting(date) {
  dialog(t('Nueva reunión'), '', t('Título (opcional)'), t('Crear'), (title0) => {
    meetStart(M.addSeries(title0), date);
  });
}
function askTitle(sid) {
  dialog(t('Nombre de la reunión'), M.series(sid) ? M.series(sid).title : '', '', t('Guardar'), (title0) => {
    const tt = title0.replace(/[\t\r\n]/g, ' ').trim();
    const se = M.series(sid);
    if (se && tt) { se.title = tt; Store.saveMeetings(S.meet); }
    render();
  });
}

// ---------------------------------------------------------------- lazo
function pointInPoly(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const xi = poly[i], yi = poly[i + 1], xj = poly[j], yj = poly[j + 1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function lassoSelect(P) {
  if (P.length / 3 < 8) return [];
  const poly = [];
  for (let i = 0; i < P.length; i += 3) poly.push(P[i], P[i + 1]);
  const b = bbox(Float32Array.from(P));
  return S.strokes.filter((a) => {
    if (!a.length || a[2] < 0) return false;
    let inn = 0;
    const n = a.length / 3;
    for (let i = 0; i < n; i++) {
      const x = a[i * 3], y = a[i * 3 + 1];
      if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && pointInPoly(poly, x, y)) inn++;
    }
    return inn * 2 >= n;
  });
}
function selBox(list) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const a of list) { const b = bbox(a); x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
  return [x0, y0, x1, y1];
}
function normalized(list, b) {
  return list.map((a) => {
    const o = new Float32Array(a.length);
    for (let i = 0; i < a.length; i += 3) { o[i] = a[i] - b[0]; o[i + 1] = a[i + 1] - b[1]; o[i + 2] = a[i + 2]; }
    return o;
  });
}
function removeStrokes(list) {
  const drop = new Set(list);
  const removed = [];
  S.strokes.forEach((a, i) => { if (drop.has(a)) removed.push({ i, a }); });
  S.strokes = S.strokes.filter((a) => !drop.has(a));
  markDirty();
  return removed;
}

function lassoAction(id, typedText) {
  const sel = S.sel;
  if (id === 'task' && sel && sel.length) {
    const typed = typeof typedText === 'string' && typedText.trim() !== '';
    const b = selBox(sel);
    let maxid = 0;
    for (const tk of S.tasks) maxid = Math.max(maxid, tk.id);
    const nid = Math.max(Date.now(), maxid + 1);
    S.tasks.push({ id: nid, created: nid, modified: nid, doneAt: 0, done: false, origin: keyOf(S.ref) || '',
      w: Math.max(1, b[2] - b[0]), h: Math.max(1, b[3] - b[1]), ox: b[0], oy: b[1], strokes: normalized(sel, b), typed, text: typed ? typedText.trim() : '' });
    saveTasks();
    if (inTaskList(S.ref.kind, b)) removeStrokes(sel);   // escrita en la lista: pasa a ser la tarea
    S.sel = null;
    setTool('pen');
    toast(t('Tarea creada'));
    render();
    return;
  }
  if (id === 'delete' && sel && sel.length) {
    const pt = protectedTasks();
    const del = sel.filter((a) => !isProtected(a, pt));
    S.sel = null;
    if (!del.length) toast(t('es una tarea'));
    else pushHist({ added: [], removed: removeStrokes(del) });
    setTool('pen');
    redraw();
    return;
  }
  if (id === 'move' && sel && sel.length) {
    const pt = protectedTasks();
    const ed = sel.filter((a) => !isProtected(a, pt));
    S.sel = null;
    if (!ed.length) { toast(t('es una tarea')); setTool('pen'); redraw(); return; }
    S.place = { strokes: normalized(ed, selBox(ed)), origin: ed };
    toast(t('Toca con el lápiz donde quieras dejarlo'));
  } else if (id === 'copy' && sel && sel.length) {
    S.clip = normalized(sel, selBox(sel));
    S.sel = null;
    toast(t('Copiado'));
  } else if (id === 'paste' && S.clip) {
    S.place = { strokes: S.clip };
    toast(t('Toca con el lápiz donde quieras dejarlo'));
  } else if (id === 'cancel') {
    S.sel = null; S.place = null;
    setTool('pen');
    return;
  }
  drawOverlay();
  showLassoRow();
}

/** Deja lo movido o pegado con su borde izquierdo y su centro en altura donde se toco. */
function placeAt(ux, uy) {
  const pl = S.place;
  if (!pl) return;
  let hmax = 0;
  for (const a of pl.strokes) for (let i = 1; i < a.length; i += 3) hmax = Math.max(hmax, a[i]);
  uy -= hmax / 2;
  const removed = pl.origin ? removeStrokes(pl.origin) : [];
  const added = pl.strokes.map((a) => {
    const o = new Float32Array(a.length);
    for (let i = 0; i < a.length; i += 3) { o[i] = a[i] + ux; o[i + 1] = a[i + 1] + uy; o[i + 2] = a[i + 2]; }
    return o;
  });
  S.strokes.push(...added);
  pushHist({ added, removed });
  markDirty();
  S.place = null; S.sel = null;
  setTool('pen');
  redraw();
}

// ---------------------------------------------------------------- deshacer / rehacer
function pushHist(op) {
  S.hist.push(op);
  if (S.hist.length > 300) S.hist.shift();
  S.redo = [];
}
function unapply(op) {
  const drop = new Set(op.added);
  S.strokes = S.strokes.filter((a) => !drop.has(a));
  for (const it of op.removed.slice().sort((a, b) => a.i - b.i)) S.strokes.splice(Math.min(it.i, S.strokes.length), 0, it.a);
}
function applyOp(op) {
  const drop = new Set(op.removed.map((x) => x.a));
  S.strokes = S.strokes.filter((a) => !drop.has(a));
  S.strokes.push(...op.added);
}
function undo() {
  if (!INKABLE[S.ref.kind]) return;
  const op = S.hist.pop();
  if (!op) return;
  const pt = protectedTasks();
  if (!op.removed.length && op.added.some((a) => isProtected(a, pt))) return;   // la escritura de una tarea no se deshace
  unapply(op);
  S.redo.push(op);
  markDirty(); redraw();
}
function redo() {
  const op = S.redo.pop();
  if (!op) return;
  applyOp(op);
  S.hist.push(op);
  markDirty(); redraw();
}

// ---------------------------------------------------------------- borrador
function distSeg(px0, py0, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let u = l2 ? ((px0 - ax) * dx + (py0 - ay) * dy) / l2 : 0;
  u = Math.max(0, Math.min(1, u));
  return Math.hypot(px0 - (ax + u * dx), py0 - (ay + u * dy));
}
function eraseAt(x, y) {
  const R0 = 16 / s, pt = protectedTasks();
  let changed = false;
  for (let i = S.strokes.length - 1; i >= 0; i--) {
    const a = S.strokes[i], n = a.length / 3;
    const extra = a[2] < 0 ? HL_WIDTH[hlLevelOf(a[2])] / 2 : 0, R = R0 + extra, b = bbox(a);
    if (x < b[0] - R || x > b[2] + R || y < b[1] - R || y > b[3] + R || isProtected(a, pt)) continue;
    let hit = false;
    for (let k = 0; k < n && !hit; k++) {
      const j = k + 1 < n ? k + 1 : k;
      if (distSeg(x, y, a[k * 3], a[k * 3 + 1], a[j * 3], a[j * 3 + 1]) <= R) hit = true;
    }
    if (hit) {
      cur.erased.push({ i, a });
      S.strokes.splice(i, 1);
      changed = true;
    }
  }
  if (changed) redraw();
}

// ---------------------------------------------------------------- entrada: lapiz, raton y dedos
let cur = null;
const touches = new Map();
let gesture = null, tap = null, lastPen = 0;

function toPage(e) {
  const [x, y] = toLocal(e.clientX, e.clientY);
  return [(x - ox) / s, (y - stageTop) / s];
}
function stageXY(e) { const [x, y] = toLocal(e.clientX, e.clientY); return [x, y - stageTop]; }
const inRect = (h, x, y) => x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1;
function hitHot(x, y) {
  const inPanel = panelHot.filter((h) => inRect(h, x, y));
  if (inPanel.length) return inPanel[0];
  return hot.find((h) => inRect(h, x, y));
}
const pressureOf = (e) => (e.pointerType === 'pen' && e.pressure > 0 ? Math.min(1, e.pressure) : 0.5);
const isInk = (e) => e.pointerType === 'pen' || e.pointerType === 'mouse';

base.addEventListener('pointerdown', (e) => {
  if (modalOpen) return;
  hideSizes();
  const [sx, sy] = stageXY(e);
  if (isInk(e)) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    base.setPointerCapture(e.pointerId);
    lastPen = performance.now();
    const [x, y] = toPage(e);
    const onHot = !!hitHot(sx, sy);
    const inPanel = panelHot.some((h) => inRect(h, sx, sy));
    const inkOk = INKABLE[S.ref.kind] && !inPanel;
    cur = { id: e.pointerId, pts: [], tool: S.place ? 'place' : (inkOk ? S.tool : 'none'), sx, sy, moved: false, erased: [], onHot };
    if (cur.tool === 'eraser') eraseAt(x, y);
    else if (cur.tool === 'pen' || cur.tool === 'hl' || cur.tool === 'lasso') addPoint(x, y, e);
    return;
  }
  touches.set(e.pointerId, { x: sx, y: sy, x0: sx, y0: sy });
  if (touches.size === 2) {
    const [a, b] = [...touches.values()];
    gesture = { y0: (a.y + b.y) / 2, x0: (a.x + b.x) / 2 };
    tap = null;
  } else if (touches.size === 1) {
    tap = performance.now() - lastPen > PALM_MS && !cur ? { id: e.pointerId } : null;
  }
}, { passive: false });

base.addEventListener('pointermove', (e) => {
  if (cur && e.pointerId === cur.id) {
    e.preventDefault();
    lastPen = performance.now();
    const evs = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
    for (const ev of (evs && evs.length ? evs : [e])) {
      const [x, y] = toPage(ev);
      if (cur.tool === 'eraser') eraseAt(x, y);
      else if (cur.tool === 'pen' || cur.tool === 'hl' || cur.tool === 'lasso') addPoint(x, y, ev);
    }
    const [sx, sy] = stageXY(e);
    if (Math.hypot(sx - cur.sx, sy - cur.sy) > 8) cur.moved = true;
    return;
  }
  const tp = touches.get(e.pointerId);
  if (tp) {
    [tp.x, tp.y] = stageXY(e);
    if (tap && tap.id === e.pointerId && Math.hypot(tp.x - tp.x0, tp.y - tp.y0) > 12) tap = null;
  }
}, { passive: false });

function endPointer(e) {
  if (cur && e.pointerId === cur.id) {
    const c = cur;
    lastPen = performance.now();
    if (!c.moved && (c.onHot || c.tool === 'none')) {
      cur = null;
      lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.clearRect(0, 0, live.width, live.height);
      if (c.pts.length && (c.tool === 'pen' || c.tool === 'hl')) redraw();
      const h = hitHot(c.sx, c.sy);
      if (h) h.fn();
      return;
    }
    finishStroke(c);
    return;
  }
  const tp = touches.get(e.pointerId);
  if (!tp) return;
  if (gesture && touches.size === 2) {
    const [a, b] = [...touches.values()];
    const dy = (a.y + b.y) / 2 - gesture.y0, dx = (a.x + b.x) / 2 - gesture.x0;
    if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) { if (dy < 0) nextSheet(); else prevSheet(); }
    gesture = null;
  } else if (!gesture && touches.size === 1 && performance.now() - lastPen > PALM_MS && !cur) {
    const dx = tp.x - tp.x0, dy = tp.y - tp.y0;
    if (tap && tap.id === e.pointerId) {
      const h = hitHot(tp.x0, tp.y0);
      if (h) h.fn();
    } else if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 12) {
      dragTask(tp.x0, tp.y0, dy);
    } else if (Math.abs(dx) > W * 0.25) {
      const k = S.ref.kind;
      if (k === 'notes' || k === 'meet' || k === 'todo' || k === 'done') { if (dx < 0) nextSheet(); else prevSheet(); }
      else shiftPage(dx < 0 ? 1 : -1);
    }
  }
  touches.delete(e.pointerId);
  if (!touches.size) { gesture = null; tap = null; }
}
base.addEventListener('pointerup', endPointer);
base.addEventListener('pointercancel', endPointer);

for (const ev of ['touchstart', 'touchmove']) {
  document.addEventListener(ev, (e) => {
    if (e.target.closest && e.target.closest('#bar, #row, #sizes, #modal')) return;
    e.preventDefault();
  }, { passive: false });
}
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());

function addPoint(x, y, e) {
  const pts = cur.pts, n = pts.length / 3;
  if (n > 0 && Math.abs(x - pts[pts.length - 3]) < 0.25 && Math.abs(y - pts[pts.length - 2]) < 0.25) return;
  const p = cur.tool === 'hl' ? hlTag(S.hlLevel, S.hlColor) : cur.tool === 'lasso' ? 0.5
    : penTag(pressureOf(e) + 10 * S.penLevel, n, S.penColor);
  pts.push(x, y, p);
  if (cur.tool === 'hl' || cur.tool === 'lasso') { drawLive(); return; }
  bctx.strokeStyle = PEN_COLORS[S.penColor]; bctx.lineCap = 'round'; bctx.lineJoin = 'round';
  if (n === 0) seg(bctx, x, y, x, y, p);
  else seg(bctx, pts[pts.length - 6], pts[pts.length - 5], x, y, p);
}
function drawLive() {
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.clearRect(0, 0, live.width, live.height);
  const a = cur.pts;
  if (a.length < 6) return;
  if (cur.tool === 'lasso') {
    live.style.mixBlendMode = 'normal';
    lctx.strokeStyle = '#000'; lctx.lineWidth = 1.6 * dpr; lctx.setLineDash([7 * dpr, 6 * dpr]);
  } else {
    live.style.mixBlendMode = 'darken';
    lctx.strokeStyle = HL_COLORS[S.hlColor]; lctx.lineWidth = HL_WIDTH[hlLevelOf(a[2])] * S2; lctx.setLineDash([]);
  }
  lctx.lineCap = cur.tool === 'lasso' ? 'round' : 'butt'; lctx.lineJoin = 'round';
  lctx.beginPath(); lctx.moveTo(PX(a[0]), PY(a[1]));
  for (let i = 3; i < a.length; i += 3) lctx.lineTo(PX(a[i]), PY(a[i + 1]));
  lctx.stroke();
  lctx.setLineDash([]);
}
function finishStroke(c) {
  cur = null;
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.clearRect(0, 0, live.width, live.height);
  if (c.tool === 'place') { placeAt((c.sx - ox) / s, c.sy / s); return; }
  if (c.tool === 'eraser') {
    if (c.erased.length) { pushHist({ added: [], removed: c.erased }); markDirty(); }
    return;
  }
  if (c.tool === 'lasso') {
    S.sel = lassoSelect(c.pts);
    if (!S.sel.length) S.sel = null;
    drawOverlay();
    showLassoRow();
    return;
  }
  if (c.tool !== 'pen' && c.tool !== 'hl') return;
  if (!c.pts.length || (c.tool === 'hl' && c.pts.length < 6)) { redraw(); return; }
  if (c.tool === 'pen' && S.penColor && c.pts.length === 3) {   // un punto suelto: dos iguales, para que quepa la marca
    c.pts.push(c.pts[0], c.pts[1], penTag(c.pts[2], 1, S.penColor));
  }
  const a = Float32Array.from(c.pts);
  S.strokes.push(a);
  if (c.tool === 'hl' || S.ref.kind === 'meet') redraw();
  pushHist({ added: [a], removed: [] });
  markDirty();
}

// ---------------------------------------------------------------- barra de herramientas
const $ = (id) => document.getElementById(id);
const sizes = $('sizes');

function setTool(tool) {
  const same = S.tool === tool;
  if (tool !== 'lasso') { S.sel = null; S.place = null; drawOverlay(); }
  S.tool = tool;
  paintTools();
  hideSizes();
  if (tool === 'lasso') showLassoRow(); else if (!S.settingsOpen) hideRow();
  if (same && (tool === 'pen' || tool === 'hl')) showSizes(tool);
}
function paintTools() {
  for (const [id, tool] of [['tPen', 'pen'], ['tHl', 'hl'], ['tEr', 'eraser'], ['tLasso', 'lasso']]) {
    $(id).classList.toggle('on', S.tool === tool);
  }
  $('tPenW').style.height = [1.5, 2.5, 4, 6, 8][PEN_ORDER.indexOf(S.penLevel)] + 'px';
  $('tHlW').style.height = [3, 5, 8, 11, 14][HL_ORDER.indexOf(S.hlLevel)] + 'px';
  $('tPenW').style.background = S.penColor ? PEN_COLORS[S.penColor] : '';
  $('tHlW').style.background = S.hlColor ? HL_COLORS[S.hlColor] : '';
}
function showSizes(tool) {
  const btn = $(tool === 'pen' ? 'tPen' : 'tHl');
  const order = tool === 'pen' ? PEN_ORDER : HL_ORDER;
  const curLv = tool === 'pen' ? S.penLevel : S.hlLevel;
  sizes.innerHTML = '';
  order.forEach((lv, i) => {
    const b = document.createElement('button');
    const sp = document.createElement('span');
    sp.style.height = (tool === 'pen' ? [1.5, 2.5, 4, 6, 8][i] : [3, 5, 8, 11, 14][i]) + 'px';
    if (tool === 'hl') sp.className = 'hl';
    b.appendChild(sp);
    if (lv === curLv) b.className = 'on';
    b.addEventListener('click', () => {
      if (tool === 'pen') S.penLevel = lv; else S.hlLevel = lv;
      saveTools(); paintTools(); hideSizes();
    });
    sizes.appendChild(b);
  });
  const colors = tool === 'pen' ? PEN_COLORS : HL_COLORS, names = tool === 'pen' ? PEN_COLOR_NAMES : HL_COLOR_NAMES;
  colors.forEach((col, i) => {
    const b = document.createElement('button');
    b.className = 'col' + (i === 0 ? ' first' : '') + (i === (tool === 'pen' ? S.penColor : S.hlColor) ? ' on' : '');
    b.title = t(names[i]);
    const sp = document.createElement('span');
    sp.style.background = col;
    b.appendChild(sp);
    b.addEventListener('click', () => {
      if (tool === 'pen') S.penColor = i; else S.hlColor = i;
      saveTools(); paintTools(); hideSizes();
    });
    sizes.appendChild(b);
  });
  sizes.style.left = '4px';
  sizes.style.top = (bar.offsetHeight + 4) + 'px';
  sizes.style.display = 'flex';
  sizes.style.left = Math.max(4, Math.min(btn.offsetLeft - 90, bar.offsetWidth - sizes.offsetWidth - 4)) + 'px';
}
function hideSizes() { sizes.style.display = 'none'; }

const ICONS = {
  prev: '<svg viewBox="0 0 24 24"><path d="M14.5 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M9.5 5l7 7-7 7"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M8 7h12M8 12h12M8 17h12"/><circle cx="4.5" cy="7" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="17" r="1"/></svg>',
  pen: '<svg viewBox="0 0 24 24"><path d="M5 18l1-3.8L15.8 4.4a1.6 1.6 0 0 1 2.3 0l.7.7a1.6 1.6 0 0 1 0 2.3L9 17.2z"/></svg>',
  task: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 8v8M8 12h8"/></svg>',
  delete: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/></svg>',
  move: '<svg viewBox="0 0 24 24"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/></svg>',
  paste: '<svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="16" rx="1.5"/><path d="M9 5V3.5h6V5M8.5 11h7M8.5 15h7"/></svg>',
  cancel: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  cloud: '<svg viewBox="0 0 24 24"><path d="M7 18h10.5a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.2 9.2 4.5 4.5 0 0 0 7 18z"/></svg>',
  sync: '<svg viewBox="0 0 24 24"><path d="M19 8a7.5 7.5 0 0 0-13.5 0M5 16a7.5 7.5 0 0 0 13.5 0"/><path d="M19 3.5V8h-4.5M5 20.5V16h4.5"/></svg>',
  taskocr: '<svg viewBox="0 0 24 24"><rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M7 9h10M12 9v8"/></svg>',
  ocr: '<svg viewBox="0 0 24 24"><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><path d="M8 10h8M8 14h5"/></svg>',
  export: '<svg viewBox="0 0 24 24"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 13v6h14v-6"/></svg>',
  auto: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></svg>',
};
function rowButtons(items) {
  rowEl.innerHTML = '';
  for (const it of items) {
    if (it.textOnly) {
      const sp = document.createElement('span');
      sp.className = 'info'; sp.textContent = it.label;
      rowEl.appendChild(sp);
      continue;
    }
    const b = document.createElement('button');
    b.innerHTML = ICONS[it.icon] + '<span>' + it.label + '</span>';
    b.addEventListener('click', it.fn);
    rowEl.appendChild(b);
  }
  rowEl.style.top = bar.offsetHeight + 'px';
  rowEl.style.display = items.length ? 'flex' : 'none';
}
function hideRow() { rowEl.style.display = 'none'; S.settingsOpen = false; $('tSet').classList.remove('on'); }
function showLassoRow() {
  if (S.tool !== 'lasso') return;
  S.settingsOpen = false; $('tSet').classList.remove('on');
  if (S.place) { rowButtons([{ icon: 'cancel', label: t('Cancelar'), fn: () => lassoAction('cancel') }]); return; }
  const items = [];
  if (S.sel && S.sel.length) {
    items.push({ icon: 'task', label: t('Tarea'), fn: () => lassoAction('task') });
    items.push({ icon: 'taskocr', label: t('Tarea OCR'), fn: () => ocrTask() });
    items.push({ icon: 'ocr', label: t('Texto'), fn: () => ocrSelection() });
    items.push({ icon: 'delete', label: t('Borrar'), fn: () => lassoAction('delete') });
    items.push({ icon: 'move', label: t('Mover'), fn: () => lassoAction('move') });
    items.push({ icon: 'copy', label: t('Copiar'), fn: () => lassoAction('copy') });
  } else if (S.clip) {
    items.push({ icon: 'paste', label: t('Pegar'), fn: () => lassoAction('paste') });
  }
  if (items.length) items.push({ icon: 'cancel', label: t('Cancelar'), fn: () => lassoAction('cancel') });
  rowButtons(items);
}
function showSettings() {
  S.settingsOpen = true;
  $('tSet').classList.add('on');
  const items = [];
  if (!Auth.clientId()) {
    items.push({ textOnly: true, label: t('Falta el ID de cliente') });
  } else if (Auth.connected && !Auth.needsReconnect) {
    items.push({ icon: 'sync', label: t('Sincronizar'), fn: () => { hideRow(); doSync(true); } });
    items.push({ icon: 'cloud', label: t('Desconectar'), fn: disconnectAsk });
  } else {
    items.push({ icon: 'cloud', label: t('Conectar con Drive'), fn: () => { savePage(); Auth.start(false); } });
  }
  items.push({ icon: 'pen', label: t('Grosor') + ': ' + Math.round(penScale * 100) + '%', fn: () => {
    penScale = PEN_SCALES[(PEN_SCALES.indexOf(penScale) + 1) % PEN_SCALES.length];
    try { localStorage.setItem('workink.penscale', String(penScale)); } catch (e) { /* */ }
    redraw();
    showSettings();
  } });
  items.push({ icon: 'export', label: t('Exportar texto'), fn: () => { hideRow(); ocrExportDialog(); } });
  items.push({ icon: 'auto', label: S.autoSync ? t('Auto: sí') : t('Auto: no'), fn: () => {
    S.autoSync = !S.autoSync;
    localStorage.setItem('workink.auto', S.autoSync ? '1' : '0');
    showSettings();
  } });
  const last = Sync.last ? new Date(Sync.last) : null;
  items.push({ textOnly: true, label: t('Última: ') + (last ? fecha(last) + ' ' + pad2(last.getHours()) + ':' + pad2(last.getMinutes()) : t('nunca')) + '  ·  ' + VERSION });
  rowButtons(items);
}
let discArmed = 0;
function disconnectAsk() {
  if (Date.now() - discArmed < 6000) {
    Auth.disconnect(); discArmed = 0; toast(t('Desconectado de Drive')); showSettings();
  } else {
    discArmed = Date.now(); toast(t('Toca otra vez para desconectar'));
  }
}

function updateBar() {
  const [idx, total] = sheetInfo();
  const k = S.ref.kind;
  $('tCount').textContent = (k === 'day' || k === 'notes' || k === 'todo' || k === 'done' || k === 'meet') ? idx + '/' + total : '';
  $('tPrev').classList.toggle('dim', k === 'meet' ? !meetTarget(false) : !(k === 'notes' || ((k === 'todo' || k === 'done') && idx > 1)));
  const canNext = k === 'meet' ? !!meetTarget(true) : (k === 'day' || k === 'notes' || k === 'todo') || (k === 'done' && idx < total);
  $('tNext').classList.toggle('dim', !canNext);
  $('tNext').classList.toggle('plus', (k === 'day' || k === 'notes' || k === 'meet') && idx === total);
  $('tUndo').classList.toggle('dim', !INKABLE[k]);
  $('tRedo').classList.toggle('dim', !INKABLE[k]);
}

// Al usar un boton de la barra se pliega el submenu que hubiera abierto de otro (como en Android).
bar.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const tool = ['tPen', 'tHl', 'tEr', 'tLasso'].includes(b.id);
  if (!tool) hideSizes();   // las herramientas ya lo hacen en setTool
  if (S.settingsOpen && b.id !== 'tSet') hideRow();
  if (!tool && S.tool === 'lasso' && !S.settingsOpen && rowEl.style.display === 'flex') {
    setTool('pen');         // la seleccion del lazo se descarta
  }
}, true);
$('tHome').addEventListener('click', () => { savePage(); go(ref('home', today())); });
$('tToday').addEventListener('click', () => go(ref('day', today())));
$('tPrev').addEventListener('click', prevSheet);
$('tNext').addEventListener('click', nextSheet);
$('tUndo').addEventListener('click', undo);
$('tRedo').addEventListener('click', redo);
$('tPen').addEventListener('click', () => setTool('pen'));
$('tHl').addEventListener('click', () => setTool('hl'));
$('tEr').addEventListener('click', () => setTool('eraser'));
$('tLasso').addEventListener('click', () => setTool(S.tool === 'lasso' ? 'pen' : 'lasso'));
$('tMeet').addEventListener('click', () => { savePage(); go(ref('mpick', today())); });
$('tSet').addEventListener('click', () => { hideSizes(); if (S.settingsOpen) { hideRow(); showLassoRow(); } else showSettings(); });

// ---------------------------------------------------------------- avisos y dialogo
let toastTimer = 0;
function toast(msg, ms) {
  const el = $('toast');
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = 'none'; }, ms || 2200);
}
let modalOpen = false;
/** Ventana propia (los cuadros del sistema no se llevan bien con el giro ni con el lapiz).
 *  buttons: [{label, fn, primary, keep}] - fn recibe nada; keep = no cerrar al pulsar. */
function modal(titleText, body, buttons) {
  const m = $('modal');
  $('mTitle').textContent = titleText;
  const b = $('mBody');
  b.innerHTML = '';
  if (body) b.appendChild(body);
  const bb = $('mBtns');
  bb.innerHTML = '';
  for (const it of buttons) {
    const btn = document.createElement('button');
    btn.textContent = it.label;
    if (it.primary) btn.className = 'ok';
    btn.addEventListener('click', () => { if (!it.keep) closeModal(); if (it.fn) it.fn(); });
    bb.appendChild(btn);
  }
  m.style.display = 'flex';
  modalOpen = true;
}
function closeModal() {
  $('modal').style.display = 'none';
  modalOpen = false;
  const a = document.activeElement;
  if (a && a.blur) a.blur();
}
function el(tag, props, children) {
  const e = document.createElement(tag);
  Object.assign(e, props || {});
  for (const c of children || []) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  return e;
}
function dialog(titleText, value, placeholder, okLabel, onOk, message) {
  const inp = el('input', { type: 'text', value: value || '', placeholder: placeholder || '', autocomplete: 'off' });
  const body = el('div', {}, message ? [el('p', { textContent: message }), inp] : [inp]);
  modal(titleText, body, [
    { label: t('Cancelar') },
    { label: okLabel, primary: true, fn: () => onOk(inp.value) },
  ]);
  setTimeout(() => inp.focus(), 50);
}

// ---------------------------------------------------------------- sincronizacion
let syncPromise = null;
async function doSync(manual) {
  if (!Auth.clientId()) { if (manual) toast(t('Falta el ID de cliente')); return; }
  if (!Auth.connected) return;
  if (!Auth.token) {
    if (manual || !Auth.needsReconnect) { savePage(); Auth.start(!manual); }
    return;
  }
  if (!navigator.onLine) { if (manual) toast(t('Sin conexión')); return; }
  if (syncPromise) return syncPromise;
  savePage();
  syncPromise = (async () => {
    try {
      const res = await Sync.run(manual ? (i, n) => toast(t('Sincronizando') + ' ' + i + '/' + n, 4000) : null);
      if (!res) return;
      if (res.down + res.merged + res.del_local > 0) {
        loadTasks();
        if (!cur && !S.dirty) go(S.ref);
      }
      if (manual) {
        toast(t('Sincronizado') + ' (↑' + res.up + ' ↓' + res.down + (res.merged ? ' ⇄' + res.merged : '') + ')' +
          (res.errors ? ' · ' + res.first_error : ''), 4000);
      }
    } catch (e) {
      if (String(e.message).indexOf('caducado') >= 0) {
        savePage();
        Auth.start(!manual);
        return;
      }
      if (manual) toast(String(e.message).slice(0, 120), 4000);
    } finally {
      syncPromise = null;
    }
  })();
  return syncPromise;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    savePage();
    if (S.autoSync && Auth.connected && Auth.token && Store.changes > 0) doSync(false);
  } else if (S.autoSync && Auth.connected && Auth.token && Date.now() - Sync.last > 60000) {
    doSync(false);
  }
});
window.addEventListener('pagehide', savePage);

// ---------------------------------------------------------------- arranque
function relayout() { hideSizes(); if (!cur) { layout(); if (rowEl.style.display === 'flex') rowEl.style.top = bar.offsetHeight + 'px'; } }
window.addEventListener('resize', relayout);
window.addEventListener('orientationchange', () => setTimeout(relayout, 250));
if (screen.orientation) screen.orientation.addEventListener('change', () => setTimeout(relayout, 250));
setInterval(() => { if (!cur && S.ref.kind === 'day' && iso(S.ref.date) === iso(today())) { drawTemplate(); redraw(); } }, 5 * 60 * 1000);

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});

(async function boot() {
  $('ver').textContent = VERSION;
  paintTools();
  const auth = Auth.takeFromUrl();
  try { await Store.load(); } catch (e) { toast('IndexedDB: ' + e.message, 5000); }
  loadTasks();
  let start = ref('day', today());
  if (auth) {   // volvemos de Google: la misma hoja de antes
    try {
      const p = JSON.parse(localStorage.getItem('workink.ref') || 'null');
      if (p) start = ref(p.kind, parseIso(p.date), p.n, p.sid, p.arch);
    } catch (e) { /* */ }
  }
  S.ref = start;
  const d = keyOf(start) ? Store.get(keyOf(start)) : null;
  S.strokes = d ? d.strokes.slice() : [];
  S.checks = d ? new Uint8Array(d.checks) : new Uint8Array(8);
  layout();
  if (auth === 'ok') { toast(t('Drive conectado')); doSync(true); }
  else if (auth && auth.startsWith('error')) toast(t('Drive: vuelve a conectar'), 4000);
  else if (S.autoSync && Auth.connected) {
    if (Auth.token) doSync(false);
    else if (!Auth.needsReconnect && navigator.onLine) Auth.start(true);
    else if (Auth.needsReconnect) toast(t('Drive: vuelve a conectar'), 4000);
  }
})();
