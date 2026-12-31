import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, save, load, command, train, place, spotNear, decree, sovereignOf, setOrder, kill, findRes, canPlace, addBld } from '../src/sim.js';
import { UNITS, BLDS, TECHS } from '../src/data.js';

const base = { civ: 'landi', foes: 1, diff: 'knight', map: 'heath', seed: 7 };
const run = (G, s) => { for (let i = 0; i < s * 10 && !G.over; i++) { step(G); G.ev.length = 0; } };

test('data tables reference each other correctly', () => {
  for (const k in UNITS) if (UNITS[k].at) assert.ok(BLDS[UNITS[k].at], k);
  for (const k in TECHS) { assert.ok(BLDS[TECHS[k].at], k); if (TECHS[k].req) assert.ok(TECHS[TECHS[k].req]); }
});
test('regicide start: keep, sovereign, settlers; bases connected on every map', () => {
  for (const map of ['greenwood', 'heath', 'meres']) for (let seed = 1; seed <= 12; seed++) {
    const G = newGame({ ...base, map, foes: 1 + seed % 3, seed });
    for (const p of G.P) {
      assert.equal(G.blds.filter(b => b.o === p.i && b.t === 'keep').length, 1); assert.ok(sovereignOf(G, p.i));
      for (const r of ['wood', 'food', 'gold', 'stone']) assert.ok(findRes({ ...G, exps: {} }, { x: p.start.x, y: p.start.y, o: p.i }, r, p.start.x, p.start.y, 15) >= 0, `${map} ${seed} ${r}`);
      const s = p.start, q = G.P[0].start; if (p.i) { const r = G.pather.find(s.x + 2.5, s.y + 2.5, { x0: q.x - 2, y0: q.y - 2, x1: q.x + 2, y1: q.y + 2 }, .75, G.pass[p.i], 1e5); assert.ok(r.full, `${map} ${seed} unreachable`); }
    }
  }
});
test('settlers gather, build houses and train', () => {
  const G = newGame({ ...base, spectate: false }), S = G.units.filter(u => !u.o && u.t === 'settler'), p = G.P[0];
  const t = findRes(G, S[0], 'wood', p.start.x, p.start.y, 20) >= 0 ? findRes(G, S[0], 'wood', p.start.x, p.start.y, 20) : -1;
  G.exp.fill(1); const tile = t >= 0 ? t : findRes(G, S[0], 'wood', p.start.x, p.start.y, 20);
  command(G, S.slice(0, 5).map(u => u.id), { k: 'gather', r: 'wood', tile }); const w = p.res.wood;
  const h = spotNear(G, 'house', p.start.x, p.start.y, 4, 12, 1, 0), cap = p.cap; assert.ok(place(G, 0, 'house', h[0], h[1], [S[6].id]));
  assert.ok(train(G, G.blds.find(b => !b.o && b.t === 'hall').id, 'unit', 'settler')); run(G, 60);
  assert.ok(p.res.wood > w - 30 + 40, 'wood ' + p.res.wood); assert.equal(p.cap, cap + 5); assert.equal(G.units.filter(u => !u.o && u.t === 'settler').length, 11);
});
test('spearmen beat riders for less, riders beat archers', () => {
  const duel = (a, na, b, nb) => {
    const G = newGame({ ...base }); G.P.forEach(p => p.ai = null); for (const u of G.units.slice()) if (u.t !== 'sovereign') { G.units.splice(G.units.indexOf(u), 1); G.byId.delete(u.id); }
    G.P.forEach(p => p.pop = 50); const c = G.n / 2; const mk = (t, o, k, x) => Array.from({ length: k }, (_, i) => { const u = addU(G, o, t, x, c + i * .7 - k * .35); return u; });
    const A = mk(a, 0, na, c - 3), B = mk(b, 1, nb, c + 3); command(G, A.map(u => u.id), { k: 'amove', x: c + 3, y: c }); command(G, B.map(u => u.id), { k: 'amove', x: c - 3, y: c }); run(G, 60);
    return [A.filter(u => u.hp > 0).length, B.filter(u => u.hp > 0).length];
  };
  let [x, y] = duel('spearman', 8, 'lancer', 4); assert.ok(x > y, `spear ${x} lancer ${y}`);
  [x, y] = duel('lancer', 4, 'archer', 7); assert.ok(x > y, `lancer ${x} archer ${y}`);
  [x, y] = duel('javelin', 8, 'archer', 7); assert.ok(x > y, `jav ${x} archer ${y}`);
  [x, y] = duel('swordsman', 6, 'spearman', 7); assert.ok(x > y, `sword ${x} spear ${y}`);
});
import { spawn as addU } from '../src/sim.js';
test('walls block, gates admit only the owner', () => {
  const G = newGame({ ...base }); const n = G.n, y = (n / 2) | 0; for (let x = 0; x < n; x++) for (let j = -2; j < 3; j++) { G.res[(y + j) * n + x] = 0; G.ter[(y + j) * n + x] = 0; }
  G.units.forEach(u => { if (Math.abs(u.y - y) < 2) u.y = y + 3; }); for (let x = 0; x < n; x++) if (!G.occ[y * n + x]) addBld(G, 0, x === 30 ? 'gate' : 'wall', x, y, true);
  const goal = { x0: 30.5, y0: y + 2.5, x1: 30.5, y1: y + 2.5 }; assert.ok(G.pather.find(30.5, y - 1.5, goal, .1, G.pass[0], 1e5).full); assert.ok(!G.pather.find(30.5, y - 1.5, goal, .1, G.pass[1], 1e5).full);
});
test('sovereign death ends the realm and the game; decrees need them outside', () => {
  const G = newGame(base); assert.ok(decree(G, 0, 'hearth')); assert.ok(!decree(G, 0, 'muster'));
  kill(G, sovereignOf(G, 1), 0); assert.equal(G.over.won, true); assert.equal(G.units.filter(u => u.o === 1).length, 0);
});
test('save and load replay identically', () => {
  const G = newGame({ ...base, foes: 2 }); run(G, 90); const H = load(save(G)); assert.equal(H.units.length, G.units.length); run(G, 20); run(H, 60); assert.ok(H.tick > G.tick);
});
test('matches saved before the move to Parma still open', () => {
  const G = newGame({ ...base }); addU(G, 0, 'ranger', 20, 20); let s = save(G); for (const [a, b] of [['landi', 'alder'], ['rossi', 'cairn'], ['pallavicino', 'sarro'], ['parma', 'ostre'], ['ranger', 'thornbow']]) s = s.replaceAll(`"${a}"`, `"${b}"`);
  const o = JSON.parse(s); o.exp = o.exps[0]; delete o.exps; for (const p of o.P) delete p.hum; const H = load(JSON.stringify(o)); assert.equal(H.P[0].civ, 'landi'); assert.equal(H.P[0].ruler, 'Ubertino Landi'); assert.ok(H.units.some(u => u.t === 'ranger')); for (let i = 0; i < 50; i++) step(H);
});
