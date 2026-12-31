import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, save, load, checksum, apply, spawn, sovereignOf, updateVis } from '../src/sim.js';
import { addWild } from '../src/wild.js';
const run = (G, s) => { for (let i = 0; i < s * 10 && !G.over; i++) { step(G); G.ev.length = 0; } };
const calm = (map = 'heath', seed = 4) => { const G = newGame({ civ: 'landi', foes: 1, diff: 'squire', map, seed }); G.P[1].ai = null; for (const w of G.wild) G.byId.delete(w.id); G.wild = []; return G; };
const clear = (G, x, y, r = 6) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const t = ((y + j) | 0) * G.n + ((x + i) | 0); if (!G.occ[t]) { G.res[t] = 0; G.ter[t] = 0; } } };
test('animals live far from every town, on every map', () => {
  const seen = new Set(); for (const o of [{ map: 'greenwood' }, { map: 'heath' }, { map: 'meres' }, { map: 'province', foes: 3 }, { scen: 'borgo' }, { scen: 'siege' }]) for (let seed = 1; seed <= 6; seed++) {
    const G = newGame({ civ: 'landi', foes: 1, diff: 'squire', seed, ...o }); assert.ok(G.wild.length > 2, JSON.stringify(o) + seed + ' ' + G.wild.length); for (const w of G.wild) { seen.add(w.t); assert.ok(G.P.every(p => Math.hypot(p.start.x - w.x, p.start.y - w.y) > 18)); }
  } assert.equal(seen.size, 3);
});
test('settlers hunt deer and bring the food home', () => {
  const G = calm(), s = G.P[0].start, S = G.units.filter(u => !u.o && u.t === 'settler').slice(0, 3); clear(G, G.n / 2, G.n / 2); const w = addWild(G, 'deer', G.n / 2, G.n / 2); S.forEach((u, i) => { u.x = G.n / 2 - 5; u.y = G.n / 2 + i - 1; });
  const food = G.P[0].res.food; apply(G, 0, { t: 'attack', ids: S.map(u => u.id), id: w.id }); run(G, 40); assert.ok(!G.byId.has(w.id), 'caught'); assert.ok(S.some(u => u.order?.k === 'gather')); run(G, 90); assert.ok(G.P[0].res.food > food + 20, 'food ' + (G.P[0].res.food - food));
});
test('wolves bite settlers, never follow far, and soldiers deal with them', () => {
  const G = calm(), c = G.n / 2, u = G.units.find(v => !v.o && v.t === 'settler'); clear(G, c, c, 12); addWild(G, 'wolf', c, c); u.x = c + 3; u.y = c; const hp = u.hp; run(G, 12); assert.ok(u.hp < hp); u.x = c + 25; run(G, 15); assert.equal(G.wild[0].foe, 0);
  const m = [0, 1].map(i => spawn(G, 0, 'spearman', c - 3, c + i)); run(G, 40); assert.equal(G.wild.length, 0); assert.ok(m.every(v => v.hp > 0)); assert.equal(G.over, null);
});
test('a lord fights what comes close, without running after it', () => {
  const G = calm(), c = G.n / 2, s = sovereignOf(G, 0); clear(G, c, c, 12); s.x = c; s.y = c; s.order = null; const near = spawn(G, 1, 'settler', c + 2.5, c), far = spawn(G, 1, 'settler', c + 8, c); run(G, 20); assert.ok(!G.byId.has(near.id), 'fought'); assert.equal(far.hp, G.P[1].st.settler.hp); assert.ok(Math.hypot(s.x - c, s.y - c) < 6);
  s.order = null; s.x = c; s.y = c; const a = spawn(G, 1, 'spearman', c + 3, c + 1); a.order = { k: 'attack', id: s.id }; run(G, 6); assert.ok(a.hp < G.P[1].st.spearman.hp, 'hits back');
});
test('animals survive saving, and old saves still load', () => {
  const G = newGame({ civ: 'landi', foes: 1, diff: 'knight', map: 'province', seed: 3 }), L = load(save(G)); assert.equal(L.wild.length, G.wild.length); for (let i = 0; i < 400; i++) { step(G); step(L); } assert.equal(checksum(G), checksum(L));
  const o = JSON.parse(save(G)); delete o.wild; delete o.meat; delete o.ws; const O = load(JSON.stringify(o)); run(O, 5); assert.equal(O.wild.length, 0);
});
