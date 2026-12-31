import { Eyes } from './eyes.js';
import { BLDS, UNITS, COLORS, TICK, MAPS } from './data.js';
import { stat, center } from './sim.js';
import { TW, TH, INK, VELLUM, LEAF, unitSprite, bldSprite, treeSprite, resSprite, peakSprite, wildSprite, carcass, stump } from './art.js';
import { VIEWS, toGrid } from './geo.js';
import { WATER, SAND, MEADOW, EARTH, PEAK, PAVE, BRIDGE } from './map.js';
const CH = 12, LEVELS = [.75, 1, 1.5]; // ground patches: tiles a side, and how sharply they can be drawn
const h2 = (x, y, s = 0) => { let t = Math.imul(x * 374761393 + y * 668265263 + s * 982451653 | 0, 1274126177); t ^= t >>> 13; t = Math.imul(t, 1103515245); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
export const iso = (x, y) => [(x - y) * TW / 2, (x + y) * TH / 2];
export const uniso = (a, b) => [(a / (TW / 2) + b / (TH / 2)) / 2, (b / (TH / 2) - a / (TW / 2)) / 2];
const FLAT = ['#aebb7c', '#bcc07a', '#c0a673', '#7fa9b3', '#d9c795', '#8f8a78', '#d2c3a2', '#c9b48c'];

export class View {
  constructor(cv, mini) { this.cv = cv; this.g = cv.getContext('2d', { alpha: false }); this.mini = mini; this.mg = mini.getContext('2d'); this.cam = { x: 0, y: 0, z: 1 }; this.fx = []; this.stumps = []; this.pings = []; this.resize(); }
  attach(G, notes) {
    this.G = G; this.eyes = G.human < 0 ? new Eyes(G, notes) : null; const n = G.n, v = VIEWS[MAPS[G.opts.map]?.view], at = v && toGrid(v, n); this.names = v && n !== MAPS[G.opts.map].n ? [] : v ? [...v.marks.map(([k, ...q]) => [k, ...at(q), 0]), ...v.rivers.map(([k, ...q]) => [k, ...at(q), 1]), ...(G.marks || []).map(m => [...m, 0])] : []; this.chunks = new Map(); this.base = new Map(); this.fx = []; this.stumps = []; this.pings = [];
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
    this.fog = mk(); this.fg = this.fog.getContext('2d'); this.fd = this.fg.createImageData(n, n); this.fv = new Float32Array(n * n).fill(1);
    for (let i = 0; i < n * n; i++) if (this.all) this.fv[i] = 0;
    this.mm = mk(); this.mmg = this.mm.getContext('2d'); this.md = this.mmg.createImageData(n, n); this.fogStep(true); this.miniStep();
  }
  resize() { const d = this.dpr = Math.min(2, window.devicePixelRatio || 1); this.w = this.cv.clientWidth; this.h = this.cv.clientHeight; this.cv.width = this.w * d; this.cv.height = this.h * d; this.mini.width = this.mini.clientWidth * d; this.mini.height = this.mini.clientHeight * d; }
  // the HUD covers part of the canvas; centre on what is actually visible
  look(x, y) { const [a, b] = iso(x, y), p = this.pad || { x: 0, y: 0 }; this.cam.x = a + p.x / 2 / this.cam.z; this.cam.y = b + p.y / 2 / this.cam.z; this.clamp(); }
  clamp() { const n = this.G.n, c = this.cam, [a, b] = uniso(c.x, c.y), x = Math.max(0, Math.min(n, a)), y = Math.max(0, Math.min(n, b)); if (x !== a || y !== b) [c.x, c.y] = iso(x, y); }
  toWorld(sx, sy) { const c = this.cam; return uniso((sx - this.w / 2) / c.z + c.x, (sy - this.h / 2) / c.z + c.y); }
  toScreen(x, y) { const [a, b] = iso(x, y), c = this.cam; return [(a - c.x) * c.z + this.w / 2, (b - c.y) * c.z + this.h / 2]; }
  zoom(f, sx = this.w / 2, sy = this.h / 2) { const c = this.cam, z = Math.max(.35, Math.min(1.8, c.z * f)), k = 1 / c.z - 1 / z; c.x += (sx - this.w / 2) * k; c.y += (sy - this.h / 2) * k; c.z = z; this.clamp(); }

  // The whole map is kept as light patches; sharper ones are kept for what is on
  // screen, however much that is, plus a few spare.
  ground(L, R, T, B, k) {
    const { g, G } = this, n = G.n, lv = k <= .8 ? 0 : k <= 1.1 ? 1 : 2, all = [], seen = [], t0 = performance.now(); let made = 0;
    for (let cy = 0; cy * CH < n; cy++) for (let cx = 0; cx * CH < n; cx++) { const [a, b] = iso(cx * CH, cy * CH), q = { cx, cy, a, b, id: cy * 100 + cx }; all.push(q); if (a + CH * 32 >= L && a - CH * 32 <= R && b + CH * 32 >= T && b <= B) seen.push(q); }
    const may = () => made < 2 || performance.now() - t0 < 7, light = q => { made++; const c = this.patch(q.cx, q.cy, LEVELS[0]); this.base.set(q.id, c); return c; };
    for (const q of seen) {
      let c = this.base.get(q.id); if (!c && may()) c = light(q);
      if (lv && c) { const key = lv * 1e4 + q.id; let f = this.chunks.get(key); if (f) this.chunks.delete(key); else if (may()) { made++; f = this.patch(q.cx, q.cy, LEVELS[lv]); } if (f) { this.chunks.set(key, f); c = f; } }
      if (c) g.drawImage(c, q.a - CH * 32 - 4, q.b - 4, CH * TW + 8, CH * TH + 8);
      else { g.fillStyle = FLAT[0]; g.beginPath(); g.moveTo(q.a, q.b); g.lineTo(q.a + CH * 32, q.b + CH * 16); g.lineTo(q.a, q.b + CH * 32); g.lineTo(q.a - CH * 32, q.b + CH * 16); g.fill(); }
    }
    if (!made) { const q = all.find(z => !this.base.has(z.id)); if (q) light(q); } // the rest of the map, one a frame
    for (const key of this.chunks.keys()) { if (this.chunks.size <= Math.max(24, seen.length + 4)) break; this.chunks.delete(key); }
  }
  patch(cx, cy, CS) {
    const G = this.G, n = G.n, w = CH * TW + 8, h = CH * TH + 8, c = document.createElement('canvas'); c.width = w * CS; c.height = h * CS; const g = c.getContext('2d');
    g.scale(CS, CS); g.translate(CH * TW / 2 + 4, 4); const x0 = cx * CH, y0 = cy * CH, X1 = Math.min(n, x0 + CH) - x0, Y1 = Math.min(n, y0 + CH) - y0;
    const pt = (x, y) => iso(x, y); g.beginPath(); const e = .03; [[-e, -e], [X1 + e, -e], [X1 + e, Y1 + e], [-e, Y1 + e]].forEach((p, i) => { const [a, b] = pt(...p); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); g.clip();
    g.fillStyle = FLAT[0]; g.fillRect(-w, -8, w * 2, h + 16);
    const each = f => { for (let y = y0 - 2; y < y0 + CH + 2; y++) for (let x = x0 - 2; x < x0 + CH + 2; x++) if (x >= 0 && y >= 0 && x < n && y < n) { const [a, b] = pt(x - x0 + .5, y - y0 + .5); f(a, b, x, y, G.ter[y * n + x]); } };
    const blob = (T, col, grow, al = 1) => { g.globalAlpha = al; g.fillStyle = col; each((a, b, x, y, t) => { if (!T.includes(t)) return; const j = h2(x, y, 5); g.beginPath(); g.ellipse(a + (j - .5) * 7, b, 35 + grow + j * 5, 18.5 + grow * .6 + j * 2.5, 0, 0, 7); g.fill(); }); g.globalAlpha = 1; };
    each((a, b, x, y) => { const j = h2(x, y, 1); if (j < .5) { g.globalAlpha = .13; g.fillStyle = j < .25 ? '#6f8547' : '#dcdc9c'; g.beginPath(); g.ellipse(a, b, 30 + j * 40, 14 + j * 18, 0, 0, 7); g.fill(); g.globalAlpha = 1; } });
    blob([PEAK], '#8e9665', 6); blob([MEADOW], '#c3c67c', 2, .75); blob([EARTH], '#b29a66', 3, .35); blob([EARTH], FLAT[2], 0); blob([SAND, WATER], '#c5b07b', 4); blob([SAND, WATER], FLAT[4], 1.5); blob([WATER], INK, 1.6); blob([WATER], FLAT[3], 0); blob([WATER], '#8db7bf', -9);
    blob([PAVE, BRIDGE], '#a08d69', 1, .8); blob([PAVE, BRIDGE], FLAT[6], -2.5); // cobbles, then bridge decks with their parapets
    each((a, b, x, y, t) => { if (t !== BRIDGE) return; g.fillStyle = FLAT[7]; g.beginPath(); g.moveTo(a, b - 16.5); g.lineTo(a + 32.5, b); g.lineTo(a, b + 16.5); g.lineTo(a - 32.5, b); g.closePath(); g.fill(); });
    each((a, b, x, y, t) => { if (t !== BRIDGE) return; for (const [i, j, p, q, r, s] of [[-1, 0, 0, -16, -32, 0], [0, -1, 0, -16, 32, 0], [1, 0, 32, 0, 0, 16], [0, 1, -32, 0, 0, 16]]) { const X = x + i, Y = y + j, o = X >= 0 && Y >= 0 && X < n && Y < n ? G.ter[Y * n + X] : 0; if (o !== WATER && o !== SAND) continue; for (const [w, c, z] of [[7.5, INK, 3], [5, '#e6dcc6', 3], [1.2, '#a89a80', 0]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(a + p, b + q - z); g.lineTo(a + r, b + s - z); g.stroke(); } } });
    g.lineCap = 'round'; g.strokeStyle = INK;
    each((a, b, x, y, t) => {
      const j = h2(x, y, 2), k2 = h2(x, y, 3), px = a + (k2 - .5) * 36, py = b + (j - .5) * 14;
      if (t === WATER) { if (j < .45) { g.globalAlpha = .4; g.lineWidth = 1; g.beginPath(); g.arc(px - 5, py, 5, .4, 2.7); g.arc(px + 5, py, 5, .4, 2.7); g.stroke(); g.globalAlpha = 1; } return; }
      if (t < 2 && j < .42) { g.globalAlpha = .5; g.lineWidth = 1; g.strokeStyle = '#4e5e2f'; g.beginPath(); for (const d of [-3, 0, 3]) { g.moveTo(px + d * .5, py); g.lineTo(px + d, py - 5 - (d ? 0 : 2)); } g.stroke(); g.globalAlpha = 1; g.strokeStyle = INK; }
      if (t === MEADOW && k2 < .3) for (let i = 0; i < 3; i++) { g.fillStyle = ['#c93a22', '#fbf3da', '#2d55b0', '#e3b23c'][(j * 40 | 0) % 4]; g.beginPath(); g.arc(a - 12 + i * 11, b + (h2(x, y, i + 9) - .5) * 16, 1.7, 0, 7); g.fill(); g.lineWidth = .5; g.stroke(); }
      if (t === PAVE || t === BRIDGE) { g.globalAlpha = .3; g.lineWidth = .9; g.beginPath(); for (let i = 0; i < 4; i++) { const u = a - 18 + (h2(x, y, i + 20) * 36), w = b - 7 + h2(x, y, i + 30) * 14; g.moveTo(u + 4, w); g.arc(u, w, 4, 0, 3.1, true); } g.stroke(); g.globalAlpha = 1; }
      if (t === EARTH && j < .3) { g.globalAlpha = .4; g.lineWidth = 1; g.beginPath(); g.arc(px, py, 2.2, 3.1, 6.2); g.stroke(); g.globalAlpha = 1; }
    });
    return c;
  }
  fogStep(now) {
    const vis = this.vis, exp = this.exp;
    const G = this.G, d = this.fd.data, v = this.fv, all = this.all;
    // 0 in sight, .5 explored but out of sight (cold grey wash), 1 unmapped (vellum)
    for (let i = 0; i < v.length; i++) {
      const t = all || vis[i] ? 0 : exp[i] ? .5 : 1, q = v[i], f = v[i] = now ? t : Math.abs(t - q) < .02 ? t : q + (t - q) * .35, k = Math.max(0, f * 2 - 1), w = 1 - h2(i, 3) * .035;
      d[i * 4] = 38 + (236 * w - 38) * k; d[i * 4 + 1] = 42 + (221 * w - 42) * k; d[i * 4 + 2] = 58 + (186 * w - 58) * k; d[i * 4 + 3] = 255 * (f < .5 ? f * 1.16 : .58 + .42 * k);
    }
    this.fg.putImageData(this.fd, 0, 0);
  }
  miniStep() {
    const vis = this.vis, exp = this.exp;
    const G = this.G, n = G.n, d = this.md.data, all = this.all, hx = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    this.pal ||= { f: FLAT.map(hx), r: [null, [84, 112, 58], [163, 38, 74], [240, 196, 60], [225, 222, 214]], c: COLORS.map(c => hx(c.base)) };
    for (let i = 0; i < n * n; i++) { const e = all || exp[i], c = !e ? [226, 208, 170] : this.pal.r[G.res[i]] || this.pal.f[G.ter[i]], dim = e && !all && !vis[i], m = dim ? (c[0] + c[1] + c[2]) / 3 : 0; for (let j = 0; j < 3; j++) d[i * 4 + j] = dim ? (c[j] * .45 + m * .55) * .5 : c[j]; d[i * 4 + 3] = 255; }
    const dot = (x, y, c) => { if (x >= 0 && y >= 0 && x < n && y < n) { const i = ((y | 0) * n + (x | 0)) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; } };
    for (const b of G.blds) if (all || this.knows(b)) for (let j = 0; j < b.s; j++) for (let i = 0; i < b.s; i++) dot(b.x + i, b.y + j, this.pal.c[G.P[b.o].col]);
    for (const u of G.units) if (!u.gar && (u.o === this.lens || this.sees(u))) { const c = this.pal.c[G.P[u.o].col]; dot(u.x, u.y, c); dot(u.x + 1, u.y, c); }
    this.mmg.putImageData(this.md, 0, 0);
  }
  sees(u) { return this.all || this.vis[(u.y | 0) * this.G.n + (u.x | 0)]; }
  // whose eyes the map is drawn through: the player's own, or the power a spectator has picked (-1 shows everything)
  get lens() { return this.G.human < 0 ? this.eyes?.who ?? -1 : this.G.human; }
  get all() { const G = this.G, i = this.lens; return i < 0 || !!G.over || !G.P[i].alive; }
  get vis() { return this.G.human < 0 ? this.eyes?.p[this.lens]?.vis || this.G.vis : this.G.vis; }
  get exp() { return this.G.human < 0 ? this.eyes?.p[this.lens]?.exp || this.G.exp : this.G.exp; }
  knows(b) { return b.o === this.lens || (this.G.human < 0 ? !!this.eyes?.p[this.lens]?.seen.has(b.id) : !!b.seen); }
  drawMini(now) {
    const g = this.mg, W = this.mini.width, H = this.mini.height, n = this.G.n, k = W / (2 * n), kk = H / (2 * n);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false; g.setTransform(k, kk, -k, kk, W / 2, 0); g.drawImage(this.mm, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0); const m = (x, y) => [W / 2 + (x - y) * k, (x + y) * kk]; g.strokeStyle = '#fff'; g.lineWidth = 1.5 * this.dpr; g.beginPath(); [[0, 0], [this.w, 0], [this.w, this.h], [0, this.h]].forEach((p, i) => { const q = m(...this.toWorld(...p)); i ? g.lineTo(...q) : g.moveTo(...q); }); g.closePath(); g.stroke();
    this.pings = this.pings.filter(p => now - p.t < 4000); for (const p of this.pings) { const [a, b] = m(p.x, p.y), r = ((now - p.t) % 800) / 800; g.strokeStyle = p.c || '#d3301b'; g.lineWidth = 2.5 * this.dpr; g.globalAlpha = 1 - r; g.beginPath(); g.arc(a, b, (3 + r * 14) * this.dpr, 0, 7); g.stroke(); g.globalAlpha = 1; }
  }
  miniToWorld(px, py) { const n = this.G.n, W = this.mini.clientWidth, H = this.mini.clientHeight, a = (px - W / 2) / (W / (2 * n)), b = py / (H / (2 * n)); return [(a + b) / 2, (b - a) / 2]; }

  draw(ui, al, now) {
    const vis = this.vis, exp = this.exp, who = this.lens;
    const { g, G, cam: c } = this, n = G.n, k = c.z * this.dpr, ox = this.cv.width / 2 - c.x * k, oy = this.cv.height / 2 - c.y * k;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#e3d2a8'; g.fillRect(0, 0, this.cv.width, this.cv.height); g.setTransform(k, 0, 0, k, ox, oy); g.imageSmoothingEnabled = true;
    const L = c.x - this.w / 2 / c.z, R = c.x + this.w / 2 / c.z, T = c.y - this.h / 2 / c.z, B = c.y + this.h / 2 / c.z;
    this.ground(L, R, T, B, k);
    g.setTransform(32 * k, 16 * k, -32 * k, 16 * k, ox, oy); g.drawImage(this.fog, 0, 0); g.setTransform(k, 0, 0, k, ox, oy);
    if (!this.all) this.sightLine(L, R, T, B);
    const edge = (o, w, col) => { g.beginPath();[[-o, -o], [n + o, -o], [n + o, n + o], [-o, n + o]].forEach((p, i) => { const q = iso(...p); i ? g.lineTo(...q) : g.moveTo(...q); }); g.closePath(); g.lineWidth = w; g.strokeStyle = col; g.stroke(); }; edge(.12, 9, INK); edge(.12, 5, LEAF); edge(.7, 2, INK);
    const all = this.all, put = (s, x, y) => g.drawImage(s.c, x - s.ox, y - s.oy, s.w, s.h), list = [];
    for (const s of this.stumps) if (exp[s.t] || all) { const [a, b] = iso(s.t % n + .5, (s.t / n | 0) + .5); if (a > L - 20 && a < R + 20 && b > T - 20 && b < B + 20) put(stump(), a, b); }
    // tiles on screen, by diagonal
    const t0 = Math.max(0, Math.floor(T / 16) - 1), t1 = Math.min(2 * n, Math.ceil((B + 80) / 16));
    for (let s = t0; s < t1; s++) { const lo = Math.max(Math.ceil(L / 32) - 2, -(n - 1)), hi = Math.floor(R / 32) + 2; for (let d = lo; d <= hi; d++) { if ((s + d) & 1) continue; const x = (s + d) / 2, y = (s - d) / 2; if (x < 0 || y < 0 || x >= n || y >= n) continue; const t = y * n + x, r = G.ter[t] === PEAK ? this.massif(x, y) : G.res[t]; if (r && (all || exp[t])) list.push({ d: s + 1, r, t, x, y }); } }
    for (const b of G.blds) { if (!(all || this.knows(b))) continue; const [a, y] = iso(b.x + b.s / 2, b.y + b.s / 2); if (a < L - 160 || a > R + 160 || y < T - 100 || y > B + 200) continue; list.push({ d: b.t === 'farm' ? -1 : b.x + b.y + b.s, b, a, y }); }
    for (const u of G.units) { if (u.gar || !(u.o === this.lens || this.sees(u))) continue; const x = u._x === undefined ? u.x : u._x + (u.x - u._x) * al, y = u._y === undefined ? u.y : u._y + (u.y - u._y) * al, [a, b] = iso(x, y); u._a = a; u._b = b; if (a < L - 50 || a > R + 50 || b < T - 20 || b > B + 70) continue; list.push({ d: x + y, u, a, y: b }); }
    for (const w of G.wild) { if (!this.sees(w)) continue; const x = w._x === undefined ? w.x : w._x + (w.x - w._x) * al, y = w._y === undefined ? w.y : w._y + (w.y - w._y) * al, [a, b] = iso(x, y); if (a > L - 50 && a < R + 50 && b > T - 20 && b < B + 60) list.push({ d: x + y, w, a, y: b }); }
    list.sort((p, q) => p.d - q.d); const tf = G.tick + al, over = [];
    for (const e of list) {
      if (e.r) { const [a, b] = iso(e.x + .5, e.y + .5), v = h2(e.x, e.y, 7), jx = e.r === 1 ? (v - .5) * 12 : 0, dim = !all && !vis[e.t]; if (dim) g.globalAlpha = .45; put(G.meat[e.t] ? carcass(G.meat[e.t]) : e.r > 4 ? peakSprite((v * 4096 & 7) + (e.r === 6 ? 8 : 0)) : e.r === 1 ? treeSprite(v * 4096 & 7) : resSprite(e.r, v * 4096 & 3), a + jx, e.r === 5 ? b - 16 : b + 2); g.globalAlpha = 1; }
      else if (e.w) {
        const w = e.w, s = wildSprite(w.t, w.act === 'walk' ? ((now / (w.run ? 70 : 150) + w.id) | 0) % 6 : w.at > 0 && tf - w.at < 5 ? 7 : w.wait > 3 ? 6 : 0); if (w.dx - w.dy < 0) { g.save(); g.translate(e.a, 0); g.scale(-1, 1); put(s, 0, e.y); g.restore(); } else put(s, e.a, e.y);
      } else if (e.b) {
        const b = e.b, m = stat(G, b).hp, sel = ui.sel.has(b.id), P = G.P[b.o], dim = !all && b.o !== who && !vis[(b.y + (b.s >> 1)) * n + b.x + (b.s >> 1)];
        if (sel) { const q = [[0, 0], [b.s, 0], [b.s, b.s], [0, b.s]].map(p => iso(b.x + p[0], b.y + p[1])); g.beginPath(); q.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.6; g.strokeStyle = '#fff6d8'; g.stroke(); }
        const [a, y] = iso(b.x, b.y); if (dim) g.globalAlpha = .45; put(bldSprite(b.look || b.t, P.col, b.done ? 3 : Math.min(2, b.prog * 3 | 0)), a, y); g.globalAlpha = 1;
        if (b.done && b.hp < m * .6 && !dim && b.t !== 'wall') for (let i = 0; i < (b.hp < m * .3 ? 4 : 2) * (b.s > 2 ? 1.5 : 1); i++) this.flame(e.a + (h2(b.id, i) - .5) * b.s * 34, e.y - 14 - h2(b.id, i, 4) * b.s * 14, now + i * 210, .7 + b.s * .16);
        if (sel || (b.hp < m && G.tick - (b.hurt || -99) < 60) || !b.done) over.push([e.a, y - (b.s > 3 ? 90 : 46), b.done ? b.hp / m : b.prog, b.s * 15, !b.done]);
        if (b.gar.length && b.o === who) over.push([e.a, y - (b.s > 3 ? 102 : 58), -b.gar.length]);
      } else {
        const u = e.u, P = G.P[u.o], back = u.dx + u.dy < -.15, left = u.dx - u.dy < 0; let an = 'idle', f = 0;
        if (u.act === 'walk') { an = 'walk'; f = ((now / 1000 * stat(G, u).spd * 11 + u.id) | 0) % 6; }
        else if (u.act === 'work') { const o = u.order; an = o?.k === 'farm' ? 'hoe' : o?.k === 'build' ? 'hammer' : o?.r === 'wood' ? 'axe' : o?.r === 'food' ? 'none' : 'pick'; f = ((now / 130 + u.id * 3) | 0) % 8; if (f > 5) f = 0; }
        else if (u.at > 0 && tf - u.at < 6) { an = 'attack'; f = Math.max(0, Math.min(5, (tf - u.at) | 0)); }
        if (ui.sel.has(u.id)) { g.beginPath(); g.ellipse(e.a, e.y, 14, 7, 0, 0, 7); g.lineWidth = 4.2; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.2; g.strokeStyle = u.o === G.human ? '#fff6d8' : '#ff8d70'; g.stroke(); }
        if (u.t === 'sovereign' || u.buff > G.tick) { g.globalAlpha = .3 + .15 * Math.sin(now / 250); g.fillStyle = LEAF; g.beginPath(); g.ellipse(e.a, e.y, 17, 8.5, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
        const s = unitSprite(u.t, P.col, an, f, back); if (left) { g.save(); g.translate(e.a, 0); g.scale(-1, 1); put(s, 0, e.y); g.restore(); } else put(s, e.a, e.y);
        if (u.carry?.n > 3 && u.act === 'walk') { g.fillStyle = { wood: '#a97a45', food: '#a3264a', gold: LEAF, stone: '#b9b4aa' }[u.carry.r]; g.beginPath(); g.arc(e.a - (left ? -5 : 5), e.y - 15, 3.6, 0, 7); g.fill(); g.lineWidth = 1; g.strokeStyle = INK; g.stroke(); }
        const m = stat(G, u).hp; if ((ui.sel.has(u.id) && (u.hp < m || ui.sel.size < 9)) || (u.hp < m && G.tick - (u.hurt || -99) < 50)) over.push([e.a, e.y - (UNITS[u.t].tags.includes('cav') ? 50 : 38), u.hp / m, 11]);
      }
    }
    for (const p of G.proj) { const q = Math.min(1, (p.t + al * TICK) / p.dur), X = p.x + (p.tx - p.x) * q, Y = p.y + (p.ty - p.y) * q; if (!all && !vis[(Y | 0) * n + (X | 0)]) continue; const hh = Math.sin(q * Math.PI) * (p.aoe ? 70 : 20) + (1 - q) * p.z * 34 + 8, [a, b] = iso(X, Y); if (p.aoe) { g.fillStyle = '#8d8677'; g.beginPath(); g.arc(a, b - hh, 5, 0, 7); g.fill(); g.lineWidth = 1.4; g.strokeStyle = INK; g.stroke(); } else { const [da, db] = iso(p.tx - p.x, p.ty - p.y), l = Math.hypot(da, db) || 1, sl = -Math.cos(q * Math.PI) * .5; g.lineWidth = 1.7; g.strokeStyle = INK; g.beginPath(); g.moveTo(a, b - hh); g.lineTo(a - da / l * 11, b - hh - (db / l - sl * .8) * 11); g.stroke(); } }
    this.effects(g, now, all); this.lettering(g, L, R, T, B, k);
    for (const [a, y, f, w, bld] of over) { if (f < 0) { g.fillStyle = INK; g.font = '700 13px Georgia,serif'; g.textAlign = 'center'; g.beginPath(); g.arc(a, y, 9, 0, 7); g.fill(); g.fillStyle = LEAF; g.fillText(-f, a, y + 4.5); continue; } g.fillStyle = INK; g.fillRect(a - w - 1.5, y - 1.5, w * 2 + 3, 6); g.fillStyle = bld ? LEAF : f > .55 ? '#7fae45' : f > .28 ? '#e3a02c' : '#d3301b'; g.fillRect(a - w, y, w * 2 * Math.max(0, f), 3); }
    if (ui.rally) { const [a, b] = iso(ui.rally.x, ui.rally.y); g.lineWidth = 2.4; g.strokeStyle = INK; g.beginPath(); g.moveTo(a, b); g.lineTo(a, b - 28); g.stroke(); g.fillStyle = COLORS[G.P[Math.max(0, G.human)].col].base; g.beginPath(); g.moveTo(a, b - 28); g.lineTo(a + 17, b - 22); g.lineTo(a, b - 15); g.closePath(); g.fill(); g.lineWidth = 1.2; g.stroke(); }
    for (const q of ui.ghosts()) { const s = BLDS[q.t].s, [a, b] = iso(q.x, q.y); g.beginPath();[[0, 0], [s, 0], [s, s], [0, s]].forEach((p, i) => { const r = iso(q.x + p[0], q.y + p[1]); i ? g.lineTo(...r) : g.moveTo(...r); }); g.closePath(); g.fillStyle = q.ok ? '#6fae4a88' : '#d3301b88'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = q.ok ? '#2f5a1c' : '#7a1408'; g.stroke(); g.globalAlpha = .72; put(bldSprite(q.t, G.P[Math.max(0, G.human)].col), a, b); g.globalAlpha = 1; }
    if (G.storm) { const d = this.dpr, c = g.canvas, W = c.width / d, H = c.height / d; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#20304a2e'; g.fillRect(0, 0, W, H); g.beginPath(); for (let i = 0; i < 90; i++) { const x = (i * 137.5 + now * .12) % (W + 60) - 30, y = (i * 91.7 + now * (.7 + i % 5 * .07)) % (H + 40) - 20; g.moveTo(x, y); g.lineTo(x - 3, y + 15); } g.lineWidth = 1.2; g.strokeStyle = '#e8f1f7aa'; g.stroke(); } // the storm over the Taro
    if (ui.box) { const [x0, y0, x1, y1] = ui.box, d = this.dpr; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#fff6d826'; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.setLineDash([7, 4]); g.lineWidth = 3.5; g.strokeStyle = INK; g.strokeRect(x0, y0, x1 - x0, y1 - y0); g.lineWidth = 1.7; g.strokeStyle = '#fff6d8'; g.strokeRect(x0, y0, x1 - x0, y1 - y0); g.setLineDash([]); }
  }
  // ink contour around everything your people can see right now
  sightLine(L, R, T, B) {
    const { g, G } = this, n = G.n, vis = this.vis, v = (x, y) => (x >= 0 && y >= 0 && x < n && y < n && vis[y * n + x] ? 1 : 0); g.beginPath();
    for (let s = Math.max(-1, Math.floor(T / 16) - 2); s < Math.min(2 * n, Math.ceil(B / 16) + 1); s++) for (let d = Math.max(Math.ceil(L / 32) - 2, -n); d <= Math.min(n, Math.floor(R / 32) + 2); d++) {
      if ((s + d) & 1) continue; const x = (s + d) / 2, y = (s - d) / 2, m = v(x, y) | v(x + 1, y) << 1 | v(x + 1, y + 1) << 2 | v(x, y + 1) << 3; if (!m || m === 15) continue;
      const N = [x + 1, y + .5], E = [x + 1.5, y + 1], S = [x + 1, y + 1.5], W = [x + .5, y + 1], seg = (a, b) => { g.moveTo(...iso(...a)); g.lineTo(...iso(...b)); };
      if (m === 1 || m === 14) seg(W, N); else if (m === 2 || m === 13) seg(N, E); else if (m === 4 || m === 11) seg(E, S); else if (m === 8 || m === 7) seg(S, W); else if (m === 3 || m === 12) seg(W, E); else if (m === 6 || m === 9) seg(N, S); else { seg(W, N); seg(E, S); }
    }
    g.lineCap = 'round'; g.lineWidth = 4; g.strokeStyle = '#fff6d8aa'; g.stroke(); g.lineWidth = 1.8; g.strokeStyle = INK; g.stroke();
  }
  flame(x, y, t, s) { const g = this.g, w = Math.sin(t / 90) * 2; for (const [k, c] of [[1, '#d3451b'], [.62, '#f0902c'], [.32, '#fde08a']]) { const h = (15 + Math.sin(t / 70) * 3) * s * k, r = 6 * s * k; g.beginPath(); g.moveTo(x - r, y); g.quadraticCurveTo(x - r, y - h * .5, x + w * k, y - h); g.quadraticCurveTo(x + r, y - h * .5, x + r, y); g.quadraticCurveTo(x, y + r * .7, x - r, y); g.fillStyle = c; g.fill(); if (k === 1) { g.lineWidth = 1; g.strokeStyle = INK; g.stroke(); } } }
  add(e) { e.t0 = performance.now(); this.fx.push(e); if (this.fx.length > 160) this.fx.shift(); }
  event(e) {
    const vis = e.x === undefined || this.all || this.vis[(e.y | 0) * this.G.n + (e.x | 0)];
    if (e.e === 'gone' && e.r === 'wood') { this.stumps.push({ t: e.tile }); if (this.stumps.length > 250) this.stumps.shift(); }
    if (e.e === 'pay' && (e.o === this.lens || this.lens < 0)) this.add({ ...e });
    if (vis && ['die', 'collapse', 'boom', 'decree', 'heal'].includes(e.e)) this.add({ ...e, col: e.o !== undefined ? this.G.P[e.o].col : 0 });
  }
  massif(x, y) { // four high tiles make one mountain, drawn from the front one; leftovers are foothills
    const G = this.G, n = G.n, a = x & ~1, b = y & ~1, P = (i, j) => i < n && j < n && G.ter[j * n + i] === PEAK; return P(a, b) && P(a + 1, b) && P(a, b + 1) && P(a + 1, b + 1) ? (x & 1 && y & 1 ? 5 : 0) : 6;
  }
  lettering(g, L, R, T, B, k) { // place names, the same size at any zoom
    if (!this.names.length) return; g.save(); g.textAlign = 'center'; g.lineJoin = 'round';
    for (const [name, x, y, river] of this.names) {
      const [a, b] = iso(x, y); if (a < L - 80 || a > R + 80 || b < T - 20 || b > B + 90) continue; const z = this.dpr / k, up = river ? 0 : 62; g.font = `${river ? 'italic 600 13' : '700 15'}px Georgia,serif`;
      g.save(); g.translate(a, b - up); g.scale(z, z); g.globalAlpha = river ? .85 : .92; g.lineWidth = 3.5; g.strokeStyle = '#f3e7ca'; g.strokeText(name, 0, 0); g.fillStyle = river ? '#285a72' : INK; g.fillText(name, 0, 0); g.restore();
    } g.restore();
  }
  effects(g, now) {
    const life = { die: 2600, collapse: 1500, boom: 500, decree: 1300, heal: 600, mark: 480, pay: 2200 }; this.fx = this.fx.filter(e => now - e.t0 < life[e.e]);
    for (const e of this.fx) {
      const q = (now - e.t0) / life[e.e], [a, b] = iso(e.x, e.y);
      if (e.e === 'die') { const s = unitSprite(e.t, e.col, 'idle', 0, false); g.save(); g.globalAlpha = 1 - Math.max(0, q - .5) * 2; g.translate(a, b); g.rotate(Math.min(1, q * 7) * 1.45); g.drawImage(s.c, -s.ox, -s.oy, s.w, s.h); g.restore(); }
      if (e.e === 'collapse' || e.e === 'boom') { const m = e.e === 'boom' ? .7 : e.s || 1; for (let i = 0; i < 6 + m * 3; i++) { const t = i * 2.4, r = (6 + h2(i, 4) * 22) * m * (.4 + q); g.globalAlpha = (1 - q) * .8; g.fillStyle = i % 3 ? '#d8c7a0' : '#a08c68'; g.beginPath(); g.arc(a + Math.cos(t) * r, b + Math.sin(t) * r * .5 - q * 22 * m, (4 + h2(i, 9) * 5) * Math.sqrt(m) * (1 + q), 0, 7); g.fill(); g.lineWidth = 1; g.strokeStyle = INK; g.stroke(); } g.globalAlpha = 1; }
      if (e.e === 'decree') { g.globalAlpha = 1 - q; for (const w of [0, .18]) { g.lineWidth = 7 * (1 - q); g.strokeStyle = LEAF; g.beginPath(); g.ellipse(a, b, 380 * Math.max(0, q - w), 190 * Math.max(0, q - w), 0, 0, 7); g.stroke(); } g.globalAlpha = 1; }
      if (e.e === 'pay') { g.globalAlpha = Math.min(1, 2 - q * 2); g.font = '700 19px Georgia,serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = INK; g.strokeText(`+${e.n}`, a, b - 104 - q * 26); g.fillStyle = '#f6cc66'; g.fillText(`+${e.n}`, a, b - 104 - q * 26); g.globalAlpha = 1; }
      if (e.e === 'heal') { g.globalAlpha = 1 - q; g.fillStyle = LEAF; g.fillRect(a - 1.5, b - 34 - q * 12, 3, 10); g.fillRect(a - 5, b - 30.5 - q * 12, 10, 3); g.globalAlpha = 1; }
      if (e.e === 'mark') { g.globalAlpha = 1 - q; for (const [w, c] of [[4.5, INK], [2.4, e.c]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.ellipse(a, b, 22 * (1 - q) + 4, 11 * (1 - q) + 2, 0, 0, 7); g.stroke(); } g.globalAlpha = 1; }
    }
  }
}
