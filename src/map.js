import { atan2, cos, hypot, sin } from './dmath.js';
import { MAPS, RCODE } from './data.js';
import { VIEWS, RIVERS, RIDGES, toGrid, along } from './geo.js';
import { cityLand } from './city.js';
export { along };
export function rng(G) { // mulberry32, state kept in G so saves replay identically
  let t = (G.rs = (G.rs + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function noise(G, n, cell) {
  const m = Math.ceil(n / cell) + 2, v = Array.from({ length: m * m }, () => rng(G));
  const s = t => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = x / cell, fy = y / cell, ix = fx | 0, iy = fy | 0, a = s(fx - ix), b = s(fy - iy);
    const p = (i, j) => v[(iy + j) * m + ix + i];
    return (p(0, 0) * (1 - a) + p(1, 0) * a) * (1 - b) + (p(0, 1) * (1 - a) + p(1, 1) * a) * b;
  };
}
export const GRASS = 0, MEADOW = 1, EARTH = 2, WATER = 3, SAND = 4, PEAK = 5, PAVE = 6, BRIDGE = 7;
export const barred = t => t === WATER || t === PEAK;
export const AMT = [0, 110, 130, 700, 350];

// which of a map's villages have room, given the powers in play
export function openVillages(G, civs) {
  const m = MAPS[G.opts.map], v = VIEWS[m.view]; if (!m.villages || !v?.seats) return []; const at = toGrid(v, G.n), seats = civs.map(c => at(v.seats[c]));
  return v.villages.map((q, i) => i).filter(i => { const [x, y] = at(v.villages[i]); return seats.every(s => hypot(s[0] - x, s[1] - y) >= 19); });
}
export function makeMap(G, players, civs, open = []) {
  const n = G.n, m = MAPS[G.opts.map], R = () => rng(G);
  G.ter = new Uint8Array(n * n); G.res = new Uint8Array(n * n); G.amt = new Float32Array(n * n); G.occ = new Int32Array(n * n);
  const f1 = noise(G, n, 11), f2 = noise(G, n, 4), w1 = noise(G, n, 15), w2 = noise(G, n, 5), g1 = noise(G, n, 9);
  const starts = [], rot = R() * 6.283, rad = n / 2 - 15;
  for (let i = 0; i < players; i++) {
    const a = rot + i * 6.2832 / players;
    // stretch the circle towards the corners so bases use the whole square
    const c = cos(a), s = sin(a), k = Math.min(1.25, 1 / Math.max(Math.abs(c), Math.abs(s)));
    starts.push({ x: Math.round(n / 2 + c * rad * k), y: Math.round(n / 2 + s * rad * k) });
  }
  const view = VIEWS[m.view], grid = view && toGrid(view, n), at = q => { const [x, y] = grid(q); return { x: Math.round(x), y: Math.round(y) }; };
  if (view) starts.splice(0, players, ...(view.seats ? [...civs.map(c => view.seats[c]), ...open.map(i => view.villages[i])].map(at) : (view.cells || [view.from, view.to, ...(view.villages || [])]).slice(0, players).map(at)));
  const near = (x, y) => Math.min(...starts.map(s => hypot(s.x - x, s.y - y)));
  const put = (x, y, r) => {
    if (x < 1 || y < 1 || x >= n - 1 || y >= n - 1) return false;
    const i = y * n + x; if (barred(G.ter[i]) || G.res[i]) return false;
    G.res[i] = r; G.amt[i] = AMT[r]; return true;
  };
  if (view) land(G, view, grid, { near, put, R, f1, f2, w1, w2, g1 });
  else for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, d = near(x, y), g = g1(x, y);
    G.ter[i] = g > .66 ? MEADOW : g < .2 ? EARTH : GRASS;
    if (m.water && d > 14 && w1(x, y) * .8 + w2(x, y) * .2 > m.water) G.ter[i] = WATER;
  }
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
    const i = y * n + x; if (G.ter[i] === WATER) continue;
    if ([i - 1, i + 1, i - n, i + n].some(j => G.ter[j] === WATER)) G.ter[i] = SAND;
  }
  if (!view) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, d = near(x, y); if (d < 11.5 || G.ter[i] > 2) continue;
    if (f1(x, y) * .7 + f2(x, y) * .3 > m.forest || (d > 15 && R() < .008)) put(x, y, RCODE.wood);
  }
  const blob = (cx, cy, r, count) => {
    const q = [[cx, cy]]; let guard = 0;
    while (count > 0 && q.length && guard++ < 300) {
      const [x, y] = q.splice((R() * q.length) | 0, 1)[0];
      if (put(x, y, r)) count--;
      if (guard < 200) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (R() < .75) q.push([x + a, y + b]);
    }
  };
  const around = (s, a, d) => [Math.round(s.x + cos(a) * d), Math.round(s.y + sin(a) * d)];
  for (const s of starts) {
    // keep goes toward the map centre, so economy sits behind and beside it
    const front = atan2(n / 2 - s.y, n / 2 - s.x); s.front = front;
    const slots = [1.0, 1.9, 2.8, -1.0, -1.9];
    for (let i = slots.length - 1; i; i--) { const j = (R() * (i + 1)) | 0;[slots[i], slots[j]] = [slots[j], slots[i]]; }
    blob(...around(s, front + slots[0], 7.5), RCODE.food, 7);
    blob(...around(s, front + slots[1], 8.5), RCODE.gold, 6);
    blob(...around(s, front + slots[2], 8.5), RCODE.stone, 5);
    blob(...around(s, front + slots[3], 11.5), RCODE.wood, 26);
    blob(...around(s, front + slots[4], 11.5), RCODE.wood, 26);
    blob(...around(s, front + .5, 15), RCODE.gold, 5);
  }
  for (let k = 0; k < players * 3; k++) {
    const x = 5 + (R() * (n - 10)) | 0, y = 5 + (R() * (n - 10)) | 0;
    if (near(x, y) < 17) continue;
    blob(x, y, [RCODE.gold, RCODE.stone, RCODE.food][k % 3], 5);
  }
  if (view) { roads(G, view, grid, near); if (view.cells) cityLand(G); return starts; }
  // guarantee a road from every base to the middle
  for (const s of starts) {
    let x = s.x, y = s.y, wob = 0;
    while (hypot(n / 2 - x, n / 2 - y) > 1) {
      wob += (R() - .5) * .5; wob *= .92;
      const a = atan2(n / 2 - y, n / 2 - x) + wob; x += cos(a) * .5; y += sin(a) * .5;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const i = ((y | 0) + dy) * n + (x | 0) + dx;
        if (G.res[i] === RCODE.wood) G.res[i] = G.amt[i] = 0;
        if (G.ter[i] === WATER) G.ter[i] = SAND; else if (!dx && !dy && hypot(s.x - x, s.y - y) > 5) G.ter[i] = EARTH;
      }
    }
  }
  return starts;
}

// ---------- real places ----------
function land(G, v, grid, { near, put, R, f1, f2, w1, w2, g1 }) {
  const n = G.n, wide = v.wide || 1, road = v.roads.map(r => r.map(grid));
  const riv = (v.flow || Object.values(RIVERS)).map(r => ({ w: r.w * wide, deep: r.deep, p: r.p.map(grid) })), km = n / v.R * .7071;
  const crest = v.hills && [[44.62, 9.42], [44.48, 9.49], [44.42, 9.62], [44.40, 9.78], [44.44, 9.90], [44.41, 9.99], [44.37, 10.06], [44.32, 10.16], [44.28, 10.30]].map(grid), foot = v.hills && [[44.90, 9.60], [44.82, 9.92], [44.70, 10.22], [44.62, 10.45]].map(grid);
  const high = v.hills ? RIDGES.map(([w, p]) => [w * km, p.map(grid)]) : [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, d = near(x, y), g = g1(x, y), X = x + .5 + (w1(x, y) - .5) * v.bend, Y = y + .5 + (w2(x, y) - .5) * v.bend * .5; let bank = 99, t = g > .62 ? MEADOW : g < .2 ? EARTH : GRASS;
    for (const r of riv) {
      const [q, s] = along(r.p, X, Y); bank = Math.min(bank, q - r.w); if (q > r.w || (t === WATER)) continue;
      const ford = !r.deep && s % 15 < 4.5; t = d > 8 && !ford && (r.deep || q < .62 + (r.w - 1) * .3) ? WATER : SAND; // torrents are mostly gravel, and can be waded
    }
    G.ter[i] = t; if (t > 2) continue;
    const way = Math.min(...road.map(r => along(r, x + .5, y + .5)[0])), f = f1(x, y) * .6 + f2(x, y) * .4;
    if (v.hills) { // plain, wooded hills, then the Apennine ridge along the south-west
      const c = along(crest, x, y)[0] / km, h = along(foot, x, y)[0] / km, up = Math.max(0, Math.min(1, 1.35 * h / (c + h) - .1)) * (c < 42 ? 1 : 0);
      if (up > .15 && t === MEADOW) G.ter[i] = GRASS;
      const peak = (c < 3.2 && f > .3) || (up > .45 && bank > 4 && f > .63) || high.some(([w, p]) => along(p, x + .5, y + .5)[0] < w * (.55 + f * .8));
      if (d > 13 && way > 2 && bank > 1.2 && peak) { G.ter[i] = PEAK; continue; }
      if (d > 9.5 + g * 7 && way > 1.6 && bank > 1 && (f > .8 - up * .52 || (d > 15 && R() < .008))) put(x, y, RCODE.wood);
    } else if (d > 13 && way > 1.6 && bank > .6 && (f > v.trees || (bank < 3 && R() < .1) || R() < .008)) put(x, y, RCODE.wood); // poplars and willows by the water
  }
}
function roads(G, v, grid, near) {
  const n = G.n, road = v.roads.map(r => r.map(grid));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const q = Math.min(...road.map(r => along(r, x + .5, y + .5)[0])); if (q > 1.5) continue; const i = y * n + x;
    if (G.res[i] === RCODE.wood) G.res[i] = G.amt[i] = 0; if (barred(G.ter[i])) G.ter[i] = G.ter[i] === WATER ? SAND : EARTH; else if (q < .75 && G.ter[i] !== SAND && near(x, y) > 5) G.ter[i] = EARTH;
  }
}
