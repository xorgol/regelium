import { atan2, cos, hypot, sin } from './dmath.js';
// Computer opponents. They play through the same commands as the player and pay
// the same prices. They do know where rival keeps stand, as they never scout.
import { SCENS, DIFFS, BLDS, UNITS, TECHS, AGES, CIVS, RES, isMil } from './data.js';
import { command, setOrder, train, trainBlock, place, spotNear, canPay, countB, findRes, freeFarm, farmerOf, nearestDrop, sovereignOf, ageReady, decree, decreeBlock, swap, rectOf, forNear, hostile, ungarrison } from './sim.js';
import { rectDist } from './path.js';
import { rng } from './map.js';
import { fort } from './scen.js';

export function initAI(G, p) { const d = DIFFS[p.ai.diff]; Object.assign(p.ai, { next: d.first * (.9 + rng(G) * .25), wave: d.wave, mode: 'grow', tgt: -1, n: 0 }); }

export function stepAI(G, p) {
  const A = p.ai, D = DIFFS[A.diff], now = G.tick / 10, n = ++A.n;
  const units = G.units.filter(u => u.o === p.i), blds = G.blds.filter(b => b.o === p.i), S = units.filter(u => u.t === 'settler');
  const army = units.filter(u => isMil(u.t)), has = (t, d = true) => countB(G, p.i, t, d), hall = blds.find(b => b.t === 'hall' && b.done), keep = blds.find(b => b.t === 'keep' && b.done);
  const home = hall || keep || blds[0]; if (!home) { if (S.length) build('hall', S[0].x, S[0].y); return sov(); }
  const hx = home.x + home.s / 2, hy = home.y + home.s / 2, front = p.start.front;

  function builder(x, y) { // prefer idle or timber hands
    let b = null, bs = 1e9; for (const u of S) { if (u.gar || u.order?.k === 'build') continue; const c = hypot(u.x - x, u.y - y) + (!u.order ? -4 : u.order.r === 'wood' ? 0 : 5); if (c < bs) { bs = c; b = u; } } return b;
  }
  // can this settler walk to a building of that size here?
  const canReach = (u, t, s) => G.pather.find(u.x, u.y, { x0: s[0], y0: s[1], x1: s[0] + BLDS[t].s, y1: s[1] + BLDS[t].s }, .78, G.pass[p.i]).full;
  function build(t, cx, cy, rmin = 0, rmax = 12, margin = 1, crew = 1) {
    if (BLDS[t].age > p.age || !canPay(p, p.st[t].cost)) return false; let s, u;
    for (let k = 0; ; k++) { const j = k * 4; s = spotNear(G, t, cx + (j && (rng(G) - .5) * j), cy + (j && (rng(G) - .5) * j), rmin, rmax, margin, p.i); u = s && builder(s[0], s[1]); if (!u) return false; if (canReach(u, t, s)) break; if (k > 1) return false; } const ids = [u.id]; for (let i = 1; i < crew; i++) { const v = S.find(z => !ids.includes(z.id) && !z.gar && z.order?.k !== 'build' && z.order?.r === 'wood'); if (v) ids.push(v.id); }
    return !!place(G, p.i, t, s[0], s[1], ids);
  }
  function sov() {
    const s = sovereignOf(G, p.i); if (!s) return;
    if (G.opts.spectate && now > 2700) { // a watched war that drags on is settled by the lords in person
      const q = G.P.filter(z => z.alive && !z.calm && hostile(G, z.i, p.i)).sort((a, b) => a.pop - b.pop)[0]; if (!q) return; if (!A.ride) { A.ride = 1; G.ev.push({ e: 'news', k: 'ride', o: p.i }); }
      if (s.gar) ungarrison(G, s.gar, u => u.t === 'sovereign'); const t = sovereignOf(G, q.i) || q.start; if (n % 5 === 0 || !s.order) command(G, [s.id], { k: 'amove', x: t.x, y: t.y }); return;
    }
    const safe = keep || hall;
    if (s.gar) return; const danger = G.tick - p.alert < 80 && hypot(p.ax - s.x, p.ay - s.y) < 12;
    if (!danger && now < 60 && now > 4 && !decreeBlock(G, p.i)) decree(G, p.i, 'harvest');
    if (danger && !decreeBlock(G, p.i)) decree(G, p.i, 'hearth');
    if (safe && safe.gar.length < BLDS[safe.t].gar) { if (s.order?.k !== 'garrison' && now > 5) setOrder(s, { k: 'garrison', id: safe.id }); }
    else if (danger && s.order?.k !== 'move') { const a = atan2(s.y - p.ay, s.x - p.ax) + (rng(G) - .5) * 1.5; command(G, [s.id], { k: 'move', x: Math.max(2, Math.min(G.n - 2, s.x + cos(a) * 8)), y: Math.max(2, Math.min(G.n - 2, s.y + sin(a) * 8)) }); }
  }
  sov();

  // --- people and houses
  const queued = blds.reduce((a, b) => a + b.q.filter(q => q.kind === 'unit').length, 0), saving = p.age < 2 && S.length >= Math.min(D.settlers - 4, p.age ? 24 : 15) && ageReady(G, p) >= 2;
  const goal = Math.min(D.settlers, p.age === 0 ? 24 : 99);
  if (hall && S.length < goal && hall.q.length < 2) train(G, hall.id, 'unit', 'settler');
  if (p.cap < 100 && p.cap - p.pop - queued < 5 + p.age * 3 && G.blds.filter(b => b.o === p.i && b.t === 'house' && !b.done).length < 1 + (p.age > 0)) build('house', hx - cos(front) * 6, hy - sin(front) * 6, 3, 14);

  // --- labour split
  const W = p.age === 0 ? { food: 5.5, wood: 3.6, gold: 1, stone: 0 } : p.age === 1 ? { food: 5, wood: 3, gold: 2.2, stone: .4 } : { food: 4, wood: 2.6, gold: 3.2, stone: .6 };
  if (p.res.gold > 900) W.gold = .5; if (p.res.wood > 900) W.wood = .8; if (p.res.food > 1100) W.food = 1.5; if (p.res.stone > 500) W.stone = 0;
  const cnt = { food: 0, wood: 0, gold: 0, stone: 0 }, job = u => u.order?.k === 'farm' ? 'food' : u.order?.k === 'gather' ? u.order.r : null;
  for (const u of S) { const j = job(u); if (j) cnt[j]++; } const sum = RES.reduce((a, r) => a + W[r], 0);
  const need = r => W[r] / sum * S.length - cnt[r];
  const assign = u => {
    for (const r of [...RES].sort((a, b) => need(b) - need(a))) {
      if (!W[r]) continue;
      if (r === 'food') { const t = findRes(G, u, 'food', hx, hy, 13); if (t >= 0 && (G.wk.get(t) || 0) < 3) { cnt.food++; G.wk.set(t, (G.wk.get(t) || 0) + 1); return setOrder(u, { k: 'gather', r, tile: t }); } const f = freeFarm(G, p.i, hx, hy, 18); if (f) { f.wkr = u.id; cnt.food++; return setOrder(u, { k: 'farm', id: f.id }); } if (p.res.wood >= 60) { const s = spotNear(G, 'farm', hx, hy, 0, 13, 0, p.i); if (s && canReach(u, 'farm', s) && place(G, p.i, 'farm', s[0], s[1], [u.id])) { cnt.food++; return; } } continue; }
      const camp = blds.find(b => b.done && b.t !== 'hall' && BLDS[b.t].drop?.includes(r) && findRes(G, u, r, b.x + 1, b.y + 1, 6) >= 0), t = camp ? findRes(G, u, r, camp.x + 1, camp.y + 1, 8) : findRes(G, u, r, hx, hy, 24);
      if (t >= 0) { cnt[r]++; G.wk.set(t, (G.wk.get(t) || 0) + 1); return setOrder(u, { k: 'gather', r, tile: t }); }
    }
  };
  for (const u of S) if (!u.order && !u.gar) { if (u.carry) { setOrder(u, { k: 'drop' }); continue; } const un = blds.find(b => !b.done && !b.nbl && b.t !== 'farm'); if (un) setOrder(u, { k: 'build', id: un.id }); else assign(u); }
  for (const b of blds) if (!b.done && !S.some(u => u.order?.k === 'build' && u.order.id === b.id)) { const u = builder(b.x, b.y); if (u) setOrder(u, { k: 'build', id: b.id }); }
  if (n % 12 === 0) { const over = [...RES].sort((a, b) => need(a) - need(b))[0]; if (need(over) < -2) { let k = 2; for (const u of S) if (k && job(u) === over && !u.carry) { assign(u); k--; } } }

  // --- drop-offs close to the work
  if (n % 5 === 0) for (const [t, r] of [['lumber', 'wood'], ['mine', 'gold'], ['mine', 'stone'], ['mill', 'food']]) {
    if (blds.some(b => b.t === t && !b.done)) continue; const w = S.filter(u => u.order?.k === 'gather' && u.order.r === r && u.act === 'work'); if (w.length < (r === 'stone' ? 1 : 2)) continue;
    const far = w.find(u => { const d = nearestDrop(G, u, r); return !d || rectDist(u.x, u.y, rectOf(d)) > 4.5; }); if (far && build(t, far.x, far.y, 0, 6, 0)) break;
  }

  // --- buildings, in order of want
  const plan = [['barracks', 1, 9], ['lumber', 1, 6], ['mill', 1, 14], ['stable', 1, 18], ['range', 1, 18], ['smithy', 1, 22], ['workshop', 1, 24], ['barracks', 2, 28], ['market', 1, 28], ['range', 2, 32], ['chapel', 1, 34], ['tower', 2, 26]];
  if (n % 3 === 0 && !(saving && p.res.wood < 300)) for (const [t, k, at] of plan) {
    if (S.length < Math.min(at, D.settlers - 4) || BLDS[t].age > p.age || has(t, false) >= k) continue;
    if (t === 'lumber' || t === 'mill') { const w = S.find(u => u.order?.r === (t === 'mill' ? 'food' : 'wood')); if (build(t, w ? w.x : hx, w ? w.y : hy, 0, 9, 0)) break; continue; }
    if (build(t, hx + cos(front) * 9, hy + sin(front) * 9, 4, 15, 1, 2)) break; if (!canPay(p, p.st[t].cost)) break;
  }

  // --- ages and research
  if (hall && p.age < 2 && S.length >= Math.min(D.settlers - 3, p.age ? 26 : 17)) train(G, hall.id, 'age');
  if (n % 4 === 0 && !saving) for (const k in TECHS) { const t = TECHS[k], b = blds.find(z => z.t === t.at && z.done && z.q.length < 2); if (!b || p.tech[k] || (k === 'hoard' && p.res.wood < 700)) continue; if (!trainBlock(G, b, 'tech', k) && RES.every(r => p.res[r] - (t.cost[r] || 0) > 60 || !t.cost[r])) { train(G, b.id, 'tech', k); break; } }
  if (n % 10 === 0 && has('market')) { if (p.res.gold < 100) for (const r of ['wood', 'food', 'stone']) if (p.res[r] > 600) swap(G, p.i, r, false); if (p.res.gold > 700 && p.res.food < 100) swap(G, p.i, 'food', true); }

  // --- troops
  const keepFood = saving ? AGES[p.age + 1].cost.food : 0, lim = Math.max(D.wave + 6, 100 - D.settlers) * (G.opts.siege && p.i && SCENS[G.opts.scen]?.press ? .65 : 1); // sieges cost a rival fewer men than open raids do, so in the battles it gets fewer
  if (army.length + queued < lim && (now > D.first * .45 || army.length < 4)) for (const b of blds) {
    if (!b.done || b.q.length > (p.res.food > 800 ? 2 : 0) || b.t === 'hall') continue; const rams = army.filter(u => UNITS[u.t].bldOnly || UNITS[u.t].aoe).length;
    const opts = Object.keys(UNITS).filter(k => { const u = UNITS[k]; return u.at === b.t && u.age <= p.age && (!u.civ || u.civ === p.civ) && k !== 'outrider' && !(u.at === 'workshop' && rams >= 2 + p.age * 2) && !(k === 'mender' && army.filter(z => z.t === 'mender').length > 1); });
    if (b.t === 'stable' && p.age === 1 && army.filter(u => u.t === 'outrider').length < 3) opts.push('outrider'); if (!opts.length) continue;
    const k = opts[(rng(G) * opts.length) | 0], c = p.st[k].cost; if (now < A.lull) break; if ((c.food || 0) + keepFood > p.res.food && keepFood && c.food) continue; train(G, b.id, 'unit', k);
  }

  // --- war
  const foes = G.P.filter(q => q.alive && !q.calm && hostile(G, q.i, p.i)); if (!foes.length) return;
  const intr = []; for (const b of [home, keep]) if (b) forNear(G, b.x + 2, b.y + 2, 13, u => { if (hostile(G, u.o, p.i)) intr.push(u); });
  const hit = G.tick - p.alert < 40 && hypot(p.ax - hx, p.ay - hy) < 20;
  const fighters = army.filter(u => !u.gar && !UNITS[u.t].bldOnly);
  if ((intr.length > 1 || hit) && A.mode !== 'war') { const x = intr[0]?.x ?? p.ax, y = intr[0]?.y ?? p.ay; const free = fighters.filter(u => !u.order || u.order.k === 'move'); if (free.length) command(G, free.map(u => u.id), { k: 'amove', x, y }); }
  if (intr.length > 5 && fighters.length < intr.length / 2 && hall) { let k = 8; for (const u of S) if (k && !u.gar && u.order?.k !== 'garrison' && hypot(u.x - intr[0].x, u.y - intr[0].y) < 6 && hall.gar.length < 14) { u.prev = u.order; setOrder(u, { k: 'garrison', id: hall.id }); k--; } }
  else if (!intr.length) for (const b of blds) if (b.gar.length && n % 6 === 0) { const out = b.gar.filter(i => G.byId.get(i).t !== 'sovereign'); if (out.length) { b.gar = b.gar.filter(i => !out.includes(i)); for (const i of out) { const u = G.byId.get(i); u.gar = 0; u.x = b.x + b.s + .5; u.y = b.y + b.s + .5; setOrder(u, u.prev || null); u.prev = null; } } }
  const rams = () => army.filter(u => !u.gar && !u.order && (UNITS[u.t].bldOnly || UNITS[u.t].aoe));
  function raid() { // the nearest village that is free, or that a rival has left unguarded
    const free = fighters.filter(u => !u.order && u.t !== 'mender'), k = Math.min(14, free.length - (G.opts.scen ? 8 : 0)); if (k < 9) return false; let v = null, bd = SCENS[G.opts.scen]?.press || 60;
    for (const q of G.P) { if (!q.calm || q.liege === p.i || !(q.liege === undefined ? G.blds.some(b => b.o === q.i) : hostile(G, q.liege, p.i) && q.ids.some(i => G.byId.has(i)))) continue; if (fort(G, q)?.t === 'keep' && rams().length < 2) continue; const d = hypot(q.start.x - hx, q.start.y - hy); if (d < bd) { bd = d; v = q; } }
    if (!v) return false; A.raid = { v: v.i, ids: [...free.slice(0, fort(G, G.P[v.i]) ? k + D.push : k), ...(fort(G, G.P[v.i]) ? rams().slice(0, 4) : [])].map(u => u.id), n: fort(G, G.P[v.i]) ? Math.min(k + D.push, free.length) : k, end: now + (fort(G, G.P[v.i]) ? 420 : 150), siege: !!fort(G, G.P[v.i]) }; return true;
  }
  const late = G.opts.spectate && now > 1200; // a match being watched has to come to an end
  const target = q => { const g = G.goal && q.i === 1 && G.goal.ids.map(i => G.byId.get(i)).filter(Boolean).sort((a, c) => hypot(a.x - hx, a.y - hy) - hypot(c.x - hx, c.y - hy))[0]; if (g) return [g.x + 1, g.y + 1, g]; const b = G.blds.filter(z => z.o === q.i && (z.t === 'keep' || z.t === 'hall')).sort((a, c) => (a.t === 'keep' ? 0 : 1) - (c.t === 'keep' ? 0 : 1))[0]; if (b) return [b.x + 2, b.y + 2, b]; const s = sovereignOf(G, q.i), h = s?.gar && G.byId.get(s.gar); return h ? [h.x + 1, h.y + 1, h] : s ? [s.x, s.y, s] : null; };
  if (A.mode === 'grow' && now > A.next && !A.raid?.siege && army.length >= A.wave && !(p.age === 0 && now < D.first * 1.6)) {
    const q = late ? foes.sort((a, b) => a.pop - b.pop)[0] : foes.sort((a, b) => hypot(a.start.x - hx, a.start.y - hy) - hypot(b.start.x - hx, b.start.y - hy))[rng(G) < .75 ? 0 : foes.length - 1];
    A.raid = null; A.mode = 'war'; A.tgt = q.i; A.size = army.length; A.troop = army.filter(u => !u.gar).map(u => u.id); A.go = 0; G.ev.push({ e: 'march', o: p.i, to: q.i });
  }
  if (A.mode === 'war') {
    const q = G.P[A.tgt], T = A.troop.map(i => G.byId.get(i)).filter(Boolean), t = q?.alive && target(q); A.troop = T.map(u => u.id);
    if (late && n % 15 === 0) for (const u of army) if (!u.gar && !A.troop.includes(u.id)) { A.troop.push(u.id); T.push(u); }
    if (!t || T.length < A.size * .25) { A.mode = 'grow'; A.next = now + (t ? late ? 40 : D.every * (SCENS[G.opts.scen]?.press ? .5 : 1) : 20); if (t) A.wave = Math.min(45, A.wave + D.grow); if (T.length) command(G, A.troop, { k: 'move', x: hx + cos(front) * 8, y: hy + sin(front) * 8 }); return; }
    if (n % 4 === 0 || !A.go) {
      const idle = T.filter(u => !u.order || !A.go), siege = idle.filter(u => UNITS[u.t].bldOnly || UNITS[u.t].aoe), men = idle.filter(u => !siege.includes(u)); A.go = 1;
      if (men.length) command(G, men.map(u => u.id), t[2].k === 'u' ? { k: 'attack', id: t[2].id } : { k: 'amove', x: t[0], y: t[1] });
      if (siege.length) { if (t[2].k === 'b') command(G, siege.map(u => u.id), { k: 'attack', id: t[2].id }); else command(G, siege.map(u => u.id), { k: 'amove', x: t[0], y: t[1] }); }
    }
  } else if (A.raid) { // out to win a village
    const v = G.P[A.raid.v], T = A.raid.ids.map(i => G.byId.get(i)).filter(Boolean), done = v.liege === p.i;
    if (done || T.length < A.raid.n * .35 || now > A.raid.end || !(v.liege === undefined ? G.blds.some(b => b.o === v.i) : v.ids.some(i => G.byId.has(i)))) { A.rest = now + (A.raid.siege ? D.camp : done ? 210 : 270); A.raid = null; if (T.length && !done) command(G, T.map(u => u.id), { k: 'move', x: hx + cos(front) * 8, y: hy + sin(front) * 8 }); return; }
    if (A.raid.siege && !A.raid.go) { // draw up out of bowshot, and go in together with the rams
      const d = hypot(hx - v.start.x, hy - v.start.y) || 1, x = v.start.x + (hx - v.start.x) / d * 16, y = v.start.y + (hy - v.start.y) / d * 16; A.raid.set ||= now + 110;
      if (now > A.raid.set || T.every(u => hypot(u.x - x, u.y - y) < 7)) A.raid.go = 1; else { const l = T.filter(u => !u.order && hypot(u.x - x, u.y - y) > 5); if (l.length) command(G, l.map(u => u.id), { k: 'move', x, y }); return; }
    }
    const f = fort(G, v), eng = T.filter(u => !u.order && UNITS[u.t].bldOnly).map(u => u.id); if (eng.length) command(G, eng, f ? { k: 'attack', id: f.id } : { k: 'move', x: v.start.x + 1, y: v.start.y + 3 });
    const near = f && v.liege !== undefined && T.some(u => hypot(u.x - v.start.x, u.y - v.start.y) < 9);
    const idle = T.filter(u => !u.order).map(u => u.id); if (!idle.length) return; const foe = near ? f : v.liege === undefined && (G.units.find(u => u.o === v.i && isMil(u.t)) || f || G.blds.find(b => b.o === v.i));
    command(G, idle, foe ? { k: 'attack', id: foe.id } : { k: 'amove', x: v.start.x + 1, y: v.start.y + 3 });
  } else if (n % 7 === 0 && now > D.first * .6 && now > (A.rest || 0) && A.next - now > 45 && !intr.length && raid()) { /* on its way */
  } else if (n % 9 === 0) { const x = hx + cos(front) * 8.5, y = hy + sin(front) * 8.5, away = army.filter(u => !u.order && !u.gar && hypot(u.x - x, u.y - y) > 7); if (away.length) command(G, away.map(u => u.id), { k: 'move', x, y }); }
}
