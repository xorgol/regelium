import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, save, load, checksum, kill, sovereignOf, findRes, apply, addBld, setOrder, spawn, hurt, stat } from '../src/sim.js';
import { MAPS, isMil } from '../src/data.js';
import { PEAK, WATER } from '../src/map.js';
import { initAI } from '../src/ai.js';
import { razed } from '../src/scen.js';
import { inside, RING } from '../src/city.js';
const mk = (scen, o = {}) => newGame({ scen, civ: 'landi', foes: 3, map: 'heath', diff: 'knight', seed: 3, ...o });
test('province map: every seat has goods, room and a way to the others', () => {
  const C = ['parma', 'pallavicino', 'rossi', 'landi']; assert.deepEqual(Object.keys(MAPS).includes('siege'), false);
  for (let seed = 1; seed <= 12; seed++) {
    const G = newGame({ civ: C[seed % 4], foes: 1 + seed % 3, map: 'province', diff: 'knight', seed }), q = G.P[0].start; assert.ok(G.ter.includes(PEAK) && G.ter.includes(WATER));
    for (const p of G.P) { const s = p.start; for (const r of ['wood', 'food', 'gold', 'stone']) assert.ok(findRes({ ...G, exps: {} }, { x: s.x, y: s.y, o: p.i }, r, s.x, s.y, 15) >= 0, `${seed} ${p.civ} ${r}`); if (p.i) assert.ok(G.pather.find(s.x + 2.5, s.y + 2.5, { x0: q.x - 2, y0: q.y - 2, x1: q.x + 2, y1: q.y + 2 }, .75, G.pass[p.i], 1e5).full, `${seed} ${p.civ} cut off`); }
  }
});
test('battles: saved and reloaded matches stay identical', () => {
  for (const s of ['borgo', 'siege']) { const G = mk(s), L = load(save(G)); assert.equal(L.P[1].name, G.P[1].name); for (let i = 0; i < 250; i++) { step(G); step(L); } assert.equal(checksum(G), checksum(L)); assert.equal(G.over, null); }
});
test('Borgo: razing the town wins, the cathedral cannot be harmed, losing the podestà loses', () => {
  const G = mk('borgo'), d = G.blds.find(b => b.holy); assert.ok(d); assert.equal(apply(G, 0, { t: 'attack', id: d.id, ids: G.units.filter(u => !u.o).map(u => u.id) }), false);
  G.P[1].ai = null; for (const i of [...G.goal.ids]) kill(G, G.byId.get(i), 0); for (let i = 0; i < 10; i++) step(G); assert.equal(G.over?.why, 'razed'); assert.ok(G.over.won); assert.ok(G.byId.has(d.id));
  const H = mk('borgo'); kill(H, sovereignOf(H, 0), 1); assert.equal(H.over.won, false);
});
test('siege: Frederick rides out, holding out wins', () => {
  const G = mk('siege'); G.P[1].ai = null; const cav = () => G.units.filter(u => u.o === 1 && u.t === 'lancer').length; assert.ok(cav());
  for (const u of G.units.slice()) if (u.o === 1 && u.t !== 'lancer') { G.units.splice(G.units.indexOf(u), 1); G.byId.delete(u.id); }
  G.tick = G.goal.end * .7 - 5; G.P[1].ai = { diff: 'squire', next: 1e9, wave: 99, every: 9, mode: 'grow', n: 0, troop: [] }; for (let i = 0; i < 12; i++) step(G); assert.equal(G.goal.hunt, 1); assert.equal(cav(), 0);
  G.tick = G.goal.end - 5; for (let i = 0; i < 12; i++) step(G); assert.equal(G.over?.why, 'held');
});
test('a building site sealed off by trees does not trap settlers in an endless search', () => {
  const G = newGame({ civ: 'parma', foes: 1, map: 'heath', diff: 'knight', seed: 2, spectate: true }), n = G.n, p = G.P[0], u = G.units.find(v => v.o === 0 && v.t === 'settler'); let at = null;
  for (let y = 4; y < n - 8 && !at; y++) for (let x = 4; x < n - 8; x++) if (Math.hypot(x - p.start.x, y - p.start.y) > 14 && Math.hypot(x - G.P[1].start.x, y - G.P[1].start.y) > 14) { at = [x, y]; break; }
  for (let j = -2; j < 5; j++) for (let i = -2; i < 5; i++) { const t = (at[1] + j) * n + at[0] + i, edge = i === -2 || j === -2 || i === 4 || j === 4; G.res[t] = edge ? 1 : 0; G.amt[t] = edge ? 999 : 0; G.ter[t] = 0; }
  const b = addBld(G, 0, 'house', at[0], at[1], false); setOrder(u, { k: 'build', id: b.id }); let miss = 0; const find = G.pather.find.bind(G.pather); G.pather.find = (...a) => { const r = find(...a); if (!r.full) miss++; return r; };
  for (let i = 0; i < 900; i++) { step(G); G.ev.length = 0; } assert.ok(!G.byId.has(b.id), 'given up'); assert.ok(miss < 40, 'failed searches: ' + miss);
});
test('Borgo: Parma is a working city, and the villages keep the peace until attacked', () => {
  const G = mk('borgo'); G.P[1].ai = null; const mine = G.blds.filter(b => !b.o && !['wall', 'gate', 'tower'].includes(b.t)); assert.equal(G.P.length, 6); assert.ok(mine.length >= 30, 'city ' + mine.length); assert.ok(mine.filter(b => b.t === 'farm').length >= 5);
  const home = i => G.blds.filter(b => b.o === i && b.t !== 'farm').length, free = [2, 5], was = free.map(home); assert.ok(was.every(n => n >= 5), was.join()); assert.equal(G.P[3].liege, 1); assert.equal(G.P[4].liege, 1);
  const v = G.blds.find(b => b.o === 5 && b.t === 'house'), men = [0, 1, 2, 3, 4, 5].map(i => spawn(G, 0, 'swordsman', v.x + 3 + i * .5, v.y + 3)); for (let i = 0; i < 300; i++) { step(G); G.ev.length = 0; }
  assert.deepEqual(free.map(home), was); assert.ok(men.every(m => m.hp === G.P[0].st.swordsman.hp)); assert.ok(!G.P[5].mad); assert.ok(G.P[5].gathered > 0, 'fields are worked');
  apply(G, 0, { t: 'attack', ids: men.map(m => m.id), id: v.id }); for (let i = 0; i < 200; i++) { step(G); G.ev.length = 0; } assert.ok(G.P[5].mad[0]); assert.ok(!G.P[2].mad); assert.ok(men.some(m => m.hp < G.P[0].st.swordsman.hp), 'they fight back');
});
const guards = (G, i) => G.units.filter(u => u.o === i && isMil(u.t)), run = (G, k) => { for (let i = 0; i < k; i++) { step(G); G.ev.length = 0; } };
test('a village joins whoever beats its guards, pays them, and can be taken back', () => {
  for (const o of [{ scen: 'borgo' }, { map: 'province', foes: 1 }]) {
    const G = newGame({ civ: 'parma', foes: 1, map: 'heath', diff: 'knight', seed: 4, ...o }), v = G.P.find(p => p.calm); G.P[1].ai = null; assert.ok(guards(G, v.i).length); const folk = G.units.filter(u => u.o === v.i && u.t === 'settler').length;
    const men = Array.from({ length: 14 }, (_, i) => spawn(G, 0, 'swordsman', v.start.x + 7 + i % 4, v.start.y + 5 + (i >> 2))); assert.ok(!v.mad); apply(G, 0, { t: 'attack', ids: men.map(m => m.id), id: guards(G, v.i)[0].id });
    run(G, 20); assert.equal(v.liege, undefined, 'not before the guards fall'); for (const g of guards(G, v.i)) hurt(G, { o: 0, atk: 999, type: 'm', id: men[0].id }, g); run(G, 10);
    assert.equal(v.liege, 0); assert.ok(!G.units.some(u => u.o === v.i) && !G.blds.some(b => b.o === v.i)); assert.equal(v.folk.filter(i => G.byId.get(i)?.o === 0).length, folk); assert.ok(!G.over);
    const L = load(save(G)); run(G, 100); run(L, 100); assert.equal(checksum(G), checksum(L)); const paid = v.paid; run(G, 310); assert.ok(v.paid > paid, 'tribute');
    for (const u of G.units.slice()) if (u.o === 0 && isMil(u.t)) kill(G, u); for (let i = 0; i < 4; i++) spawn(G, 1, 'swordsman', v.start.x + 5 + i, v.start.y + 5).stance = 1; run(G, 100); assert.equal(v.liege, 1, 'taken over');
    if (!o.scen) { kill(G, sovereignOf(G, 1), 0); assert.equal(v.liege, undefined); assert.ok(G.blds.some(b => b.o === v.i), 'free again'); assert.ok(G.over.won, 'villages do not keep a match going'); }
  }
});
test('computer players take villages too', () => {
  const G = newGame({ civ: 'parma', foes: 3, map: 'province', diff: 'knight', seed: 2, spectate: true }); while (G.tick < 9000 && !G.P.some(p => p.liege !== undefined)) run(G, 50); assert.ok(G.P.some(p => p.liege !== undefined));
});
test('Borgo: sworn villages send men to whoever holds them', () => {
  const G = mk('borgo'), v = G.P[4], n = G.goal.n; G.P[1].ai = null; assert.ok(!v.ids.some(i => G.goal.ids.includes(i)), 'a village is not part of the town'); run(G, 920); assert.ok(v.men.length >= 2 && v.men.every(i => G.byId.get(i).o === 1));
  for (const u of G.units.slice()) if (u.o === 1 && isMil(u.t) && Math.hypot(u.x - v.start.x, u.y - v.start.y) < 14) kill(G, u); for (let i = 0; i < 6; i++) spawn(G, 0, 'swordsman', v.start.x + 5 + i % 3, v.start.y + 5 + (i >> 1)).stance = 1; run(G, 100); assert.equal(v.liege, 0); assert.equal(G.goal.n, n); assert.equal(razed(G), 0);
  run(G, 920); assert.ok(v.men.some(i => G.byId.get(i)?.o === 0)); for (let i = 0; i < 6; i++) run(G, 900); assert.ok(v.men.length <= 7, 'levy ' + v.men.length);
});
test('siege: Parma stands whole, every gate and bridge can be crossed, and nobody else gets in', () => {
  for (const seed of [1, 2, 3, 4]) {
    const G = mk('siege', { seed }), n = G.n, s = G.P[0].start, has = t => G.blds.filter(b => !b.o && b.t === t).length; for (const t of ['duomo', 'battistero', 'vescovado', 'palazzo', 'arena']) assert.equal(has(t), 1, t); assert.ok(has('house') >= 35);
    const from = G.units.find(u => !u.o && u.t === 'settler'), go = (x, y, who = 0) => G.pather.find(from.x, from.y, { x0: x - 1, y0: y - 1, x1: x + 1, y1: y + 1 }, .75, G.pass[who], 1e6).full;
    for (const [x, y] of [[80, 23], [57, 51], [100, 47], [80, 102], [80, 70], [94, 64]]) assert.ok(go(x, y), `${seed}: ${x},${y}`); for (const p of G.P) assert.ok(go(p.start.x + 2, p.start.y + 3), p.name);
    assert.ok(!go(80, 110, 1), 'the palisade has no gap'); assert.ok(!G.wild.some(w => inside(w.x, w.y))); assert.ok(inside(s.x, s.y) && RING.length > 4);
  }
});
test('siege: boats need Cornocchio, and the townspeople join when Frederick hunts', () => {
  const G = mk('siege'), v = G.P[2]; G.P[1].ai = null; assert.equal(v.liege, 0); assert.equal(G.P[4].liege, 1); const at = () => { let k; G.tick = (Math.floor(G.tick / 2400) + 1) * 2400 - 3; for (let i = 0; i < 8; i++) { step(G); for (const e of G.ev) if (e.k === 'boats' || e.k === 'noboats') k = e.k; G.ev.length = 0; } return k; };
  assert.equal(at(), 'boats'); v.liege = 1; assert.equal(at(), 'noboats'); v.liege = 0;
  G.P[1].ai = { diff: 'squire', next: 1e9, wave: 99, every: 9, mode: 'grow', n: 0, troop: [] }; const men = () => G.units.filter(u => !u.o && isMil(u.t)).length, was = men(); G.tick = G.goal.end * .7 - 5; for (let i = 0; i < 12; i++) step(G); assert.ok(men() >= was + 15); assert.ok(G.P[1].ai.lull > G.tick / 10);
});
test('with sieges on, a village castle has to be broken before the village yields', () => {
  for (const siege of ['', '1']) {
    const G = newGame({ civ: 'parma', foes: 1, map: 'province', diff: 'knight', seed: 4, siege }); G.P[1].ai = null; for (const v of G.P.filter(p => p.calm)) {
      const cs = G.blds.filter(b => b.o === v.i && (b.t === 'keep' || b.t === 'tower')), src = { o: 0, atk: 999, type: 'm', id: 0 }, news = []; const go = n => { for (let i = 0; i < n; i++) { step(G); news.push(...G.ev.filter(e => e.k === 'fort')); G.ev.length = 0; } };
      for (const g of guards(G, v.i)) hurt(G, src, g); go(40); if (!siege || !cs.length) { assert.equal(v.liege, 0, 'opens its gates'); assert.equal(news.length, 0); continue; }
      assert.equal(v.liege, undefined); assert.equal(news.length, 1, 'said once'); const L = load(save(G)); assert.equal(checksum(L), checksum(G));
      for (const b of cs) { go(20); assert.equal(v.liege, undefined); b.hp = stat(G, b).hp * .2; } go(20); assert.equal(v.liege, 0); assert.ok(cs.every(b => G.byId.has(b.id) && b.hp >= stat(G, b).hp * .5 - 1), 'patched up');
      // and the same to take it back, garrison or not
      for (const u of G.units.slice()) if (!u.o && isMil(u.t) && u.t !== 'sovereign') kill(G, u); const foes = Array.from({ length: 5 }, (_, i) => spawn(G, 1, 'swordsman', v.start.x + 5 + i, v.start.y + 5)); const hold = () => { for (const u of foes) { u.stance = 1; u.order = null; u.hp = 60; } };
      for (let i = 0; i < 10; i++) { hold(); go(10); } assert.equal(v.liege, 0, 'walls hold'); const man = spawn(G, 0, 'archer', cs[0].x + 2, cs[0].y + 5); cs[0].gar.push(man.id); man.gar = cs[0].id; for (const b of cs) b.hp = stat(G, b).hp * .2; hold(); go(20); assert.equal(man.gar || 0, 0, 'turned out of the ruin'); if (G.byId.has(man.id)) kill(G, man);
      for (let i = 0; i < 10; i++) { hold(); go(10); } assert.equal(v.liege, 1); for (const u of foes) if (G.byId.has(u.id)) kill(G, u);
    }
  }
});
test('computer players besiege village castles', () => {
  const G = mk('rossi', { seed: 2, siege: '1' }); G.P[0].ai = { diff: 'knight' }; initAI(G, G.P[0]); let by = null; while (G.tick < 9000 && !by && !G.over) { step(G); by = G.ev.find(e => e.k === 'join' && G.blds.some(b => b.t === 'keep' && G.P[e.o].ids.includes(b.id)) && e.from !== e.o); G.ev.length = 0; } assert.ok(by, 'a rocca was stormed');
});
test('a village burned to the ground can still change hands, but pays nothing', () => {
  const G = mk('rossi', { seed: 2 }), v = G.P.find(p => p.liege === 1); G.P[1].ai = null; for (const id of v.ids) { const b = G.byId.get(id); if (b) kill(G, b, 0); } for (const u of G.units.slice()) if (u.o === 1 && Math.hypot(u.x - v.start.x, u.y - v.start.y) < 14) kill(G, u, 0);
  for (let i = 0; i < 4; i++) spawn(G, 0, 'swordsman', v.start.x + i, v.start.y).stance = 1; run(G, 100); assert.equal(v.liege, 0); const paid = v.paid; run(G, 320); assert.equal(v.paid, paid);
});
