import { tr } from './i18n.js';
import { atan2, cos, hypot, sin } from './dmath.js';
import { TICK, RES, POP_MAX, AGES, UNITS, BLDS, BUILD_MENU, TECHS, DECREES, DECREE_CD, CIVS, DIFFS, RCODE, RNAME, RATE, isMil, MAPS, SCENS } from './data.js';
import { Pather, rectDist } from './path.js';
import { inside } from './city.js';
import { makeMap, openVillages, rng, WATER, barred } from './map.js';
import { stepAI, initAI } from './ai.js';
import { setup, stepScen, stepVillage, village, handOver } from './scen.js';
import { stock, stepWild, hurtWild } from './wild.js';

export const SIZE = { 2: 72, 3: 86, 4: 98 };
const HC = 3; // spatial hash cell

// ---------- setup ----------
export const whoOf = (G, p) => SCENS[G.opts.scen]?.who[p.i] || MAPS[G.opts.map]?.villages?.[p.vil];
export function nameOf(G, p) { const w = whoOf(G, p), c = CIVS[p.civ]; p.name = (w || c).name + (p.nick ? ` (${p.nick})` : ''); p.ruler = w?.lead || c.ruler; if (w && w.col !== undefined) p.col = w.col; }
export function newGame(o) {
  if (SCENS[o.scen]) o = { ...o, civ: SCENS[o.scen].who[0].civ || 'parma', foes: SCENS[o.scen].who.length - 1, map: o.scen }; else if (o.scen) o = { ...o, scen: '' };
  const civs = Object.keys(CIVS), humans = o.humans || (o.spectate ? [] : [{ civ: o.civ }]), players = Math.max(1, humans.length) + o.foes;
  const G = { v: 1, opts: o, rs: o.seed | 0, n: MAPS[o.map].n || SIZE[players], tick: 0, P: [], units: [], blds: [], proj: [], nid: 1, ev: [], human: o.spectate ? -1 : 0, over: null };
  const taken = humans.length ? humans.map(h => h.civ) : [o.civ], rest = civs.filter(c => !taken.includes(c)), pick = i => taken[i] || (o.scen ? SCENS[o.scen].who[i]?.civ || 'pallavicino' : rest.splice((rng(G) * rest.length) | 0, 1)[0]);
  const early = MAPS[o.map].view ? Array.from({ length: players }, (_, i) => pick(i)) : null, open = o.scen || !early ? [] : openVillages(G, early), starts = makeMap(G, players + open.length, early, open);
  for (let i = 0; i < players + open.length; i++) {
    const hum = humans[i], civ = i >= players ? 'parma' : early ? early[i] : pick(i);
    G.P.push({
      i, civ, hum: !!hum, nick: hum?.nick || '', name: CIVS[civ].name + (hum?.nick ? ` (${hum.nick})` : ''), ruler: CIVS[civ].ruler, col: CIVS[civ].col, alive: true, age: 0, tech: {},
      res: { food: 500, wood: 500, gold: 200, stone: 200 }, price: { food: 100, wood: 100, stone: 130 },
      start: starts[i], cd: 0, harvest: 0, kills: 0, lost: 0, gathered: 0, alert: -999, ax: 0, ay: 0,
      bell: false, ai: hum ? null : { diff: o.diff },
    });
    if (i >= players) Object.assign(G.P[i], { vil: open[i - players], age: 1 });
  }
  init(G);
  for (const p of G.P) {
    const s = p.start, f = s.front, w = whoOf(G, p); if (w?.team) p.team = w.team; if (w?.calm) { p.calm = true; p.ai = null; if (!o.scen) village(G, p); continue; } if (w?.field) { p.ai = null; continue; } // an army with no town
    addBld(G, p.i, 'hall', s.x - 2, s.y - 2, true);
    let kx = Math.round(s.x + cos(f) * 6.5) - 2, ky = Math.round(s.y + sin(f) * 6.5) - 2;
    if (o.scen !== 'siege' && !w?.tent) { clearRect(G, kx - 1, ky - 1, 6); addBld(G, p.i, 'keep', kx, ky, true); } // Vittoria was a timber town
    if (o.scen !== 'siege' || p.i) for (const a of [2.1, -2.1]) {
      const h = spotNear(G, 'house', s.x + cos(f + a) * 5, s.y + sin(f + a) * 5);
      if (h) addBld(G, p.i, 'house', h[0], h[1], true);
    }
    for (let k = 0; k < 10; k++) spawn(G, p.i, 'settler', s.x + cos(k * .63) * 3.4, s.y + sin(k * .63) * 3.4);
    const kc = hypot(cos(f), sin(f)) && f + 1.2;
    if (!o.scen || !p.i) spawn(G, p.i, 'sovereign', s.x + cos(kc) * 4, s.y + sin(kc) * 4);
    spawn(G, p.i, 'outrider', s.x + cos(f - 1.1) * 4.5, s.y + sin(f - 1.1) * 4.5);
    for (const d of [-.9, .9]) spawn(G, p.i, 'spearman', s.x + cos(f + d) * 4.6, s.y + sin(f + d) * 4.6);
    if (p.ai) initAI(G, p);
  }
  if (o.scen) setup(G); stock(G); if (o.scen === 'siege') for (const w of G.wild.slice()) if (inside(w.x, w.y)) { G.wild.splice(G.wild.indexOf(w), 1); G.byId.delete(w.id); } for (const p of G.P) nameOf(G, p);
  recount(G); updateVis(G);
  return G;
}
export function clearRect(G, x, y, s) {
  for (let j = y; j < y + s; j++) for (let i = x; i < x + s; i++) {
    if (i < 0 || j < 0 || i >= G.n || j >= G.n) continue;
    const t = j * G.n + i; G.res[t] = 0; G.amt[t] = 0; if (barred(G.ter[t])) G.ter[t] = G.ter[t] === WATER ? 4 : 0;
  }
}
// derived, non-serialised state
export function init(G) {
  G.byId = new Map(); G.units.forEach(u => G.byId.set(u.id, u)); G.blds.forEach(b => G.byId.set(b.id, b)); G.wild ||= []; G.meat ||= {}; G.ws ||= 1; G.wild.forEach(w => G.byId.set(w.id, w));
  G.pather = new Pather(G.n); G.hw = Math.ceil(G.n / HC); G.hash = Array.from({ length: G.hw * G.hw }, () => []);
  G.wk = new Map(); G.ev = []; // what each person has seen is part of the shared state, as it limits building
  G.exps ||= {}; G.viss = {}; for (const p of G.P) if (p.hum) { G.exps[p.i] ||= new Uint8Array(G.n * G.n); G.viss[p.i] = new Uint8Array(G.n * G.n); }
  setLocal(G, G.human);
  G.pass = G.P.map(p => t => {
    if (barred(G.ter[t]) || G.res[t]) return false;
    const id = G.occ[t]; if (!id) return true;
    const b = G.byId.get(id); return !b || !!BLDS[b.t].walk || (b.t === 'gate' && b.o === p.i && b.done);
  });
  G.P.forEach(p => calcStats(G, p)); rehash(G);
}
// which player this device shows; never affects the rules
export function setLocal(G, i) { G.human = i; const z = () => new Uint8Array(G.n * G.n); G.vis = G.viss[i] || z(); G.exp = G.exps[i] || z(); for (const b of G.blds) if (b.seen) b.seen = 0; markSeen(G); }
export function save(G) {
  const a = x => Array.from(x);
  const { byId, pather, hash, wk, ev, pass, ter, res, amt, occ, vis, exp, viss, exps, P, ...rest } = G;
  return JSON.stringify({
    ...rest, P: P.map(({ st, gr, cap, ...p }) => p), ter: a(ter).join(''), res: a(res).join(''), exps: Object.fromEntries(Object.entries(exps).map(([i, e]) => [i, a(e).join('')])),
    amt: a(amt).map(v => Math.round(v)).join(','), occ: a(occ).join(','),
  });
}
// matches saved before the realms moved to Parma
const OLD = { alder: 'landi', cairn: 'rossi', sarro: 'pallavicino', ostre: 'parma', thornbow: 'ranger', maul: 'sapper', windrider: 'mountbow', tidepike: 'carroccio' };
export function load(s) {
  if (/"civ":"(alder|cairn|sarro|ostre)"/.test(s)) s = s.replace(/"(alder|cairn|sarro|ostre|thornbow|maul|windrider|tidepike)"/g, (_, k) => `"${OLD[k]}"`);
  const G = JSON.parse(s), d = x => Uint8Array.from(x, Number);
  G.ter = d(G.ter); G.res = d(G.res); 
  if (G.exp) { G.exps = { 0: G.exp }; G.P[0].hum = true; } // saves from before multiplayer
  for (const i in G.exps) G.exps[i] = d(G.exps[i]);
  for (const p of G.P) { const c = CIVS[p.civ]; p.col = c.col; nameOf(G, p); }
  G.amt = Float32Array.from(G.amt.split(','), Number); G.occ = Int32Array.from(G.occ.split(','), Number);
  init(G); recount(G); updateVis(G); return G;
}

// ---------- stats ----------
export function calcStats(G, p) {
  const T = p.tech, has = k => (T[k] ? 1 : 0), old = p.st; p.st = {};
  for (const k in UNITS) {
    const s = { ...UNITS[k] }, tag = t => s.tags.includes(t), mil = isMil(k), rngd = s.type === 'p'; if (k === 'sovereign' && whoOf(G, p)?.field) s.hp *= 3; // behind a bodyguard
    let hp = 1;
    if (k === 'settler') { s.hp += 15 * has('jerkin'); s.am += has('jerkin'); s.ap += has('jerkin'); if (has('carts')) s.spd *= 1.1; if (p.civ === 'parma') s.cost = { food: 42 }; }
    if (mil && !tag('siege') && s.atk) {
      if (rngd) s.atk += has('fletch') + has('bodkin'); else s.atk += has('blade') + 2 * has('temper');
      if (rngd && has('bodkin')) { s.rng++; s.los++; }
      s.am += has('mail') + has('plate'); s.ap += has('mail') + has('plate');
    }
    if (tag('inf') && has('drill')) { hp += .2; s.atk++; }
    if (tag('arc') || tag('skirm')) { if (has('yew')) { hp += .2; s.atk++; } if (p.civ === 'landi' && tag('arc')) hp += .1; }
    if (tag('cav')) { if (has('barding')) hp += .2; if (p.civ === 'pallavicino') { hp += .15; s.time *= .8; } }
    if (p.civ === 'terzi' && isMil(k)) s.time *= .8; // 25% faster
    if (p.civ === 'malaspina' && (k === 'settler' || tag('inf'))) s.spd *= 1.1;
    if (k === 'sovereign') s.hp += 70 * has('physic');
    if (k === 'mender' && has('physic')) s.heal *= 1.5;
    s.hp = Math.round(s.hp * hp); p.st[k] = s;
  }
  for (const k in BLDS) {
    const s = { ...BLDS[k], tags: ['bld'] }; let hp = p.civ === 'rossi' ? 1.15 : 1;
    if ((k === 'keep' || k === 'tower') && has('hoard')) hp += .25;
    if ((k === 'keep' || k === 'tower') && p.civ === 'sanvitale') { hp += .25; s.rng++; s.los++; }
    if (s.atk) { s.atk += has('fletch') + has('bodkin'); s.rng += has('bodkin'); }
    s.hp = Math.round(s.hp * hp); p.st[k] = s;
  }
  p.gr = {
    food: 1 + .15 * (has('plough') + has('rotation')) + (p.civ === 'sanvitale' ? .1 : 0),
    wood: 1 + .2 * (has('saw') + has('sledge')) + (p.civ === 'landi' ? .15 : 0),
    gold: 1 + .15 * (has('pick') + has('shaft')) + (p.civ === 'rossi' ? .1 : 0),
  };
  p.gr.stone = p.gr.gold + (p.civ === 'malaspina' ? .2 : 0); if (p.ai) for (const r of RES) p.gr[r] *= DIFFS[p.ai.diff].eff;
  p.carry = 10 + 4 * has('carts');
  if (old) for (const e of [...G.units, ...G.blds]) if (e.o === p.i) { const d = p.st[e.t].hp - old[e.t].hp; if (d > 0) e.hp += d; }
}
// independent villages keep the peace with everyone until somebody strikes them
export function hostile(G, a, b) { if (a === b) return false; const p = G.P[a], q = G.P[b]; if (p?.team && p.team === q?.team) return false; return !p || !q || !(p.calm || q.calm) || !!(p.mad?.[b] || q.mad?.[a]); }
const hidden = e => e.k === 'u' && !!e.gar; // buildings keep a garrison list in .gar
export const stat = (G, e) => G.P[e.o].st[e.t];

// ---------- entities ----------
export function spawn(G, o, t, x, y) {
  [x, y] = freeNear(G, o, x, y);
  const u = { id: G.nid++, k: 'u', t, o, x, y, hp: G.P[o].st[t].hp, dx: 1, dy: 0, order: null, cool: 0, gar: 0, act: 'idle', at: -99, tries: 0, carry: null, stance: 0, buff: 0 };
  G.units.push(u); G.byId.set(u.id, u); return u;
}
export function freeNear(G, o, x, y) {
  const n = G.n, pass = G.pass[o]; x = Math.max(.5, Math.min(n - .5, x)); y = Math.max(.5, Math.min(n - .5, y));
  if (pass((y | 0) * n + (x | 0))) return [x, y];
  for (let r = 1; r < 14; r++) {
    let best = null, bd = 1e9;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const a = (x | 0) + i, b = (y | 0) + j; if (a < 0 || b < 0 || a >= n || b >= n || !pass(b * n + a)) continue;
      const d = hypot(a + .5 - x, b + .5 - y); if (d < bd) { bd = d; best = [a + .5, b + .5]; }
    }
    if (best) return best;
  }
  return [x, y];
}
export function addBld(G, o, t, x, y, done) {
  const s = BLDS[t].s, hp = G.P[o].st[t].hp;
  const b = { id: G.nid++, k: 'b', t, o, x, y, s, hp: done ? hp : hp * .08, done: !!done, prog: done ? 1 : 0, q: [], gar: [], cool: 0, rally: null, nb: 0, nbl: 0 };
  if (t === 'farm') b.food = 1;
  G.blds.push(b); G.byId.set(b.id, b);
  for (let j = y; j < y + s; j++) for (let i = x; i < x + s; i++) G.occ[j * G.n + i] = b.id;
  if (!BLDS[t].walk) for (const u of G.units) if (!u.gar && u.x >= x && u.x < x + s && u.y >= y && u.y < y + s) { [u.x, u.y] = freeNear(G, u.o, u.x, u.y); u.path = null; }
  if (done) recount(G); return b;
}
export const rectOf = e => e.k === 'b' ? { x0: e.x, y0: e.y, x1: e.x + e.s, y1: e.y + e.s } : { x0: e.x, y0: e.y, x1: e.x, y1: e.y };
export const center = e => e.k === 'b' ? [e.x + e.s / 2, e.y + e.s / 2] : [e.x, e.y];
export function recount(G) {
  for (const p of G.P) { p.pop = 0; p.cap = 0; }
  for (const u of G.units) G.P[u.o].pop++;
  for (const b of G.blds) if (b.done) G.P[b.o].cap += BLDS[b.t].pop || 0;
  for (const p of G.P) p.cap = Math.min(POP_MAX, p.cap);
}
function removeBld(G, b) {
  for (const id of b.gar) { const u = G.byId.get(id); if (u) { u.gar = 0; } }
  const list = b.gar; b.gar = [];
  G.byId.delete(b.id); G.blds.splice(G.blds.indexOf(b), 1);
  for (let j = b.y; j < b.y + b.s; j++) for (let i = b.x; i < b.x + b.s; i++) if (G.occ[j * G.n + i] === b.id) G.occ[j * G.n + i] = 0;
  list.forEach((id, k) => { const u = G.byId.get(id); if (u) { u.x = b.x + b.s / 2 + cos(k) * b.s / 3; u.y = b.y + b.s / 2 + sin(k) * b.s / 3; u.order = null; } });
  for (const q of b.q) refund(G.P[b.o], q.cost); recount(G);
}
function removeUnit(G, u) {
  G.byId.delete(u.id); const i = G.units.indexOf(u); if (i >= 0) G.units.splice(i, 1);
  if (u.gar) { const b = G.byId.get(u.gar); if (b) b.gar = b.gar.filter(z => z !== u.id); }
  G.P[u.o].pop--;
}
export function kill(G, e, by) {
  if (!G.byId.has(e.id)) return;
  const [x, y] = center(e); G.ev.push({ e: e.k === 'b' ? 'collapse' : 'die', x, y, s: e.s, t: e.t, o: e.o, dx: e.dx, dy: e.dy });
  if (e.k === 'b') removeBld(G, e); else removeUnit(G, e);
  if (by != null && by >= 0 && by !== e.o) { G.P[by].kills++; G.P[e.o].lost++; }
  if (e.t === 'sovereign') fall(G, G.P[e.o], by);
}
function fall(G, p, by) {
  if (!p.alive) return; p.alive = false;
  G.ev.push({ e: 'fall', o: p.i, by });
  for (const v of G.P) if (v.liege === p.i) handOver(G, v, v.i); // its villages go free
  for (const e of G.units.filter(u => u.o === p.i)) kill(G, e);
  for (const e of G.blds.filter(b => b.o === p.i)) kill(G, e);
  const left = G.P.filter(q => q.alive && !q.calm);
  if (left.length <= 1 || (p.hum && !left.some(q => q.hum))) G.over = { by, winner: left.length === 1 ? left[0].i : undefined, won: left.length === 1 && left[0].i === G.human };
}

// ---------- economy ----------
export const canPay = (p, c) => RES.every(r => (c[r] || 0) <= p.res[r] + 1e-6);
export function pay(p, c) { if (!canPay(p, c)) return false; for (const r in c) p.res[r] -= c[r]; return true; }
function refund(p, c) { for (const r in c) p.res[r] += c[r]; }
export const countB = (G, o, t, done = true) => G.blds.reduce((n, b) => n + (b.o === o && b.t === t && (!done || b.done) ? 1 : 0), 0);
export function ageReady(G, p) { // two different buildings of the present age
  const kinds = new Set(G.blds.filter(b => b.o === p.i && b.done && BLDS[b.t].age === p.age && !['house', 'farm', 'wall', 'gate', 'hall', 'keep'].includes(b.t)).map(b => b.t));
  return kinds.size;
}
// why a button is unavailable, or null
export function trainBlock(G, b, kind, key) {
  const p = G.P[b.o];
  if (kind === 'unit') { const s = p.st[key]; if (s.age > p.age) return tr('Needs the {x}', { x: AGES[s.age].name }); return canPay(p, s.cost) ? null : tr('Not enough resources'); }
  if (kind === 'tech') {
    const t = TECHS[key]; if (p.tech[key]) return tr('Done'); if (t.age > p.age) return tr('Needs the {x}', { x: AGES[t.age].name });
    if (t.req && !p.tech[t.req]) return tr('Needs {x}', { x: TECHS[t.req].name });
    if (G.blds.some(z => z.o === p.i && z.q.some(q => q.key === key))) return tr('In progress');
    return canPay(p, t.cost) ? null : tr('Not enough resources');
  }
  if (p.age >= 2) return tr('Done');
  if (G.blds.some(z => z.o === p.i && z.q.some(q => q.kind === 'age'))) return tr('In progress');
  const r = ageReady(G, p); if (r < 2) return tr('Needs 2 kinds of {x} building ({r}/2)', { x: AGES[p.age].name, r });
  return canPay(p, AGES[p.age + 1].cost) ? null : tr('Not enough resources');
}
export function train(G, bid, kind, key) {
  const b = G.byId.get(bid); if (!b || !b.done || b.q.length >= 10 || trainBlock(G, b, kind, key)) return false;
  const p = G.P[b.o], s = kind === 'unit' ? p.st[key] : kind === 'tech' ? TECHS[key] : AGES[p.age + 1];
  pay(p, s.cost); b.q.push({ kind, key, cost: { ...s.cost }, left: s.time, time: s.time }); return true;
}
export function cancel(G, bid, i) { const b = G.byId.get(bid); const q = b?.q.splice(i, 1)[0]; if (q) refund(G.P[b.o], q.cost); }
export function swap(G, pi, r, buy) { // market: 100 units against gold
  const p = G.P[pi], fee = p.civ === 'parma' ? .1 : .25;
  if (!countB(G, pi, 'market')) return false;
  if (buy) { const c = Math.round(p.price[r] * (1 + fee)); if (p.res.gold < c) return false; p.res.gold -= c; p.res[r] += 100; p.price[r] = Math.min(400, p.price[r] + 4); }
  else { if (p.res[r] < 100) return false; p.res[r] -= 100; p.res.gold += Math.round(p.price[r] * (1 - fee)); p.price[r] = Math.max(25, p.price[r] - 4); }
  return true;
}
export const swapRate = (p, r, buy) => Math.round(p.price[r] * (1 + (buy ? 1 : -1) * (p.civ === 'parma' ? .1 : .25)));

// ---------- placement ----------
export function canPlace(G, o, t, x, y, margin = 0) {
  const s = BLDS[t].s, n = G.n; if (x < 1 || y < 1 || x + s > n - 1 || y + s > n - 1) return false;
  for (let j = y - margin; j < y + s + margin; j++) for (let i = x - margin; i < x + s + margin; i++) {
    if (i < 0 || j < 0 || i >= n || j >= n) return false; const k = j * n + i;
    if (G.occ[k]) return false;
    if (i >= x && i < x + s && j >= y && j < y + s) { if (G.res[k] || barred(G.ter[k])) return false; if (G.exps[o] && !G.exps[o][k]) return false; }
  }
  return !G.units.some(u => u.o !== o && !u.gar && u.x >= x && u.x < x + s && u.y >= y && u.y < y + s);
}
export function spotNear(G, t, cx, cy, rmin = 0, rmax = 9, margin = 1, o = -9) {
  const s = BLDS[t].s, h = s / 2; let best = null, bd = 1e9;
  for (let y = Math.floor(cy - rmax); y <= cy + rmax; y++) for (let x = Math.floor(cx - rmax); x <= cx + rmax; x++) {
    const d = hypot(x + h - cx, y + h - cy); if (d < rmin || d > rmax || d >= bd) continue;
    if (canPlace(G, o, t, x, y, margin)) { bd = d; best = [x, y]; }
  }
  return best;
}
export function place(G, o, t, x, y, ids) {
  const p = G.P[o], s = p.st[t]; if (s.age > p.age || !canPlace(G, o, t, x, y) || !pay(p, s.cost)) return null;
  const b = addBld(G, o, t, x, y, false); if (ids?.length) command(G, ids, { k: 'build', id: b.id }); return b;
}

// ---------- commands (shared by the player and the computer) ----------
export function setOrder(u, o) { u.order = o; u.path = null; u.tries = 0; }
const own = (G, ids) => ids.map(i => G.byId.get(i)).filter(u => u && u.k === 'u' && !u.gar);
export function command(G, ids, c) {
  const us = own(G, ids); if (!us.length) return;
  if (c.k === 'move' || c.k === 'amove') {
    if (us.length === 1) return setOrder(us[0], { k: c.k, x: c.x, y: c.y });
    // block formation: melee in front, ranged behind, sovereign last
    const cx = us.reduce((a, u) => a + u.x, 0) / us.length, cy = us.reduce((a, u) => a + u.y, 0) / us.length;
    const a = atan2(c.y - cy, c.x - cx), w = Math.ceil(Math.sqrt(us.length * 1.6)), gap = .85;
    const rank = u => u.t === 'sovereign' ? 9 : UNITS[u.t].rng ? 5 : u.t === 'settler' ? 6 : UNITS[u.t].tags.includes('siege') ? 4 : 1;
    us.sort((p, q) => rank(p) - rank(q) || p.id - q.id).forEach((u, i) => {
      const row = (i / w) | 0, inRow = Math.min(w, us.length - row * w), f = -row * gap, s = ((i % w) - (inRow - 1) / 2) * gap;
      const [x, y] = freeNear(G, u.o, c.x + cos(a) * f - sin(a) * s, c.y + sin(a) * f + cos(a) * s);
      setOrder(u, { k: c.k, x, y });
    });
  } else for (const u of us) {
    if (c.k === 'stop') setOrder(u, null);
    else if (c.k === 'attack') { if (UNITS[u.t].atk) { const t = G.byId.get(c.id); if (UNITS[u.t].bldOnly && t?.k !== 'b') continue; setOrder(u, { k: 'attack', id: c.id }); } }
    else if (['gather', 'build', 'farm'].includes(c.k)) { if (u.t === 'settler') setOrder(u, { ...c }); }
    else setOrder(u, { ...c });
  }
}
export function ungarrison(G, bid, only) {
  const b = G.byId.get(bid); if (!b) return; const out = b.gar.filter(i => !only || only(G.byId.get(i)));
  b.gar = b.gar.filter(i => !out.includes(i));
  out.forEach((id, i) => {
    const u = G.byId.get(id), a = 1.2 + i * .5; u.gar = 0;
    [u.x, u.y] = freeNear(G, u.o, b.x + b.s / 2 + cos(a) * (b.s / 2 + .8), b.y + b.s / 2 + sin(a) * (b.s / 2 + .8));
    setOrder(u, u.prev || null); u.prev = null;
    if (!u.order && b.rally) setOrder(u, { k: 'move', x: b.rally.x, y: b.rally.y });
  });
}
export function ringBell(G, pi, on) {
  const homes = G.blds.filter(b => b.o === pi && b.done && BLDS[b.t].gar);
  if (on) {
    const room = new Map(homes.map(b => [b, BLDS[b.t].gar - b.gar.length]));
    for (const u of G.units) if (u.o === pi && u.t === 'settler' && !u.gar) {
      const b = homes.filter(h => room.get(h) > 0).sort((a, c) => rectDist(u.x, u.y, rectOf(a)) - rectDist(u.x, u.y, rectOf(c)))[0]; if (!b) break;
      room.set(b, room.get(b) - 1); u.prev = u.order?.k === 'garrison' ? u.prev : u.order; setOrder(u, { k: 'garrison', id: b.id });
    }
  } else {
    for (const u of G.units) if (u.o === pi && u.t === 'settler' && u.order?.k === 'garrison') { setOrder(u, u.prev || null); u.prev = null; }
    for (const b of homes) ungarrison(G, b.id, u => u.t === 'settler');
  }
}
export const sovereignOf = (G, pi) => G.units.find(u => u.o === pi && u.t === 'sovereign');
export function decreeBlock(G, pi) { const s = sovereignOf(G, pi), p = G.P[pi]; return !s ? tr('No lord') : s.gar ? tr('Your lord must be outside') : p.cd > G.tick ? tr('Ready in {n}s', { n: Math.ceil((p.cd - G.tick) * TICK) }) : null; }
export function decree(G, pi, k) {
  if (decreeBlock(G, pi)) return false; const s = sovereignOf(G, pi), p = G.P[pi]; p.cd = G.tick + DECREE_CD / TICK;
  const until = G.tick + DECREES[k].dur / TICK;
  if (k === 'harvest') p.harvest = until;
  if (k === 'muster') for (const u of G.units) if (u.o === pi && u.t !== 'settler' && hypot(u.x - s.x, u.y - s.y) < 9) u.buff = until;
  if (k === 'hearth') { for (let i = 0; i < 3; i++) spawn(G, pi, 'spearman', s.x + cos(i * 2.1) * 1.1, s.y + sin(i * 2.1) * 1.1); recount(G); }
  G.ev.push({ e: 'decree', x: s.x, y: s.y, o: pi, k }); return true;
}

// ---------- movement ----------
function moveTo(G, u, rect, reach) { // 1 arrived, 0 walking, -1 cannot get there
  const d = rectDist(u.x, u.y, rect); if (d <= reach + .04) { u.path = null; return 1; }
  const pg = u.pg, drift = pg ? hypot(rect.x0 - pg[0], rect.y0 - pg[1]) : 9;
  if (!u.path || drift > (d < 4 ? .6 : 2.5)) {
    if (G.budget <= 0) return 0; G.budget--;
    if (u.tries++ > 6) { u.tries = 0; return -1; }
    // The pather works on tile centres. For an exact spot, path to the centre of
    // its tile, then walk the last step to the spot itself.
    const spot = reach < .5, cx = (rect.x0 | 0) + .5, cy = (rect.y0 | 0) + .5;
    const r = G.pather.find(u.x, u.y, spot ? { x0: cx, y0: cy, x1: cx, y1: cy } : rect, spot ? .01 : reach, G.pass[u.o]);
    u.path = r.pts; u.pi = 0; u.pf = r.full; u.pg = [rect.x0, rect.y0]; u.sx = u.x; u.sy = u.y; u.st = G.tick;
    // already on the right tile but not close enough: step to its centre
    if (r.full && !spot && !u.path.length) u.path.push((u.x | 0) + .5, (u.y | 0) + .5);
    if (r.full && spot) { if (u.path.length) u.path.splice(-2, 2); u.path.push(rect.x0, rect.y0); }
  }
  if (u.pi >= u.path.length) { const full = u.pf; u.path = null; if (!full) { u.tries = 0; return -1; } return 0; }
  const spd = (G.storm && G.ter[(u.y | 0) * G.n + (u.x | 0)] === 4 ? .5 : 1) * stat(G, u).spd * (u.buff > G.tick ? 1.15 : 1) * TICK;
  const tx = u.path[u.pi], ty = u.path[u.pi + 1], dx = tx - u.x, dy = ty - u.y, l = hypot(dx, dy);
  const nx = l <= spd ? tx : u.x + dx / l * spd, ny = l <= spd ? ty : u.y + dy / l * spd;
  if (l > .01) { u.dx = dx / l; u.dy = dy / l; }
  const pass = G.pass[u.o], n = G.n;
  if (!pass((ny | 0) * n + (nx | 0)) && pass((u.y | 0) * n + (u.x | 0))) { u.path = null; return 0; }
  u.x = nx; u.y = ny; u.act = 'walk'; if (l <= spd) u.pi += 2;
  if (G.tick - u.st >= 12) { if (hypot(u.x - u.sx, u.y - u.sy) < .25) u.path = null; else if (u.tries > 1) u.tries--; u.sx = u.x; u.sy = u.y; u.st = G.tick; }
  return 0;
}
function rehash(G) {
  for (const c of G.hash) c.length = 0;
  for (const u of G.units) if (!u.gar) G.hash[((u.y / HC) | 0) * G.hw + ((u.x / HC) | 0)]?.push(u);
}
export function forNear(G, x, y, r, f) {
  const w = G.hw, x0 = Math.max(0, ((x - r) / HC) | 0), x1 = Math.min(w - 1, ((x + r) / HC) | 0), y0 = Math.max(0, ((y - r) / HC) | 0), y1 = Math.min(w - 1, ((y + r) / HC) | 0);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) for (const u of G.hash[j * w + i]) if ((u.x - x) ** 2 + (u.y - y) ** 2 <= r * r) f(u);
}
function separate(G) {
  const n = G.n;
  for (const u of G.units) {
    if (u.gar || u.act === 'work') continue; let px = 0, py = 0;
    forNear(G, u.x, u.y, .62, v => {
      if (v === u || v.act === 'work') return; let dx = u.x - v.x, dy = u.y - v.y, d = hypot(dx, dy);
      if (d < .01) { dx = (u.id % 7) - 3; dy = (u.id % 5) - 2.1; d = hypot(dx, dy); }
      const f = (.62 - Math.min(d, .62)) * (u.act === 'attack' ? .1 : .28); px += dx / d * f; py += dy / d * f;
    });
    if (!px && !py) continue; const l = hypot(px, py), k = l > .09 ? .09 / l : 1, x = u.x + px * k, y = u.y + py * k;
    if (x > .2 && y > .2 && x < n - .2 && y < n - .2 && G.pass[u.o]((y | 0) * n + (x | 0))) { u.x = x; u.y = y; }
  }
}

// ---------- combat ----------
const GUARD = 4; // a lord fights what comes close, but does not run after it
const eye = (u, s) => (u.t === 'sovereign' ? GUARD : s.los);
export function hurt(G, src, t, mul = 1) { // src: {o, atk, type, bonus, id}
  if (!G.byId.has(t.id) || t.holy) return; if (t.k === 'w') return hurtWild(G, src, t, src.atk * mul); const s = stat(G, t); let d = Math.max(0, src.atk - (src.type === 'p' ? s.ap : s.am));
  for (const k in src.bonus || {}) if (s.tags.includes(k)) d += src.bonus[k];
  t.hp -= Math.max(1, d) * mul; const p = G.P[t.o], [x, y] = center(t);
  if (src.o !== t.o) {
    if (p.calm && src.o >= 0) p.last = src.o;
    if (p.calm && src.o >= 0 && !p.mad?.[src.o]) { (p.mad ||= {})[src.o] = 1; G.ev.push({ e: 'news', k: 'mad', o: t.o, by: src.o }); }
    const far = hypot(p.ax - x, p.ay - y) > 14;
    if (G.tick - p.alert > 150 || (far && G.tick - p.alert > 40)) G.ev.push({ e: 'alert', o: t.o, x, y, t: t.t });
    p.alert = G.tick; p.ax = x; p.ay = y; t.hurt = G.tick;
  }
  if (t.hp <= 0) return kill(G, t, src.o);
  if (t.k === 'u' && !t.gar && t.t !== 'settler' && UNITS[t.t].atk && !UNITS[t.t].bldOnly && (!t.order || (t.order.k === 'amove')) && !t.stance) {
    const a = G.byId.get(src.id); if ((a?.k === 'u' || a?.k === 'w') && !a.gar && (t.t !== 'sovereign' || hypot(a.x - t.x, a.y - t.y) < GUARD)) setOrder(t, { k: 'attack', id: a.id, auto: 1, ret: [t.x, t.y], am: t.order });
  }
}
function fire(G, from, s, t, mul, z) {
  const [x, y] = center(from); let [tx, ty] = center(t);
  if (t.k === 'b') { tx += (rng(G) - .5) * t.s * .6; ty += (rng(G) - .5) * t.s * .6; }
  const d = hypot(tx - x, ty - y);
  G.proj.push({ x, y, tx, ty, z, id: t.id, t: 0, dur: Math.max(.15, d / (s.aoe ? 5.5 : 9)), aoe: s.aoe || 0, mul, src: { o: from.o, atk: s.atk, type: s.type || 'p', bonus: s.bonus, id: from.id } });
}
function stepProj(G) {
  G.proj = G.proj.filter(p => {
    p.t += TICK; if (p.t < p.dur) return true;
    if (p.aoe) {
      G.ev.push({ e: 'boom', x: p.tx, y: p.ty }); const hit = [];
      forNear(G, p.tx, p.ty, p.aoe, u => { if (hostile(G, u.o, p.src.o)) hit.push(u); });
      for (const b of G.blds) if (hostile(G, b.o, p.src.o) && rectDist(p.tx, p.ty, rectOf(b)) < .4) hit.push(b);
      hit.forEach(h => hurt(G, p.src, h, p.mul));
    } else { const t = G.byId.get(p.id); if (t && !hidden(t) && rectDist(p.tx, p.ty, rectOf(t)) < .85) hurt(G, p.src, t, p.mul); }
    return false;
  });
}
export function findFoe(G, u, r, blds) {
  const s = UNITS[u.t]; let best = null, bs = 1e9;
  if (!s.bldOnly) forNear(G, u.x, u.y, r, v => {
    if (!hostile(G, v.o, u.o)) return; const d = hypot(v.x - u.x, v.y - u.y); if (s.minr && d < s.minr) return;
    let c = d + (v.t === 'settler' ? 2.5 : 0); if (v.t === 'sovereign') c -= 2; if (s.bonus) for (const t of UNITS[v.t].tags) if (s.bonus[t]) c -= 1;
    if (c < bs) { bs = c; best = v; }
  });
  if (!best && !s.bldOnly) for (const w of G.wild) if (w.t === 'wolf' || w.foe) { const d = hypot(w.x - u.x, w.y - u.y); if (d < Math.min(r, 5) && d < bs && !(s.minr && d < s.minr)) { bs = d; best = w; } }
  if (!best && (blds || s.bldOnly || s.minr)) for (const b of G.blds) {
    if (!hostile(G, b.o, u.o) || b.t === 'wall' || b.holy) continue; const d = rectDist(u.x, u.y, rectOf(b)); if (d > r) continue;
    const c = d + (BLDS[b.t].atk ? 0 : 1.5) + (b.t === 'farm' ? 4 : 0); if (c < bs) { bs = c; best = b; }
  }
  return best;
}
function stepAttack(G, u) {
  const o = u.order, s = stat(G, u); let t = G.byId.get(o.id);
  const next = () => {
    const f = !u.stance && (o.auto || o.am) && findFoe(G, u, eye(u, s), !!o.am);
    if (f) setOrder(u, { ...o, id: f.id }); else setOrder(u, o.am || (o.ret && hypot(o.ret[0] - u.x, o.ret[1] - u.y) > 2 ? { k: 'move', x: o.ret[0], y: o.ret[1] } : null));
  };
  if (!t || hidden(t) || t.o === u.o) return next();
  if (o.auto && !o.am && o.ret && hypot(o.ret[0] - u.x, o.ret[1] - u.y) > (u.t === 'sovereign' ? GUARD + 1 : 11)) return setOrder(u, { k: 'move', x: o.ret[0], y: o.ret[1] });
  // soldiers hacking at a building should turn on troops that show up
  if (o.am && t.k === 'b' && !s.bldOnly && (G.tick + u.id) % 8 === 0) { const f = findFoe(G, u, s.los, false); if (f?.k === 'u') return setOrder(u, { ...o, id: f.id }); }
  const hunt = t.k === 'w' && u.t === 'settler', rect = rectOf(t), reach = hunt ? 3.2 : s.rng || (t.k === 'b' ? .78 : .85), d = rectDist(u.x, u.y, rect);
  if (s.minr && d < s.minr) { if (o.auto || o.am) next(); return; }
  if (u.stance && d > reach + .1 && o.auto) return setOrder(u, null);
  const m = moveTo(G, u, rect, reach);
  if (m < 0) {
    let b = null, bd = 5; for (const z of G.blds) if (hostile(G, z.o, u.o) && z.id !== o.id && !z.holy && !BLDS[z.t].walk) { const q = rectDist(u.x, u.y, rectOf(z)); if (q < bd) { bd = q; b = z; } }
    return b ? setOrder(u, { ...o, id: b.id }) : setOrder(u, o.am || null);
  }
  if (m === 1) {
    const [tx, ty] = center(t), l = hypot(tx - u.x, ty - u.y) || 1; u.dx = (tx - u.x) / l; u.dy = (ty - u.y) / l; u.act = 'attack';
    if (u.cool <= 0) {
      u.cool = s.rel; u.at = G.tick; const mul = u.buff > G.tick ? 1.25 : 1;
      G.ev.push({ e: s.rng ? (s.aoe ? 'sling' : 'shoot') : s.bldOnly ? 'ram' : 'hit', x: u.x, y: u.y });
      if (hunt) fire(G, u, { atk: s.atk, type: 'p' }, t, 1, .5); else if (s.rng) fire(G, u, s, t, mul, .5); else hurt(G, { o: u.o, atk: s.atk, type: 'm', bonus: s.bonus, id: u.id }, t, mul);
    }
  }
}

// ---------- settlers ----------
export function findRes(G, u, r, cx, cy, rad = 12) {
  const n = G.n, code = RCODE[r], max = r === 'wood' ? 2 : 3; let best = -1, bs = 1e9;
  for (let y = Math.max(0, (cy - rad) | 0); y <= Math.min(n - 1, cy + rad); y++) for (let x = Math.max(0, (cx - rad) | 0); x <= Math.min(n - 1, cx + rad); x++) {
    const t = y * n + x; if (G.res[t] !== code) continue;
    const s = hypot(x + .5 - cx, y + .5 - cy) + .4 * hypot(x + .5 - u.x, y + .5 - u.y) + ((G.wk.get(t) || 0) >= max ? 6 : 0); if (s >= bs) continue;
    if (G.exps[u.o] && !G.exps[u.o][t]) continue;
    let open = false; for (let j = -1; j <= 1 && !open; j++) for (let i = -1; i <= 1; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < n && b < n && G.pass[u.o](b * n + a)) { open = true; break; } }
    if (open) { bs = s; best = t; }
  }
  return best;
}
export function nearestDrop(G, u, r) {
  let best = null, bd = 1e9; for (const b of G.blds) if (b.o === u.o && b.done && BLDS[b.t].drop?.includes(r)) { const d = rectDist(u.x, u.y, rectOf(b)); if (d < bd) { bd = d; best = b; } }
  return best;
}
function deposit(G, u) { // true when finished dropping off, null when impossible
  const c = u.carry; if (!c || c.n < .5) { u.carry = null; return true; }
  let b = G.byId.get(u.drop); if (!b || !BLDS[b.t].drop?.includes(c.r)) { b = nearestDrop(G, u, c.r); if (!b) return null; u.drop = b.id; u.path = null; }
  const m = moveTo(G, u, rectOf(b), .78);
  if (m === 1) { G.P[u.o].res[c.r] += c.n; G.P[u.o].gathered += c.n; u.carry = null; u.drop = 0; u.tries = 0; return true; }
  if (m < 0) { u.drop = 0; return null; } return false;
}
const gatherRate = (G, u, r) => RATE[r] * G.P[u.o].gr[r] * (G.P[u.o].harvest > G.tick ? 1.35 : 1) * TICK;
function stepGather(G, u) {
  const o = u.order, n = G.n, cap = G.P[u.o].carry;
  if (u.carry && (u.carry.n >= cap || (u.carry.r !== o.r && u.carry.n > .5) || o.back)) {
    o.back = 1; const r = deposit(G, u); if (r === null) { u.idleWhy = 'nodrop'; return setOrder(u, null); } if (r) { o.back = 0; u.path = null; if (o.last) setOrder(u, null); } return;
  }
  o.back = 0;
  if (G.res[o.tile] !== RCODE[o.r]) {
    const t = findRes(G, u, o.r, o.tile % n + .5, ((o.tile / n) | 0) + .5);
    if (t < 0) { if (u.carry) { o.back = 1; o.last = 1; return; } return setOrder(u, null); }
    o.tile = t; u.path = null; u.tries = 0; G.wk.set(t, (G.wk.get(t) || 0) + 1);
  }
  const x = o.tile % n, y = (o.tile / n) | 0, m = moveTo(G, u, { x0: x, y0: y, x1: x + 1, y1: y + 1 }, .72);
  if (m < 0) {
    if ((o.fail = (o.fail || 0) + 1) > 4) return setOrder(u, null);
    G.wk.set(o.tile, 9); const t = findRes(G, u, o.r, u.x, u.y, 14); if (t >= 0) o.tile = t; return;
  }
  if (m === 1) {
    u.act = 'work'; u.dx = x + .5 - u.x; u.dy = y + .5 - u.y; const k = Math.min(gatherRate(G, u, o.r), G.amt[o.tile]);
    if (!u.carry || u.carry.r !== o.r) u.carry = { r: o.r, n: 0 }; u.carry.n += k; G.amt[o.tile] -= k; o.fail = 0;
    if (G.amt[o.tile] <= .001) { G.res[o.tile] = 0; G.amt[o.tile] = 0; delete G.meat[o.tile]; G.ev.push({ e: 'gone', tile: o.tile, r: o.r }); }
    if ((G.tick + u.id) % 11 === 0) G.ev.push({ e: o.r === 'wood' ? 'chop' : o.r === 'food' ? 'pickb' : 'mine', x: u.x, y: u.y });
  }
}
export const farmerOf = (G, b) => { const u = G.byId.get(b.wkr); return u && u.order?.k === 'farm' && u.order.id === b.id ? u : null; };
export function freeFarm(G, o, x, y, r = 12) {
  let best = null, bd = r; for (const b of G.blds) if (b.o === o && b.t === 'farm' && b.done && !farmerOf(G, b)) { const d = hypot(b.x + 1.5 - x, b.y + 1.5 - y); if (d < bd) { bd = d; best = b; } } return best;
}
function stepFarm(G, u) {
  const o = u.order, b = G.byId.get(o.id);
  if (u.carry && (u.carry.n >= G.P[u.o].carry || u.carry.r !== 'food' || o.back)) { o.back = 1; const r = deposit(G, u); if (r === null) return setOrder(u, null); if (r) o.back = 0; return; }
  if (!b || b.t !== 'farm') { const f = freeFarm(G, u.o, u.x, u.y); return setOrder(u, f ? { k: 'farm', id: f.id } : null); }
  const w = farmerOf(G, b); if (w && w !== u) { const f = freeFarm(G, u.o, u.x, u.y); return setOrder(u, f ? { k: 'farm', id: f.id } : null); }
  b.wkr = u.id; const a = ((G.tick / 70) | 0) + u.id, px = b.x + 1.5 + cos(a * 2.4) * .9, py = b.y + 1.5 + sin(a * 2.4) * .9;
  const m = moveTo(G, u, { x0: px, y0: py, x1: px, y1: py }, .3), inside = rectDist(u.x, u.y, rectOf(b)) <= 0;
  if (m === 1 || (m < 0 && inside)) { u.tries = 0; o.fail = 0; } // one awkward spot is no reason to stop farming
  else if (m < 0 && (o.fail = (o.fail || 0) + 1) > 4) return setOrder(u, null);
  if (inside) {
    if (m) u.act = 'work'; if (!u.carry) u.carry = { r: 'food', n: 0 }; u.carry.n += gatherRate(G, u, 'food') * .85;
    if ((G.tick + u.id) % 16 === 0) G.ev.push({ e: 'hoe', x: u.x, y: u.y });
  }
}
// a site nobody can walk to: the computer gives it up, a person's settlers move on
function cutOff(G, u, b) {
  if (G.P[u.o].ai && !b.done && (b.far = (b.far || 0) + 1) > 2) { const p = G.P[u.o], c = stat(G, b).cost; for (const r in c) p.res[r] += c[r] * (1 - b.prog); removeBld(G, b); }
  afterBuild(G, u, null, b);
}
function afterBuild(G, u, b, skip) {
  let best = null, bd = 9; for (const z of G.blds) if (z.o === u.o && !z.done && z !== skip) { const d = rectDist(u.x, u.y, rectOf(z)) + z.nbl * 3; if (d < bd) { bd = d; best = z; } }
  if (best) return setOrder(u, { k: 'build', id: best.id });
  if (b?.t === 'farm' && !farmerOf(G, b)) { b.wkr = u.id; return setOrder(u, { k: 'farm', id: b.id }); }
  if (b?.t === 'farm') { const f = freeFarm(G, u.o, u.x, u.y, 8); if (f) return setOrder(u, { k: 'farm', id: f.id }); }
  for (const r of (b && b.t !== 'hall' && BLDS[b.t].drop) || []) { const t = findRes(G, u, r, b.x + 1, b.y + 1, 9); if (t >= 0) return setOrder(u, { k: 'gather', r, tile: t }); }
  setOrder(u, null);
}
function stepBuild(G, u) {
  const b = G.byId.get(u.order.id); if (!b || b.o !== u.o) return afterBuild(G, u); const s = stat(G, b);
  if (b.done && b.hp >= s.hp) return afterBuild(G, u, b);
  const m = moveTo(G, u, rectOf(b), .78); if (m < 0) return cutOff(G, u, b); if (!m) return;
  u.act = 'work'; const [cx, cy] = center(b); u.dx = cx - u.x; u.dy = cy - u.y; b.nb++;
  if ((G.tick + u.id) % 9 === 0) G.ev.push({ e: 'hammer', x: u.x, y: u.y });
  const n = Math.max(1, b.nbl), share = (n + 2) / (3 * n) * TICK / s.time;
  if (!b.done) { b.prog += share; b.hp = Math.min(s.hp, b.hp + s.hp * .92 * share); if (b.prog >= 1) { b.prog = 1; b.done = true; recount(G); G.ev.push({ e: 'built', o: b.o, t: b.t, x: cx, y: cy }); } }
  else { // repair: a third of the price for a full rebuild
    const f = share * .7, p = G.P[u.o], c = {}; for (const r in s.cost) c[r] = s.cost[r] * f / 3; if (!pay(p, c)) return setOrder(u, null); b.hp = Math.min(s.hp, b.hp + s.hp * f);
  }
}

// ---------- per-entity step ----------
function stepUnit(G, u) {
  if (u.cool > 0) u.cool -= TICK; if (u.gar) return; const o = u.order, s = stat(G, u); u.act = 'idle';
  if (u.t === 'sovereign' && u.hp < s.hp && G.tick - (u.hurt || -999) > 80) u.hp = Math.min(s.hp, u.hp + .08);
  if (!o) {
    if ((G.tick + u.id) % 5) return;
    if (s.heal) { forNear(G, u.x, u.y, 7, v => { if (!u.order && v.o === u.o && v !== u && v.hp < stat(G, v).hp - 1 && !UNITS[v.t].tags.includes('siege')) setOrder(u, { k: 'heal', id: v.id, auto: 1 }); }); return; }
    if (u.t === 'settler' || s.bldOnly) return; const f = findFoe(G, u, u.stance ? (s.rng || 1.2) : eye(u, s), false);
    if (f) setOrder(u, { k: 'attack', id: f.id, auto: 1, ret: [u.x, u.y] }); return;
  }
  switch (o.k) {
    case 'move': if (moveTo(G, u, { x0: o.x, y0: o.y, x1: o.x, y1: o.y }, .15)) setOrder(u, null); break;
    case 'amove': {
      if (UNITS[u.t].atk && u.t !== 'settler' && (G.tick + u.id) % 5 === 0) { const f = findFoe(G, u, s.los, true); if (f) { setOrder(u, { k: 'attack', id: f.id, auto: 1, am: { ...o } }); break; } }
      const m = moveTo(G, u, { x0: o.x, y0: o.y, x1: o.x, y1: o.y }, .4);
      if (m < 0 && UNITS[u.t].atk) { let b = null, bd = 6; for (const z of G.blds) if (hostile(G, z.o, u.o) && !z.holy && !BLDS[z.t].walk) { const q = rectDist(u.x, u.y, rectOf(z)); if (q < bd) { bd = q; b = z; } } setOrder(u, b ? { k: 'attack', id: b.id, auto: 1, am: { ...o } } : null); }
      else if (m) setOrder(u, null); break;
    }
    case 'attack': stepAttack(G, u); break;
    case 'gather': stepGather(G, u); break;
    case 'farm': stepFarm(G, u); break;
    case 'build': stepBuild(G, u); break;
    case 'drop': if (deposit(G, u) !== false) setOrder(u, null); break;
    case 'heal': {
      const t = G.byId.get(o.id); if (!t || t.gar || t.hp >= stat(G, t).hp) { setOrder(u, null); break; }
      const m = moveTo(G, u, rectOf(t), s.rng || 3); if (m < 0) setOrder(u, null);
      if (m === 1) { u.act = 'attack'; t.hp = Math.min(stat(G, t).hp, t.hp + (s.heal || 0) * TICK); if (u.cool <= 0) { u.cool = 1; u.at = G.tick; G.ev.push({ e: 'heal', x: t.x, y: t.y }); } } break;
    }
    case 'garrison': {
      const b = G.byId.get(o.id); if (!b || !b.done || b.o !== u.o || b.gar.length >= (BLDS[b.t].gar || 0)) { setOrder(u, null); break; }
      const m = moveTo(G, u, rectOf(b), .8); if (m < 0) setOrder(u, null);
      if (m === 1) { if (u.carry && BLDS[b.t].drop?.includes(u.carry.r)) { G.P[u.o].res[u.carry.r] += u.carry.n; u.carry = null; } u.gar = b.id; b.gar.push(u.id); [u.x, u.y] = center(b); setOrder(u, null); } break;
    }
    default: setOrder(u, null);
  }
}
function stepBld(G, b) {
  b.nbl = b.nb; b.nb = 0; if (!b.done) return; const p = G.P[b.o], s = stat(G, b);
  if (b.cool > 0) b.cool -= TICK;
  if (s.atk && b.cool <= 0 && (G.tick + b.id) % 3 === 0) {
    let t = null, bd = 1e9; const cx = b.x + b.s / 2, cy = b.y + b.s / 2, r = s.rng + b.s / 2;
    forNear(G, cx, cy, r, u => { if (!hostile(G, u.o, b.o)) return; const d = hypot(u.x - cx, u.y - cy) + (UNITS[u.t].tags.includes('siege') ? 20 : 0) - (u.t === 'sovereign' ? 3 : 0); if (d < bd) { bd = d; t = u; } });
    if (t) {
      b.cool = 2; let k = s.arrows; for (const id of b.gar) { const u = G.byId.get(id); k += UNITS[u.t].type === 'p' ? 1 : u.t === 'settler' ? .5 : 0; }
      for (let i = 0; i < Math.min(s.maxA, k | 0); i++) fire(G, b, s, t, 1, 1.6 + (i % 3) * .3); G.ev.push({ e: 'shoot', x: cx, y: cy });
    }
  }
  for (const id of b.gar) { const u = G.byId.get(id), h = stat(G, u).hp; if (u.hp < h) u.hp = Math.min(h, u.hp + .25); }
  const q = b.q[0]; if (!q) return;
  if (q.kind === 'unit' && p.pop >= p.cap) { b.stall = 1; return; } b.stall = 0;
  q.left -= TICK; if (q.left > 0) return; b.q.shift();
  if (q.kind === 'unit') {
    const r = b.rally, a = r ? atan2(r.y - b.y - b.s / 2, r.x - b.x - b.s / 2) : .8;
    const u = spawn(G, b.o, q.key, b.x + b.s / 2 + cos(a) * (b.s / 2 + .7), b.y + b.s / 2 + sin(a) * (b.s / 2 + .7)); p.pop++;
    G.ev.push({ e: 'trained', o: b.o, t: q.key, x: u.x, y: u.y });
    if (r) {
      const t = (r.y | 0) * G.n + (r.x | 0), z = G.byId.get(G.occ[t]);
      if (u.t === 'settler' && G.res[t]) setOrder(u, { k: 'gather', r: RNAME[G.res[t]], tile: t });
      else if (u.t === 'settler' && z?.o === u.o && z.t === 'farm') setOrder(u, { k: 'farm', id: z.id });
      else setOrder(u, { k: 'move', x: r.x + (u.id % 5 - 2) * .5, y: r.y + (u.id % 3 - 1) * .5 });
    }
  } else if (q.kind === 'tech') { p.tech[q.key] = 1; calcStats(G, p); G.ev.push({ e: 'tech', o: b.o, k: q.key }); }
  else { p.age++; calcStats(G, p); G.ev.push({ e: 'age', o: b.o, age: p.age }); }
}
function markSeen(G) {
  if (!G.viss[G.human]) return; const { vis, n } = G;
  for (const b of G.blds) if (!b.seen && b.o !== G.human) for (let j = 0; j < b.s && !b.seen; j++) for (let i = 0; i < b.s; i++) if (vis[(b.y + j) * n + b.x + i]) { b.seen = 1; break; }
}
export function sight(G, e, vis, exp) { // everything within sight of one unit or building
  const n = G.n, [cx, cy] = center(e), r = e.k === 'b' && !e.done ? 2 : stat(G, e).los + (e.s || 0) / 2, r2 = r * r;
  for (let y = Math.max(0, (cy - r) | 0); y <= Math.min(n - 1, cy + r); y++) for (let x = Math.max(0, (cx - r) | 0); x <= Math.min(n - 1, cx + r); x++)
    if ((x + .5 - cx) ** 2 + (y + .5 - cy) ** 2 <= r2) { vis[y * n + x] = 1; exp[y * n + x] = 1; }
}
export function updateVis(G) {
  for (const i in G.viss) G.viss[i].fill(0);
  for (const l of [G.units, G.blds]) for (const e of l) {
    const vis = G.viss[e.o]; if (!vis || (e.k === 'u' && e.gar)) continue;
    sight(G, e, vis, G.exps[e.o]);
  }
  markSeen(G);
}
// fingerprint for spotting two devices drifting apart
const F = new Float64Array(1), U = new Uint32Array(F.buffer);
export function checksum(G) {
  let h = G.tick | 0; const add = v => { F[0] = v || 0; h = Math.imul(h ^ U[0], 16777619); h = Math.imul(h ^ U[1], 16777619); h ^= h >>> 13; };
  add(G.rs); add(G.nid); add(G.proj.length); for (const u of G.units) { add(u.id); add(u.x); add(u.y); add(u.hp); } for (const b of G.blds) { add(b.id); add(b.hp); add(b.q.length); }
  add(G.ws); for (const w of G.wild) { add(w.x); add(w.y); add(w.hp); }
  for (const p of G.P) { for (const r of RES) add(p.res[r]); add(p.age); add(p.pop); add(p.liege ?? -1); } return h >>> 0;
}

// ---------- player actions ----------
// The one way in for anything a person does, on this device or another. Input
// may come from the network, so nothing in it is trusted.
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
export function apply(G, pi, c) {
  const p = G.P[pi]; if (!p?.alive || G.over || !c || typeof c !== 'object') return false;
  const list = (Array.isArray(c.ids) ? c.ids.slice(0, 200) : []).map(i => G.byId.get(i)).filter(e => e && e.o === pi), us = [...new Set(list.filter(e => e.k === 'u' && !e.gar))], bs = [...new Set(list.filter(e => e.k === 'b'))];
  const ids = us.map(u => u.id), S = us.filter(u => u.t === 'settler'), sid = S.map(u => u.id), b = bs[0], t = G.byId.get(c.id), mine = t && t.o === pi && t.k === 'b' ? t : null;
  const okXY = Number.isFinite(c.x) && Number.isFinite(c.y), x = Math.max(.3, Math.min(G.n - .3, c.x)), y = Math.max(.3, Math.min(G.n - .3, c.y));
  switch (c.t) {
    case 'move': case 'amove': if (okXY) command(G, ids, { k: c.t, x, y }); break;
    case 'attack': if (t?.holy) { G.ev.push({ e: 'news', k: 'holy' }); return false; } if (t && t.o !== pi) command(G, ids, { k: 'attack', id: t.id }); break;
    case 'stop': command(G, ids, { k: 'stop' }); break;
    case 'build': if (mine) command(G, sid, { k: 'build', id: t.id }); break;
    case 'garrison': if (mine && BLDS[t.t].gar) command(G, ids, { k: 'garrison', id: t.id }); break;
    case 'drop': if (mine) for (const u of S) if (u.carry && BLDS[t.t].drop?.includes(u.carry.r)) { u.drop = t.id; setOrder(u, { k: 'drop' }); } break;
    case 'farm': { if (mine?.t !== 'farm') break; let f = t; for (const u of S) { if (f) { f.wkr = u.id; setOrder(u, { k: 'farm', id: f.id }); } f = freeFarm(G, pi, t.x + 1.5, t.y + 1.5, 12); } break; }
    case 'gather': {
      const r = Number.isInteger(c.tile) && RNAME[G.res[c.tile]]; if (!r) break; const tx = c.tile % G.n + .5, ty = (c.tile / G.n | 0) + .5;
      for (const u of S) { const q = findRes(G, u, r, tx, ty, 4), z = S.length > 1 && q >= 0 ? q : c.tile; G.wk.set(z, (G.wk.get(z) || 0) + 1); setOrder(u, { k: 'gather', r, tile: z }); }
      const rest = ids.filter(i => !sid.includes(i)); if (rest.length) command(G, rest, { k: 'move', x: tx, y: ty }); break;
    }
    case 'shelter': for (const u of us) {
      if (UNITS[u.t].tags.includes('siege')) continue;
      const h = G.blds.filter(z => z.o === pi && z.done && BLDS[z.t].gar > z.gar.length).sort((a, d) => (u.t === 'sovereign' ? (d.t === 'keep') - (a.t === 'keep') : 0) || hypot(a.x - u.x, a.y - u.y) - hypot(d.x - u.x, d.y - u.y))[0]; if (h) setOrder(u, { k: 'garrison', id: h.id });
    } break;
    case 'stance': for (const u of us) u.stance = c.on ? 1 : 0; break;
    case 'place': {
      if (!BUILD_MENU.includes(c.b) || !Array.isArray(c.at)) return false; let first = null;
      for (const q of c.at.slice(0, 61)) if (Array.isArray(q) && Number.isInteger(q[0]) && Number.isInteger(q[1])) { const z = place(G, pi, c.b, q[0], q[1]); first ||= z; }
      if (!first) return false; let crew = S; if (c.b === 'farm') crew = S.filter(u => !(u.order?.k === 'farm' || (u.order?.k === 'build' && G.byId.get(u.order.id)?.t === 'farm'))).slice(0, 1);
      if (crew.length) command(G, crew.map(u => u.id), { k: 'build', id: first.id }); return true;
    }
    case 'train': {
      if (!b?.done) return false; const k = c.key;
      if (c.kind === 'unit' ? !(has(UNITS, k) && UNITS[k].at === b.t && (!UNITS[k].civ || UNITS[k].civ === p.civ)) : c.kind === 'tech' ? !(has(TECHS, k) && TECHS[k].at === b.t) : !(c.kind === 'age' && b.t === 'hall')) return false; return train(G, b.id, c.kind, k);
    }
    case 'cancel': if (b && Number.isInteger(c.i) && c.i >= 0) cancel(G, b.id, c.i); break;
    case 'rally': if (okXY) for (const z of bs) z.rally = { x, y }; break;
    case 'out': for (const z of bs) ungarrison(G, z.id); p.bell = false; break;
    case 'bell': p.bell = !!c.on; ringBell(G, pi, p.bell); break;
    case 'swap': return ['food', 'wood', 'stone'].includes(c.r) && swap(G, pi, c.r, !!c.buy);
    case 'decree': return has(DECREES, c.key) && decree(G, pi, c.key);
    case 'scrap': for (const e of list) { if (e.t === 'sovereign' || e.t === 'keep' || !G.byId.has(e.id)) continue; if (e.k === 'b' && !e.done) { const s = stat(G, e).cost; for (const r in s) p.res[r] += s[r] * (1 - e.prog); } kill(G, e); } break;
    case 'resign': { const s = sovereignOf(G, pi); if (s) kill(G, s); break; }
    default: return false;
  }
  return true;
}
// hand a realm to the computer when its player leaves, and back if they return
export function takeover(G, pi, on) { const p = G.P[pi]; if (!p?.hum || !p.alive || !!p.ai === !!on) return; p.ai = on ? { diff: 'knight' } : null; if (on) { initAI(G, p); p.ai.next += G.tick * TICK * .5; } calcStats(G, p); }

export function step(G) {
  if (G.over) return; G.tick++; G.budget = 10; rehash(G);
  if (G.tick % 10 === 0) { G.wk.clear(); for (const u of G.units) if (u.order?.k === 'gather') G.wk.set(u.order.tile, (G.wk.get(u.order.tile) || 0) + 1); }
  const us = G.units.slice(), k = us.length, off = k ? (G.tick * 7) % k : 0;
  for (let i = 0; i < k; i++) { const u = us[(i + off) % k]; if (G.byId.has(u.id)) stepUnit(G, u); }
  separate(G); for (const b of G.blds.slice()) if (G.byId.has(b.id)) stepBld(G, b); stepProj(G);
  for (const p of G.P) if (p.ai && p.alive && (G.tick + p.i * 3) % 10 === 0) stepAI(G, p);
  if (G.tick % 300 === 0) for (const p of G.P) if (p.civ === 'correggio' && p.alive) { const n = 12 * (1 + Math.min(3, countB(G, p.i, 'market'))), b = G.blds.find(z => z.o === p.i && z.t === 'market' && z.done) || G.blds.find(z => z.o === p.i); p.res.gold += n; if (b) G.ev.push({ e: 'pay', o: p.i, x: b.x + b.s / 2, y: b.y + b.s / 2, n }); } // river tolls
  for (const p of G.P) if (p.calm && (G.tick + p.i * 3) % 10 === 0) stepVillage(G, p);
  stepWild(G); if (G.opts.scen && G.tick % 10 === 0) stepScen(G);
  if (G.tick % 3 === 0) updateVis(G);
}
