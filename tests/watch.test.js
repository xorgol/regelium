import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, apply } from '../src/sim.js';
const play = (o, max) => { const G = newGame({ civ: 'parma', spectate: true, ...o }); assert.equal(G.human, -1); assert.ok(G.P.every(p => !p.hum && (p.ai || p.calm))); while (!G.over && G.tick < max) { step(G); G.ev.length = 0; } return G; };
test('a watched match comes to an end with one winner', () => { const G = play({ foes: 1, map: 'province', diff: 'knight', seed: 5 }, 42000); assert.ok(G.over); assert.ok(G.P[G.over.winner].alive); assert.equal(G.over.won, false); });
test('a watched battle is decided too, and a spectator cannot give orders', () => { const G = play({ foes: 1, map: 'heath', scen: 'borgo', diff: 'knight', seed: 1 }, 42000); assert.ok(G.over); assert.equal(apply(newGame({ civ: 'parma', foes: 1, map: 'heath', diff: 'squire', seed: 1, spectate: true }), -1, { t: 'stop', ids: [1] }), false); });
