// What each power has seen, kept only for spectators. The match itself never
// reads this: a computer power's own rules do not depend on its map.
import { sight } from './sim.js';
const bits = s => Uint8Array.from(s, Number);
export class Eyes {
  constructor(G, old) { // old: notes from before a refresh, if they belong to this match
    this.who = -1; this.at = -99; this.seed = G.opts.seed; this.p = {}; const back = old && old.seed === this.seed && old.at <= G.tick + 600 && old.p;
    for (const p of G.P) { if (p.calm) continue; const exp = Uint8Array.from(G.exps[p.i] || new Uint8Array(G.n * G.n)), o = back?.[p.i]; if (o?.exp?.length === exp.length) bits(o.exp).forEach((v, i) => { if (v) exp[i] = 1; }); this.p[p.i] = { vis: new Uint8Array(G.n * G.n), exp, seen: new Set(o?.seen) }; }
    this.look(G);
  }
  look(G) {
    if (Math.abs(G.tick - this.at) < 3) return; this.at = G.tick; for (const i in this.p) this.p[i].vis.fill(0);
    for (const l of [G.units, G.blds]) for (const e of l) { const q = this.p[e.o]; if (q && !(e.k === 'u' && e.gar)) sight(G, e, q.vis, q.exp); }
    for (const i in this.p) { const q = this.p[i]; for (const b of G.blds) if (!q.seen.has(b.id)) for (let j = 0; j < b.s * b.s; j++) if (q.vis[(b.y + (j / b.s | 0)) * G.n + b.x + j % b.s]) { q.seen.add(b.id); break; } for (const id of q.seen) if (!G.byId.has(id)) q.seen.delete(id); }
  }
  keep() { return { seed: this.seed, at: this.at, p: Object.fromEntries(Object.entries(this.p).map(([i, q]) => [i, { exp: q.exp.join(''), seen: [...q.seen] }])) }; }
}
