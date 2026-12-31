// Every picture in the game is drawn here in code: ink outlines, flat gouache
// colour, gold leaf. Sprites are painted once per size and cached.
import { COLORS, UNITS, BLDS } from './data.js';
export const INK = '#2a1c14', VELLUM = '#efe1c1', LEAF = '#e3b23c';
export const TW = 64, TH = 32;
const STONE = ['#e6dcc6', '#cfc2a8', '#a89a80'], WOODC = ['#c89a62', '#a97a45', '#7e5730'], PLASTER = ['#f6dfa0', '#ecc977', '#c79f52'], BRICK = ['#dfae88', '#c98a62', '#9c6241'], THATCH = ['#dcb560', '#b98f3f'], TILE = ['#c4673f', '#93452a'], SLATE = ['#6d7f8c', '#4d5c68'];
const SS = 2; // supersampling for crisp zoom
const cache = new Map();
function sheet(key, w, h, ox, oy, draw) {
  let s = cache.get(key); if (s) return s;
  const c = document.createElement('canvas'); c.width = Math.ceil(w * SS); c.height = Math.ceil(h * SS);
  const g = c.getContext('2d'); g.scale(SS, SS); g.translate(ox, oy); g.lineJoin = g.lineCap = 'round'; draw(g);
  s = { c, w, h, ox, oy }; cache.set(key, s); return s;
}
const rnd = s => { let t = s * 2654435761 >>> 0; return () => ((t = (t * 1664525 + 1013904223) >>> 0) / 4294967296); };
function poly(g, pts, fill, lw = 1.3, stroke = INK) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = stroke; g.stroke(); } }
function line(g, x0, y0, x1, y1, w = 1, c = INK) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineWidth = w; g.strokeStyle = c; g.stroke(); }
function oval(g, x, y, rx, ry, f, lw = 1.2) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); if (f) { g.fillStyle = f; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); } }

// ---------- isometric solids (tile units, z in pixels) ----------
const P = (x, y, z = 0) => [(x - y) * 32, (x + y) * 16 - z];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function face(g, a, b, c, d, col, tex, r) { // a-b bottom edge, d-c top edge
  poly(g, [a, b, c, d], col); if (!tex) return; g.globalAlpha = .38;
  const q = (u, v) => lerp(lerp(a, b, u), lerp(d, c, u), v), W = Math.hypot(b[0] - a[0], b[1] - a[1]), H = Math.hypot(d[0] - a[0], d[1] - a[1]);
  if (tex === 'brick') { const rows = Math.max(2, H / 7 | 0); for (let i = 1; i < rows; i++) for (let k = 0; k < W / 14; k++) if (r() < .5) { const u = r() * .85, p = q(u, i / rows), e = q(Math.min(1, u + 6 / W + r() * .06), i / rows); line(g, ...p, ...e, .9); } }
  if (tex === 'plank') for (let i = 1; i < W / 6; i++) line(g, ...q(i * 6 / W, 0), ...q(i * 6 / W, 1), .7);
  if (tex === 'straw') for (let i = 0; i < W * H / 60; i++) { const u = r(), v = r() * .8; line(g, ...q(u, v), ...q(u, v + .16), .8); }
  if (tex === 'tile') for (let i = 1; i < H / 6; i++) { const v = i * 6 / H; line(g, ...q(0, v), ...q(1, v), .7); }
  g.globalAlpha = 1;
}
function box(g, x0, y0, x1, y1, z0, z1, m, tex, r) {
  face(g, P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1), m[1], tex, r);
  face(g, P(x1, y1, z0), P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1), m[2], tex, r);
  poly(g, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], m[0]);
}
function gable(g, x0, y0, x1, y1, z, h, m, wall, along, tex, r) {
  const o = .12;
  if (along === 'x') { const my = (y0 + y1) / 2; poly(g, [P(x1, y1, z), P(x1, y0, z), P(x1, my, z + h)], wall[2]); poly(g, [P(x0 - o, y0 - o, z - 2), P(x1 + o, y0 - o, z - 2), P(x1 + o, my, z + h), P(x0 - o, my, z + h)], m[1]); face(g, P(x0 - o, y1 + o, z - 3), P(x1 + o, y1 + o, z - 3), P(x1 + o, my, z + h), P(x0 - o, my, z + h), m[0], tex, r); }
  else { const mx = (x0 + x1) / 2; poly(g, [P(x0, y1, z), P(x1, y1, z), P(mx, y1, z + h)], wall[1]); poly(g, [P(x0 - o, y0 - o, z - 2), P(x0 - o, y1 + o, z - 2), P(mx, y1 + o, z + h), P(mx, y0 - o, z + h)], m[0]); face(g, P(x1 + o, y1 + o, z - 3), P(x1 + o, y0 - o, z - 3), P(mx, y0 - o, z + h), P(mx, y1 + o, z + h), m[1], tex, r); }
}
function spire(g, x0, y0, x1, y1, z, h, m, tex, r) { const o = .1, a = P((x0 + x1) / 2, (y0 + y1) / 2, z + h); x0 -= o; y0 -= o; x1 += o; y1 += o; face(g, P(x0, y1, z), P(x1, y1, z), a, a, m[0], tex, r); face(g, P(x1, y1, z), P(x1, y0, z), a, a, m[1], tex, r); }
// swallow-tailed battlements, as on the castles around Parma
function merlons(g, x0, y0, x1, y1, z, m, n = 4) {
  const w = (x1 - x0) / (n * 2 - 1), d = (y1 - y0) / (n * 2 - 1), H = n > 2 ? 10 : 9;
  const one = (x, y) => { const X = x + w, Y = y + d, h = z + H, v = z + H * .5; poly(g, [P(x, Y, z), P(X, Y, z), P(X, Y, h), P(x + w / 2, Y, v), P(x, Y, h)], m[1], 1); poly(g, [P(X, Y, z), P(X, y, z), P(X, y, h), P(X, y + d / 2, v), P(X, Y, h)], m[2], 1); };
  const at = []; for (let i = 0; i < n; i++) { const a = i * 2; at.push([a, 0], [0, a], [2 * n - 2, a], [a, 2 * n - 2]); }
  [...new Map(at.map(q => [q.join(), q])).values()].sort((p, q) => p[0] + p[1] - q[0] - q[1]).forEach(([i, j]) => one(x0 + i * w, y0 + j * d));
}
const doorL = (g, x, y, w, h, c = '#5b3a22') => { const a = P(x, y), b = P(x + w, y); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(b[0], b[1] - h * .7); g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - h * 1.25, a[0], a[1] - h * .7); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 1.2; g.strokeStyle = INK; g.stroke(); };
const doorR = (g, x, y, w, h, c = '#4a2e1b') => { const a = P(x, y + w), b = P(x, y); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(b[0], b[1] - h * .7); g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - h * 1.25, a[0], a[1] - h * .7); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 1.2; g.strokeStyle = INK; g.stroke(); };
const winL = (g, x, y, z, w = .14, h = 8, c = '#3a2a20') => poly(g, [P(x, y, z), P(x + w, y, z), P(x + w, y, z + h), P(x, y, z + h)], c, 1);
const winR = (g, x, y, z, w = .14, h = 8, c = '#2c2018') => poly(g, [P(x, y + w, z), P(x, y, z), P(x, y, z + h), P(x, y + w, z + h)], c, 1);
function flag(g, x, y, z, col, h = 22, big = 1) { const [a, b] = P(x, y, z); line(g, a, b, a, b - h, 1.8); poly(g, [[a, b - h], [a + 15 * big, b - h + 3], [a + 10 * big, b - h + 6 * big], [a + 15 * big, b - h + 10 * big], [a, b - h + 9 * big]], col.base, 1.1); oval(g, a, b - h, 1.7, 1.7, LEAF, .8); }
const beamsL = (g, x0, x1, y, z0, z1, n) => { for (let i = 0; i <= n; i++) line(g, ...P(x0 + (x1 - x0) * i / n, y, z0), ...P(x0 + (x1 - x0) * i / n, y, z1), 2, WOODC[2]); line(g, ...P(x0, y, z1), ...P(x1, y, z1), 2, WOODC[2]); for (let i = 0; i < n; i += 2) line(g, ...P(x0 + (x1 - x0) * i / n, y, z0), ...P(x0 + (x1 - x0) * (i + 1) / n, y, z1), 1.5, WOODC[2]); };
const barrel = (g, x, y) => { const [a, b] = P(x, y); oval(g, a, b - 1, 5, 3, WOODC[1]); poly(g, [[a - 5, b - 1], [a - 5, b - 9], [a + 5, b - 9], [a + 5, b - 1]], WOODC[1]); oval(g, a, b - 9, 5, 2.6, WOODC[0]); };
const logs = (g, x, y) => { const [a, b] = P(x, y); for (const [i, j] of [[-6, 0], [2, 3], [-2, -5]]) { poly(g, [[a + i, b + j - 6], [a + i + 14, b + j - 13], [a + i + 14, b + j - 6], [a + i, b + j]], WOODC[1], 1); oval(g, a + i, b + j - 3, 3.4, 3.6, '#e6c18a', 1); } };
const rocks = (g, x, y, c) => { const [a, b] = P(x, y); poly(g, [[a - 8, b], [a - 6, b - 7], [a, b - 9], [a + 6, b - 6], [a + 8, b]], c); line(g, a, b - 9, a + 1, b - 3, .8); };

const ROSA = ['#f3d9cc', '#e6b9a6', '#c79582'], PALE = ['#f0e6d0', '#e0d0b0', '#bfae8e'];
const archL = (g, x, y, z, w, h, c = '#3a2a20') => { const a = P(x, y, z), b = P(x + w, y, z); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(b[0], b[1] - h * .7); g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - h * 1.25, a[0], a[1] - h * .7); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = .9; g.strokeStyle = INK; g.stroke(); };
const archR = (g, x, y, z, w, h, c = '#2c2018') => { const a = P(x, y + w, z), b = P(x, y, z); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(b[0], b[1] - h * .7); g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - h * 1.25, a[0], a[1] - h * .7); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = .9; g.strokeStyle = INK; g.stroke(); };
const rowL = (g, x0, x1, y, z, n, h, c) => { const w = (x1 - x0) / n; for (let i = 0; i < n; i++) archL(g, x0 + w * (i + .14), y, z, w * .72, h, c); };
const rowR = (g, x, y0, y1, z, n, h, c) => { const w = (y1 - y0) / n; for (let i = 0; i < n; i++) archR(g, x, y0 + w * (i + .14), z, w * .72, h, c); };
function facade(g, x0, x1, y, h, top, m) { poly(g, [P(x0, y), P(x1, y), P(x1, y, h), P((x0 + x1) / 2, y, top), P(x0, y, h)], m[0], 1.5); line(g, ...P(x0 - .06, y, h - 1), ...P((x0 + x1) / 2, y, top + 1), 3, m[2]); line(g, ...P(x1 + .06, y, h - 1), ...P((x0 + x1) / 2, y, top + 1), 3, m[2]); }
function octagon(g, cx, cy, R, z0, z1, m, on) { // visible sides only, back to front
  const v = i => [cx + R * Math.cos((i + .5) * Math.PI / 4), cy + R * Math.sin((i + .5) * Math.PI / 4)], S = [[3, 0], [-1, 2], [2, 0], [0, 1], [1, 1]];
  for (const [i, k] of S) { const a = v(i), b = v(i - 1); poly(g, [P(...a, z0), P(...b, z0), P(...b, z1), P(...a, z1)], m[k], 1.1); on?.((u, z) => P(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, z), k); }
  return Array.from({ length: 8 }, (_, i) => v(i));
}

const DRAW = {
  // ----- landmarks of Parma, as they may have looked in 1247
  duomo(g, c, r) {
    box(g, 1.7, .15, 3.3, .8, 0, 40, PALE, 'brick', r); spire(g, 1.7, .15, 3.3, .8, 40, 14, TILE, 'tile', r);
    box(g, .35, .7, 4.65, 2.1, 0, 50, PALE, 'brick', r); gable(g, .35, .7, 4.65, 2.1, 50, 24, TILE, PALE, 'x', 'tile', r); rowR(g, 4.65, .85, 1.95, 34, 4, 11); archR(g, 4.65, 1.2, 12, .34, 16, '#7fb0c9');
    const O = octagon(g, 2.5, 1.4, .78, 62, 92, PALE, (q, k) => { for (const u of [.18, .58]) poly(g, [q(u, 70), q(u + .24, 70), q(u + .24, 82), q(u + .12, 86), q(u, 82)], '#3a2a20', .8); }); const t = P(2.5, 1.4, 116); for (const [i, k] of [[3, 0], [-1, 1], [2, 0], [0, 1], [1, 0]]) poly(g, [P(...O[(i + 8) % 8], 92), P(...O[(i + 7) % 8], 92), t], TILE[k], 1.1); line(g, ...t, t[0], t[1] - 9, 1.8, LEAF); line(g, t[0] - 3, t[1] - 6, t[0] + 3, t[1] - 6, 1.6, LEAF);
    box(g, .95, 2.1, 4.05, 4.7, 0, 34, PALE, 'brick', r); rowR(g, 4.05, 2.2, 4.6, 22, 9, 8); for (const y of [2.6, 3.4, 4.1]) archR(g, 4.05, y, 6, .22, 12, '#7fb0c9');
    face(g, P(4.12, 4.7, 32), P(4.12, 2.1, 32), P(3.35, 2.1, 46), P(3.35, 4.7, 46), TILE[1], 'tile', r); box(g, 1.65, 2.1, 3.35, 4.7, 40, 60, PALE); rowR(g, 3.35, 2.2, 4.6, 48, 7, 8); gable(g, 1.65, 2.1, 3.35, 4.7, 60, 26, TILE, PALE, 'y', 'tile', r);
    facade(g, .85, 4.15, 4.74, 50, 98, PALE); rowL(g, 1, 4, 4.75, 30, 13, 10); rowL(g, 1.15, 3.85, 4.75, 45, 12, 10); rowL(g, 1.75, 3.25, 4.75, 61, 7, 10); rowL(g, 2.1, 2.9, 4.75, 76, 3, 9); archL(g, 1.28, 4.75, 0, .36, 19, '#5b3a22'); archL(g, 3.36, 4.75, 0, .36, 19, '#5b3a22'); archL(g, 2.22, 4.75, 0, .56, 27, '#5b3a22');
    box(g, 4.2, 3.9, 4.8, 4.5, 0, 66, PALE, 'brick', r); archL(g, 4.38, 4.5, 50, .24, 11); archR(g, 4.8, 4.08, 50, .24, 11); spire(g, 4.2, 3.9, 4.8, 4.5, 66, 14, TILE, 'tile', r); flag(g, 2.5, 4.74, 98, c, 14, .8);
  },
  battistero(g, c, r) { // still going up, inside its scaffolding
    octagon(g, 1.5, 1.5, 1.28, 0, 5, STONE); octagon(g, 1.5, 1.5, 1.15, 5, 60, ROSA, (q, k) => { const A = (u, w, z, h, col) => poly(g, [q(u, z), q(u + w, z), q(u + w, z + h * .8), q(u + w / 2, z + h), q(u, z + h * .8)], col, .9); A(.2, .6, 5, 25, k === 1 ? '#5b3a22' : ROSA[2]); if (k === 1) A(.32, .36, 5, 18, '#3a2418'); for (const z of [35, 48, 60]) { line(g, ...q(0, z - 2), ...q(1, z - 2), 1.4, PALE[0]); if (z < 55) for (let i = 0; i < 4; i++) A(.1 + i * .21, .15, z, 9, '#5a4036'); } });
    const v = octagon(g, 1.5, 1.5, 1.15, 60, 61, ROSA); poly(g, v.map(p => P(...p, 61)), WOODC[0], 1.2); for (let i = 1; i < 7; i++) line(g, ...P(.45 + i * .3, .75, 61), ...P(.45 + i * .3, 2.25, 61), .8, WOODC[2]);
    for (const [x, y] of [[.35, 2.75], [1.5, 2.95], [2.75, 2.75], [2.95, 1.5], [2.75, .35]]) line(g, ...P(x, y), ...P(x, y, 76), 2.1, WOODC[1]); for (const z of [26, 48, 68]) { line(g, ...P(.35, 2.75, z), ...P(1.5, 2.95, z), 1.8, WOODC[0]); line(g, ...P(1.5, 2.95, z), ...P(2.75, 2.75, z), 1.8, WOODC[0]); line(g, ...P(2.75, 2.75, z), ...P(2.95, 1.5, z), 1.8, WOODC[2]); line(g, ...P(2.95, 1.5, z), ...P(2.75, .35, z), 1.8, WOODC[2]); }
    const a = P(1.5, 1.5, 61); line(g, a[0], a[1] + 4, a[0], a[1] - 26, 2.6, WOODC[2]); line(g, a[0] - 8, a[1] - 18, a[0] + 26, a[1] - 32, 2.2, WOODC[1]); line(g, a[0] + 25, a[1] - 31, a[0] + 25, a[1] - 8, .9); poly(g, [[a[0] + 21, a[1] - 8], [a[0] + 29, a[1] - 8], [a[0] + 29, a[1] - 2], [a[0] + 21, a[1] - 2]], ROSA[0], 1);
  },
  vescovado(g, c, r) { box(g, .3, .3, 3.7, 3.7, 0, 44, BRICK, 'brick', r); poly(g, [P(1.1, 1.1, 44), P(2.9, 1.1, 44), P(2.9, 2.9, 44), P(1.1, 2.9, 44)], '#5d4030'); rowL(g, .5, 3.5, 3.7, 25, 7, 13, '#4a3527'); rowR(g, 3.7, .5, 3.5, 25, 7, 13); for (const x of [.6, 1.2, 2.5, 3.1]) winL(g, x, 3.7, 9, .12, 8); archL(g, 1.72, 3.7, 0, .56, 21, '#5b3a22'); merlons(g, .3, .3, 3.7, 3.7, 44, BRICK, 6); box(g, 2.8, .3, 3.7, 1.2, 44, 78, BRICK, 'brick', r); winL(g, 3.18, 1.2, 60, .14, 10); winR(g, 3.7, .68, 60, .14, 10); merlons(g, 2.8, .3, 3.7, 1.2, 78, BRICK, 3); flag(g, 3.25, .75, 78, c, 24); },
  comune(g, c, r) { // the Torello, with its outside stair and the stone bull it is named after
box(g, .35, .5, 3.65, 1.4, 0, 48, BRICK, 'brick', r);
    box(g, .35, 1.4, 3.65, 3.6, 0, 56, BRICK, 'brick', r); rowL(g, .45, 3.55, 3.6, 0, 5, 24, '#2c2018'); rowR(g, 3.65, 1.5, 3.5, 0, 3, 24); rowL(g, .5, 3.5, 3.6, 34, 5, 15, '#7fb0c9'); rowR(g, 3.65, 1.6, 3.4, 34, 3, 15, '#5f8ca3'); for (let i = 0; i < 5; i++) line(g, ...P(.82 + i * .6, 3.6, 34), ...P(.82 + i * .6, 3.6, 46), 1.3, PALE[0]); line(g, ...P(.35, 3.6, 30), ...P(3.65, 3.6, 30), 2, PALE[1]); line(g, ...P(3.65, 3.6, 30), ...P(3.65, 1.4, 30), 2, PALE[2]); merlons(g, .35, 1.4, 3.65, 3.6, 56, BRICK, 6);
    for (let i = 0; i < 7; i++) box(g, 2.7 + i * .13, 3.6, 2.83 + i * .13, 3.9, 0, 28 - i * 4, STONE); const u = P(3.65, 3.6, 34); oval(g, u[0], u[1], 7, 4.4, STONE[0]); oval(g, u[0] - 7, u[1] - 2, 3.4, 3.2, STONE[0]); line(g, u[0] - 9, u[1] - 5, u[0] - 11, u[1] - 8, 1.6); line(g, u[0] - 5, u[1] - 5, u[0] - 4, u[1] - 8, 1.6); flag(g, .6, .7, 48, c, 26);
    const e = P(1.98, 3.6, 30); poly(g, [e, [e[0] + 10, e[1] + 5], [e[0] + 10, e[1] + 25], [e[0] + 5, e[1] + 19], [e[0], e[1] + 20]], c.base);
  },
  abbazia(g, c, r) {
    box(g, .3, .4, 1.6, 3.4, 0, 36, PALE, 'brick', r); gable(g, .3, .4, 1.6, 3.4, 36, 26, TILE, PALE, 'y', 'tile', r); box(g, .45, .5, .95, 1, 50, 92, BRICK, 'brick', r); archL(g, .6, 1, 74, .2, 12); archR(g, .95, .65, 74, .2, 12); spire(g, .45, .5, .95, 1, 92, 20, TILE, 'tile', r); facade(g, .24, 1.66, 3.44, 36, 66, PALE); archL(g, .74, 3.45, 0, .42, 21, '#5b3a22'); const [a, b] = P(.95, 3.45, 44); oval(g, a, b, 6, 6, '#7fb0c9'); oval(g, a, b, 2, 2, LEAF, .7);
    box(g, 1.75, .5, 3.7, 1.1, 0, 20, PALE); gable(g, 1.75, .5, 3.7, 1.1, 20, 10, TILE, PALE, 'x', 'tile', r); poly(g, [P(1.75, 1.1), P(3.1, 1.1), P(3.1, 2.7), P(1.75, 2.7)], '#9db36a'); const w = P(2.4, 1.9); oval(g, w[0], w[1], 7, 4, STONE[1]); oval(g, w[0], w[1], 4, 2.2, '#7fa9b3', .8); box(g, 3.1, 1.1, 3.7, 3.4, 0, 20, PALE); rowR(g, 3.7, 1.2, 3.3, 3, 7, 13); gable(g, 3.1, 1.1, 3.7, 3.4, 20, 10, TILE, PALE, 'y', 'tile', r); box(g, 1.75, 2.75, 3.1, 3.4, 0, 20, PALE); rowL(g, 1.8, 3.1, 3.4, 3, 5, 13); gable(g, 1.75, 2.75, 3.1, 3.4, 20, 10, TILE, PALE, 'x', 'tile', r); flag(g, 3.6, 3.3, 24, c, 16, .8);
  },
  palazzo(g, c, r) { box(g, .25, .3, 2.75, 2.7, 0, 50, BRICK, 'brick', r); rowL(g, .35, 2.7, 2.7, 0, 4, 20, '#2c2018'); rowL(g, .4, 2.65, 2.7, 28, 4, 14, '#7fb0c9'); rowR(g, 2.75, .45, 2.6, 28, 3, 14, '#5f8ca3'); archR(g, 2.75, 1.3, 0, .4, 19); line(g, ...P(.25, 2.7, 25), ...P(2.75, 2.7, 25), 1.8, PALE[1]); line(g, ...P(2.75, 2.7, 25), ...P(2.75, .3, 25), 1.8, PALE[2]); merlons(g, .25, .3, 2.75, 2.7, 50, BRICK, 5); flag(g, 1.4, 1.4, 50, c, 24); },
  arena(g, c, r) { box(g, .3, .3, 3.7, 1.7, 0, 52, STONE, 'brick', r); rowR(g, 3.7, .4, 1.6, 30, 2, 15); gable(g, .3, .3, 3.7, 1.7, 52, 20, SLATE, STONE, 'x', 'tile', r); box(g, .3, 1.7, 1.5, 3.7, 0, 40, STONE, 'brick', r); rowL(g, .4, 1.4, 3.7, 22, 2, 12); merlons(g, .3, 1.7, 1.5, 3.7, 40, STONE, 4); for (let i = 0; i < 3; i++) { const x = 1.5 + i * .73, h = [34, 26, 17][i]; box(g, x, 3.2, x + .73, 3.7, 0, h, STONE, 'brick', r); archL(g, x + .13, 3.7, 0, .47, h * .8, '#4a3b2c'); } box(g, 2.9, .2, 3.8, 1.1, 0, 84, STONE, 'brick', r); winL(g, 3.28, 1.1, 60, .14, 11); winR(g, 3.8, .58, 60, .14, 11); merlons(g, 2.9, .2, 3.8, 1.1, 84, STONE, 3); rocks(g, 2.4, 2.5, STONE[1]); rocks(g, 3.3, 2.7, STONE[2]); rocks(g, 2, 3, STONE[1]); flag(g, 3.35, .65, 84, c, 22); },
  palizzata(g, c, r) { poly(g, [P(0, 1), P(1, 1), P(1, 0), P(1, 0, 7), P(1, 1, 7), P(0, 1, 7)], '#a8804f', 1); poly(g, [P(0, 0, 7), P(1, 0, 7), P(1, 1, 7), P(0, 1, 7)], '#b9955f', 0); const s = (x, y, k) => { const [a, b] = P(x, y, 6), h = 23 + r() * 5; poly(g, [[a - 3.2, b], [a + 3.2, b], [a + 3.2, b - h], [a, b - h - 5], [a - 3.2, b - h]], WOODC[k], 1); }; for (let i = 0; i < 5; i++) { s(.1 + i * .2, .5, i % 2); } for (let i = 0; i < 5; i++) { s(.5, .1 + i * .2, 1 + i % 2); } },
  portone(g, c, r) { box(g, 0, 0, 1, 1, 0, 42, WOODC, 'plank', r); doorL(g, .16, 1, .68, 30, '#4a2e1b'); doorR(g, 1, .16, .68, 30, '#3a2415'); box(g, -.04, -.04, 1.04, 1.04, 42, 50, WOODC, 'plank', r); flag(g, .5, .5, 50, c, 20); },
  bastita(g, c, r) { box(g, .1, .1, .9, .9, 0, 50, WOODC, 'plank', r); line(g, ...P(.1, .9, 4), ...P(.9, .9, 46), 2, WOODC[2]); line(g, ...P(.9, .9, 4), ...P(.9, .1, 46), 2, WOODC[2]); box(g, 0, 0, 1, 1, 50, 62, WOODC, 'plank', r); for (const [x, y] of [[0, 1], [1, 1], [1, 0]]) line(g, ...P(x, y, 62), ...P(x, y, 76), 2, WOODC[2]); spire(g, 0, 0, 1, 1, 76, 18, [c.base, c.dark], 'straw', r); },
  torre(g, c, r) { box(g, .1, .1, .9, .9, 0, 104, BRICK, 'brick', r); winL(g, .42, .9, 34, .13, 10); winL(g, .42, .9, 78, .13, 10); winR(g, .9, .42, 56, .13, 10); winR(g, .9, .42, 82, .13, 10); doorL(g, .34, .9, .3, 15); for (const z of [28, 60]) for (const u of [.25, .7]) { const a = P(u, .9, z); line(g, a[0], a[1], a[0] - 4, a[1] + 2, 2, WOODC[2]); } merlons(g, .1, .1, .9, .9, 104, BRICK, 2); },
  casa1(g, c, r) { box(g, .15, .2, 1, 1.8, 0, 38, PLASTER); rowL(g, .2, .98, 1.8, 0, 2, 15, '#4a2e1b'); for (const x of [.3, .66]) winL(g, x, 1.8, 22, .15, 9); gable(g, .15, .2, 1, 1.8, 38, 15, TILE, PLASTER, 'y', 'tile', r); box(g, 1, .2, 1.85, 1.8, 0, 28, ROSA); rowL(g, 1.03, 1.83, 1.8, 0, 2, 13, '#4a2e1b'); for (const y of [.4, .9, 1.4]) winR(g, 1.85, y, 12); winL(g, 1.34, 1.8, 17, .15, 8); gable(g, 1, .2, 1.85, 1.8, 28, 14, TILE, ROSA, 'y', 'tile', r); const a = P(1.85, 1.65, 30); oval(g, a[0], a[1] + 10, 2.4, 2.4, c.base, .9); },
  casa2(g, c, r) { box(g, .2, .2, 1.8, 1.8, 0, 40, BRICK, 'brick', r); rowL(g, .3, 1.7, 1.8, 0, 3, 15, '#33221a'); for (const x of [.42, .92, 1.42]) archL(g, x, 1.8, 22, .18, 11); for (const y of [.45, 1.1]) archR(g, 1.8, y, 22, .18, 11); doorR(g, 1.8, .72, .3, 15); gable(g, .2, .2, 1.8, 1.8, 40, 17, TILE, BRICK, 'x', 'tile', r); box(g, .45, .5, .66, .71, 46, 66, STONE); const a = P(1.8, 1.65, 36); oval(g, a[0], a[1], 2.4, 2.4, c.base, .9); },
  casa3(g, c, r) { box(g, .2, .2, 1.8, 1, 0, 30, PLASTER); beamsL(g, .2, 1.8, 1, 14, 29, 5); gable(g, .2, .2, 1.8, 1, 30, 15, THATCH, PLASTER, 'x', 'straw', r); box(g, .2, 1, 1, 1.8, 0, 22, PALE); winL(g, .4, 1.8, 11); doorL(g, .66, 1.8, .24, 13); gable(g, .2, 1, 1, 1.8, 22, 13, TILE, PALE, 'y', 'tile', r); const t = P(1.45, 1.45); oval(g, t[0], t[1] - 11, 9, 9, '#6f8f4b'); line(g, t[0], t[1], t[0], t[1] - 6, 2.4, WOODC[2]); oval(g, t[0] - 2, t[1] - 13, 5, 4, '#93ab5c', 0); barrel(g, 1.8, 1.05); const a = P(1, 1.7, 20); oval(g, a[0], a[1], 2.2, 2.2, c.base, .9); },
  hall(g, c, r) {
    box(g, .3, .3, 3.7, 3.7, 0, 5, STONE, 'brick', r); box(g, .55, .55, 2.5, 3.4, 5, 44, PLASTER); beamsL(g, .55, 2.5, 3.4, 6, 43, 5); gable(g, .55, .55, 2.5, 3.4, 44, 38, TILE, PLASTER, 'y', 'tile', r);
    box(g, 2.5, 1.1, 3.5, 3, 5, 28, PLASTER); gable(g, 2.4, 1.1, 3.5, 3, 28, 20, TILE, PLASTER, 'x', 'tile', r); doorL(g, 1.25, 3.4, .5, 26); winR(g, 3.5, 1.4, 10); winR(g, 3.5, 2.3, 10); winL(g, .75, 3.4, 25); winL(g, 2.1, 3.4, 25); winL(g, 1.44, 3.4, 54, .16, 9);
    box(g, .7, .5, 1.3, 1.1, 60, 96, STONE, 'brick', r); spire(g, .7, .5, 1.3, 1.1, 96, 22, [c.base, c.dark], 'tile', r); flag(g, 1, .8, 118, c, 18); barrel(g, 3.2, 3.55);
  },
  keep(g, c, r) {
    box(g, .15, .15, 3.85, 3.85, 0, 46, BRICK, 'brick', r); merlons(g, .15, .15, 3.85, 3.85, 46, BRICK, 6);
    box(g, 1.05, 1.05, 2.95, 2.95, 46, 104, BRICK, 'brick', r); winL(g, 1.5, 2.95, 66, .13, 12); winL(g, 2.3, 2.95, 66, .13, 12); winR(g, 2.95, 1.5, 66, .13, 12); winR(g, 2.95, 2.3, 66, .13, 12); merlons(g, 1.05, 1.05, 2.95, 2.95, 104, BRICK, 4); spire(g, 1.4, 1.4, 2.6, 2.6, 106, 34, [c.base, c.dark], 'tile', r); flag(g, 2, 2, 139, c, 24, 1.2);
    for (const [x, y] of [[-.05, 3.15], [3.15, -.05], [3.15, 3.15]]) { box(g, x, y, x + .9, y + .9, 0, 62, BRICK, 'brick', r); winL(g, x + .38, y + .9, 30, .12, 11); winR(g, x + .9, y + .38, 30, .12, 11); spire(g, x, y, x + .9, y + .9, 62, 28, [c.base, c.dark], 'tile', r); }
    doorL(g, 1.65, 3.85, .7, 30); const a = P(1.2, 3.85, 40), b = P(1.5, 3.85, 40); poly(g, [a, b, [b[0], b[1] + 20], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 26], [a[0], a[1] + 20]], c.base); const e = P(2.55, 3.85, 40), f = P(2.85, 3.85, 40); poly(g, [e, f, [f[0], f[1] + 20], [(e[0] + f[0]) / 2, (e[1] + f[1]) / 2 + 26], [e[0], e[1] + 20]], c.base);
  },
  house(g, c, r) { box(g, .3, .35, 1.7, 1.65, 0, 20, PLASTER); beamsL(g, .3, 1.7, 1.65, 0, 19, 4); gable(g, .3, .35, 1.7, 1.65, 20, 25, TILE, PLASTER, 'x', 'tile', r); doorL(g, .82, 1.65, .32, 16); winR(g, 1.7, .9, 7); box(g, .5, .6, .72, .82, 28, 52, STONE); const [a, b] = P(1.72, 1, 40); oval(g, a, b + 4, 2.6, 2.6, c.base, 1); },
  mill(g, c, r) { box(g, .5, .5, 1.6, 1.6, 0, 40, PLASTER, 'brick', r); spire(g, .5, .5, 1.6, 1.6, 40, 22, TILE, 'tile', r); doorL(g, .85, 1.6, .32, 17); const [a, b] = P(1.05, 1.62, 38); for (let i = 0; i < 4; i++) { const t = .5 + i * Math.PI / 2, x = Math.cos(t), y = Math.sin(t); poly(g, [[a + x * 5, b + y * 5], [a + x * 30, b + y * 30], [a + x * 30 - y * 8, b + y * 30 + x * 8], [a + x * 7 - y * 7, b + y * 7 + x * 7]], i % 2 ? VELLUM : c.light, 1.1); line(g, a, b, a + x * 30, b + y * 30, 1.8, WOODC[2]); } oval(g, a, b, 3, 3, LEAF); barrel(g, 1.75, 1.1); },
  lumber(g, c, r) { box(g, .3, .3, 1.5, 1.2, 0, 17, WOODC, 'plank', r); gable(g, .3, .3, 1.5, 1.2, 17, 16, THATCH, WOODC, 'x', 'straw', r); logs(g, .65, 1.65); logs(g, 1.6, 1.5); flag(g, 1.5, .3, 20, c, 18, .8); },
  mine(g, c, r) { poly(g, [P(.2, 1.1), P(.4, .5, 26), P(1, .3, 38), P(1.6, .6, 24), P(1.8, 1.3)], '#a99b85'); poly(g, [P(1, .3, 38), P(1.6, .6, 24), P(1.8, 1.3), P(1.1, 1.2, 6)], '#85785f'); box(g, .5, 1, 1.4, 1.35, 0, 18, WOODC, 'plank', r); doorL(g, .75, 1.35, .42, 17, '#1d140e'); rocks(g, 1.7, 1.6, '#e0b43f'); rocks(g, .55, 1.75, '#b9b2a4'); flag(g, 1.35, 1.1, 18, c, 18, .8); },
  farm(g, c, r) { poly(g, [P(.06, .06), P(2.94, .06), P(2.94, 2.94), P(.06, 2.94)], '#a8743f'); for (let i = 0; i < 9; i++) { const y = .25 + i * .31; line(g, ...P(.2, y + .1), ...P(2.8, y + .1), 1, '#6d4522'); for (let k = 0; k < 15; k++) { const [a, b] = P(.25 + k * .18, y); line(g, a, b, a - 1.5 + r() * 3, b - 6 - r() * 3, 1.5, i % 3 === 2 ? '#7d9440' : '#e0b548'); } } for (const [x, y] of [[.06, .06], [2.94, .06], [2.94, 2.94], [.06, 2.94]]) { const [a, b] = P(x, y); line(g, a, b, a, b - 9, 2.6, c.base); } },
  barracks(g, c, r) { box(g, .3, .3, 1.5, 2.7, 0, 32, BRICK, 'brick', r); gable(g, .3, .3, 1.5, 2.7, 32, 26, SLATE, BRICK, 'y', 'tile', r); box(g, 1.5, .3, 2.7, 1.4, 0, 24, WOODC, 'plank', r); gable(g, 1.5, .3, 2.7, 1.4, 24, 18, SLATE, WOODC, 'x', 'tile', r); doorL(g, .7, 2.7, .4, 21); const [a, b] = P(2.25, 2.2); line(g, a, b, a, b - 22, 3, WOODC[2]); line(g, a - 9, b - 15, a + 9, b - 15, 2.6, WOODC[2]); oval(g, a, b - 14, 5.5, 6.5, c.base); oval(g, a, b - 14, 1.8, 2, LEAF, .9); flag(g, .9, 2.6, 57, c, 20); },
  range(g, c, r) { box(g, .3, .3, 2.7, 1.3, 0, 22, WOODC, 'plank', r); gable(g, .3, .3, 2.7, 1.3, 22, 20, THATCH, WOODC, 'x', 'straw', r); doorL(g, .6, 1.3, .4, 18); for (const [x, y] of [[.7, 2.4], [1.7, 2.3]]) { const [a, b] = P(x, y); line(g, a - 6, b + 2, a, b - 14, 2.2, WOODC[2]); line(g, a + 6, b + 2, a, b - 14, 2.2, WOODC[2]); oval(g, a, b - 14, 10, 11, VELLUM); oval(g, a, b - 14, 6.5, 7.2, c.base, 1); oval(g, a, b - 14, 2.6, 3, LEAF, 1); } flag(g, 2.6, .8, 30, c, 20); },
  stable(g, c, r) { box(g, .3, .3, 2.7, 1.5, 0, 24, PLASTER); for (const x of [.5, 1.2, 1.9]) doorL(g, x, 1.5, .48, 20, '#3a2618'); gable(g, .3, .3, 2.7, 1.5, 24, 24, TILE, PLASTER, 'x', 'tile', r); for (let i = 0; i < 6; i++) { const a = P(.35 + i * .47, 2.7); line(g, a[0], a[1], a[0], a[1] - 11, 2.4, WOODC[2]); } for (const z of [4, 9]) line(g, ...P(.35, 2.7, z), ...P(2.7, 2.7, z), 1.8, WOODC[1]); const [a, b] = P(1.2, 2.2); oval(g, a, b - 4, 11, 7, '#dcb560'); flag(g, 2.6, .9, 32, c, 20); },
  smithy(g, c, r) { box(g, .4, .4, 2.3, 1.8, 0, 26, STONE, 'brick', r); gable(g, .4, .4, 2.3, 1.8, 26, 20, SLATE, STONE, 'x', 'tile', r); doorL(g, .9, 1.8, .7, 24, '#e2702a'); doorL(g, 1.02, 1.8, .46, 16, '#f8c14b'); box(g, 1.7, .6, 2.15, 1.05, 30, 66, STONE, 'brick', r); const [a, b] = P(1.5, 2.45); poly(g, [[a - 4, b], [a + 4, b], [a + 3, b - 7], [a + 9, b - 12], [a - 11, b - 12], [a - 3, b - 7]], '#56616b'); barrel(g, 2.5, 2.1); flag(g, .5, 1.6, 28, c, 20); },
  market(g, c, r) { for (const [x, y, k] of [[.3, .3, 0], [1.6, .4, 1], [.7, 1.65, 1]]) { box(g, x, y, x + 1, y + .75, 0, 9, WOODC, 'plank', r); for (const [i, j] of [[0, .75], [1, .75], [1, 0]]) { const a = P(x + i, y + j); line(g, a[0], a[1], a[0], a[1] - 27, 2, WOODC[2]); } for (let i = 0; i < 5; i++) poly(g, [P(x - .08 + i * .23, y + .95, 21), P(x + .15 + i * .23, y + .95, 21), P(x + .15 + i * .23, y + .1, 35), P(x - .08 + i * .23, y + .1, 35)], i % 2 ? VELLUM : k ? c.base : c.light, 1); for (let i = 0; i < 4; i++) { const a = P(x + .2 + i * .2, y + .6, 11); oval(g, a[0], a[1], 2.6, 2.4, ['#c93a22', '#e3b23c', '#7d9440'][i % 3], .8); } } barrel(g, 2.4, 2.1); barrel(g, 2.1, 2.5); },
  workshop(g, c, r) { box(g, .3, .3, 2.7, 1.6, 0, 30, WOODC, 'plank', r); gable(g, .3, .3, 2.7, 1.6, 30, 24, SLATE, WOODC, 'x', 'tile', r); doorL(g, .6, 1.6, .9, 28, '#33221a'); const [a, b] = P(1.8, 2.35); oval(g, a, b - 9, 10, 10, WOODC[1], 2); oval(g, a, b - 9, 3, 3, WOODC[2]); for (let i = 0; i < 3; i++) line(g, a - Math.cos(i * 1.05) * 9, b - 9 - Math.sin(i * 1.05) * 9, a + Math.cos(i * 1.05) * 9, b - 9 + Math.sin(i * 1.05) * 9, 1.6); logs(g, .7, 2.4); flag(g, 2.6, 1, 38, c, 20); },
  chapel(g, c, r) { box(g, 1, .5, 2.7, 1.9, 0, 30, BRICK, 'brick', r); gable(g, 1, .5, 2.7, 1.9, 30, 30, [c.base, c.dark], BRICK, 'x', 'tile', r); for (const x of [1.3, 1.8, 2.25]) winL(g, x, 1.9, 9, .15, 14, '#7fb0c9'); box(g, .3, .8, 1.05, 1.6, 0, 62, BRICK, 'brick', r); winL(g, .6, 1.6, 40, .16, 12); spire(g, .3, .8, 1.05, 1.6, 62, 36, SLATE, 'tile', r); doorL(g, .5, 1.6, .34, 20); const [a, b] = P(.675, 1.2, 98); for (let i = 0; i < 8; i++) line(g, a, b - 7, a + Math.cos(i * .785) * 7, b - 7 + Math.sin(i * .785) * 7, 1.4, LEAF); oval(g, a, b - 7, 3.4, 3.4, LEAF, 1); },
  tower(g, c, r) { box(g, .1, .1, .9, .9, 0, 62, BRICK, 'brick', r); winL(g, .42, .9, 34, .14, 11); winR(g, .9, .42, 34, .14, 11); doorL(g, .33, .9, .32, 16); box(g, 0, 0, 1, 1, 62, 74, WOODC, 'plank', r); spire(g, 0, 0, 1, 1, 74, 24, [c.base, c.dark], 'tile', r); flag(g, .5, .5, 98, c, 16, .8); },
  wall(g, c, r) { box(g, 0, 0, 1, 1, 0, 28, BRICK, 'brick', r); merlons(g, 0, 0, 1, 1, 28, BRICK, 2); },
  gate(g, c, r) { box(g, 0, 0, 1, 1, 0, 40, BRICK, 'brick', r); doorL(g, .16, 1, .68, 30); doorR(g, 1, .16, .68, 30); merlons(g, 0, 0, 1, 1, 40, BRICK, 2); flag(g, .5, .5, 42, c, 20); },
};
const BH = { keep: 185, hall: 160, chapel: 125, tower: 130, duomo: 150, battistero: 135, vescovado: 125, comune: 120, abbazia: 130, torre: 130, palazzo: 110, arena: 125, bastita: 110 }, SIZE = { palizzata: 1, portone: 1, bastita: 1, comune: 4, casa1: 2, casa2: 2, casa3: 2 };
export function bldSprite(t, col, stage = 3) { // stage 0..2 under construction, 3 whole
  const s = SIZE[t] || BLDS[t].s, w = s * 64 + 40, up = BH[t] || 100;
  return sheet(`b${t}${col}${stage}`, w, up + s * 32 + 16, w / 2, up, g => {
    const c = COLORS[col], r = rnd(t.length * 77 + 5); if (t !== 'farm') { g.globalAlpha = .22; poly(g, [P(.1, .1), P(s + .25, .1), P(s + .25, s + .1), P(.1, s + .1)], INK, 0); g.globalAlpha = 1; }
    if (stage === 3) return DRAW[t](g, c, r);
    poly(g, [P(.08, .08), P(s - .08, .08), P(s - .08, s - .08), P(.08, s - .08)], '#b89a68');
    if (stage) { g.save(); g.beginPath(); const h = up * (stage === 1 ? .22 : .5) * (s < 3 ? .8 : 1); g.rect(-w / 2, s * 8 - h, w, 999); g.clip(); DRAW[t](g, c, r); g.restore(); }
    if (t === 'farm') return; const z = 14 + stage * 14; for (const [x, y] of [[.1, s - .1], [s / 2, s - .1], [s - .1, s - .1], [s - .1, s / 2], [s - .1, .1]]) line(g, ...P(x, y), ...P(x, y, z), 2.2, WOODC[2]); line(g, ...P(.1, s - .1, z - 5), ...P(s - .1, s - .1, z - 5), 1.8, WOODC[1]); line(g, ...P(s - .1, s - .1, z - 5), ...P(s - .1, .1, z - 5), 1.8, WOODC[1]);
  });
}

// ---------- people ----------
const SKIN = ['#e8b88e', '#c98f62', '#8f5d3c'], IRON = '#aeb8bf', LEATH = '#8a5a34';
function limb(g, x, y, a, l, w, c) { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; line(g, x, y, X, Y, w + 1.8); line(g, x, y, X, Y, w, c); return [X, Y]; }
function man(g, o) { // feet at 0,0 facing right; f: 0..1 walk phase, sw: 0..1 swing
  const { c, f = 0, sw = -1, back, hat, tool, shield, skirt, y = 0, big = 1, seat } = o; g.save(); g.translate(0, y); g.scale(big, big);
  const st = f < 0 ? 0 : Math.sin(f * 6.283), bob = f < 0 ? 0 : -Math.abs(st) * 1.2, body = o.body || c.base;
  if (!seat) { limb(g, -1.6, -8, 1.57 + st * .55, 7.5, 2.4, LEATH); limb(g, 1.6, -8, 1.57 - st * .55, 7.5, 2.4, LEATH); } g.translate(0, bob);
  const swing = sw < 0 ? .75 - st * .3 : -1.9 + Math.min(1, sw * 1.5) * 2.5;
  if (shield && back) { oval(g, 4, -13, 4, 5, c.base); }
  if (!back) limb(g, -3.4, -16, 1.4 + st * .4, 6, 2.2, body);
  if (skirt) poly(g, [[-4, -18], [4, -18], [6.5, -2], [-6.5, -2]], body); else poly(g, [[-4.2, -18.5], [4.2, -18.5], [5, -7], [-5, -7]], body);
  if (o.mailc && !back) poly(g, [[-3, -18], [3, -18], [2.4, -12], [-2.4, -12]], IRON, .9); line(g, -4.8, -9.5, 4.8, -9.5, 1.5, o.belt || LEATH);
  oval(g, .6, -22, 4, 4.3, back ? '#6b4428' : SKIN[o.skin || 0]); if (!back) { oval(g, 2.6, -22.4, .5, .7, INK, 0); }
  if (hat === 'helm') { g.beginPath(); g.arc(.4, -23, 4.7, Math.PI, 0); g.closePath(); g.fillStyle = IRON; g.fill(); g.lineWidth = 1.2; g.strokeStyle = INK; g.stroke(); if (!back) line(g, 3, -23, 3, -20, 1.4); }
  if (hat === 'great') { poly(g, [[-4, -27], [4.8, -27], [5, -18.5], [-4, -18.5]], IRON); line(g, 1, -23, 5, -23, 1.5); poly(g, [[-3, -27], [0, -33], [3, -27]], c.base, 1); }
  if (hat === 'hood') { g.beginPath(); g.arc(-.2, -22.5, 5.2, 2.1, 6); g.closePath(); g.fillStyle = o.hood || c.dark; g.fill(); g.lineWidth = 1.2; g.strokeStyle = INK; g.stroke(); }
  if (hat === 'straw') { oval(g, .5, -25, 7.5, 2.2, '#dcb560'); oval(g, .5, -26.5, 3.8, 2.6, '#dcb560'); }
  if (hat === 'crown') { // a lord's chaperon with a gold badge
    poly(g, [[-4, -25], [-9, -23], [-10, -14], [-6.5, -15], [-5, -21]], c.light, 1.1); oval(g, .4, -26, 6.6, 3.2, c.light); oval(g, -.5, -29, 4.6, 3, c.light); oval(g, 3.6, -26.4, 1.9, 1.9, LEAF, .9); }
  const [hx, hy] = limb(g, 3.4, -16, swing, 6.5, 2.2, body); g.save(); g.translate(hx, hy); const a = sw < 0 ? 0 : swing;
  const T = {
    axe() { g.rotate(a - .9); line(g, -3, 0, 12, 0, 1.8, WOODC[2]); poly(g, [[8, -1], [14, -5], [14, 4], [9, 1]], IRON, 1); },
    hammer() { g.rotate(a - .9); line(g, -3, 0, 10, 0, 1.8, WOODC[2]); poly(g, [[8, -3.5], [12, -3.5], [12, 3.5], [8, 3.5]], '#6d747a', 1); },
    pick() { g.rotate(a - .9); line(g, -3, 0, 12, 0, 1.8, WOODC[2]); g.beginPath(); g.arc(7, 0, 6.5, -1.1, 1.1); g.lineWidth = 2.6; g.strokeStyle = '#59636b'; g.stroke(); },
    hoe() { g.rotate(a - .4); line(g, -6, 0, 13, 0, 1.6, WOODC[2]); line(g, 13, 0, 12, 5, 2.2, '#59636b'); },
    spear() { const t = sw < 0 ? 0 : Math.sin(Math.min(1, sw * 1.4) * 3.14) * 8; g.rotate(sw < 0 ? -1.35 : -.12); g.translate(t, 0); line(g, -13, 0, 20, 0, 1.9, WOODC[2]); poly(g, [[19, -2.6], [27, 0], [19, 2.6]], IRON, 1); if (o.pike) poly(g, [[14, 0], [18, -6], [20, 0]], IRON, 1); },
    halberd() { const t = sw < 0 ? -1.3 : a - .7; g.rotate(t); line(g, -12, 0, 20, 0, 1.9, WOODC[2]); poly(g, [[19, -1.6], [27, 0], [19, 1.6]], IRON, 1); poly(g, [[12, 0], [11, 7], [15, 8.5], [20, 6], [18, 0]], IRON, 1); poly(g, [[14, 0], [15, -4.5], [17.5, 0]], IRON, .9); },
    sword() { g.rotate(a - .95); line(g, 0, 0, 15, 0, 3.8); line(g, 0, 0, 15, 0, 2.1, '#dfe6ea'); line(g, 1.5, -3.4, 1.5, 3.4, 2, LEAF); },
    maul() { g.rotate(a - 1); line(g, -5, 0, 15, 0, 2.2, WOODC[2]); poly(g, [[12, -6], [19, -6], [19, 6], [12, 6]], '#59636b'); },
    bow() { g.rotate(-.05); g.beginPath(); g.arc(-3, 0, 10.5, -1.15, 1.15); g.lineWidth = 3.2; g.strokeStyle = INK; g.stroke(); g.lineWidth = 1.7; g.strokeStyle = WOODC[0]; g.stroke(); const p = sw >= 0 && sw < .4 ? -7 : 0; g.lineWidth = .7; g.strokeStyle = INK; g.beginPath(); g.moveTo(1.3, -9.6); g.lineTo(1.3 + p, 0); g.lineTo(1.3, 9.6); g.stroke(); if (p) line(g, p, 0, 11, 0, 1.2); },
    xbow() { g.rotate(-.05); line(g, -5, 0, 11, 0, 3, WOODC[2]); g.beginPath(); g.arc(3, 0, 8, -1.1, 1.1); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); g.lineWidth = 1.5; g.strokeStyle = IRON; g.stroke(); line(g, 6.6, -7, sw >= 0 && sw < .4 ? 7 : -1, 0, .8); line(g, 6.6, 7, sw >= 0 && sw < .4 ? 7 : -1, 0, .8); },
    jav() { g.rotate(sw < 0 ? -.9 : a - .5); if (sw < 0 || sw < .45) { line(g, -8, 0, 13, 0, 1.6, WOODC[2]); poly(g, [[12, -2], [18, 0], [12, 2]], IRON, .9); } },
    lance() { g.rotate(sw < 0 ? -1.1 : -.05); line(g, -8, 0, 27, 0, 2.2, WOODC[2]); poly(g, [[26, -2.4], [33, 0], [26, 2.4]], IRON, 1); poly(g, [[16, 0], [23, 0], [17, 8]], c.light, .9); },
    staff() { g.rotate(-1.4); line(g, -11, 0, 16, 0, 1.9, WOODC[2]); oval(g, 17, 0, 3.4, 3.4, LEAF, 1); if (sw >= 0) { g.globalAlpha = .5; oval(g, 17, 0, 7, 7, '#fff2b0', 0); } },
  }[tool]; if (T) T(); g.restore();
  if (shield && !back) { if (shield === 'pavise') { poly(g, [[-8, -19], [1, -19], [1.6, -2], [-8.6, -2]], c.base); line(g, -3.5, -18, -3.5, -3, 1.6, c.light); } else if (shield === 'kite') poly(g, [[-6, -17], [2, -17], [2, -10], [-2, -4], [-6, -10]], c.base); else oval(g, -2, -12, 5, 5.6, c.base); oval(g, -2, -12.6, 1.6, 1.8, LEAF, .8); }
  g.restore();
}
function horse(g, o) {
  const { c, f, coat = '#8b5a35', bard, back } = o, st = f < 0 ? 0 : Math.sin(f * 6.283), b = f < 0 ? 0 : -Math.abs(st) * 1.8;
  for (const [x, s] of [[-9, 1], [-5, -1], [7, -1], [11, 1]]) limb(g, x, -11 + b, 1.57 + st * .6 * s, 10, 2.5, '#5d3b22'); g.save(); g.translate(0, b);
  g.beginPath(); g.moveTo(-12, -17); g.quadraticCurveTo(-20, -15, -18, -4); g.lineWidth = 3.6; g.strokeStyle = INK; g.stroke();
  oval(g, 0, -15, 14, 7, coat); poly(g, [[7, -18], [14, -31], [18, -32], [25, -25], [23, -22], [17, -24], [14, -12]], coat); poly(g, [[14, -31], [15, -35], [18, -32]], coat, 1); if (!back) oval(g, 19, -28, .8, .9, INK, 0); line(g, 9, -20, 13.5, -30, 2.6, '#3a2417');
  if (bard) { poly(g, [[-13, -20], [9, -20], [14, -14], [13, -5], [-13, -5]], c.base); for (let i = -10; i < 12; i += 5) line(g, i, -19, i, -6, .8, c.dark); } else poly(g, [[-6, -22], [5, -22], [6, -12], [-7, -12]], c.base, 1.1); g.restore(); return b;
}
const KIT = {
  settler: { hat: 'straw', tool: 'axe', body: 0 }, spearman: { hat: 'helm', tool: 'spear', shield: 'round' }, swordsman: { hat: 'helm', tool: 'sword', shield: 'kite', mailc: 1 }, archer: { hat: 'hood', tool: 'bow' }, javelin: { tool: 'jav', shield: 'round', hat: 'hood', hood: '#7d9440' },
  mender: { hat: 'hood', tool: 'staff', skirt: 1, body: VELLUM }, ranger: { hat: 'hood', tool: 'bow', hood: '#4d6b38', mailc: 1, big: 1.08 }, sapper: { hat: 'great', tool: 'sapper', mailc: 1, big: 1.12 }, carroccio: { hat: 'great', tool: 'spear', pike: 1, mailc: 1, big: 1.06 }, pavisier: { hat: 'helm', tool: 'xbow', shield: 'pavise', mailc: 1, big: 1.06 }, halberdier: { hat: 'great', tool: 'halberd', mailc: 1, big: 1.1 }, raider: { hat: 'hood', hood: '#5a4634', tool: 'sword', shield: 'round', big: 1.04 }, sovereign: { hat: 'crown', tool: 'sword', skirt: 1, big: 1.22, belt: LEAF },
  outrider: { horse: 1, hat: 'hood', tool: 'sword' }, lancer: { horse: 1, bard: 1, hat: 'great', tool: 'lance', coat: '#4c3324' }, condottiere: { horse: 1, bard: 1, hat: 'great', tool: 'lance', coat: '#2b2622' }, mountbow: { horse: 1, hat: 'helm', tool: 'xbow', coat: '#cdbb98' },
};
// anim: 'idle' | 'walk' | 'attack' | tool name for settlers at work. frame 0..5
export function unitSprite(t, col, anim, frame, back) {
  return sheet(`u${t}${col}${anim}${frame}${back ? 1 : 0}`, 92, 84, 42, 66, g => {
    const c = COLORS[col], k = KIT[t], f = anim === 'walk' ? frame / 6 : -1, sw = anim === 'idle' || anim === 'walk' ? -1 : frame / 6; g.globalAlpha = .25; oval(g, 0, 0, k?.horse ? 17 : UNITS[t].tags.includes('siege') ? 24 : 8, k?.horse ? 6 : UNITS[t].tags.includes('siege') ? 9 : 3.4, INK, 0); g.globalAlpha = 1;
    if (t === 'wagon') { for (const x of [-15, 12]) { oval(g, x, -6, 7, 7, WOODC[1], 1.8); line(g, x - 6, -6, x + 6, -6, 1); line(g, x, -12, x, 0, 1); } poly(g, [[-25, -20], [21, -20], [18, -9], [-22, -9]], WOODC[0]); line(g, 20, -13, 34, -11, 2.4, WOODC[2]); oval(g, -10, -23, 8, 6, '#b08a52', 1.4); oval(g, 9, -23, 7, 5.5, '#a3264a', 1.4); poly(g, [[-5, -30], [6, -30], [7, -20], [-6, -20]], '#6d4a2c'); poly(g, [[-5, -30], [6, -30], [6, -27], [-5, -27]], LEAF, 1); oval(g, 0, -33, 4.5, 3.5, LEAF, 1.2); poly(g, [[-22, -9], [18, -9], [17, -6.5], [-21, -6.5]], c.base, 1); return; }
    if (t === 'ram') { const s = sw < 0 ? 0 : Math.sin(sw * 6.28) * 7; for (const x of [-15, 13]) oval(g, x, -5, 6, 6, WOODC[1], 1.6); poly(g, [[-24 + s, -13], [28 + s, -13], [28 + s, -8], [-24 + s, -8]], WOODC[1]); poly(g, [[28 + s, -14.5], [36 + s, -10.5], [28 + s, -6.5]], '#59636b'); poly(g, [[-22, -15], [20, -15], [13, -31], [-15, -31]], '#a97a45'); for (let i = -16; i < 18; i += 6) line(g, i, -16, i * .75, -30, .8); poly(g, [[-15, -31], [13, -31], [11, -26], [-13, -26]], c.base); return; }
    if (t === 'slinger') { const a = sw < 0 ? 2.75 : sw < .3 ? 2.75 - sw * 9 : .3; for (const x of [-16, 14]) oval(g, x, -5, 6, 6, WOODC[1], 1.6); poly(g, [[-22, -11], [20, -11], [20, -6], [-22, -6]], WOODC[1]); line(g, -10, -10, 0, -34, 4.5); line(g, 10, -10, 0, -34, 4.5); line(g, -10, -10, 0, -34, 2.7, WOODC[0]); line(g, 10, -10, 0, -34, 2.7, WOODC[0]); g.save(); g.translate(0, -33); g.rotate(a); line(g, -10, 0, 27, 0, 4.4); line(g, -10, 0, 27, 0, 2.6, WOODC[2]); poly(g, [[-15, -5], [-7, -5], [-7, 6], [-15, 6]], c.base); if (sw < .3) oval(g, 27, 0, 4, 4, '#a89a80'); g.restore(); return; }
    let y = 0; if (k.horse) y = horse(g, { c, f, coat: k.coat, bard: k.bard, back }) - 13; const work = t === 'settler' && ['axe', 'hammer', 'pick', 'hoe', 'none'].includes(anim);
    if (t === 'sovereign') poly(g, [[-3, -22], [-9, -1], [-1, -2]], c.dark);
    man(g, { ...k, c, f, sw, back, y, seat: k.horse, tool: work ? anim : t === 'settler' && anim !== 'attack' ? 'none' : k.tool, body: k.body === 0 ? c.base : k.body, skin: col % 3 });
  });
}

// ---------- land ----------
export function treeSprite(v) { return sheet('t' + v, 60, 84, 30, 72, g => {
  const r = rnd(v * 31 + 3), pal = [['#5f7d3c', '#86a24e'], ['#4c6b3b', '#6f8f4b'], ['#7a8a3a', '#a5ae53'], ['#3f6148', '#5c8361']][v % 4]; g.globalAlpha = .22; oval(g, 3, 1, 15, 6, INK, 0); g.globalAlpha = 1; line(g, 0, 0, 0, -20, 6.5); line(g, 0, 0, 0, -20, 4, WOODC[2]);
  if (v % 4 === 3) for (let i = 0; i < 3; i++) { const w = 17 - i * 4, y = -12 - i * 14; poly(g, [[-w, y], [0, y - 22], [w, y]], pal[0]); poly(g, [[-w + 3, y - 1], [0, y - 21], [-1, y - 1]], pal[1], 0); }
  else { const L = [[-9, -26, 10], [9, -27, 10], [0, -38, 13], [0, -24, 10]]; for (const [x, y, s] of L) oval(g, x + r() * 3, y, s, s * .92, pal[0], 1.4); for (const [x, y, s] of L) oval(g, x - 2, y - 2, s * .72, s * .62, pal[1], 0); for (let i = 0; i < 9; i++) { const x = -12 + r() * 24, y = -46 + r() * 26; g.beginPath(); g.arc(x, y, 2.6, .4, 2.6); g.lineWidth = .9; g.strokeStyle = INK; g.globalAlpha = .55; g.stroke(); g.globalAlpha = 1; } }
}); }
export function resSprite(r, v) { return sheet('r' + r + v, 72, 56, 36, 38, g => {
  const q = rnd(v * 17 + r); g.globalAlpha = .2; oval(g, 2, 2, 24, 10, INK, 0); g.globalAlpha = 1;
  if (r === 2) { for (const [x, y] of [[-11, 0], [10, 1], [0, 6]]) { oval(g, x, y - 9, 11, 9, '#55793f'); oval(g, x - 2, y - 11, 7, 5, '#7a9a4f', 0); for (let i = 0; i < 6; i++) oval(g, x - 8 + q() * 16, y - 15 + q() * 12, 1.9, 1.9, '#a3264a', .7); } return; }
  const [a, b, hi] = r === 3 ? ['#c79a35', '#8f6a1d', '#ffe08a'] : ['#b9b4aa', '#89847a', '#e4e0d6'];
  for (const [x, y, s] of [[-13, 0, .8], [11, -2, .95], [0, 6, 1.1]]) { const h = 18 * s + q() * 4, w = 13 * s; poly(g, [[x - w, y], [x - w * .7, y - h * .65], [x - 1, y - h], [x + w * .6, y - h * .7], [x + w, y]], a); poly(g, [[x - 1, y - h], [x + w * .6, y - h * .7], [x + w, y], [x + 2, y]], b, .9); line(g, x - w * .5, y - h * .55, x - 2, y - h * .85, 1.8, hi); }
}); }
// Apennine high ground: v 0-7 is a mountain covering 2x2 tiles, 8-15 a wooded foothill on one tile
export function peakSprite(v) { return v > 7 ? sheet('pk' + v, 92, 64, 46, 48, g => {
  const q = rnd(v * 13 + 5), h = 17 + q() * 13, t = -7 + q() * 14; poly(g, [[-38, 2], [-24, -h * .6], [t, -h], [20, -h * .66], [38, 1], [0, 15]], '#87955a', 1.3); poly(g, [[t, -h], [20, -h * .66], [38, 1], [0, 15], [5, -h * .3]], '#6f7d49', 0);
  for (let i = 0; i < 6; i++) { const x = -24 + q() * 46, y = -h * .35 + q() * 13; oval(g, x, y, 4.4, 4, i % 2 ? '#5f7d3c' : '#4c6b3b', .9); }
}) : sheet('pk' + v, 188, 176, 94, 138, g => {
  const q = rnd(v * 13 + 5), h = 78 + q() * 44, t = -14 + q() * 28, l = .42 + q() * .22, r = .42 + q() * .24, L = [[-76, 3], [-55, -h * .26], [-38, -h * l], [-24, -h * (l - .04)]], R = [[24, -h * (r - .05)], [40, -h * r], [57, -h * .24], [77, 3]];
  g.globalAlpha = .2; oval(g, 3, 6, 76, 27, INK, 0); g.globalAlpha = 1; poly(g, [...L, [t, -h], ...R, [0, 34]], '#aaa389', 1.7); poly(g, [[t, -h], ...R, [0, 34], [13, -h * .22], [t + 5, -h * .5]], '#7f7966', 1);
  poly(g, [[-76, 3], [-55, -h * .26], [-41, -h * .17], [-25, -h * .3], [-7, -h * .12], [12, -h * .24], [29, -h * .1], [44, -h * .25], [57, -h * .24], [77, 3], [0, 34]], '#87955a', 1);
  if (v % 4 === 0) poly(g, [[t - 13, -h * .82], [t, -h], [t + 13, -h * .83], [t + 5, -h * .74], [t, -h * .81], [t - 6, -h * .73]], '#fbf6e8', 1);
  for (const [a, b] of [[-32, .3], [-14, .55], [-6, .74], [t + 16, .55], [30, .3]]) line(g, a, -h * b, a - 6, -h * b + 14, 1); for (let i = 0; i < 9; i++) { const x = -46 + q() * 92, y = 2 + q() * (20 - Math.abs(x) * .32); oval(g, x, y - 4, 5.4, 5, i % 2 ? '#5f7d3c' : '#4c6b3b', 1); }
}); }
// frame 0 stands, 1-5 walk, 6 grazes or sniffs, 7 lunges
export function wildSprite(t, f) { return sheet('w' + t + f, 72, 64, 34, 50, g => {
  const a = f > 0 && f < 6 ? Math.sin(f / 6 * 6.28) * 4 : 0, low = f === 6, go = f === 7 ? 4 : 0; g.globalAlpha = .22; oval(g, 0, 0, t === 'deer' ? 13 : 12, 4.5, INK, 0); g.globalAlpha = 1; g.translate(go, 0);
  const legs = (xs, h, w, c) => xs.forEach((x, i) => { const k = i % 2 ? a : -a; line(g, x, -h, x + k, 0, w + 1.6); line(g, x, -h, x + k, 0, w, c); });
  if (t === 'deer') {
    legs([-8, -5, 7, 10], 11, 1.5, '#a5683a'); oval(g, 0, -14, 12, 5.8, '#c07f48'); oval(g, -1, -11.5, 8, 2.6, '#e6c79a', 0); oval(g, -12, -15, 2.2, 2.6, '#fbf3da', .8);
    g.save(); g.translate(9, -16); if (low) g.rotate(1.35); poly(g, [[-3, 2], [3, -12], [8, -12], [4, 3]], '#c07f48'); oval(g, 8.5, -13.5, 5, 3, '#c07f48'); oval(g, 12.6, -12.8, 1.1, 1, INK, 0); oval(g, 8.6, -14.4, .8, .9, INK, 0); oval(g, 3, -15.5, 2.6, 1.2, '#a5683a', .9);
    for (const s of [0, 3]) { line(g, 5 + s, -16, 3 + s, -24, 1.7); line(g, 4 + s, -20, 8 + s, -24, 1.5); line(g, 3 + s, -24, 5 + s, -28, 1.5); } g.restore();
  } else if (t === 'boar') {
    legs([-8, -4, 6, 9], 7, 2.2, '#3d3028'); poly(g, [[-13, -8], [-11, -15], [-2, -19], [8, -18], [13, -12], [11, -6], [-9, -5]], '#5d483a'); for (let i = 0; i < 8; i++) line(g, -10 + i * 2.6, -15 - (i > 2 && i < 7 ? 3 : 1), -12 + i * 2.6, -19 - (i > 2 && i < 7 ? 3 : 0), 1.3); line(g, -13, -11, -17, -9, 1.3);
    g.save(); g.translate(10, -11); if (low) g.rotate(.5); poly(g, [[-3, -6], [5, -4], [12, 1], [12, 4], [2, 5], [-4, 4]], '#4a392e'); poly(g, [[-2, -5], [0, -11], [3, -5]], '#5d483a', 1); oval(g, 4, -1.5, .9, .9, '#fbf3da', 0); poly(g, [[8, 3], [11, -2], [10, 4]], '#fbf3da', .8); g.restore();
  } else {
    legs([-8, -5, 6, 9], 9, 1.8, '#6c6a66'); poly(g, [[-11, -14], [-20, -10], [-22, -5], [-15, -8], [-10, -9]], '#7d7a74', 1.1); poly(g, [[-12, -13], [-4, -16], [7, -18], [12, -13], [9, -7], [-9, -7]], '#8c8982'); poly(g, [[-7, -9], [8, -10], [8, -7], [-8, -7]], '#cfc8b8', 0);
    g.save(); g.translate(9, -14); if (low) g.rotate(.7); poly(g, [[-3, 3], [-2, -6], [0, -11], [3, -7], [5, -10], [7, -5], [14, -1], [13, 2], [5, 4]], '#8c8982'); oval(g, 13.6, -.4, 1.2, 1.1, INK, 0); oval(g, 6.6, -3, .9, .8, '#e3b23c', 0); poly(g, [[5, 4], [13, 2], [6, .8]], '#cfc8b8', 0); g.restore();
  }
}); }
export function carcass(t) { return sheet('cc' + t, 60, 40, 30, 26, g => { const c = t === 'boar' ? ['#5d483a', '#3d3028'] : ['#c07f48', '#a5683a']; g.globalAlpha = .22; oval(g, 0, 2, 17, 6, INK, 0); g.globalAlpha = 1; for (const x of [-8, -3, 5, 9]) line(g, x, -2, x + 5, 5, 2.4, c[1]); oval(g, 0, -4, 13, 6, c[0]); oval(g, 1, -3, 6, 3.2, '#b5414a', .9); for (const x of [-2, 1, 4]) line(g, x, -5.4, x + .6, -.8, 1.1, '#fbf3da'); oval(g, 15, 0, 5, 3, c[0]); }); }
export function stump() { return sheet('stump', 30, 20, 15, 12, g => { oval(g, 0, 0, 5, 3, WOODC[2]); poly(g, [[-5, 0], [-4.5, -4], [4.5, -4], [5, 0]], WOODC[2], 0); oval(g, 0, -4, 4.6, 2.6, '#e6c18a', 1); }); }

export function iconURL(kind, key, col) { // buttons reuse the real sprites
  const k = 'i' + kind + key + col; if (cache.has(k)) return cache.get(k);
  const s = kind === 'unit' ? unitSprite(key, col, 'idle', 0, false) : bldSprite(key, col), c = document.createElement('canvas'); c.width = c.height = 112; const g = c.getContext('2d');
  // crop to painted pixels
  const d = s.c.getContext('2d').getImageData(0, 0, s.c.width, s.c.height), W = s.c.width; let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; for (let y = 0; y < s.c.height; y += 2) for (let x = 0; x < W; x += 2) if (d.data[(y * W + x) * 4 + 3] > 120) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = x1 - x0 + 4, h = y1 - y0 + 4, f = Math.min(108 / w, 108 / h); g.drawImage(s.c, x0 - 2, y0 - 2, w, h, 56 - w * f / 2, 56 - h * f / 2, w * f, h * f); const u = c.toDataURL(); cache.set(k, u); return u;
}

// coats of arms, simplified from the historical blazons
export function arms(k) {
  const id = 'arms' + k; if (cache.has(id)) return cache.get(id); const c = document.createElement('canvas'); c.width = 176; c.height = 200; const g = c.getContext('2d'); g.scale(2, 2); g.lineJoin = 'round';
  const or = '#e9b52f', az = '#2d55b0', gu = '#c93a22', ar = '#fbf6e8', shield = () => { g.beginPath(); g.moveTo(6, 6); g.lineTo(82, 6); g.lineTo(82, 48); g.quadraticCurveTo(80, 80, 44, 95); g.quadraticCurveTo(8, 80, 6, 48); g.closePath(); }, R = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
  g.save(); shield(); g.clip();
  if (k === 'parma') { R(0, 0, 88, 100, or); R(35, 0, 18, 100, az); R(0, 36, 88, 18, az); }
  if (k === 'pallavicino') { R(0, 0, 88, 100, ar); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if ((i + j) % 2 === 0) R(6 + i * 25.4, 34 + j * 21, 25.4, 21, gu); R(0, 0, 88, 34, or); g.fillStyle = INK; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(44, 13); g.lineTo(44 + s * 7, 15); g.lineTo(44 + s * 22, 9); g.lineTo(44 + s * 20, 17); g.lineTo(44 + s * 15, 21); g.lineTo(44 + s * 5, 23); g.lineTo(44 + s * 6, 31); g.lineTo(44, 29); g.fill(); } g.beginPath(); g.arc(45, 12, 3.2, 0, 7); g.fill(); R(0, 33, 88, 1.6, INK); }
  if (k === 'rossi') { R(0, 0, 88, 100, az); g.fillStyle = ar; g.strokeStyle = ar; g.lineCap = 'round'; const L = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); if (p.length === 6) g.quadraticCurveTo(p[2], p[3], p[4], p[5]); else for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
    L(13, 38, 34, 44, 46, 52, 60); L(7, 37, 40, 28, 38, 22, 32); L(6, 40, 46, 30, 49, 23, 46); L(8, 52, 60, 44, 68, 40, 80); L(5, 40, 80, 33, 81); L(8, 55, 62, 58, 70, 54, 79); L(4, 54, 79, 48, 81); L(4, 58, 60, 74, 56, 66, 40); L(4, 66, 40, 62, 32, 70, 28); g.beginPath(); g.arc(70, 27, 4, 0, 7); g.fill(); for (let i = 0; i < 9; i++) { const a = i * .7; g.beginPath(); g.arc(38 + Math.cos(a) * 9, 25 + Math.sin(a) * 9, 4, 0, 7); g.fill(); } g.beginPath(); g.arc(37, 25, 9, 0, 7); g.fill(); L(7, 32, 26, 25, 27); g.fillStyle = az; g.beginPath(); g.arc(33, 22, 1.7, 0, 7); g.fill(); L(4, 22, 32, 17, 29); L(4, 23, 46, 18, 43); }
  if (k === 'landi') { const q = (x, y) => { R(x, y, 44, 22, or); R(x, y + 22, 44, 26, az); R(x, y + 17, 44, 10, ar); }, w = (x, y) => { R(x, y, 44, 50, or); g.strokeStyle = az; g.lineWidth = 6; for (let j = 0; j < 4; j++) { g.beginPath(); for (let i = 0; i <= 44; i += 2) g.lineTo(x + i, y + 7 + j * 12 + Math.sin(i / 3.5) * 2.4); g.stroke(); } }; g.save(); g.beginPath(); g.rect(44, 0, 44, 48); g.rect(0, 48, 44, 52); g.clip(); w(44, 0); w(0, 48); g.restore(); q(0, 0); g.save(); g.beginPath(); g.rect(44, 48, 44, 52); g.clip(); q(44, 48); g.restore(); R(43, 0, 2, 100, INK); R(0, 47, 88, 2, INK); }
  if (k === 'correggio') { R(0, 0, 88, 100, gu); R(0, 36, 88, 22, ar); g.fillStyle = INK; R(0, 35, 88, 1.4, INK); R(0, 57.4, 88, 1.4, INK); }
  if (k === 'sanvitale') { R(0, 0, 88, 100, ar); g.beginPath(); g.moveTo(0, 0); g.lineTo(24, 0); g.lineTo(92, 74); g.lineTo(92, 100); g.lineTo(76, 100); g.lineTo(0, 20); g.closePath(); g.fillStyle = gu; g.fill(); g.lineWidth = 1.4; g.strokeStyle = INK; g.stroke(); }
  if (k === 'terzi') { R(0, 0, 88, 34, '#33333c'); R(0, 34, 88, 25, ar); R(0, 59, 88, 41, or); R(0, 33, 88, 1.4, INK); R(0, 58, 88, 1.4, INK); } // no blazon found: thirds, a play on the name
  if (k === 'malaspina') { R(0, 0, 88, 50, or); R(0, 50, 88, 50, gu); g.lineCap = 'round'; const tw = (...p) => { for (const [w, col] of [[6, INK], [3.4, '#5c7a3a']]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke(); } }; tw(44, 86, 45, 50, 44, 16); tw(44, 68, 30, 60, 22, 42); tw(44, 68, 58, 60, 66, 42); tw(44, 48, 34, 42, 30, 24); tw(44, 48, 54, 42, 58, 24); for (const [x, y] of [[44, 15], [22, 41], [66, 41], [30, 23], [58, 23]]) { for (let i = 0; i < 5; i++) { const a = i * 1.257; g.beginPath(); g.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3.3, 0, 7); g.fillStyle = ar; g.fill(); g.lineWidth = 1; g.strokeStyle = INK; g.stroke(); } g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fillStyle = or; g.fill(); } }
  g.restore(); shield(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); const u = c.toDataURL(); cache.set(id, u); return u;
}
