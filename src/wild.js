// Wild animals. They belong to nobody and live far from every town. Deer run,
// boar fight back, wolves go for lone settlers. They have their own random
// numbers, so they never disturb the rest of the match.
import { WILD, TICK } from './data.js';
import { cos, sin, hypot } from './dmath.js';
import { barred } from './map.js';
import { forNear, hurt, setOrder } from './sim.js';

const roll = G => { let t = (G.ws = (G.ws + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const free = (G, x, y) => { if (x < 1 || y < 1 || x >= G.n - 1 || y >= G.n - 1) return false; const t = (y | 0) * G.n + (x | 0); return !barred(G.ter[t]) && !G.res[t] && !G.occ[t]; };
export function addWild(G, t, x, y) { const w = { id: G.nid++, k: 'w', t, o: -1, x, y, hx: x, hy: y, hp: WILD[t].hp, dx: 1, dy: 0, act: 'idle', at: -99, cool: 0, wait: 0, tx: x, ty: y, foe: 0, run: 0 }; G.wild.push(w); G.byId.set(w.id, w); return w; }
export function stock(G) {
  G.wild = []; G.meat = {}; G.ws = G.rs ^ 0x51ED270B; const n = G.n, far = (x, y) => Math.min(...G.P.map(p => hypot(p.start.x - x, p.start.y - y))), herds = [];
  for (let k = 0, want = Math.max(3, Math.round(n * n / 1900)); k < 900 && herds.length < want; k++) {
    const x = 3 + roll(G) * (n - 6), y = 3 + roll(G) * (n - 6), d = far(x, y); if (d < 21 || !free(G, x, y) || herds.some(h => hypot(h[0] - x, h[1] - y) < 11)) continue;
    let wood = 0; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const a = (x | 0) + i, b = (y | 0) + j; if (a >= 0 && b >= 0 && a < n && b < n && (G.res[b * n + a] === 1 || G.ter[b * n + a] === 5)) wood++; }
    const t = ['deer', 'wolf', 'boar', 'deer'][herds.length % 4]; if (t === 'wolf' && k < 700 && (wood < 5 || d < 24)) continue; herds.push([x, y, t]); // wolves keep to the woods
    for (let i = 0, m = t === 'deer' ? 3 : 2; i < m; i++) { const a = x + (i ? roll(G) * 3 - 1.5 : 0), b = y + (i ? roll(G) * 3 - 1.5 : 0); if (free(G, a, b)) addWild(G, t, a, b); }
  }
}
export function hurtWild(G, src, w, d) {
  w.hp -= Math.max(1, d); const by = G.byId.get(src.id);
  if (w.hp > 0) { if (w.t === 'deer') { for (const v of G.wild) if (v.t === 'deer' && by && hypot(v.x - w.x, v.y - w.y) < 5) flee(G, v, by); } else for (const v of G.wild) if (v.t === w.t && !v.foe && by?.k === 'u' && hypot(v.x - w.x, v.y - w.y) < 5) v.foe = by.id; return; }
  G.byId.delete(w.id); G.wild.splice(G.wild.indexOf(w), 1); G.ev.push({ e: 'hunted', x: w.x, y: w.y, t: w.t }); const food = WILD[w.t].food, n = G.n; if (!food) return;
  let at = -1, bd = 1e9; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (free(G, w.x + i, w.y + j)) { const q = i * i + j * j; if (q < bd) { bd = q; at = ((w.y + j) | 0) * n + ((w.x + i) | 0); } }
  if (at < 0) return; G.res[at] = 2; G.amt[at] = food; G.meat[at] = w.t;
  for (const u of G.units) if (u.t === 'settler' && u.order?.k === 'attack' && u.order.id === w.id) setOrder(u, { k: 'gather', r: 'food', tile: at });
}
function flee(G, w, u) { const l = hypot(w.x - u.x, w.y - u.y) || 1; for (let k = 0; k < 8; k++) { const a = (k % 2 ? 1 : -1) * k * .4, c = (w.x - u.x) / l, s = (w.y - u.y) / l, x = w.x + (c * cos(a) - s * sin(a)) * 4, y = w.y + (c * sin(a) + s * cos(a)) * 4; if (free(G, x, y)) { w.tx = x; w.ty = y; w.run = 1; w.wait = 0; return; } } }
export function stepWild(G) {
  for (const w of G.wild.slice()) {
    const s = WILD[w.t]; w.act = 'idle'; if (w.cool > 0) w.cool -= TICK;
    if (w.t === 'wolf' && !w.foe && (G.tick + w.id) % 7 === 0) { let bd = 5; forNear(G, w.x, w.y, 5, u => { if (u.t !== 'settler' || hypot(u.x - w.hx, u.y - w.hy) > 9) return; const d = hypot(u.x - w.x, u.y - w.y); if (d < bd) { bd = d; w.foe = u.id; } }); }
    if (w.foe) {
      const u = G.byId.get(w.foe); if (!u || u.gar || hypot(w.x - w.hx, w.y - w.hy) > 11) { w.foe = 0; w.tx = w.hx; w.ty = w.hy; w.run = 1; w.wait = 0; }
      else if (hypot(u.x - w.x, u.y - w.y) < .95) { w.dx = u.x - w.x; w.dy = u.y - w.y; w.act = 'attack'; if (w.cool <= 0) { w.cool = 1.8; w.at = G.tick; G.ev.push({ e: 'hit', x: w.x, y: w.y }); hurt(G, { o: -1, atk: s.atk, type: 'm', id: w.id }, u); } continue; }
      else { w.tx = u.x; w.ty = u.y; w.run = 1; w.wait = 0; }
    }
    if (w.wait > 0) { w.wait -= TICK; continue; }
    const dx = w.tx - w.x, dy = w.ty - w.y, l = hypot(dx, dy), v = (w.run ? s.run : .45) * TICK;
    if (l <= v) { w.run = 0; w.wait = 2 + roll(G) * 7; const a = roll(G) * 6.283, r = 1 + roll(G) * 4; w.tx = w.hx + cos(a) * r; w.ty = w.hy + sin(a) * r; continue; }
    // no route finding: slide round a corner if possible, otherwise think again
    let ok = 0; for (const a of [0, .8, -.8]) { const c = (dx * cos(a) - dy * sin(a)) / l, q = (dx * sin(a) + dy * cos(a)) / l, x = w.x + c * v, y = w.y + q * v; if (free(G, x, y) || (((x | 0) === (w.x | 0)) && ((y | 0) === (w.y | 0)))) { w.x = x; w.y = y; w.dx = c; w.dy = q; w.act = 'walk'; ok = 1; break; } }
    if (!ok) { w.run = 0; w.foe = 0; w.wait = 1; w.tx = w.x; w.ty = w.y; }
  }
}
