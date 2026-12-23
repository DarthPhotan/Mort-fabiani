// Lecture d'un PDF de théâtre et découpage en actes, scènes, répliques et didascalies.
// Aucune dépendance au navigateur : ce fichier est aussi testé avec Node.

const UP = 'A-ZÀ-ÖØ-ÞŒ';
const WORD = `[${UP}](?:['’]?[${UP}])*['’]?`;
const NAME = `(?:(?:M\\.|Mme|MME|Mlle|MLLE) )?${WORD}(?:[ \\-]${WORD})*`;
const DASH_LINE = new RegExp(`^(${NAME})(?:\\s*,\\s*(.*?)|\\s*\\(([^)]*)\\))?\\s*\\.?\\s*[—–]\\s*(.*)$`);
const COLON_LINE = new RegExp(`^(${NAME})(?:\\s*,\\s*([^:]*?)|\\s*\\(([^)]*)\\))?\\s*:\\s*(.*)$`);
const ALONE_LINE = new RegExp(`^(${NAME})(?:\\s*,\\s*([^.]*?)|\\s*\\(([^)]*)\\))?\\s*\\.?$`);
const ACT = /^(ACTE|JOURNÉE|TABLEAU|PARTIE|PROLOGUE|ÉPILOGUE|Acte|Journée|Tableau|Prologue|Épilogue)(\s|$)/;
const SCENE = /^(SCÈNE|SCENE|Scène|Scene)(\s|$)/;

export async function extractLines(doc) {
  const lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const { items } = await page.getTextContent();
    let cur = null;
    const flush = () => {
      if (cur && cur.text.trim()) {
        const font = Object.entries(cur.fonts).sort((a, b) => b[1] - a[1])[0]?.[0];
        lines.push({ page: p, y: cur.y, size: cur.size, font, text: cur.text.replace(/\s+/g, ' ').trim() });
      }
      cur = null;
    };
    for (const it of items) {
      if (!('str' in it)) continue;
      const x = it.transform[4], y = it.transform[5];
      if (!cur || Math.abs(y - cur.y) > 2) { flush(); cur = { y, text: '', fonts: {}, size: 0, end: x }; }
      if (it.str.trim() && cur.text && x - cur.end > 1.5 && !/\s$/.test(cur.text)) cur.text += ' ';
      cur.text += it.str;
      cur.end = x + it.width;
      if (it.str.trim()) {
        cur.fonts[it.fontName] = (cur.fonts[it.fontName] || 0) + it.str.length;
        cur.size = Math.max(cur.size, Math.hypot(it.transform[0], it.transform[1]));
      }
    }
    flush();
  }
  return lines;
}

const join = (a, b) => (!a ? b : a.endsWith('-') ? a + b : a + ' ' + b);
const unbalanced = (s) => (s.match(/\(/g) || []).length > (s.match(/\)/g) || []).length;

export function parsePlay(lines) {
  lines = lines.filter((l) => !/^[-–—\s]*\d{1,4}[-–—\s]*$/.test(l.text)); // numéros de page
  const chars = {};
  for (const l of lines) chars[l.font] = (chars[l.font] || 0) + l.text.length;
  const bodyFont = Object.entries(chars).sort((a, b) => b[1] - a[1])[0]?.[0];

  // Interligne habituel, pour repérer les nouveaux paragraphes.
  const gaps = [];
  for (let i = 1; i < lines.length; i++) {
    const g = lines[i - 1].y - lines[i].y;
    if (lines[i - 1].page === lines[i].page && g > 0) gaps.push(g);
  }
  gaps.sort((a, b) => a - b);
  const lead = gaps[Math.floor(gaps.length / 2)] || 14;

  // Style des répliques : « NOM. — texte », « NOM : texte » ou nom seul sur sa ligne.
  const count = (re) => lines.filter((l) => re.test(l.text) && !ACT.test(l.text) && !SCENE.test(l.text)).length;
  const scores = [[DASH_LINE, count(DASH_LINE)], [COLON_LINE, count(COLON_LINE)], [ALONE_LINE, count(ALONE_LINE)]];
  let speakerRe = scores[0][0];
  if (scores[0][1] < 5) speakerRe = scores.sort((a, b) => b[1] - a[1])[0][0];
  const alone = speakerRe === ALONE_LINE;

  const items = [], preamble = [];
  let started = false, who = null, last = null, prev = null;
  const push = (item) => { items.push(item); last = item; return item; };

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    let text = l.text;
    const newPara = prev && prev.page === l.page && prev.y - l.y > lead * 1.45;
    prev = l;

    if (ACT.test(text) || SCENE.test(text)) {
      started = true; who = null;
      push({ type: SCENE.test(text) ? 'scene' : 'act', text });
      continue;
    }
    // Didascalie de réplique coupée en fin de ligne, avant le tiret.
    if (!alone && !speakerRe.test(text) && new RegExp(`^${NAME},`).test(text) && !/[.!?]$/.test(text) && lines[i + 1]) {
      const both = join(text, lines[i + 1].text);
      if (speakerRe.test(both)) { text = both; i++; prev = lines[i]; }
    }
    const m = text.match(speakerRe);
    if (m && !(alone && !started && !lines[i + 1])) {
      started = true;
      who = m[1].trim();
      const aside = (m[2] || m[3] || '').trim();
      const said = (alone ? '' : m[4] || '').trim();
      push({ type: 'line', who, aside, text: said });
      continue;
    }
    if (!started) { preamble.push(l); continue; }

    // « (Il ouvre son manteau.) — Des clefs… » : la réplique continue après la parenthèse.
    const speechAfterAside = /^\([^)]*\)\s*\S/.test(text);
    if (last?.type === 'line' && (speechAfterAside || unbalanced(last.text) || (alone && !last.text))) {
      last.text = join(last.text, text);
    } else if (l.font !== bodyFont) {
      if (last?.type === 'dir' && !newPara) last.text = join(last.text, text);
      else push({ type: 'dir', text });
    } else if (last?.type === 'line') {
      last.text = join(last.text, text);
    } else if (who && last?.type === 'dir' && !/^[^a-zà-ÿ]+\.?$/.test(text)) {
      push({ type: 'line', who, aside: '', text }); // le même personnage reprend après une didascalie
    } else {
      push({ type: 'dir', text });
    }
  }

  items.forEach((it, i) => { it.id = i + 1; });
  const title = guessTitle(lines);
  return { title, items, roles: guessRoles(preamble, items) };
}

function guessTitle(lines) {
  const first = lines.filter((l) => l.page === 1).slice(0, 8);
  if (!first.length) return '';
  const max = Math.max(...first.map((l) => l.size));
  const best = first.find((l) => l.size === max);
  if (ACT.test(best.text) || SCENE.test(best.text) || DASH_LINE.test(best.text) || best.text.length > 80) return '';
  return best.text;
}

// Regroupe les rôles qu'un même comédien joue, d'après la distribution (« comédien jouant… »).
function guessRoles(preamble, items) {
  const names = [...new Set(items.filter((i) => i.type === 'line').map((i) => i.who))];
  const entries = [];
  for (const l of preamble) {
    if (/^[•▪·*-]/.test(l.text)) entries.push(l.text.replace(/^[•▪·*-]\s*/, ''));
    else if (entries.length) entries[entries.length - 1] += ' ' + l.text;
  }
  const key = (n) => n.toLowerCase().replace(/^(le |la |les |l['’])/, '');
  const listed = (n) => entries.some((e) => e.toLowerCase().startsWith(key(n)));
  const roles = {};
  for (const e of entries.filter((x) => /jouant/i.test(x))) {
    const main = names.find((n) => e.toLowerCase().startsWith(key(n)));
    if (!main) continue;
    for (const n of names) {
      if (n !== main && !listed(n) && e.toLowerCase().includes(key(n))) roles[n] = main;
    }
  }
  return roles; // { 'LE CHANCELIER': 'MELCHIOR' }
}
