// Parma as it may have stood when Frederick II arrived in June 1247. Tiles are
// 28 metres wide; x runs south and y runs west, turned 16 degrees so the Via
// Emilia follows the grid. Gates, streets, bridges and churches were placed from
// their real coordinates, then the crowded centre was spread to fit the drawings.
// The line of the defences is a best guess: a friar from Parma, Salimbene, wrote
// that the town lay "open on every side", so they are earth and timber, not stone.
import { WATER, SAND, EARTH, PAVE, BRIDGE, along, barred, AMT } from './map.js';
import { BLDS, RCODE } from './data.js';

export const RING = [[61, 27], [61, 56], [67, 65], [73, 88], [80, 90], [88, 86], [94, 74], [97, 60], [97, 27]];
const STREETS = [[[80, 20], [80, 98]], [[56, 51], [76, 51]], [[80, 47], [102, 47]], [[80, 33], [90, 33]], [[72, 51], [72, 45]], [[80, 70], [90, 68], [94, 63], [95, 54], [94, 47]], [[71, 36], [71, 45]], [[71, 36], [80, 36]], [[80, 78], [74, 80]]];
const SQUARES = [[76, 44, 81, 53], [66, 42, 71, 45]]; // Platea communis, Piazza del Duomo
const GHIAIA = [67, 56, 78, 59]; // the old river bed, dry since the flood of 1177
export const FLOW = [[118, 51], [113, 53], [104, 56], [95, 59], [88, 60.5], [80, 61.5], [70, 63], [60, 64], [48, 66], [30, 69], [-2, 72]];
// type, x, y, look, label
const PLACES = [
  ['duomo', 66, 37, 0, 'Duomo'], ['battistero', 72, 42, 0, 'Battistero'], ['vescovado', 66, 46, 0, 'Vescovado'], ['abbazia', 66, 31, 0, 'San Giovanni'], ['abbazia', 65, 53, 0, 'San Paolo'], ['chapel', 62, 34, 0, 'San Francesco'], ['chapel', 92, 43, 0, "Sant'Uldarico"], ['chapel', 82, 83, 0, 'Santa Croce'],
  ['palazzo', 82, 43, 0, ''], ['arena', 84, 28, 0, 'Arena'], ['market', 74, 55], ['mill', 63, 29], ['smithy', 82, 37], ['barracks', 82, 74], ['range', 76, 73], ['stable', 82, 65],
  ['torre', 74, 47], ['torre', 82, 57], ['torre', 78, 41], ['torre', 86, 48], ['torre', 73, 38], ['torre', 78, 67], ['torre', 88, 45],
  ['farm', 89, 36], ['farm', 93, 36], ['farm', 89, 40], ['farm', 93, 31], ['farm', 86, 78], ['farm', 74, 82], ['farm', 86, 73], ['farm', 73, 29], ['farm', 72, 68],
];
const STORES = [['gold', 65, 40, 6], ['gold', 91, 51, 6], ['stone', 91, 29, 8], ['wood', 95, 53, 12], ['wood', 71, 76, 14], ['wood', 91, 77, 10], ['food', 75, 30, 6], ['food', 88, 55, 7]]; // the arena was the town's quarry

export function inside(x, y) { let c = false; for (let i = 0, j = RING.length - 1; i < RING.length; j = i++) { const [a, b] = RING[i], [p, q] = RING[j]; if ((b > y) !== (q > y) && x < (p - a) * (y - b) / (q - b) + a) c = !c; } return c; }
const within = ([a, b, c, d], x, y) => x >= a && x <= c && y >= b && y <= d;
export function cityLand(G) { // after the countryside: clear the ground, run the water through, pave
  const n = G.n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, town = inside(x + .5, y + .5), rim = !town && RING.some((a, k) => along([a, RING[(k + 1) % RING.length]], x + .5, y + .5)[0] < 2.6), [q] = along(FLOW, x + .5, y + .5);
    if (town || rim) { G.res[i] = G.amt[i] = 0; if (q < 1.25) G.ter[i] = WATER; else if (q < 2.7) G.ter[i] = SAND; else if (rim) G.ter[i] = EARTH; else if (barred(G.ter[i]) || G.ter[i] === SAND || G.ter[i] === EARTH) G.ter[i] = 0; }
    if (within(GHIAIA, x, y) && G.ter[i] !== WATER) G.ter[i] = SAND;
    if (!town && !rim && (y < 90 || x < 78 || x > 82)) continue;
    const way = STREETS.some(s => along(s, x + .5, y + .5)[0] < 1.05), sq = SQUARES.some(s => within(s, x, y));
    if (way || sq) G.ter[i] = q < 2.7 ? BRIDGE : PAVE;
  }
}
export function cityBuild(G, o, addBld) {
  const n = G.n, free = (x, y, s, m) => { for (let j = y - m; j < y + s + m; j++) for (let i = x - m; i < x + s + m; i++) { const k = j * n + i; if (G.occ[k]) return false; if (i >= x && j >= y && i < x + s && j < y + s && (G.ter[k] >= SAND || G.ter[k] === WATER || G.res[k])) return false; } return true; };
  const put = (t, x, y, look) => { for (let j = y; j < y + BLDS[t].s; j++) for (let i = x; i < x + BLDS[t].s; i++) { const k = j * n + i; G.res[k] = G.amt[k] = 0; if (G.ter[k] === WATER) G.ter[k] = SAND; } const b = addBld(G, o, t, x, y, true); if (look) b.look = look; return b; };
  // the defences: a bank and a palisade, timber gates where the streets go out
  const fence = (pts, every) => { let k = 0; for (let i = 1; i < pts.length; i++) { let [x, y] = pts[i - 1]; const [X, Y] = pts[i], N = Math.abs(X - x) + Math.abs(Y - y), dx = Math.sign(X - x), dy = Math.sign(Y - y), W = Math.abs(X - x), H = Math.abs(Y - y); let a = 0, b = 0; for (let s = 0; s < N; s++, k++) { const t = y * n + x; if (!G.occ[t]) { const gate = G.ter[t] === PAVE || G.ter[t] === BRIDGE, tow = !gate && (k % every === 0) && G.ter[t] !== WATER; const w = put(gate ? 'gate' : tow ? 'tower' : 'wall', x, y, gate ? 'portone' : tow ? 'bastita' : 'palizzata'); if (!tow) w.hp *= .6; } if (H === 0 || (W && (a + 1) * H <= (b + 1) * W)) { x += dx; a++; } else { y += dy; b++; } } } };
  fence([...RING, RING[0]], 9); fence([[74, 89], [74, 98], [87, 98], [87, 88]], 5); // the second one is Capo di Ponte, held by horsemen and Genoese crossbows
  const at = {}; for (const [t, x, y, look, label] of PLACES) { const b = put(t, x, y, look); if (label) { at[label] = b; G.marks.push([label, x + b.s / 2, y + b.s / 2]); } }
  for (const [r, x, y, c] of STORES) for (let k = 0, m = 0; m < c && k < 60; k++) { const i = x + (k * 7 % 5) - 2 + (k >> 4), j = y + (k * 3 % 4) - 1, t = j * n + i; if (!G.occ[t] && !G.res[t] && G.ter[t] < 3 && inside(i + .5, j + .5)) { G.res[t] = RCODE[r]; G.amt[t] = AMT[RCODE[r]] * (r === 'gold' || r === 'stone' ? 1.6 : 1); m++; } }
  // houses fill in along the streets, thick in the centre and thin towards the fields
  let c = 0; for (let y = 28; y < 90; y++) for (let x = 60; x < 97; x++) { if (!inside(x + .2, y + .2) || !inside(x + 1.8, y + 1.8) || c >= 84 || !free(x, y, 2, 1)) continue; const d = Math.min(...STREETS.map(s => along(s, x + 1, y + 1)[0])); if (d > (y > 64 ? 5.2 : 9)) continue; put('house', x, y, 'casa' + (1 + (x * 5 + y * 3) % (d > 3.5 ? 3 : 2))); c++; }
  // and most of them have a neighbour wall to wall
  const paired = new Set(); for (let y = 28; y < 90; y++) for (let x = 60; x < 97; x++) {
    if (!inside(x + .2, y + .2) || !inside(x + 1.8, y + 1.8) || !free(x, y, 2, 0)) continue; const by = new Set(); for (let j = y - 1; j < y + 3; j++) for (let i = x - 1; i < x + 3; i++) if (G.occ[j * n + i]) by.add(G.occ[j * n + i]);
    const b = by.size === 1 && G.byId.get([...by][0]); if (!b || b.t !== 'house' || paired.has(b.id) || (b.x !== x && b.y !== y)) continue; paired.add(b.id).add(put('house', x, y, 'casa' + (1 + (x + y) % 2)).id);
  }
  return at;
}
