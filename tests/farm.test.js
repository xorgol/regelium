import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, spotNear, addBld, setOrder, place, findRes } from '../src/sim.js';

function farmGame(seed, farms) {
  const G = newGame({ civ: 'alder', foes: 1, diff: 'squire', map: 'heath', seed });
  G.P[1].ai = null; G.exp.fill(1); // nobody attacks: any idling is the farmers' own doing
  const s = G.P[0].start, S = G.units.filter(u => !u.o && u.t === 'settler').slice(0, farms);
  for (const u of S) { const f = spotNear(G, 'farm', s.x, s.y, 0, 14, 0, 0); setOrder(u, { k: 'farm', id: addBld(G, 0, 'farm', f[0], f[1], true).id }); }
  return { G, S };
}
test('farmers keep farming for ten minutes', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { G, S } = farmGame(seed, 8), before = G.P[0].res.food, quits = [];
    for (let i = 0; i < 6000; i++) { step(G); G.ev.length = 0; for (const u of S) if (!u.order && !quits.some(q => q[0] === u.id)) quits.push([u.id, Math.round(i / 10)]); }
    assert.deepEqual(quits, [], `seed ${seed}: [farmer, second they quit]`);
    assert.ok(G.P[0].res.food - before > 1100, `seed ${seed}: only ${Math.round(G.P[0].res.food - before)} food`);
  }
});
test('a settler who builds a farm goes on to work it', () => {
  const G = newGame({ civ: 'alder', foes: 1, diff: 'squire', map: 'heath', seed: 3 }); G.P[1].ai = null; G.exp.fill(1);
  const s = G.P[0].start, u = G.units.find(z => !z.o && z.t === 'settler'), f = spotNear(G, 'farm', s.x, s.y, 0, 14, 0, 0);
  const b = place(G, 0, 'farm', f[0], f[1], [u.id]); for (let i = 0; i < 3000; i++) step(G);
  assert.equal(u.order?.k, 'farm'); assert.equal(u.order.id, b.id);
});
test('loggers and miners keep working while there is something to gather', () => {
  for (const seed of [1, 2, 3, 4]) {
    const G = newGame({ civ: 'alder', foes: 1, diff: 'squire', map: 'heath', seed }); G.P[1].ai = null; G.exp.fill(1);
    const s = G.P[0].start, S = G.units.filter(u => !u.o && u.t === 'settler'), quits = [];
    S.forEach((u, i) => { const r = ['wood', 'gold', 'stone'][i % 3]; setOrder(u, { k: 'gather', r, tile: findRes(G, u, r, s.x, s.y, 20) }); });
    for (let i = 0; i < 3000; i++) { step(G); G.ev.length = 0; for (const u of S) if (!u.order) quits.push([u.id, i / 10]); }
    assert.deepEqual(quits.slice(0, 3), [], `seed ${seed}`);
  }
});
