// The two historical battles: who starts with what, and how each one is decided.
import { SCENS, BLDS, DIFFS, RES } from './data.js';
import { cos, sin, hypot } from './dmath.js';
import { addBld, spawn, spotNear, calcStats, recount, clearRect, ungarrison } from './sim.js';

const TOWN = ['house', 'house', 'house', 'house', 'house', 'barracks', 'stable', 'range', 'smithy', 'mill'];
const KEEPOUT = ['wall', 'gate', 'farm'];
function ring(G, o, s, r) { // a square wall, two gate tiles in the middle of each side
  const at = (x, y, t) => { if (x < 1 || y < 1 || x >= G.n - 1 || y >= G.n - 1 || G.occ[y * G.n + x]) return; clearRect(G, x, y, 1); addBld(G, o, t, x, y, true); };
  for (let k = -r; k <= r; k++) { const t = k === 0 || k === 1 ? 'gate' : Math.abs(k) === r ? 'tower' : 'wall'; at(s.x + k, s.y - r, t); at(s.x + k, s.y + r, t); if (Math.abs(k) < r) { at(s.x - r, s.y + k, t); at(s.x + r, s.y + k, t); } }
}
function town(G, o, list, r = 10) {
  const s = G.P[o].start, out = []; for (const t of list) { const q = spotNear(G, t, s.x, s.y, 4, r - BLDS[t].s / 2 - .5, 0, -9) || spotNear(G, t, s.x, s.y, 4, r + 7, 1, -9); if (q) out.push(addBld(G, o, t, q[0], q[1], true)); } return out;
}
function army(G, o, a, list) { // drawn up towards the enemy, outside any wall when a is large
  const s = G.P[o].start; let k = 0; for (const [t, n] of list) for (let i = 0; i < n; i++, k++) spawn(G, o, t, s.x + cos(s.front) * a + cos(s.front + 1.571) * (k % 8 - 3.5), s.y + sin(s.front) * a + sin(s.front + 1.571) * (k % 8 - 3.5));
}
export function setup(G) {
  const k = G.opts.scen, [us, foe] = G.P, hard = Object.keys(DIFFS).indexOf(G.opts.diff);
  for (const p of G.P) { p.age = 1; calcStats(G, p); }
  if (k === 'borgo') {
    Object.assign(us.res, { food: 700, wood: 700, gold: 450, stone: 250 });
    town(G, 0, ['barracks', 'range', 'workshop', 'house', 'house', 'house', 'house', 'mill']); army(G, 0, 13, [['spearman', 8], ['swordsman', 8], ['archer', 8], ['outrider', 3], ['ram', 2]]);
    const duomo = town(G, 1, ['chapel'])[0]; duomo.holy = 1; town(G, 1, TOWN); ring(G, 1, foe.start, 12);
    army(G, 1, 7, [['spearman', 4 + hard * 2], ['archer', 4 + hard * 2]]); foe.ai.next = 420 - hard * 60; G.marks = [['Borgo San Donnino', foe.start.x - 5, foe.start.y - 5], ['Duomo', duomo.x + 1.5, duomo.y + 1.5]];
  } else {
    Object.assign(us.res, { food: 700, wood: 600, gold: 400, stone: 500 });
    town(G, 0, ['barracks', 'range', 'stable', 'chapel', 'smithy', 'house', 'house', 'house', 'house', 'house']); ring(G, 0, us.start, 12);
    army(G, 0, 7, [['spearman', 8], ['swordsman', 4], ['archer', 9], ['lancer', 3]]);
    foe.age = 2; calcStats(G, foe); Object.assign(foe.res, { food: 900, wood: 900, gold: 700, stone: 300 }); town(G, 1, [...TOWN, 'workshop', 'chapel', 'house'], 12);
    army(G, 1, 9, [['spearman', 8 + hard * 2], ['swordsman', 5 + hard], ['archer', 7 + hard], ['lancer', 4 + hard], ['mountbow', 3], ['ram', 1 + hard]]); foe.ai.next = 240 - hard * 30; foe.ai.wave = 12 + hard * 5;
  }
  const ids = G.blds.filter(b => b.o === 1 && !KEEPOUT.includes(b.t) && b.t !== 'tower' && !b.holy).map(b => b.id);
  G.goal = { ids, n: ids.length, end: SCENS[k].min ? SCENS[k].min * 600 : 0, hunt: 0 }; for (const p of G.P) p.pop = 0; recount(G);
}
export const razed = G => G.goal.n - G.goal.ids.filter(i => G.byId.has(i)).length;
const win = (G, why) => { G.over = { by: 0, winner: 0, won: G.human === 0, why }; };
export function stepScen(G) {
  if (G.over || !G.goal) return; const g = G.goal, foe = G.P[1], hard = Object.keys(DIFFS).indexOf(G.opts.diff);
  if (razed(G) >= g.n) return win(G, 'razed'); if (!g.end) return;
  if (G.tick >= g.end) return win(G, 'held');
  if (G.tick % 600 === 0 && !g.hunt) for (const r of RES) foe.res[r] += r === 'stone' ? 0 : 50 + hard * 35; // supplies from Cremona
  if (G.tick === 3600 || G.tick === 7200) { G.P[0].res.food += 350; G.P[0].res.gold += 100; G.ev.push({ e: 'news', k: 'boats' }); }
  if (!g.hunt && G.tick >= g.end * .7) { // Frederick rides off to hunt, a feint draws off more men, and the camp is weak
    g.hunt = 1; foe.ai.next = G.tick / 10 + 300; foe.ai.mode = 'grow'; foe.ai.troop = []; for (const b of G.blds) if (b.o === 1 && b.gar.length) ungarrison(G, b.id);
    let odd = 0; for (const u of G.units.filter(u => u.o === 1 && u.t !== 'settler' && (['lancer', 'mountbow', 'outrider'].includes(u.t) || odd++ % 2))) { G.byId.delete(u.id); G.units.splice(G.units.indexOf(u), 1); }
    for (const u of G.units) if (u.o === 1 && u.t !== 'settler' && u.order) u.order = null; recount(G); G.ev.push({ e: 'news', k: 'hunt' });
  }
}
