// Indices, objectifs et sauvegarde :  node tests/test-study.mjs
import assert from 'node:assert';
import { firstWord, initials, fold, goalStats, isPlayFile, weekStart } from '../docs/js/study.js';

assert.equal(firstWord('(bas) Bonjour, mon ami !'), 'Bonjour…');
assert.equal(initials('Bonjour (il salue) mon ami'), 'B… m… a…');
assert.equal(fold('L’Été'), "l'ete");

const now = new Date(2026, 11, 23, 12).getTime(); // un mercredi
assert.equal(new Date(weekStart(now)).getDate(), 21);
const s = goalStats([{ status: 'known', knownAt: now }, { status: 'known', knownAt: 0 }, { status: 'review' }, {}], '2027-01-06', now);
assert.deepEqual(s, { total: 4, known: 2, review: 1, thisWeek: 1, days: 14, suggested: 1 });

assert.ok(isPlayFile({ title: 'x', items: [{ id: 1, type: 'dir', text: 'Il sort.' }] }));
assert.ok(!isPlayFile({ title: 'x', items: [{ id: 'a' }] }));
console.log('OK');
