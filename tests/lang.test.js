import test from 'node:test';
import assert from 'node:assert/strict';
import { DICTS, setLang, tr, guessLang } from '../src/i18n.js';
import { UNITS } from '../src/data.js';
import { newGame, step, checksum } from '../src/sim.js';
import { keys } from '../scripts/keys.mjs';
const holes = s => (s.match(/\{\w+\}/g) || []).sort().join();
for (const [l, d] of Object.entries(DICTS)) test(`${l}: every line translated, none stale, placeholders kept`, () => {
  const all = keys(); assert.ok(all.length > 300); assert.deepEqual(all.filter(k => !d[k]), []); assert.deepEqual(Object.keys(d).filter(k => !all.includes(k)), []);
  for (const k of all) { assert.equal(holes(d[k]), holes(k), k); assert.ok(!/[<>]/.test(d[k]), k); if (!k.startsWith('In Safari') && !k.startsWith('Open your')) assert.ok(!d[k].includes('"'), k); }
});
test('switching language and back restores English, and never changes the match', () => {
  const run = () => { const G = newGame({ civ: 'parma', foes: 1, diff: 'knight', map: 'heath', seed: 6 }); for (let i = 0; i < 600; i++) step(G); return checksum(G); }, en = run();
  setLang('it'); assert.equal(UNITS.settler.name, 'Colono'); assert.equal(tr('Ready in {n}s', { n: 4 }), 'Pronto tra 4s'); assert.equal(run(), en); setLang('pr'); assert.equal(run(), en); setLang('en'); assert.equal(UNITS.settler.name, 'Settler');
  assert.equal(guessLang(['it-IT', 'en']), 'it'); assert.equal(guessLang(['fr', 'de']), 'en'); assert.equal(guessLang(undefined), 'en');
});
