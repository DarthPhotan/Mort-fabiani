// Lecture à voix haute avec les voix installées sur l'appareil.
const synth = window.speechSynthesis;
let token = 0;
let current = null; // évite que le navigateur libère l'objet avant la fin
synth?.getVoices(); // déclenche le chargement de la liste

export const available = () => !!synth;

// Voix robotiques ou fantaisistes d'Apple, gardées seulement s'il n'y a rien d'autre.
const POOR = /^(eddy|flo|grand-?ma|grand-?pa|grand-mère|grand-père|reed|rocko|sandy|shelley|jacques)\b|eloquence|compact/i;
const GOOD = /premium|enhanced|améliorée|qualité supérieure|natural|siri/i;
const score = (v) => (GOOD.test(v.name + v.voiceURI) ? 2 : POOR.test(v.name) ? 0 : 1);

// Voix listées par le système mais qui restent muettes.
const BROKEN = /^daniel\b/i;

// Uniquement des voix locales : certaines voix de navigateur envoient le texte à un serveur.
export function voices() {
  const all = synth?.getVoices() ?? [];
  return all.filter((v) => v.localService && /^fr/i.test(v.lang) && !BROKEN.test(v.name)).sort((a, b) => score(b) - score(a));
}

// « Voix Thomas » ; le pays n'est ajouté que pour distinguer deux voix de même nom.
export function label(voice, list) {
  const short = (v) => v.name.replace(/\s*\(.*$/, '');
  const twin = list.some((v) => v !== voice && short(v) === short(voice));
  const region = voice.lang.split(/[-_]/)[1];
  const country = { FR: 'France', CA: 'Canada', BE: 'Belgique', CH: 'Suisse' }[region] || region;
  return `Voix ${short(voice)}${twin && country ? ` (${country})` : ''}`;
}

// Amélie pour tout le monde ; à défaut (appareil sans cette voix), les meilleures voix en alternance.
export const DEFAULT = /^am[ée]lie\b/i;

function automatic(list, index) {
  const preferred = list.find((v) => DEFAULT.test(v.name));
  if (preferred) return preferred;
  const best = list.filter((v) => score(v) === Math.max(...list.map(score)));
  const usable = best.length >= 3 ? best : list.filter((v) => score(v) > 0);
  const pool = usable.length ? usable : list;
  return pool[index % pool.length];
}

// Ton suggéré par les indications de jeu : [vitesse, hauteur, volume].
const MOODS = [
  [/\bbas\b|voix basse|murmur|à part|tout bas/i, [0.92, 0.96, 0.55]],
  [/furie|furieu|colère|violem|crian|avec force|éclat|menaç|indign|emport/i, [1.14, 1.08, 1]],
  [/pleur|sanglot|larmes|trist|douleur|accabl|mouran|expiran|faibl|désesp|suppli/i, [0.84, 0.91, 0.85]],
  [/joie|rian|rire|gaie|vivement|transport|ravi|empress/i, [1.1, 1.12, 1]],
  [/froid|lentement|grave|solennel|sombre|calme/i, [0.88, 0.93, 0.9]],
];
const moodOf = (cue) => MOODS.find(([re]) => re.test(cue))?.[1];

// Découpe une réplique en phrases, chacune avec son intonation et sa pause.
export function phrases(text, aside = '') {
  const out = [];
  let mood = moodOf(aside) || [1, 1, 1];
  for (const part of text.split(/(\([^)]*\))/)) {
    if (part.startsWith('(')) { mood = moodOf(part) || mood; continue; }
    for (const sentence of part.match(/[^.!?…;:]+[.!?…;:]*\s*/g) || []) {
      let s = sentence.trim();
      if (!/[\p{L}\p{N}]/u.test(s)) continue;
      let [rate, pitch, volume] = mood;
      let pause = 220;
      if (/!$/.test(s)) { rate *= 1.06; pitch *= 1.08; }
      else if (/\?$/.test(s)) { pitch *= 1.05; }
      else if (/(…|\.\.\.)$/.test(s)) { rate *= 0.88; pitch *= 0.96; pause = 550; }
      else if (/[;:]$/.test(s)) pause = 120;
      while (s.length > 220) { // certains navigateurs coupent les longs textes
        const cut = s.lastIndexOf(' ', 220);
        const at = cut > 0 ? cut : 220;
        out.push({ text: s.slice(0, at), rate, pitch, volume, pause: 0 });
        s = s.slice(at);
      }
      out.push({ text: s, rate, pitch, volume, pause });
    }
  }
  return out;
}

export function stop() {
  token++;
  synth?.cancel();
}

// Lit une réplique puis appelle onEnd. `index` distingue la voix de chaque personnage.
export function speak(text, { index = 0, rate = 1, name = '', aside = '' }, onEnd, onError) {
  stop();
  const mine = token;
  const list = voices();
  if (synth.getVoices().length && !list.length) {
    onError('Aucune voix française installée sur cet appareil.');
    return;
  }
  const chosen = list.find((v) => v.name === name) || (list.length ? automatic(list, index) : null);
  // Légère différence de hauteur entre personnages ; trop forte, elle abîme la voix.
  const tint = [1, 0.93, 1.07, 0.97, 1.03][index % 5];
  const parts = phrases(text, aside);
  const next = (i) => {
    if (mine !== token) return;
    if (i >= parts.length) return onEnd();
    const p = parts[i];
    const u = new SpeechSynthesisUtterance(p.text);
    u.lang = 'fr-FR';
    if (chosen) u.voice = chosen;
    u.rate = Math.min(2, Math.max(0.5, rate * p.rate));
    u.pitch = Math.min(1.5, Math.max(0.6, tint * p.pitch));
    u.volume = p.volume;
    u.onend = () => setTimeout(() => next(i + 1), p.pause);
    u.onerror = (e) => {
      if (mine === token && !['interrupted', 'canceled'].includes(e.error)) onError('La lecture vocale a échoué.');
    };
    current = u;
    synth.speak(u);
  };
  next(0);
}
