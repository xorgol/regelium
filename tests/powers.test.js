import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, findRes } from '../src/sim.js';
import { CIVS, UNITS, COLORS } from '../src/data.js';
import { VIEWS } from '../src/geo.js';
const C = Object.keys(CIVS), mk = (civs, map, seed) => newGame({ humans: civs.map(civ => ({ civ })), foes: 0, diff: 'knight', map, seed });
test('every power has its own colour, elite troop and seat', () => {
  assert.equal(C.length, 8); assert.equal(new Set(C.map(c => CIVS[c].col)).size, 8); for (const c of C) { assert.ok(COLORS[CIVS[c].col]); assert.equal(UNITS[CIVS[c].uu].civ, c); assert.ok(VIEWS.province.seats[c], c); }
});
test('any powers can meet on the province map, with room, goods and a way to each other', () => {
  for (let a = 0; a < 8; a++) for (const d of [1, 3]) {
    const civs = [0, 1, 2, 3].map(i => C[(a + i * d) % 8]), G = mk(civs, 'province', a + 1), q = G.P[0].start; assert.ok(G.P.filter(p => p.calm).length >= 2, civs + ' villages');
    for (const p of G.P) { const s = p.start; for (const o of G.P) if (o.i > p.i) assert.ok(Math.hypot(o.start.x - s.x, o.start.y - s.y) >= 18, `${p.name} ${o.name}`); if (!p.calm) for (const r of ['wood', 'food', 'gold', 'stone']) assert.ok(findRes({ ...G, exps: {} }, { x: s.x, y: s.y, o: p.i }, r, s.x, s.y, 15) >= 0, `${civs} ${p.name} ${r}`); if (p.i) assert.ok(G.pather.find(s.x + 2.5, s.y + 2.5, { x0: q.x - 2, y0: q.y - 2, x1: q.x + 2, y1: q.y + 2 }, 1.5, G.pass[p.i], 1e5).full, `${civs}: ${p.name} cut off`); }
  }
});
test('the new strengths work', () => {
  const G = mk(['correggio', 'sanvitale', 'terzi', 'malaspina'], 'heath', 2), [c, s, t, m] = G.P.map(p => p.st), gold = G.P[0].res.gold, other = G.P[1].res.gold; assert.equal(s.keep.rng, c.keep.rng + 1); assert.ok(s.tower.hp > c.tower.hp); assert.ok(t.spearman.time < c.spearman.time); assert.equal(t.settler.time, c.settler.time); assert.ok(m.settler.spd > c.settler.spd); assert.ok(G.P[3].gr.stone > G.P[3].gr.gold);
  for (let i = 0; i < 301; i++) { step(G); G.ev.length = 0; } assert.equal(G.P[0].res.gold, gold + 12); assert.equal(G.P[1].res.gold, other);
});
