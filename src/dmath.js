// Browsers may round Math.sin and friends differently, which would slowly pull
// two phones apart in a shared match. These use only + - * / and sqrt, which
// every engine must compute identically. Accurate to about 1e-10.
const H = Math.PI / 2;
const s0 = x => { const z = x * x; return x * (1 - z / 6 * (1 - z / 20 * (1 - z / 42 * (1 - z / 72 * (1 - z / 110 * (1 - z / 156)))))); };
const c0 = x => { const z = x * x; return 1 - z / 2 * (1 - z / 12 * (1 - z / 30 * (1 - z / 56 * (1 - z / 90 * (1 - z / 132 * (1 - z / 182)))))); };
const quad = (x, o) => { const k = Math.floor(x / H + .5), r = x - k * H, q = (((k + o) % 4) + 4) % 4; return q === 0 ? s0(r) : q === 1 ? c0(r) : q === 2 ? -s0(r) : -c0(r); };
export const sin = x => quad(x, 0), cos = x => quad(x, 1);
export const hypot = (a, b) => Math.sqrt(a * a + b * b);
function atan(x) { // two half-angle steps, then a short series
  x = x / (1 + Math.sqrt(1 + x * x)); x = x / (1 + Math.sqrt(1 + x * x)); const z = x * x; let s = 0;
  for (let k = 25; k > 0; k -= 2) s = 1 / k - z * s; return 4 * x * s;
}
export function atan2(y, x) { if (x > 0) return atan(y / x); if (x < 0) return y >= 0 ? atan(y / x) + Math.PI : atan(y / x) - Math.PI; return y > 0 ? H : y < 0 ? -H : 0; }
