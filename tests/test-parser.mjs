// Vérifie le découpage sur Marie Tudor :  node tests/test-parser.mjs
// Le PDF reste hors du dépôt ; ce fichier ne contient aucun extrait du texte.
import assert from 'node:assert';
import fs from 'node:fs';
import { getDocument, GlobalWorkerOptions } from '../docs/vendor/pdf.min.mjs';
import { extractLines, parsePlay } from '../docs/js/parser.js';

GlobalWorkerOptions.workerSrc = new URL('../docs/vendor/pdf.worker.min.mjs', import.meta.url).href;
const data = new Uint8Array(fs.readFileSync(new URL('../Marie_Tudor_8_personnages.pdf', import.meta.url)));
const doc = await getDocument({ data, isEvalSupported: false }).promise;
const play = parsePlay(await extractLines(doc));

const by = {};
let firstOfTurn = 0;
for (const i of play.items) if (i.type === 'line') { by[i.who] = (by[i.who] || 0) + 1; firstOfTurn++; }
console.log(play.title, play.roles, by, firstOfTurn);

assert.equal(play.title, 'MARIE TUDOR');
assert.equal(play.items.filter((i) => i.type === 'act').length, 3);
assert.equal(play.items.filter((i) => i.type === 'scene').length, 22);
assert.deepEqual(Object.keys(by).sort(), ['CHANDOS', 'FABIANI', 'GILBERT', 'JANE', 'JOSHUA', 'LA REINE', 'LE CHANCELIER', 'MELCHIOR', 'SIMON RENARD', 'VOIX']);
assert.deepEqual(play.roles, { 'LE CHANCELIER': 'MELCHIOR' });
assert.ok(play.items.every((i) => i.text.trim()), 'aucun élément vide');
assert.ok(!play.items.some((i) => i.type === 'line' && /[A-ZÀ-Þ]{3,}[^.!?]{0,60}\. —/.test(i.text)), 'aucune réplique collée à la précédente');
console.log('OK');
