// Three later battles: Fornovo (1495), the Rossi War (1482-83) and Ottobuono
// Terzi's fight for Parma (1404-09). Places and turning points follow the
// chronicles; numbers of men, distances and pace are the game's own.
import { DIFFS, SCENS, isMil } from './data.js';
import { hypot } from './dmath.js';
import { VIEWS, toGrid } from './geo.js';
import { spawn, calcStats, command, recount, sovereignOf, whoOf } from './sim.js';

const level = G => Object.keys(DIFFS).indexOf(G.opts.diff);
const say = (G, t, at, tone = '') => G.ev.push({ e: 'news', k: 'say', t, at, tone });
const drop = (G, u) => { G.byId.delete(u.id); G.units.splice(G.units.indexOf(u), 1); };
const over = (G, why, won = true) => { G.over = { by: won ? 0 : 1, winner: won ? 0 : 1, won: won === (G.human === 0), why }; };

// ---------- Fornovo ----------
const HALT = 900, PACE = .021, STORM = 3000, NEED = 5; // ticks before the march, tiles a tick, when the storm breaks, wagons to take
const route = G => VIEWS.fornovo.march.map(toGrid(VIEWS.fornovo, G.n));
function point(pts, d) { // a place on the march, d tiles from its start, and the direction there
  for (let i = 1; ; i++) { const [a, b] = pts[i - 1], [p, q] = pts[i], l = hypot(p - a, q - b), t = d / l; if (d <= l || i === pts.length - 1) { const k = Math.max(-.6, Math.min(1, t)); return [a + (p - a) * k, b + (q - b) * k, (p - a) / l, (q - b) / l]; } d -= l; }
}
const length = pts => { let l = 0; for (let i = 1; i < pts.length; i++) l += hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; };
function column(G, hard) { // vanguard and guns, the king's battle, the baggage on the hill side, the rearguard
  const pts = route(G), put = (t, n, at, side = 0, wide = 5) => { for (let i = 0; i < n; i++) { const s = at - (i / wide | 0) * 1.3, w = side + (i % wide - (Math.min(n, wide) - 1) / 2) * 1.1, [x, y, dx, dy] = point(pts, Math.max(0, s + 14)), u = spawn(G, 1, t, x - dy * w, y + dx * w); u.slot = [s, w]; } };
  put('lancer', 7 + hard * 2, 0); put('halberdier', 8 + hard * 3, -3); put('slinger', 2 + hard, -6); put('archer', 5 + hard, -7.5);
  put('sovereign', 1, -12); put('lancer', 8 + hard * 3, -10.5); put('halberdier', 5 + hard * 2, -13); put('mountbow', 5 + hard * 2, -14); put('mender', 1, -14, 2);
  put('wagon', 8, -16, -1.5, 2); put('lancer', 6 + hard * 2, -24); put('spearman', 7 + hard * 3, -18, 2.5, 2); put('archer', 5 + hard * 2, -22, 1);
}
function march(G) {
  const g = G.goal, pts = route(G), L = length(pts); if (G.tick > HALT) g.head += PACE * 20; if (G.tick === HALT + 20) say(G, 'march', G.P[1].start, 'bad');
  for (const u of G.units.slice()) {
    if (u.o !== 1 || !u.slot) continue; const d = g.head + u.slot[0], [x, y, dx, dy] = point(pts, Math.max(0, d)), X = x - dy * u.slot[1], Y = y + dx * u.slot[1], far = hypot(u.x - X, u.y - Y), calm = u.t === 'sovereign' || u.t === 'wagon' || u.t === 'mender';
    if (d >= L && hypot(u.x - x, u.y - y) < 7) { if (u.t === 'wagon') g.gone++; drop(G, u); continue; }
    if (far > 1.6 && (!u.order || (calm && u.order.k === 'move'))) command(G, [u.id], { k: calm ? 'move' : 'amove', x: X, y: Y });
  }
  const left = []; for (const [id, x, y] of g.wag) { const w = G.byId.get(id); if (w) left.push([id, w.x, w.y]); else if (g.gone > g.seen) g.seen++; else { // taken: the riders who did it go home with their plunder
    g.got++; G.P[0].res.gold += 80; const men = G.units.filter(u => u.o === 0 && u.t === 'outrider' && hypot(u.x - x, u.y - y) < 5).map(u => u.id), s = G.P[0].start; if (men.length) command(G, men, { k: 'move', x: s.x + 3, y: s.y + 3 }); say(G, 'loot', { x, y }, 'good'); } }
  g.wag = left;
  if (g.got >= NEED) over(G, 'held'); else if (g.n - g.gone < NEED) over(G, 'few', false);
}
// ---------- all three ----------
export function setupWar(G, { town, army, village, busy, ring, TOWN }) {
  const k = G.opts.scen, hard = level(G), [us, foe] = G.P, at = toGrid(VIEWS[k], G.n);
  for (const p of G.P) if (!p.calm) { p.age = 2; calcStats(G, p); } G.marks = (VIEWS[k].names || []).map(([t, a, b]) => [t, ...at([a, b])]);
  const goal = { ids: [], n: 0, end: (SCENS[k].min || 0) * 600, hunt: 0 }, own = t => G.blds.filter(b => t.includes(b.o) && (b.t === 'hall' || b.t === 'keep')).map(b => b.id);
  if (k === 'fornovo') {
    Object.assign(us.res, { food: 700, wood: 500, gold: 500, stone: 200 }); town(G, 0, [...TOWN, 'chapel', 'house', 'house', 'house', 'house', 'house'], 13, 1); for (const b of G.blds) if (b.o === 0 && b.t !== 'hall') b.hp *= .7;
    army(G, 0, 8, [['condottiere', 6], ['lancer', 3], ['spearman', 8], ['swordsman', 6], ['archer', 7], ['mountbow', 5], ['mender', 1], ['outrider', 7]]); busy(G, 0); column(G, hard);
    const w = G.units.filter(u => u.t === 'wagon'); Object.assign(goal, { n: w.length, need: NEED, head: 14, wag: w.map(u => [u.id, u.x, u.y]), got: 0, gone: 0, seen: 0 }); G.marks.push(['Giarola', us.start.x - 5, us.start.y - 5], ['Fornovo', foe.start.x + 4, foe.start.y + 4]);
  } else if (k === 'rossi') {
    Object.assign(us.res, { food: 900, wood: 800, gold: 600, stone: 500 }); town(G, 0, [...TOWN, 'chapel', 'market', 'farm', 'farm', 'farm', 'house', 'house'], 12, 1); ring(G, 0, us.start, 13, 6); busy(G, 0);
    army(G, 0, 8, [['sapper', 4], ['spearman', 7], ['swordsman', 4], ['archer', 7], ['lancer', 3], ['mender', 1]]); G.marks.push(['San Secondo', us.start.x - 5, us.start.y - 5], ['Parma', foe.start.x - 5, foe.start.y - 5]);
    Object.assign(foe.res, { food: 800, wood: 800, gold: 700, stone: 400 }); town(G, 1, [...TOWN, 'workshop', 'chapel', 'market', 'house', 'house'], 13, 1); goal.ids = own([1]); goal.n = goal.ids.length; army(G, 1, 9, [['spearman', 8 + hard * 3], ['swordsman', 6 + hard * 2], ['archer', 8 + hard * 3], ['lancer', 3 + hard], ['ram', 1 + hard]]); foe.ai.next = 330 - hard * 60; foe.ai.wave = 18 + hard * 5;
  } else {
    Object.assign(us.res, { food: 900, wood: 800, gold: 700, stone: 500 }); town(G, 0, [...TOWN, 'chapel', 'market', 'workshop', 'farm', 'farm', 'farm', 'house', 'house', 'house'], 13, 1); busy(G, 0);
    army(G, 0, 8, [['condottiere', 6], ['spearman', 6], ['swordsman', 5], ['archer', 6], ['mender', 1], ['ram', 2]]); G.marks.push(['Parma', us.start.x - 5, us.start.y - 5]);
    for (const i of [1, 2]) { const p = G.P[i]; Object.assign(p.res, { food: 500 + hard * 100, wood: 500 + hard * 100, gold: 300 + hard * 100, stone: 200 }); town(G, i, TOWN, 11, 1); army(G, i, 7, [['spearman', 4 + hard], ['swordsman', 2 + hard], ['archer', 4 + hard], [i > 1 ? 'mountbow' : 'sapper', 1 + hard]]); p.ai.next = 420 - hard * 70 + (i - 1) * 90; p.ai.wave = 12 + hard * 4; G.marks.push([whoOf(G, p).town0, p.start.x - 5, p.start.y - 5]); }
    goal.ids = own([1, 2]); goal.n = goal.ids.length;
  }
  for (const p of G.P) if (p.calm) village(G, p);
  return goal;
}
export const castles = (G, o) => G.P.filter(p => p.calm && (o ? p.liege > 0 : p.liege === 0)).length;
export function stepWar(G) {
  const g = G.goal, k = G.opts.scen, hard = level(G), foe = G.P[1];
  if (k === 'fornovo') { if (G.tick % 20) return; if (!G.storm && G.tick >= STORM) { G.storm = 1; for (const u of G.units.slice()) if (u.o === 1 && u.t === 'slinger') drop(G, u); say(G, 'storm', null); } return march(G); }
  if (k === 'rossi') {
    const mine = castles(G, 0); if (g.ids.every(i => !G.byId.has(i))) return over(G, 'all'); if (G.tick >= g.end) return over(G, mine >= 4 ? 'held' : 'few', mine >= 4);
    if (G.tick % 600 === 0) for (const r of ['food', 'wood', 'gold']) foe.res[r] += (50 + hard * 40) * (1 + castles(G, 1) * .5); // Milan pays
    if (G.tick % 900 === 0 && G.units.filter(u => u.o === 1 && isMil(u.t)).length < 36 + hard * 9 && G.blds.some(b => b.o === 1 && b.t === 'hall')) { // hired companies join the camp at Parma
      let i = 0; for (const [t, n] of [['swordsman', 2 + hard], ['spearman', 2 + hard], ['archer', 2 + hard], ['lancer', 1], ['ram', hard > 1 ? 1 : 0]]) for (let j = 0; j < n; j++, i++) spawn(G, 1, t, foe.start.x + 6 + i % 5, foe.start.y - 6 + (i / 5 | 0)); recount(G);
    }
    if (G.tick % 2400 === 0) { const ok = G.P.some(p => p.liege === 0 && whoOf(G, p).port); if (ok) G.P[0].res.gold += 250; say(G, ok ? 'venice' : 'novenice', null, ok ? 'good' : 'bad'); }
    if (!g.hunt && G.tick >= g.end * .35) { g.hunt = 1; say(G, 'piermaria', G.P.find(p => whoOf(G, p).tomb)?.start, 'bad'); }
    if (g.hunt === 1 && G.tick >= g.end * .7) { g.hunt = 2; const s = foe.start; for (let i = 0; i < 5; i++) spawn(G, 1, 'slinger', s.x - 7 + i, s.y - 7); recount(G); foe.ai.next = 0; foe.ai.wave = Math.min(foe.ai.wave, 18); say(G, 'bombards', s, 'bad'); }
    return;
  }
  if (g.ids.every(i => !G.byId.has(i))) { if (!g.hunt) return over(G, 'razed'); }
  const este = G.P[3]; if (g.hunt) { if (!este.alive) return over(G, 'held'); if (G.tick % 30) return; const to = sovereignOf(G, 0) || G.P[0].start, idle = G.units.filter(u => u.o === 3 && !u.order && (u.t !== 'sovereign' || G.tick > g.end + 350)); if (idle.length) command(G, idle.map(u => u.id), { k: 'amove', x: to.x, y: to.y }); return; }
  if (G.tick >= g.end - 1200 && !g.warned) { g.warned = 1; say(G, 'rubiera', este.start, 'bad'); }
  if (G.tick >= g.end) { // the marquis of Ferrara comes up the Via Emilia with Sforza in command
    g.hunt = 1; const s = este.start, list = [['condottiere', 7 + hard * 3], ['lancer', 5 + hard * 3], ['swordsman', 9 + hard * 3], ['spearman', 6 + hard * 2], ['archer', 8 + hard * 3], ['ram', 2 + hard], ['mender', 1]]; let i = 0; for (const [t, n] of list) for (let j = 0; j < n; j++, i++) spawn(G, 3, t, s.x + i % 7 - 3, s.y + (i / 7 | 0) - 3);
    spawn(G, 3, 'sovereign', s.x, s.y); recount(G); say(G, 'este', s, 'bad');
  }
}
export function warHud(G, tr) { // the lines at the top of the screen, the first in bold
  const g = G.goal, k = G.opts.scen, clock = t => { const s = Math.max(0, Math.ceil(t / 10)); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; }, c = tr('Castles: {a} yours, {b} theirs', { a: castles(G, 0), b: castles(G, 1) });
  if (k === 'fornovo') return [tr('Wagons taken: {a} of {n}', { a: g.got, n: g.need }), ...(G.tick < HALT ? [tr('The French march in {t}', { t: clock(HALT - G.tick) })] : g.gone ? [tr('Wagons that got away: {n}', { n: g.gone })] : [])];
  if (k === 'rossi') return [tr('Peace in {t}', { t: clock(g.end - G.tick) }), c];
  return [g.hunt ? tr('Beat the army of Este', {}) : tr('Este arrives in {t}', { t: clock(g.end - G.tick) }), ...(g.hunt ? [] : [tr('Strongholds razed: {a} of {n}', { a: g.n - g.ids.filter(i => G.byId.has(i)).length, n: g.n })]), c];
}
