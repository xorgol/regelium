// The historical battles (the three later ones are in wars.js): who starts with what, and how each one is decided.
import { SCENS, BLDS, DIFFS, RES, isMil } from './data.js';
import { cos, sin, hypot } from './dmath.js';
import { cityBuild } from './city.js';
import { setupWar, stepWar } from './wars.js';
import { addBld, spawn, spotNear, calcStats, recount, clearRect, ungarrison, command, freeFarm, setOrder, findRes, forNear, hostile, stat, whoOf } from './sim.js';

const TOWN = ['house', 'house', 'house', 'house', 'house', 'barracks', 'stable', 'range', 'smithy', 'mill'];
const KEEPOUT = ['wall', 'gate', 'farm'];
function ring(G, o, s, r, every = 99) { // a square wall, two gate tiles in the middle of each side
  const at = (x, y, t) => { if (x < 1 || y < 1 || x >= G.n - 1 || y >= G.n - 1 || G.occ[y * G.n + x]) return; clearRect(G, x, y, 1); addBld(G, o, t, x, y, true); };
  for (let k = -r; k <= r; k++) { const t = k === 0 || k === 1 ? 'gate' : Math.abs(k) === r || (k && k % every === 0) ? 'tower' : 'wall'; at(s.x + k, s.y - r, t); at(s.x + k, s.y + r, t); if (Math.abs(k) < r) { at(s.x - r, s.y + k, t); at(s.x + r, s.y + k, t); } }
}
function town(G, o, list, r = 10, gap = 0) {
  const s = G.P[o].start, out = []; for (const t of list) { const q = spotNear(G, t, s.x, s.y, G.P[o].calm ? 0 : 4, r - BLDS[t].s / 2 - .5, gap, -9) || spotNear(G, t, s.x, s.y, 4, r + 7, 1, -9); if (q) out.push(addBld(G, o, t, q[0], q[1], true)); } return out;
}
function army(G, o, a, list) { // drawn up towards the enemy, outside any wall when a is large
  const s = G.P[o].start; let k = 0; for (const [t, n] of list) for (let i = 0; i < n; i++, k++) spawn(G, o, t, s.x + cos(s.front) * a + cos(s.front + 1.571) * (k % 8 - 3.5), s.y + sin(s.front) * a + sin(s.front + 1.571) * (k % 8 - 3.5));
}
export function setup(G) {
  const k = G.opts.scen, [us, foe] = G.P, hard = Object.keys(DIFFS).indexOf(G.opts.diff);
  const war = SCENS[k].war && setupWar(G, { town, army, village, busy, ring, TOWN }); if (!war) for (const p of G.P) { p.age = 1; calcStats(G, p); }
  if (war) { /* set out already */ } else if (k === 'borgo') {
    us.age = 2; calcStats(G, us); Object.assign(us.res, { food: 1200, wood: 1000, gold: 800, stone: 600 }); // Parma is a full city at work
    for (let y = -14; y < 15; y++) for (let x = -14; x < 15; x++) { const t = (us.start.y + y) * G.n + us.start.x + x; if (G.res[t] === 1 && (x * 7 + y * 13) % 6) G.res[t] = G.amt[t] = 0; } // gardens, not a forest
    const duomo = town(G, 0, ['chapel', 'market', 'barracks', 'smithy', 'range', 'stable', 'workshop', 'barracks', 'mill', ...Array(20).fill('house'), ...Array(7).fill('farm')], 15, 1)[0]; ring(G, 0, us.start, 15);
    for (let i = 0; i < 14; i++) spawn(G, 0, 'settler', us.start.x + cos(i * .45) * 5, us.start.y + sin(i * .45) * 5); busy(G, 0);
    army(G, 0, 18, [['spearman', 8], ['swordsman', 6], ['archer', 8], ['lancer', 3], ['mender', 1], ['ram', 2]]);
    const san = town(G, 1, ['chapel'])[0]; san.holy = 1; town(G, 1, TOWN); ring(G, 1, foe.start, 12, 6); Object.assign(foe.res, { food: 500 + hard * 150, wood: 500 + hard * 100, gold: 250 + hard * 150, stone: 250 });
    army(G, 1, 7, [['spearman', 9 + hard * 4], ['swordsman', 5 + hard * 3], ['archer', 9 + hard * 4], ['lancer', 2 + hard * 2]]); foe.ai.next = 420 - hard * 60;
    G.marks = [['Parma', us.start.x - 6, us.start.y - 6], ['Duomo', duomo.x + 1.5, duomo.y + 1.5], ['Borgo San Donnino', foe.start.x - 5, foe.start.y - 5], ['Duomo', san.x + 1.5, san.y + 1.5]];
    for (const p of G.P) if (p.calm) village(G, p);
  } else {
    Object.assign(us.res, { food: 900, wood: 700, gold: 500, stone: 500 }); G.marks = [['Vittoria', foe.start.x - 5, foe.start.y - 5], ['Platea communis', 79, 48.5], ['Porta Santa Croce', 80, 91], ['Porta San Michele', 80, 26], ['Capo di Ponte', 76, 99]];
    G.blds.find(b => b.o === 0 && b.t === 'hall').look = 'comune'; cityBuild(G, 0, addBld); us.start.front = 1.571;
    for (let i = 0; i < 14; i++) spawn(G, 0, 'settler', 78 + i % 4, 45 + (i >> 1)); busy(G, 0);
    const men = (x, y, list) => { let k = 0; for (const [t, m] of list) for (let i = 0; i < m; i++, k++) spawn(G, 0, t, x + k % 4 * .9, y + (k >> 2) * .9); }; // posted at the gates and in the square
    men(76, 85, [['spearman', 6], ['archer', 6]]); men(78, 93, [['lancer', 3], ['archer', 4]]); men(77, 50, [['swordsman', 5], ['spearman', 4], ['archer', 3], ['mender', 1]]); men(79, 30, [['spearman', 3], ['archer', 2]]);
    foe.age = 2; calcStats(G, foe); Object.assign(foe.res, { food: 900, wood: 900, gold: 700, stone: 300 }); town(G, 1, [...TOWN, 'workshop', 'chapel', 'market', 'house', 'house'], 13, 1);
    for (const b of G.blds) if (b.o === 1) b.hp *= .5; // timber and canvas
    army(G, 1, 9, [['spearman', 8 + hard * 2], ['swordsman', 5 + hard], ['archer', 7 + hard], ['lancer', 4 + hard], ['mountbow', 3], ['ram', 1 + hard]]); foe.ai.next = 170 - hard * 25; foe.ai.wave = 14 + hard * 5;
    for (const p of G.P) if (p.calm) village(G, p);
  }
  const ids = G.blds.filter(b => b.o === 1 && !KEEPOUT.includes(b.t) && b.t !== 'tower' && !b.holy).map(b => b.id);
  for (const p of G.P) { const w = whoOf(G, p); if (w?.side !== undefined) { handOver(G, p, w.side); p.mus = 0; } } G.ev.length = 0; // some villages have already chosen
  G.goal = war || { ids, n: ids.length, end: SCENS[k].min ? SCENS[k].min * 600 : 0, hunt: 0 }; for (const p of G.P) p.pop = 0; recount(G);
}
// everyone to work: the farms first, then wood, gold and stone
function busy(G, o) {
  const s = G.P[o].start, r = ['wood', 'wood', 'gold', 'wood', 'stone', 'gold']; let k = 0;
  for (const u of G.units) if (u.o === o && u.t === 'settler') { const f = freeFarm(G, o, s.x, s.y, 20); if (f) { f.wkr = u.id; setOrder(u, { k: 'farm', id: f.id }); continue; } const q = r[k++ % r.length], t = findRes({ ...G, exps: {} }, u, q, s.x, s.y, 20); if (t >= 0) { G.wk.set(t, (G.wk.get(t) || 0) + 1); setOrder(u, { k: 'gather', r: q, tile: t }); } }
}
export const PAY = 300; // ticks between tributes
export function village(G, p) {
  const w = whoOf(G, p), s = p.start, f = s.front; Object.assign(p.res, { food: 100, wood: 100, gold: 50, stone: 50 }); town(G, p.i, w.town, 8, 1);
  for (let i = 0; i < 6; i++) spawn(G, p.i, 'settler', s.x + cos(i) * 4, s.y + sin(i) * 4); for (const [t, n] of w.guard) for (let i = 0; i < n; i++) spawn(G, p.i, t, s.x + cos(f) * 6 + i * .8, s.y + sin(f) * 6); G.marks?.push([w.name, s.x - 1, s.y - 1]);
}
// with the siege setting on, a village holds out until every castle and tower in it is battered down to a quarter
export const YIELD = .25, isFort = b => b.t === 'keep' || b.t === 'tower';
const ours = (p, b) => (p.liege === undefined ? b.o === p.i : b.o === p.liege && p.ids.includes(b.id));
export const fort = (G, p) => (G.opts.siege ? G.blds.find(b => isFort(b) && ours(p, b) && b.hp > stat(G, b).hp * YIELD) : undefined);
function holds(G, p, by) { if (p.hold !== by) { p.hold = by; G.ev.push({ e: 'news', k: 'fort', o: p.i, by }); } } // say so once
// a village and all its people change sides; to === p.i sets it free again
export function handOver(G, p, to) {
  const from = p.liege ?? p.i; if (p.liege === undefined) { p.ids = G.blds.filter(b => b.o === p.i).map(b => b.id); p.folk = G.units.filter(u => u.o === p.i).map(u => u.id); }
  for (const id of p.ids) { const b = G.byId.get(id); if (b?.o === from) { ungarrison(G, id); b.q = []; b.rally = null; } }
  for (const id of [...p.ids, ...p.folk]) { const e = G.byId.get(id); if (e?.o !== from) continue; const m = stat(G, e).hp; e.o = to; e.hp = Math.max(1, e.hp / m * stat(G, e).hp); if (e.k === 'u' && e.order?.k !== 'farm') setOrder(e, null); }
  if (to === p.i) { delete p.liege; delete p.last; p.mad = {}; } else { p.liege = to; p.paid = G.tick; G.ev.push({ e: 'news', k: 'join', o: p.i, to, from }); }
  if (G.opts.siege) for (const id of p.ids) { const b = G.byId.get(id); if (b && isFort(b)) b.hp = Math.max(b.hp, stat(G, b).hp * .5); } // the new garrison props up the walls
  p.near = 0; delete p.hold; recount(G);
}
const LEVY = 900; // ticks between levies
function muster(G, p, b) { // in the battles a village also sends its lord men, never more than six at a time
  const w = whoOf(G, p).levy; if (!w) return; if (p.mus === undefined || p.mus > G.tick) p.mus = G.tick; if (G.tick - p.mus < LEVY) return; p.mus = G.tick;
  p.men = (p.men || []).filter(i => G.byId.get(i)?.o === p.liege); if (p.men.length >= 6) return;
  const s = p.start; for (const [t, n] of w) for (let i = 0; i < n; i++) p.men.push(spawn(G, p.liege, t, s.x + cos(s.front) * 6 + i, s.y + sin(s.front) * 6).id); recount(G); G.ev.push({ e: 'news', k: 'levy', o: p.i, to: p.liege, x: b.x, y: b.y });
}
function held(G, p) { // it pays its lord, and falls to foes who stand in it unopposed
  const s = p.start, home = p.ids.map(i => G.byId.get(i)).filter(b => b?.o === p.liege && b.t !== 'farm'); // a village burned to the ground pays nothing, but can still be taken
  if (home.length && G.tick - p.paid >= PAY) { p.paid = G.tick; const w = whoOf(G, p).pays, q = G.P[p.liege]; let n = 0; for (const r in w) { q.res[r] += w[r]; n += w[r]; } G.ev.push({ e: 'pay', o: p.liege, x: home[0].x + 1, y: home[0].y + 1, n }); }
  if (home.length) muster(G, p, home[0]);
  const men = {}; for (const u of G.units) if (isMil(u.t) && (u.gar ? p.ids.includes(u.gar) : hypot(u.x - s.x, u.y - s.y) < 10)) men[u.o] = (men[u.o] || 0) + 1;
  let by = -1; for (const o in men) if (+o !== p.liege && men[o] >= 3 && hostile(G, +o, p.liege) && (by < 0 || men[o] > men[by])) by = +o;
  if (by < 0) { p.near = 0; delete p.hold; return; } const f = fort(G, p);
  if (G.opts.siege) for (const id of p.ids) { const b = G.byId.get(id); if (b?.gar?.length && isFort(b) && b.o === p.liege && b.hp <= stat(G, b).hp * YIELD) ungarrison(G, id); } // nobody can hide in a ruin
  if (men[p.liege] || f) { p.near = 0; if (f && !men[p.liege]) holds(G, p, by); return; }
  if (!p.near) G.ev.push({ e: 'news', k: 'losing', o: p.i, to: by, from: p.liege }); if (++p.near > 6) handOver(G, p, by);
}
export function stepVillage(G, p) { // tend the fields, and defend them if someone breaks the peace
  if (p.liege !== undefined) return held(G, p);
  const by = p.last ?? Object.keys(p.mad || {})[0]; if (by !== undefined && G.P[by].alive && !G.units.some(u => u.o === p.i && isMil(u.t)) && G.blds.some(b => b.o === p.i)) { if (!fort(G, p)) return handOver(G, p, +by); holds(G, p, +by); }
  const s = p.start, foes = []; if (p.mad) forNear(G, s.x, s.y, 13, u => { if (hostile(G, u.o, p.i)) foes.push(u); });
  const men = []; for (const u of G.units) { if (u.o !== p.i || u.order || u.gar) continue; if (u.t === 'settler') { const f = freeFarm(G, p.i, s.x, s.y, 14); if (f) { f.wkr = u.id; setOrder(u, { k: 'farm', id: f.id }); } } else if (foes.length || hypot(u.x - s.x, u.y - s.y) > 9) men.push(u.id); }
  if (men.length) command(G, men, foes.length ? { k: 'amove', x: foes[0].x, y: foes[0].y } : { k: 'move', x: s.x + cos(s.front) * 6, y: s.y + sin(s.front) * 6 });
}
export const razed = G => G.goal.n - G.goal.ids.filter(i => G.byId.has(i)).length;
const win = (G, why) => { G.over = { by: 0, winner: 0, won: G.human === 0, why }; };
export function stepScen(G) {
  if (G.over || !G.goal) return; if (SCENS[G.opts.scen].war) return stepWar(G); const g = G.goal, foe = G.P[1], hard = Object.keys(DIFFS).indexOf(G.opts.diff);
  if (razed(G) >= g.n) return win(G, 'razed'); if (!g.end) return;
  if (G.tick >= g.end) return win(G, 'held');
  const theirs = G.P.filter(p => p.liege === 1).length; if (G.tick % 600 === 0 && !g.hunt) for (const r of RES) foe.res[r] += r === 'stone' ? 0 : (20 + hard * 12) * (1 + theirs); // supplies from Cremona
  if (G.tick % 2400 === 0) { const ok = G.P.some((p, i) => SCENS.siege.who[i]?.boats && p.liege === 0) || G.P.length < 3; if (ok) { G.P[0].res.food += 300; G.P[0].res.gold += 120; } G.ev.push({ e: 'news', k: ok ? 'boats' : 'noboats' }); }
  if (!g.hunt && G.tick >= g.end * .7) { // Frederick rides off to hunt, a feint draws off more men, and the camp is weak
    g.hunt = 1; foe.ai.next = G.tick / 10 + 300; foe.ai.lull = G.tick / 10 + 240; for (const b of G.blds) if (b.o === 1) b.q = b.q.filter(q => q.kind !== 'unit' || !isMil(q.key)); foe.ai.mode = 'grow'; foe.ai.troop = []; for (const b of G.blds) if (b.o === 1 && b.gar.length) ungarrison(G, b.id);
    let odd = 0; for (const u of G.units.filter(u => u.o === 1 && u.t !== 'settler' && (['lancer', 'mountbow', 'outrider'].includes(u.t) || odd++ % 4))) { G.byId.delete(u.id); G.units.splice(G.units.indexOf(u), 1); }
    for (const u of G.units) if (u.o === 1 && u.t !== 'settler' && u.order) u.order = null; recount(G); for (const r of RES) foe.res[r] = Math.min(foe.res[r], 150); for (let i = 0; i < 18; i++) spawn(G, 0, i > 14 ? 'ram' : i % 3 ? 'spearman' : 'swordsman', 77 + i % 6, 92 + (i / 6 | 0)); // the whole town turns out at the west gate
    recount(G); G.ev.push({ e: 'news', k: 'hunt' }); // the war chest travels with him
  }
}
