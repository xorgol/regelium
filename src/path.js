import { hypot } from './dmath.js';
// A* over the tile grid. Goals are rectangles plus a reach, so "walk next to
// this building" and "get within bow range" are the same query.
export function rectDist(x, y, r) {
  const dx = Math.max(r.x0 - x, 0, x - r.x1), dy = Math.max(r.y0 - y, 0, y - r.y1);
  return hypot(dx, dy);
}
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];

export class Pather {
  constructor(n) {
    this.n = n; const m = n * n;
    this.g = new Float32Array(m); this.from = new Int32Array(m);
    this.seen = new Int32Array(m); this.done = new Int32Array(m); this.id = 0;
    this.hk = new Float32Array(m * 8); this.hv = new Int32Array(m * 8); this.hn = 0;
  }
  push(k, v) {
    const { hk, hv } = this; let i = this.hn++;
    while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; }
    hk[i] = k; hv[i] = v;
  }
  pop() {
    const { hk, hv } = this, top = hv[0], n = --this.hn, k = hk[n], v = hv[n]; let i = 0;
    for (;;) {
      let c = 2 * i + 1; if (c >= n) break;
      if (c + 1 < n && hk[c + 1] < hk[c]) c++;
      if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c;
    }
    hk[i] = k; hv[i] = v; return top;
  }
  // pass(tileIndex) -> bool. Returns { pts:[x,y,...], full }.
  find(sx, sy, rect, reach, pass, limit = 5000) {
    const n = this.n, id = ++this.id, { g, from, seen, done } = this;
    const s = (sy | 0) * n + (sx | 0); this.hn = 0;
    const h = i => Math.max(0, rectDist(i % n + .5, ((i / n) | 0) + .5, rect) - reach);
    g[s] = 0; from[s] = -1; seen[s] = id; this.push(h(s), s);
    let best = s, bh = h(s), end = -1, count = 0;
    while (this.hn && count++ < limit) {
      const c = this.pop(); if (done[c] === id) continue; done[c] = id;
      const hc = h(c);
      if (hc < bh) { bh = hc; best = c; }
      if (hc <= 0.001) { end = c; break; }
      const cx = c % n, cy = (c / n) | 0;
      for (let d = 0; d < 8; d++) {
        const x = cx + DX[d], y = cy + DY[d];
        if (x < 0 || y < 0 || x >= n || y >= n) continue;
        const t = y * n + x; if (done[t] === id || !pass(t)) continue;
        if (d > 3 && (!pass(cy * n + x) || !pass(y * n + cx))) continue;
        const ng = g[c] + (d > 3 ? 1.4142 : 1);
        if (seen[t] === id && g[t] <= ng) continue;
        seen[t] = id; g[t] = ng; from[t] = c; this.push(ng + h(t) * 1.08, t);
      }
    }
    const full = end >= 0; if (!full) end = best;
    const tiles = []; for (let c = end; c >= 0; c = from[c]) tiles.push(c);
    tiles.reverse();
    const pts = []; let ax = sx, ay = sy, i = 1;
    while (i < tiles.length) { // string pulling
      let j = i;
      while (j + 1 < tiles.length && j - i < 14 && this.clear(ax, ay, tiles[j + 1] % n + .5, ((tiles[j + 1] / n) | 0) + .5, pass)) j++;
      ax = tiles[j] % n + .5; ay = ((tiles[j] / n) | 0) + .5; pts.push(ax, ay); i = j + 1;
    }
    return { pts, full };
  }
  clear(ax, ay, bx, by, pass) {
    const d = hypot(bx - ax, by - ay), k = Math.ceil(d * 4) || 1, n = this.n;
    const ox = -(by - ay) / (d || 1) * .28, oy = (bx - ax) / (d || 1) * .28;
    for (let i = 1; i <= k; i++) {
      const x = ax + (bx - ax) * i / k, y = ay + (by - ay) * i / k;
      if (!pass(((y + oy) | 0) * n + ((x + ox) | 0)) || !pass(((y - oy) | 0) * n + ((x - ox) | 0))) return false;
    }
    return true;
  }
}
