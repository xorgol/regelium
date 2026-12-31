import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, calcStats } from '../src/sim.js';
import { initAI } from '../src/ai.js';

// Two squires can hold each other off for hours, so check the ladder instead.
test('a knight-level realm defeats a squire-level one', () => {
  const G = newGame({ civ: 'rossi', foes: 1, diff: 'knight', map: 'heath', seed: 5, spectate: true });
  G.P[0].ai.diff = 'squire'; initAI(G, G.P[0]); calcStats(G, G.P[0]);
  while (G.tick < 600 * 70 && !G.over) { step(G); G.ev.length = 0; }
  assert.equal(G.over?.winner, 1);
});
