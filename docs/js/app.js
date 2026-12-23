import { getDocument, GlobalWorkerOptions } from '../vendor/pdf.min.mjs';
import { extractLines, parsePlay } from './parser.js';
import * as db from './db.js';
import * as voice from './voice.js';
import { HIGHLIGHTS, firstWord, initials, fold, goalStats, isPlayFile } from './study.js';

GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const HUES = [350, 210, 145, 32, 275, 182, 12, 95, 320, 240];
const hue = (name) => HUES[Math.max(0, speakers().indexOf(name)) % HUES.length];

let play = null;          // pièce ouverte
let reading = false;      // lecture vocale en cours
let cursor = null;        // id de l'élément lu
let editing = null;       // id de l'élément modifié
let wakeLock = null;
const levels = new Map(); // réplique masquée : 0 bandeau, 1 premier mot, 2 premières lettres, 3 entière
let hits = [], hit = -1;  // résultats de la recherche
let tab = 'text';

// Réglages propres à l'appareil (ils ne dépendent pas de la pièce).
const prefs = { size: 1, hints: true, ...JSON.parse(localStorage.getItem('prefs') || '{}') };
const savePrefs = () => { localStorage.setItem('prefs', JSON.stringify(prefs)); applySize(); };
const applySize = () => document.documentElement.style.setProperty('--size', prefs.size);

const save = () => { play.updated = Date.now(); return db.savePlay(play).catch(() => alert('Enregistrement impossible : l’espace est peut-être plein.')); };
const speakers = () => [...new Set(play.items.filter((i) => i.type === 'line').map((i) => i.who))];
const actorOf = (who) => play.roles[who] || who;
const isMine = (item) => item.type === 'line' && !!play.myRole && actorOf(item.who) === play.myRole;
const nextId = () => play.items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
const niceName = (n) => n.toLowerCase().replace(/(^|[\s'’-])\p{L}/gu, (c) => c.toUpperCase());

/* ---------- Liste des pièces ---------- */

async function showLibrary() {
  stopReading();
  play = null;
  $('reader').hidden = true;
  $('library').hidden = false;
  const plays = (await db.allPlays()).sort((a, b) => b.updated - a.updated);
  $('plays').replaceChildren(...plays.map((p) => {
    const b = el('button', 'card');
    const lines = p.items.filter((i) => i.type === 'line');
    const mine = lines.filter((i) => (p.roles[i.who] || i.who) === p.myRole).length;
    b.append(el('span', 'card-title', p.title),
      el('span', 'muted', `${p.items.filter((i) => i.type === 'scene').length} scènes · ${lines.length} répliques`),
      el('span', 'badge', p.myRole ? `🎭 ${niceName(p.myRole)} · ${mine} répliques` : 'Choisissez votre rôle'));
    b.onclick = () => openPlay(p.id);
    return b;
  }));
}

async function importPdf(file) {
  const status = $('status');
  status.textContent = 'Lecture du PDF…';
  try {
    const doc = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
    const lines = await extractLines(doc);
    await doc.destroy();
    if (!lines.length) throw new Error('Ce PDF ne contient pas de texte : c’est probablement un scan, non pris en charge pour le moment.');
    const parsed = parsePlay(lines);
    if (!parsed.items.some((i) => i.type === 'line')) throw new Error('Aucune réplique reconnue. La mise en page de ce PDF n’est pas encore prise en charge.');
    const title = parsed.title || prompt('Titre de la pièce ?', file.name.replace(/\.pdf$/i, '')) || file.name;
    const record = { id: `p${Date.now()}`, title, items: parsed.items, roles: parsed.roles, myRole: '', mask: false,
      filter: 'all', rate: 1, position: null, updated: Date.now() };
    await db.savePlay(record);
    navigator.storage?.persist?.();
    status.textContent = '';
    openPlay(record.id);
  } catch (e) {
    console.error(e);
    status.textContent = e.name === 'PasswordException' ? 'Ce PDF est protégé par un mot de passe.' : `Import impossible. ${e.message}`;
  }
}

async function restore(file) {
  const status = $('status');
  try {
    const data = JSON.parse(await file.text());
    if (!isPlayFile(data)) throw new Error('format');
    const roles = data.roles && typeof data.roles === 'object' ? data.roles : {};
    await db.savePlay({ ...data, roles, id: `p${Date.now()}`, updated: Date.now() });
    status.textContent = 'Sauvegarde restaurée.';
    showLibrary();
  } catch {
    status.textContent = 'Ce fichier n’est pas une sauvegarde valide.';
  }
}

/* ---------- Affichage du texte ---------- */

async function openPlay(id) {
  play = await db.getPlay(id);
  play.filter ||= play.onlyMine ? 'mine' : 'all';
  play.goals ||= { date: '', weekly: 0 };
  levels.clear();
  cursor = null;
  closeSearch();
  $('library').hidden = true;
  $('reader').hidden = false;
  showTab('text');
  render();
  const target = play.position && document.querySelector(`[data-id="${play.position}"]`);
  if (target) target.scrollIntoView(); else window.scrollTo(0, 0);
}

const toReview = (item) => isMine(item) && item.status === 'review';

// Tout le texte, mes scènes, ou seulement les répliques à revoir avec leur signal.
function visibleItems() {
  if (play.filter === 'all' || !play.myRole) return play.items;
  const wanted = play.filter === 'review' ? toReview : isMine;
  const out = [];
  let block = [], act = null;
  const flush = () => {
    if (block.some(wanted)) {
      if (act) out.push(act);
      act = null;
      if (play.filter === 'mine') out.push(...block);
      else {
        let cue = null;
        for (const item of block) {
          if (item.type === 'scene') out.push(item);
          if (item.type !== 'line') continue;
          if (toReview(item)) { if (cue && !out.includes(cue)) out.push(cue); out.push(item); }
          cue = item;
        }
      }
    }
    block = [];
  };
  for (const item of play.items) {
    if (item.type === 'act') { flush(); act = item; continue; }
    if (item.type === 'scene') flush();
    block.push(item);
  }
  flush();
  return out;
}

// Texte avec les indications entre parenthèses en italique.
function richText(text) {
  const span = el('span', 'said');
  for (const part of text.split(/(\([^)]*\))/)) if (part) span.append(part.startsWith('(') ? el('i', '', part) : part);
  return span;
}

const button = (label, action, cls = '') => {
  const b = el('button', cls, label);
  b.type = 'button';
  b.onclick = action;
  return b;
};

function setStatus(item, status) {
  item.status = item.status === status ? '' : status;
  item.knownAt = item.status === 'known' ? Date.now() : 0;
  save();
  refresh(item.id);
  updateFilter();
}

const statusButtons = (item) => [
  button('✓ Su', () => setStatus(item, 'known'), item.status === 'known' ? 'on known' : ''),
  button('↻ À revoir', () => setStatus(item, 'review'), item.status === 'review' ? 'on review' : ''),
];

// Ma réplique masquée : bandeau, puis indices à la demande, réplique par réplique.
function renderMine(div, item) {
  const level = levels.get(item.id) || 0;
  const show = (n) => () => { levels.set(item.id, n); refresh(item.id); };
  const acts = el('div', 'acts');
  if (level === 3) {
    div.append(richText(item.text));
    acts.append(...statusButtons(item), button('Masquer', show(0)));
  } else {
    const label = level === 0 ? 'Touchez pour révéler' : level === 1 ? firstWord(item.text) : initials(item.text);
    div.append(button(label, show(3), level ? 'curtain hint' : 'curtain'));
    if (prefs.hints) {
      if (level < 2) acts.append(button(level ? '💡 Plus' : '💡 Indice', show(level + 1)));
      if (level) acts.append(button('Cacher l’indice', show(0)));
    }
  }
  if (acts.children.length) div.append(acts);
}

function renderItem(item, cue) {
  const div = el('div', `item ${item.type}`);
  div.dataset.id = item.id;
  if (item.hl) div.classList.add('hl', `hl-${HIGHLIGHTS[item.hl] ? item.hl : 'y'}`);
  if (cue) div.classList.add('cue');
  if (item.id === cursor) div.classList.add('current');

  if (item.type === 'line') {
    div.style.setProperty('--h', hue(item.who));
    const head = el('div', 'who');
    head.append(el('span', 'avatar', item.who.replace(/^(LE |LA |LES )/, '')[0]), el('span', 'name', item.who));
    if (item.aside) head.append(el('span', 'aside', `, ${item.aside}`));
    div.append(head);
    if (isMine(item)) {
      div.classList.add('mine');
      if (item.status) head.append(el('span', `state ${item.status}`, item.status === 'known' ? '✓ Su' : '↻ À revoir'));
    }
    if (isMine(item) && play.mask) renderMine(div, item);
    else div.append(richText(item.text));
  } else {
    div.append(el('span', 'said', item.text));
  }
  if (item.note) div.append(el('div', 'note', `📝 ${item.note}`));

  const tools = el('button', 'tools', '⋯');
  tools.setAttribute('aria-label', 'Options du passage');
  tools.onclick = () => toggleMenu(div, item);
  div.append(tools);
  return div;
}

// La réplique qui précède la mienne.
function cueIds(items) {
  const ids = new Set();
  let previous = null;
  for (const item of items) {
    if (item.type === 'scene' || item.type === 'act') previous = null;
    if (item.type !== 'line') continue;
    if (isMine(item) && previous && !isMine(previous)) ids.add(previous.id);
    previous = item;
  }
  return ids;
}

function refresh(id) {
  const old = document.querySelector(`[data-id="${id}"]`);
  const item = play.items.find((i) => i.id === id);
  if (old && item) old.replaceWith(renderItem(item, old.classList.contains('cue')));
}

function render() {
  $('playTitle').textContent = play.title;
  const names = speakers();
  const actors = [...new Set(names.map(actorOf))].filter((n) => n !== 'VOIX').sort();
  if (play.myRole && !actors.includes(play.myRole)) play.myRole = '';
  $('role').replaceChildren(new Option('Rôle', ''), ...actors.map((a) => {
    const also = names.filter((n) => n !== a && actorOf(n) === a);
    return new Option(niceName(a) + (also.length ? ` + ${also.map(niceName).join(', ')}` : ''), a);
  }));
  $('role').value = play.myRole;
  $('mask').checked = play.mask;
  updateFilter();

  const items = visibleItems();
  const cues = cueIds(items);
  $('script').replaceChildren(...items.map((i) => renderItem(i, cues.has(i.id))));

  let act = '';
  const options = [new Option('Scène', '')];
  for (const item of items) {
    if (item.type === 'act') act = item.text.split('—')[0].trim();
    if (item.type === 'scene') options.push(new Option(act ? `${niceName(act)} · ${item.text}` : item.text, item.id));
  }
  $('sceneSelect').replaceChildren(...options);
  if (!items.length) $('script').append(el('p', 'muted', 'Aucune réplique à revoir. Bravo ! Choisissez « Tout le texte » pour continuer.'));
  if (!$('searchBar').hidden) search(false);
}

function updateFilter() {
  const n = play.items.filter(toReview).length;
  $('filter').replaceChildren(new Option('Tout le texte', 'all'), new Option('Mes scènes', 'mine'), new Option(`À revoir (${n})`, 'review'));
  $('filter').value = play.filter;
  $('filter').disabled = !play.myRole;
}

// Redessine sans perdre la position de lecture.
function rerender() {
  const anchor = topItem();
  const offset = anchor?.getBoundingClientRect().top;
  render();
  const again = anchor && document.querySelector(`[data-id="${anchor.dataset.id}"]`);
  if (again) window.scrollBy(0, again.getBoundingClientRect().top - offset);
}

function topItem() {
  const limit = document.querySelector('.bar').offsetHeight;
  return [...$('script').children].find((c) => c.getBoundingClientRect().bottom > limit + 10);
}

function toggleMenu(div, item) {
  const open = div.querySelector('.menu');
  document.querySelectorAll('.menu').forEach((m) => m.remove());
  if (open) return;
  const menu = el('div', 'menu');
  const add = (label, action) => menu.append(button(label, () => { menu.remove(); action(); }));
  const colors = el('div', 'colors');
  colors.append(el('span', 'muted', 'Surligner'));
  for (const [key, name] of Object.entries({ ...HIGHLIGHTS, '': 'aucun' })) {
    const dot = button(key ? '' : '✕', () => { item.hl = key; save(); menu.remove(); refresh(item.id); }, `dot ${key ? `dot-${key}` : ''}`);
    dot.setAttribute('aria-label', `Surlignage ${name}`);
    colors.append(dot);
  }
  menu.append(colors);
  add('Lire à partir d’ici', () => { stopReading(); cursor = item.id; startReading(); });
  add('Modifier / annoter', () => openEditor(item));
  if (isMine(item) && !play.mask) menu.append(...statusButtons(item));
  div.append(menu);
}

/* ---------- Recherche ---------- */

function search(move = true) {
  document.querySelectorAll('.found, .found-now').forEach((n) => n.classList.remove('found', 'found-now'));
  const q = fold($('searchInput').value.trim());
  hits = q.length < 2 ? [] : visibleItems().filter((i) => fold(`${i.who || ''} ${i.text} ${i.note || ''}`).includes(q)).map((i) => i.id);
  for (const id of hits) document.querySelector(`[data-id="${id}"]`)?.classList.add('found');
  hit = hits.length ? 0 : -1;
  showHit(move);
}

function showHit(move = true) {
  $('searchCount').textContent = hits.length ? `${hit + 1}/${hits.length}` : $('searchInput').value.trim().length < 2 ? '' : '0';
  document.querySelector('.found-now')?.classList.remove('found-now');
  const node = document.querySelector(`[data-id="${hits[hit]}"]`);
  node?.classList.add('found-now');
  if (move) node?.scrollIntoView({ block: 'center' });
}

const step = (by) => { if (hits.length) { hit = (hit + by + hits.length) % hits.length; showHit(); } };

function closeSearch() {
  $('searchBar').hidden = true;
  $('navRow').hidden = false;
  $('searchInput').value = '';
  hits = [];
  document.querySelectorAll('.found, .found-now').forEach((n) => n.classList.remove('found', 'found-now'));
}

/* ---------- Objectifs ---------- */

function showTab(name) {
  tab = name;
  for (const t of ['text', 'goals']) $(`tab-${t}`).setAttribute('aria-selected', t === name);
  $('textControls').hidden = $('script').hidden = name !== 'text';
  document.querySelector('footer').hidden = name !== 'text';
  $('openSearch').style.visibility = name === 'text' ? '' : 'hidden'; // le titre reste centré
  $('goals').hidden = name !== 'goals';
  if (name === 'goals') { stopReading(); renderGoals(); window.scrollTo(0, 0); }
}

const bar = (value, max) => {
  const p = el('progress');
  p.max = max || 1;
  p.value = Math.min(value, max || 1);
  return p;
};

function renderGoals() {
  const mine = play.items.filter(isMine);
  const s = goalStats(mine, play.goals.date, Date.now());
  const card = (title, ...children) => { const c = el('div', 'goal'); c.append(el('h3', '', title), ...children); return c; };

  const date = el('input');
  date.type = 'date';
  date.value = play.goals.date;
  date.setAttribute('aria-label', 'Date de représentation');
  date.onchange = () => { play.goals.date = date.value; save(); renderGoals(); };
  const countdown = s.days == null ? 'Indiquez la date pour voir le compte à rebours.'
    : s.days > 1 ? `Dans ${s.days} jours` : s.days === 1 ? 'C’est demain !' : s.days === 0 ? 'C’est ce soir ! Merde !' : 'La représentation est passée.';
  const cards = [card('Représentation', el('p', 'big', countdown), date)];

  if (!play.myRole) cards.push(card('Ma progression', el('p', 'muted', 'Choisissez d’abord votre rôle dans l’onglet Texte.')));
  else {
    const weekly = el('input');
    weekly.type = 'number';
    weekly.min = 0;
    weekly.inputMode = 'numeric';
    weekly.value = play.goals.weekly || '';
    weekly.onchange = () => { play.goals.weekly = Math.max(0, Math.round(Number(weekly.value) || 0)); save(); renderGoals(); };
    const label = el('label', '', 'Répliques à savoir par semaine ');
    label.append(weekly);
    const week = [el('p', 'big', play.goals.weekly ? `${s.thisWeek} / ${play.goals.weekly} cette semaine` : `${s.thisWeek} cette semaine`)];
    if (play.goals.weekly) week.push(bar(s.thisWeek, play.goals.weekly));
    week.push(label);
    if (s.suggested && s.suggested !== play.goals.weekly) {
      week.push(button(`Proposition : ${s.suggested} par semaine`, () => { play.goals.weekly = s.suggested; save(); renderGoals(); }));
    }
    cards.push(card('Objectif de la semaine', ...week),
      card('Ma progression', el('p', 'big', `${s.known} / ${s.total} répliques sues`), bar(s.known, s.total),
        el('p', 'muted', `${s.review} à revoir. Une réplique compte quand vous touchez « ✓ Su ».`)));
  }
  $('goals').replaceChildren(...cards);
}

/* ---------- Lecture vocale ---------- */

function setVoiceUi(info, waiting = false) {
  $('voiceInfo').textContent = info;
  document.querySelector('footer').classList.toggle('speaking', reading && !waiting);
  document.querySelector('footer').classList.toggle('yourturn', waiting);
  $('stop').hidden = !reading;
  $('skip').hidden = !reading || waiting;
  $('play').hidden = reading && !waiting;
  $('play').textContent = waiting ? '▶ Reprendre' : '▶ Lecture vocale';
}

function mark(id) {
  document.querySelector('.current')?.classList.remove('current');
  cursor = id;
  const node = document.querySelector(`[data-id="${id}"]`);
  node?.classList.add('current');
  node?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

let waitingOn = null; // ma réplique sur laquelle la lecture est arrêtée

function startReading() {
  if (!voice.available()) return setVoiceUi('Lecture vocale non disponible sur ce navigateur.');
  const items = visibleItems();
  // On reprend au passage marqué s'il est à l'écran, sinon au premier passage visible.
  const box = document.querySelector(`[data-id="${cursor}"]`)?.getBoundingClientRect();
  const onScreen = box && box.bottom > document.querySelector('.bar').offsetHeight && box.top < innerHeight;
  const start = items.findIndex((i) => i.id === (onScreen ? cursor : Number(topItem()?.dataset.id)));
  reading = true;
  waitingOn = null;
  navigator.wakeLock?.request('screen').then((w) => { wakeLock = w; }).catch(() => {});
  readFrom(items, Math.max(start, 0));
}

function readFrom(items, index) {
  const item = items[index];
  if (!item) { stopReading(); cursor = null; return setVoiceUi('Fin du texte.'); }
  if (item.type !== 'line') return readFrom(items, index + 1); // didascalies et titres non lus
  mark(item.id);
  if (isMine(item)) {
    waitingOn = item.id;
    return setVoiceUi('À vous !', true);
  }
  setVoiceUi(`${niceName(item.who)} parle…`);
  voice.speak(item.text, { index: speakers().indexOf(item.who), rate: play.rate, aside: item.aside, name: play.voices?.[item.who] },
    () => readFrom(items, index + 1),
    (message) => { stopReading(); setVoiceUi(message); });
}

function resume() {
  const items = visibleItems();
  const index = items.findIndex((i) => i.id === waitingOn);
  waitingOn = null;
  readFrom(items, index + 1);
}

// Abandonne la réplique en cours et enchaîne avec la suivante.
function skip() {
  const items = visibleItems();
  const index = items.findIndex((i) => i.id === cursor);
  voice.stop();
  readFrom(items, index + 1);
}

function stopReading() {
  voice.stop();
  reading = false;
  waitingOn = null;
  wakeLock?.release().catch(() => {});
  wakeLock = null;
  setVoiceUi('');
}

/* ---------- Modification d'un passage ---------- */

function syncEditor() {
  const line = $('edType').value === 'line';
  $('edWhoLabel').hidden = $('edAsideLabel').hidden = !line;
}

function openEditor(item) {
  stopReading();
  editing = item.id;
  $('edType').value = item.type;
  $('edWho').value = item.who || '';
  $('edAside').value = item.aside || '';
  $('edText').value = item.text;
  $('edNote').value = item.note || '';
  $('whoList').replaceChildren(...speakers().map((n) => new Option(n)));
  syncEditor();
  $('editor').showModal();
}

function saveEditor() {
  const item = play.items.find((i) => i.id === editing);
  const type = $('edType').value;
  const who = $('edWho').value.trim().toUpperCase();
  const text = $('edText').value.trim();
  if (!text) return alert('Le texte est vide.');
  if (type === 'line' && !who) return alert('Indiquez le personnage.');
  Object.assign(item, { type, text, note: $('edNote').value.trim() });
  if (type === 'line') Object.assign(item, { who, aside: $('edAside').value.trim() });
  save();
  $('editor').close();
  rerender();
}

/* ---------- Réglages ---------- */

function openSetup() {
  stopReading();
  $('titleInput').value = play.title;
  $('size').value = prefs.size;
  $('hints').checked = prefs.hints;
  $('rate').value = play.rate;
  renderChars();
  $('setup').showModal();
}

function renderChars() {
  const names = speakers();
  $('charList').replaceChildren(...names.map((name) => {
    const row = el('div', 'char');
    const input = el('input');
    input.type = 'text';
    input.value = name;
    input.setAttribute('aria-label', `Nom de ${name}`);
    input.onchange = () => renameChar(name, input.value.trim().toUpperCase());
    const select = el('select');
    select.setAttribute('aria-label', `${name} est joué par`);
    select.append(new Option('Rôle à part', ''), ...names.filter((n) => n !== name && !play.roles[n]).map((n) => new Option(`Avec ${niceName(n)}`, n)));
    select.value = play.roles[name] || '';
    select.disabled = Object.values(play.roles).includes(name);
    select.onchange = () => {
      if (select.value) play.roles[name] = select.value; else delete play.roles[name];
      save(); renderChars();
    };
    const pick = el('select', 'voice');
    pick.setAttribute('aria-label', `Voix de ${name}`);
    pick.append(new Option(voice.voices().some((v) => voice.DEFAULT.test(v.name)) ? 'Par défaut (Amélie)' : 'Voix automatique', ''), ...voice.voices().map((v, _, list) => new Option(voice.label(v, list), v.name)));
    pick.value = play.voices?.[name] || '';
    pick.onchange = () => { (play.voices ||= {})[name] = pick.value; save(); };
    const test = el('button', '', '▶');
    test.setAttribute('aria-label', `Écouter la voix de ${name}`);
    test.onclick = () => voice.speak('Bonsoir ! Êtes-vous prêts pour la répétition ?', { index: names.indexOf(name), rate: play.rate, name: pick.value }, () => {}, (m) => alert(m));
    row.style.setProperty('--h', hue(name));
    row.append(input, select, pick, test);
    return row;
  }));
}

// Renommer vers un nom existant fusionne les deux personnages.
function renameChar(from, to) {
  if (!to || to === from) return renderChars();
  const merge = speakers().includes(to);
  if (merge && !confirm(`Fusionner « ${from} » avec « ${to} » ?`)) return renderChars();
  for (const item of play.items) if (item.who === from) item.who = to;
  if (play.voices?.[from]) { play.voices[to] ||= play.voices[from]; delete play.voices[from]; }
  for (const [name, actor] of Object.entries(play.roles)) {
    if (actor === from) play.roles[name] = to;
  }
  if (play.roles[from] && !merge) play.roles[to] = play.roles[from];
  delete play.roles[from];
  if (play.roles[to] === to) delete play.roles[to];
  if (play.myRole === from) play.myRole = to;
  save(); renderChars();
}

const slug = () => play.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-');

function download(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = el('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const exportPlay = () => download(`sauvegarde-${slug()}.json`, new Blob([JSON.stringify(play)], { type: 'application/json' }));

/* ---------- Événements ---------- */

$('pdfInput').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) importPdf(f); };
$('backupInput').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(f); };
$('back').onclick = showLibrary;
$('role').onchange = () => { stopReading(); play.myRole = $('role').value; levels.clear(); save(); rerender(); };
$('mask').onchange = () => { play.mask = $('mask').checked; levels.clear(); save(); rerender(); };
$('filter').onchange = () => { stopReading(); play.filter = $('filter').value; levels.clear(); save(); render(); window.scrollTo(0, 0); };
$('tab-text').onclick = () => { showTab('text'); rerender(); };
$('tab-goals').onclick = () => showTab('goals');
$('openSearch').onclick = () => {
  if (!$('searchBar').hidden) return closeSearch();
  $('searchBar').hidden = false;
  $('navRow').hidden = true;
  $('searchInput').focus();
};
$('searchInput').oninput = () => { stopReading(); search(); };
$('searchInput').onkeydown = (e) => { if (e.key === 'Enter') step(e.shiftKey ? -1 : 1); if (e.key === 'Escape') closeSearch(); };
$('searchPrev').onclick = () => step(-1);
$('searchNext').onclick = () => step(1);
$('searchClose').onclick = closeSearch;
$('size').oninput = () => { prefs.size = Number($('size').value); savePrefs(); };
$('hints').onchange = () => { prefs.hints = $('hints').checked; savePrefs(); };
$('sceneSelect').onchange = () => {
  const id = Number($('sceneSelect').value);
  if (!id) return;
  stopReading();
  cursor = id;
  document.querySelector(`[data-id="${id}"]`)?.scrollIntoView();
  $('sceneSelect').value = '';
};
$('play').onclick = () => (waitingOn ? resume() : startReading());
$('stop').onclick = stopReading;
$('skip').onclick = skip;
$('openSetup').onclick = openSetup;
$('titleInput').onchange = () => { play.title = $('titleInput').value.trim() || play.title; save(); };
$('rate').onchange = () => { play.rate = Number($('rate').value); save(); };
$('setup').onclose = () => { voice.stop(); if (play && tab === 'text') rerender(); else if (play) renderGoals(); };
$('closeSetup').onclick = () => $('setup').close();
$('export').onclick = exportPlay;
$('delete').onclick = async () => {
  if (!confirm(`Supprimer « ${play.title} », avec vos notes et modifications ?`)) return;
  await db.deletePlay(play.id);
  play = null;
  $('setup').close();
  showLibrary();
};
$('edType').onchange = syncEditor;
$('edCancel').onclick = () => $('editor').close();
$('edSave').onclick = saveEditor;
$('edDelete').onclick = () => {
  if (!confirm('Supprimer ce passage ?')) return;
  play.items = play.items.filter((i) => i.id !== editing);
  save(); $('editor').close(); rerender();
};
$('edAdd').onclick = () => {
  const index = play.items.findIndex((i) => i.id === editing);
  const item = { id: nextId(), type: 'line', who: play.items[index].who || play.myRole || speakers()[0], aside: '', text: 'Nouvelle réplique' };
  play.items.splice(index + 1, 0, item);
  save(); $('editor').close(); rerender(); openEditor(item);
};

// Mémorise l'endroit où l'on s'est arrêté.
let scrollTimer;
const progress = () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  $('progress').style.width = `${max > 0 ? Math.min(100, (scrollY / max) * 100) : 0}%`;
};
addEventListener('scroll', () => {
  progress();
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => {
    if (!play || $('reader').hidden || tab !== 'text') return;
    const top = topItem();
    if (top) { play.position = Number(top.dataset.id); save(); }
  }, 600);
}, { passive: true });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn);
applySize();
showLibrary();
$('notLoaded').remove(); // le script tourne : l'avertissement est inutile
