// Fonctions sans interface (testées avec Node) : indices, objectifs, sauvegarde.

export const HIGHLIGHTS = { y: 'jaune', g: 'vert', b: 'bleu', p: 'rose' };
export const TYPES = ['line', 'dir', 'scene', 'act'];

const spoken = (text) => text.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
export const firstWord = (text) => `${spoken(text).split(' ')[0].replace(/[.,;:!?…]+$/, '')}…`;
export const initials = (text) => spoken(text).replace(/(\p{L})\p{L}+/gu, '$1…');

// Pour la recherche : sans majuscules ni accents, apostrophes unifiées.
export const fold = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/’/g, "'").toLowerCase();

export function weekStart(now) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // lundi
  return d.getTime();
}

export function goalStats(lines, date, now) {
  const known = lines.filter((l) => l.status === 'known').length;
  const thisWeek = lines.filter((l) => l.status === 'known' && l.knownAt >= weekStart(now)).length;
  let days = null;
  if (date) {
    const [y, m, d] = date.split('-').map(Number);
    days = Math.round((new Date(y, m - 1, d) - new Date(now).setHours(0, 0, 0, 0)) / 86400000);
  }
  const left = lines.length - known;
  const suggested = days > 0 && left > 0 ? Math.ceil(left / Math.max(1, days / 7)) : null;
  return { total: lines.length, known, review: lines.filter((l) => l.status === 'review').length, thisWeek, days, suggested };
}

export function isPlayFile(data) {
  return !!data && typeof data.title === 'string' && Array.isArray(data.items) &&
    data.items.every((i) => i && Number.isInteger(i.id) && TYPES.includes(i.type) && typeof i.text === 'string' &&
      (i.type !== 'line' || typeof i.who === 'string'));
}
