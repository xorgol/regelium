import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, save, load, checksum, kill, sovereignOf, hostile, spawn } from '../src/sim.js';
import { SCENS, isMil } from '../src/data.js';
import { castles, warHud } from '../src/wars.js';
const WARS = Object.keys(SCENS).filter(k => SCENS[k].war), mk = (scen, o = {}) => newGame({ scen, diff: 'knight', seed: 3, ...o }), run = (G, k) => { for (let i = 0; i < k && !G.over; i++) { step(G); G.ev.length = 0; } };
const quiet = G => { for (const p of G.P) p.ai = null; for (const u of G.units.slice()) if (u.o > 0 && isMil(u.t) && !G.P[u.o].calm) { G.units.splice(G.units.indexOf(u), 1); G.byId.delete(u.id); } };
test('later battles: every seat can be reached, and a reloaded match stays identical', () => {
  assert.equal(WARS.length, 3);
  for (const k of WARS) for (const seed of [1, 2, 3]) {
    const G = mk(k, { seed }), u = G.units[0]; for (const p of G.P) { const s = p.start; assert.ok(s.x > 8 && s.y > 8 && s.x < G.n - 8 && s.y < G.n - 8, `${k} ${p.name} on the map`); assert.ok(G.pather.find(u.x, u.y, { x0: s.x - 3, y0: s.y - 3, x1: s.x + 3, y1: s.y + 3 }, 1.5, G.pass[0], 1e6).full, `${k} ${seed} ${p.name}`); if (p.calm) assert.ok((p.ids?.length || G.blds.filter(b => b.o === p.i).length) >= 6, `${p.name} built`); }
    if (seed > 1) continue; const L = load(save(G)); for (let i = 0; i < 1000; i++) { step(G); step(L); } assert.equal(checksum(G), checksum(L)); assert.equal(G.over, null); assert.ok(warHud(G, s => s).length);
  }
});
test('Fornovo: the column marches off if nobody stops it, and its wagons or its king decide the day', () => {
  const G = mk('fornovo'); G.P[0].ai = null; run(G, 9000); assert.equal(G.over?.why, 'few'); assert.equal(G.over.won, false); assert.ok(G.storm); assert.ok(!G.units.some(u => u.o === 1 && u.t === 'slinger'));
  const H = mk('fornovo'), gold = H.P[0].res.gold; for (const [id] of H.goal.wag.slice(0, 4)) kill(H, H.byId.get(id), 0); run(H, 20); assert.equal(H.goal.got, 4); assert.equal(H.over, null); assert.ok(H.P[0].res.gold >= gold + 300); kill(H, H.byId.get(H.goal.wag[0][0]), 0); run(H, 20); assert.equal(H.over?.why, 'held'); assert.ok(H.over.won);
  const K = mk('fornovo'); kill(K, sovereignOf(K, 1), 0); assert.ok(K.over.won); const M = mk('fornovo'); kill(M, sovereignOf(M, 0), 1); assert.equal(M.over.won, false);
});
test('Rossi War: four castles at the peace win, three lose, and razing Milan in Parma wins at once', () => {
  for (const [n, why] of [[3, 'few'], [4, 'held']]) { const G = mk('rossi'); quiet(G); assert.equal(castles(G, 0), 3); assert.equal(castles(G, 1), 3); if (n > 3) G.P.find(p => p.liege === 1).liege = 0; G.goal.hunt = 2; G.tick = G.goal.end - 5; run(G, 12); assert.equal(G.over?.why, why); assert.equal(G.over.won, n > 3); }
  const G = mk('rossi'); quiet(G); for (const i of G.goal.ids.slice()) kill(G, G.byId.get(i), 0); run(G, 12); assert.equal(G.over?.why, 'all'); assert.ok(G.over.won);
});
test('Terzi: the rivals are allies, and Este comes only if they still stand', () => {
  const G = mk('terzi'); assert.equal(hostile(G, 1, 2), false); assert.equal(hostile(G, 3, 1), false); assert.ok(hostile(G, 0, 1) && hostile(G, 0, 3)); quiet(G); assert.ok(G.P[3].alive);
  const H = mk('terzi'); quiet(H); for (const i of H.goal.ids.slice()) kill(H, H.byId.get(i), 0); run(H, 12); assert.equal(H.over?.why, 'razed');
  G.tick = G.goal.end - 5; run(G, 12); assert.equal(G.goal.hunt, 1); assert.ok(G.units.filter(u => u.o === 3).length > 30); const L = load(save(G)); run(G, 100); run(L, 100); assert.equal(checksum(G), checksum(L)); kill(G, sovereignOf(G, 3), 0); run(G, 12); assert.equal(G.over?.why, 'held'); assert.ok(G.over.won);
});
