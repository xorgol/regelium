import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step } from '../src/sim.js';

test('computer realms fight to a finish (tyrant)', () => {
  const G = newGame({ civ: 'alder', foes: 1, diff: 'tyrant', map: 'heath', seed: 11, spectate: true });
  while (G.tick < 600 * 70 && !G.over) { step(G); G.ev.length = 0; }
  assert.ok(G.over, 'no winner after 70 minutes');
  assert.ok(G.P.some(p => p.age === 2), 'nobody reached the last age');
});
