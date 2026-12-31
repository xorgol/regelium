import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, save, load, checksum, updateVis } from '../src/sim.js';
import { Eyes } from '../src/eyes.js';
const mk = o => newGame({ civ: 'parma', foes: 2, map: 'province', diff: 'knight', seed: 5, ...o }), run = (G, n, f) => { for (let i = 0; i < n; i++) { step(G); f?.(); G.ev.length = 0; } };
test('looking through a power\'s eyes shows what its player would see', () => {
  const G = mk({}), e = new Eyes(G); run(G, 400, () => e.look(G)); updateVis(G); e.at = -99; e.look(G); assert.deepEqual(e.p[0].vis, G.viss[0]);
  let a = 0, both = 0; for (let i = 0; i < G.n * G.n; i++) if (G.exps[0][i]) { a++; both += e.p[0].exp[i]; } assert.ok(both > a * .97, `${both} of ${a}`);
  for (const b of G.blds) if (b.o !== 0) assert.equal(e.p[0].seen.has(b.id), !!b.seen, b.t); assert.ok(!e.p[G.P.findIndex(p => p.calm)], 'villages have no view');
});
test('watching through a power\'s eyes never changes the match, and is remembered', () => {
  const A = mk({ spectate: true }), B = mk({ spectate: true }), e = new Eyes(A); run(A, 600, () => e.look(A)); run(B, 600); assert.equal(checksum(A), checksum(B)); assert.deepEqual(A.exps, {});
  const n = q => q.exp.reduce((a, v) => a + v, 0), was = [0, 1, 2].map(i => n(e.p[i])); assert.ok(was.every(v => v > 100 && v < A.n * A.n * .8));
  const L = load(save(A)), notes = JSON.parse(JSON.stringify(e.keep())), f = new Eyes(L, notes); assert.deepEqual([0, 1, 2].map(i => n(f.p[i])), was); assert.deepEqual([...f.p[1].seen].sort(), [...e.p[1].seen].sort());
  const other = new Eyes(mk({ spectate: true, seed: 6 }), notes); assert.ok(n(other.p[0]) < was[0], 'notes from another match are ignored');
});
