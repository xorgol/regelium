import { RES, RES_NAME, UNITS, BLDS, BUILD_MENU, TECHS, AGES, DECREES, isMil, RNAME, CIVS } from './data.js';
import * as Sim from './sim.js';
import { iconURL } from './art.js';
import { I } from './icons.js';
import { play } from './audio.js';
const $ = s => document.querySelector(s), esc = s => s;
const costHTML = (c, p) => `<div class="cost">${RES.filter(r => c[r]).map(r => `<span data-r="${r}" data-n="${c[r]}" class="${p.res[r] < c[r] ? 'lack' : ''}">${I[r]}${c[r]}</span>`).join('')}</div>`;

export class UI {
  constructor(view, hooks) {
    this.v = view; this.hooks = hooks; this.sel = new Set(); this.place = null; this.mode = null; this.box = null; this.rally = null; this.ptr = new Map(); this.vel = [0, 0]; this.keys = new Set(); this.groups = {}; this.lastTap = { t: 0 };
    $('#menuBtn').innerHTML = I.menu; $('#menuBtn').onclick = () => hooks.pause();
    $('#res').innerHTML = RES.map(r => `<span title="${RES_NAME[r]}">${I[r]}<b data-res="${r}"></b></span>`).join('') + `<span id="pop" title="Population">${I.pop}<b></b></span><span class="age"></span>`;
    $('#quick').innerHTML = `<button data-q="sov" aria-label="Go to your sovereign">${I.crown}</button><button data-q="idle" aria-label="Next idle settler">${I.idle}<b hidden></b></button><button data-q="army" aria-label="Select all troops">${I.army}</button><button data-q="lasso" aria-label="Drag a box to select">${I.lasso}</button>`;
    $('#quick').onclick = e => { const b = e.target.closest('button'); if (b) this.quick(b.dataset.q); };
    $('#panel').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) this.acts[+b.dataset.i]?.(b); });
    this.bind();
  }
  attach(G) { this.G = G; this.sel.clear(); this.place = this.mode = this.box = this.rally = null; this.sig = ''; this.vel = [0, 0]; $('#bar').hidden = true; $('#toasts').innerHTML = ''; this.coachInit(); this.refresh(true); }
  get me() { return this.G.P[Math.max(0, this.G.human)]; }
  ents() { const out = []; for (const id of this.sel) { const e = this.G.byId.get(id); if (e && !(e.k === 'u' && e.gar)) out.push(e); else this.sel.delete(id); } return out; }
  mine() { return this.ents().filter(e => e.o === this.G.human); }
  myUnits() { return this.mine().filter(e => e.k === 'u'); }
  select(list, add) { if (!add) this.sel.clear(); for (const e of list) this.sel.add(e.id); this.mode = null; const b = list[0]; this.rally = b?.k === 'b' && b.o === this.G.human ? b.rally : null; if (list.length) play('tap'); this.refresh(true); }
  toast(msg, cls = '', at) { const t = $('#toasts'); if ([...t.children].some(c => c.textContent === msg)) return; const b = document.createElement('button'); b.className = cls; b.textContent = msg; b.onclick = () => { if (at) this.v.look(...at); b.remove(); }; t.append(b); while (t.children.length > 3) t.firstChild.remove(); setTimeout(() => b.remove(), 4200); }

  // ---------- picking ----------
  pick(sx, sy, touch, foeFirst) {
    const G = this.G, v = this.v; let best = null, bs = touch ? 30 : 18;
    for (const u of G.units) { if (u.gar || u._a === undefined || !(u.o === G.human || v.sees(u))) continue; const [x, y] = v.toScreen(u.x, u.y), d = Math.hypot(x - sx, (y - 13 * v.cam.z - sy) * .85) - (foeFirst && u.o !== G.human ? 8 : 0); if (d < bs) { bs = d; best = u; } }
    if (best) return best; let bd = -1;
    for (const b of G.blds) { if (!(b.o === G.human || b.seen || G.human < 0)) continue; const [x, y] = v.toScreen(b.x + b.s / 2, b.y + b.s / 2), z = v.cam.z, dx = Math.abs(sx - x) / z, dy = (sy - y) / z, [tx, ty] = v.toWorld(sx, sy); const foot = tx >= b.x && tx < b.x + b.s && ty >= b.y && ty < b.y + b.s, wall = b.t !== 'farm' && dx < b.s * 24 && dy < 0 && dy > -(b.s > 3 ? 85 : b.s > 1 ? 38 : 30); if ((foot || wall) && b.x + b.y + (b.t === 'farm' ? 0 : 1) > bd) { bd = b.x + b.y + 1; best = b; } }
    return best;
  }
  resAt(sx, sy) { const G = this.G, n = G.n; for (const dy of [0, 14, 28]) { const [x, y] = this.v.toWorld(sx, sy + dy * this.v.cam.z), t = (y | 0) * n + (x | 0); if (x > 0 && y > 0 && x < n && y < n && G.res[t] && G.exp[t]) return t; } return -1; }

  // ---------- commands ----------
  order(sx, sy, touch) { // returns false when the tap should select instead
    const G = this.G, us = this.myUnits(); if (!us.length) return false; const ids = us.map(u => u.id), S = us.filter(u => u.t === 'settler'), sid = S.map(u => u.id), e = this.pick(sx, sy, touch, true), [x, y] = this.v.toWorld(sx, sy);
    const mark = (c, a = x, b = y) => { this.v.add({ e: 'mark', x: a, y: b, c }); play('go'); };
    if (this.mode === 'amove' && !(e && e.o !== G.human)) { this.mode = null; Sim.command(G, ids, { k: 'amove', x, y }); mark('#ff8d70'); this.refresh(true); return true; } this.mode = null;
    if (e && e.o !== G.human) { Sim.command(G, ids, { k: 'attack', id: e.id }); mark('#ff5a3c', ...Sim.center(e)); return true; }
    if (e && e.k === 'b') {
      const m = Sim.stat(G, e).hp, c = Sim.center(e);
      if (S.length && (!e.done || e.hp < m - 1)) { Sim.command(G, sid, { k: 'build', id: e.id }); mark('#e3b23c', ...c); return true; }
      if (S.length && e.t === 'farm') { let f = e; for (const u of S) { if (f) { f.wkr = u.id; Sim.setOrder(u, { k: 'farm', id: f.id }); } f = Sim.freeFarm(G, G.human, c[0], c[1], 12); } mark('#86a24e', ...c); return true; }
      const car = S.filter(u => u.carry && BLDS[e.t].drop?.includes(u.carry.r)); if (car.length) { for (const u of car) { u.drop = e.id; Sim.setOrder(u, { k: 'drop' }); } mark('#e3b23c', ...c); return true; }
      if (!touch && BLDS[e.t].gar) { Sim.command(G, ids, { k: 'garrison', id: e.id }); mark('#6f92dc', ...c); return true; }
      return touch ? false : true;
    }
    if (e && touch) return false;
    const t = this.resAt(sx, sy); if (t >= 0 && S.length) { const r = RNAME[G.res[t]], tx = t % G.n + .5, ty = (t / G.n | 0) + .5; for (const u of S) { const q = Sim.findRes(G, u, r, tx, ty, 4), z = S.length > 1 && q >= 0 ? q : t; G.wk.set(z, (G.wk.get(z) || 0) + 1); Sim.setOrder(u, { k: 'gather', r, tile: z }); } mark('#86a24e', tx, ty); const rest = ids.filter(i => !sid.includes(i)); if (rest.length) Sim.command(G, rest, { k: 'move', x, y }); return true; }
    if (x < 0 || y < 0 || x > G.n || y > G.n) return true; Sim.command(G, ids, { k: 'move', x, y }); mark('#fff6d8'); return true;
  }
  tap(sx, sy, touch, shift) {
    if (this.G.over) return; if (this.place) return this.placeTap(sx, sy, touch, shift);
    if (this.mode === 'rally') { this.mode = null; return this.setRally(sx, sy); }
    const now = performance.now(), dbl = now - this.lastTap.t < 320 && Math.hypot(sx - this.lastTap.x, sy - this.lastTap.y) < 26; this.lastTap = { t: now, x: sx, y: sy };
    const e = this.pick(sx, sy, touch);
    if (dbl && e?.k === 'u' && e.o === this.G.human) return this.select(this.G.units.filter(u => { if (u.o !== e.o || u.t !== e.t || u.gar) return false; const [x, y] = this.v.toScreen(u.x, u.y); return x > 0 && y > 0 && x < this.v.w && y < this.v.h; }));
    if (touch || this.mode === 'amove') { if (this.order(sx, sy, touch)) return; }
    if (e) this.select([e], shift); else this.select([]);
  }
  setRally(sx, sy) { const b = this.mine().filter(z => z.k === 'b'), [x, y] = this.v.toWorld(sx, sy), t = this.resAt(sx, sy), r = t >= 0 ? { x: t % this.G.n + .5, y: (t / this.G.n | 0) + .5 } : { x, y }; for (const z of b) z.rally = r; if (b.length) { this.rally = r; play('go'); } this.refresh(true); }
  boxSelect() { const [a, b, c, d] = this.box, x0 = Math.min(a, c), x1 = Math.max(a, c), y0 = Math.min(b, d), y1 = Math.max(b, d); let l = this.G.units.filter(u => { if (u.o !== this.G.human || u.gar) return false; const [x, y] = this.v.toScreen(u.x, u.y), q = y - 12 * this.v.cam.z; return x >= x0 && x <= x1 && q >= y0 && q <= y1; }); const mil = l.filter(u => isMil(u.t)); if (mil.length && l.filter(u => u.t === 'settler').length < mil.length * 2) l = mil; else if (mil.length) l = l.filter(u => u.t === 'settler'); else if (l.length > 1) l = l.filter(u => u.t !== 'sovereign'); this.box = null; if (l.length) this.select(l); }
  quick(q) {
    const G = this.G; if (G.human < 0) return;
    if (q === 'sov') { const s = Sim.sovereignOf(G, G.human); if (!s) return; const h = s.gar && G.byId.get(s.gar); this.v.look(s.x, s.y); this.select([h || s]); }
    if (q === 'idle') { const l = this.idlers(); if (!l.length) return this.toast('Every settler is working'); this.ii = ((this.ii || 0) + 1) % l.length; const u = l[this.ii]; this.v.look(u.x, u.y); this.select([u]); }
    if (q === 'army') { const l = G.units.filter(u => u.o === G.human && isMil(u.t) && !u.gar); if (!l.length) return this.toast('You have no troops yet'); this.select(l); }
    if (q === 'lasso') { this.lasso = !this.lasso; this.refresh(); if (this.lasso) this.toast('Drag a box around units'); }
  }
  idlers() { return this.G.units.filter(u => u.o === this.G.human && u.t === 'settler' && !u.order && !u.gar); }

  // ---------- placement ----------
  startPlace(t) {
    const [x, y] = this.v.toWorld(this.v.w / 2 - (this.v.pad?.x || 0) / 2, this.v.h / 2 - (this.v.pad?.y || 0) / 2), s = BLDS[t].s; const near = t === 'wall' || t === 'gate' ? null : Sim.spotNear(this.G, t, x, y, 0, 7, t === 'farm' ? 0 : 1, this.G.human);
    this.place = { t, x: near ? near[0] : Math.round(x - s / 2), y: near ? near[1] : Math.round(y - s / 2), line: null, ids: this.myUnits().filter(u => u.t === 'settler').map(u => u.id) }; this.bar();
  }
  ghosts() { const p = this.place; if (!p) return []; const c = BLDS[p.t].cost, me = this.me; let k = 1e9; for (const r in c) k = Math.min(k, me.res[r] / c[r] | 0); return (p.line || [[p.x, p.y]]).map(([x, y], i) => ({ t: p.t, x, y, ok: i < k && Sim.canPlace(this.G, this.G.human, p.t, x, y) })); }
  bar() { const b = $('#bar'), p = this.place; $('#panel').hidden = !!p || !this.sel.size; b.hidden = !p; if (!p) return this.refresh(true); b.innerHTML = `<p><b>${BLDS[p.t].name}</b><br>${p.t === 'wall' ? 'Drag to draw a line' : 'Tap or drag to position'}</p><button data-a="no">Cancel</button><button data-a="ok" class="go">Build</button>`; b.onclick = e => { const a = e.target.dataset.a; if (a === 'no') { this.place = null; this.bar(); } if (a === 'ok') this.confirm(); }; this.barState(); this.hooks.layout(); }
  barState() { const b = $('#bar .go'); if (b && this.place) b.disabled = !this.ghosts().some(g => g.ok); }
  confirm(stay) {
    const p = this.place, G = this.G; let first = null, n = 0; for (const g of this.ghosts()) if (g.ok) { const b = Sim.place(G, G.human, g.t, g.x, g.y); if (b) { n++; first ||= b; } }
    if (!n) { play('no'); return this.toast('Cannot build there', 'bad'); } play('hammer');
    let ids = p.ids.filter(i => G.byId.get(i)); if (p.t === 'farm') { const free = ids.filter(i => { const o = G.byId.get(i).order; return !(o && (o.k === 'farm' || (o.k === 'build' && G.byId.get(o.id)?.t === 'farm'))); }); ids = free.slice(0, 1); } else ids = ids.filter(i => stay === undefined || true);
    if (ids.length) Sim.command(G, ids, { k: 'build', id: first.id });
    if (stay || p.t === 'farm') { const s = Sim.spotNear(G, p.t, p.x + BLDS[p.t].s / 2, p.y + BLDS[p.t].s / 2, 0, 8, p.t === 'farm' ? 0 : 1, G.human); if (s && Sim.canPay(this.me, BLDS[p.t].cost)) { p.x = s[0]; p.y = s[1]; p.line = null; return this.barState(); } } this.place = null; this.bar();
  }
  ghostTo(sx, sy) { const p = this.place, s = BLDS[p.t].s, [x, y] = this.v.toWorld(sx, sy); p.x = Math.round(x - s / 2); p.y = Math.round(y - s / 2); p.line = null; this.barState(); }
  placeTap(sx, sy, touch, shift) { this.ghostTo(sx, sy); if (!touch) this.confirm(shift); }
  wallTo(sx, sy) { const p = this.place, [x, y] = this.v.toWorld(sx, sy), x1 = x | 0, y1 = y | 0, k = Math.max(Math.abs(x1 - p.x0), Math.abs(y1 - p.y0)); p.line = []; for (let i = 0; i <= Math.min(k, 60); i++) p.line.push([Math.round(p.x0 + (x1 - p.x0) * (k ? i / k : 0)), Math.round(p.y0 + (y1 - p.y0) * (k ? i / k : 0))]); this.barState(); }

  // ---------- pointer input ----------
  bind() {
    const cv = this.v.cv; cv.oncontextmenu = e => e.preventDefault();
    cv.addEventListener('pointerdown', e => {
      if (!this.G) return; cv.setPointerCapture(e.pointerId); const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), type: e.pointerType, btn: e.button, moved: false }; this.ptr.set(e.pointerId, p); this.vel = [0, 0]; clearTimeout(this.lp);
      const mouse = p.type === 'mouse';
      if (this.ptr.size === 2) { this.box = null; this.drag = 'pinch'; for (const q of this.ptr.values()) q.moved = true; return; }
      if (mouse) { this.drag = p.btn === 1 ? 'pan' : p.btn === 0 ? (this.place?.t === 'wall' ? 'wall' : this.place ? 'none' : 'box') : 'none'; if (p.btn === 1) e.preventDefault(); }
      else { this.drag = 'pan'; if (this.place) { const [x, y] = this.v.toWorld(p.x, p.y), s = BLDS[this.place.t].s, q = this.place; if (q.t === 'wall') this.drag = 'wall'; else if (x > q.x - .7 && y > q.y - .7 && x < q.x + s + .7 && y < q.y + s + .7) this.drag = 'ghost'; } else if (this.lasso) this.drag = 'box'; else this.lp = setTimeout(() => { if (!p.moved && this.ptr.size === 1) { this.drag = 'box'; navigator.vibrate?.(15); this.box = [p.x, p.y, p.x, p.y]; p.long = true; } }, 340); }
      if (this.drag === 'wall') { const [x, y] = this.v.toWorld(p.x, p.y); this.place.x0 = x | 0; this.place.y0 = y | 0; }
    });
    cv.addEventListener('pointermove', e => {
      const p = this.ptr.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse' && this.place && this.G) this.ghostTo(e.clientX, e.clientY); return; } const dx = e.clientX - p.x, dy = e.clientY - p.y, c = this.v.cam;
      if (this.drag === 'pinch' && this.ptr.size === 2) { const [a, b] = [...this.ptr.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y); p.x = e.clientX; p.y = e.clientY; const d1 = Math.hypot(a.x - b.x, a.y - b.y); c.x -= dx / 2 / c.z; c.y -= dy / 2 / c.z; this.v.zoom(d1 / (d0 || 1), (a.x + b.x) / 2, (a.y + b.y) / 2); return; }
      if (!p.moved) { if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < (p.type === 'mouse' ? 4 : 9)) return; p.moved = true; clearTimeout(this.lp); }
      p.x = e.clientX; p.y = e.clientY;
      if (this.drag === 'pan') { c.x -= dx / c.z; c.y -= dy / c.z; this.vel = [dx / c.z, dy / c.z]; p.last = performance.now(); this.v.clamp(); } else if (this.drag === 'box') this.box = [p.sx, p.sy, p.x, p.y]; else if (this.drag === 'ghost') this.ghostTo(p.x, p.y); else if (this.drag === 'wall') this.wallTo(p.x, p.y);
    });
    const up = e => {
      const p = this.ptr.get(e.pointerId); if (!p) return; this.ptr.delete(e.pointerId); clearTimeout(this.lp); if (this.drag === 'pinch') { if (!this.ptr.size) this.drag = null; return; } const cancel = e.type === 'pointercancel';
      if (this.box) { if (cancel) this.box = null; else if (p.moved) { this.boxSelect(); this.lasso = false; this.refresh(); } else this.box = null; return; }
      if (this.drag !== 'pan' || performance.now() - (p.last || 0) > 60) this.vel = [0, 0]; if (cancel || p.moved || p.long || p.btn === 1) { if (this.drag === 'wall' && p.type === 'mouse' && !cancel) this.confirm(); return; }
      if (p.type === 'mouse' && p.btn === 2) { if (this.place) { this.place = null; return this.bar(); } const m = this.mine(); if (m.length && m.every(z => z.k === 'b')) this.setRally(p.x, p.y); else this.order(p.x, p.y, false); return; }
      this.tap(p.x, p.y, p.type !== 'mouse', e.shiftKey);
    }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); if (this.G) this.v.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0014)), e.clientX, e.clientY); }, { passive: false });
    const mini = this.v.mini, go = e => { if (e.buttons || e.type === 'pointerdown') { const r = mini.getBoundingClientRect(); this.v.look(...this.v.miniToWorld(e.clientX - r.left, e.clientY - r.top)); } }; mini.addEventListener('pointerdown', e => { mini.setPointerCapture(e.pointerId); go(e); }); mini.addEventListener('pointermove', go);
    addEventListener('keydown', e => {
      if (!this.G || !$('#screen').matches(':empty')) return; const k = e.key.toLowerCase(); if (/^[1-9]$/.test(k)) { if (e.ctrlKey || e.metaKey) { this.groups[k] = [...this.sel]; e.preventDefault(); } else if (this.groups[k]) this.select(this.groups[k].map(i => this.G.byId.get(i)).filter(z => z && !(z.k === 'u' && z.gar))); return; } if (e.metaKey || e.ctrlKey) return;
      if (k === 'escape') { if (this.place) { this.place = null; this.bar(); } else if (this.sel.size) this.select([]); else this.hooks.pause(); } if (k === ' ') { e.preventDefault(); this.quick('sov'); } if (k === '.') this.quick('idle'); if (k === 'q') this.quick('army'); if (k === 'f' && this.myUnits().length) { this.mode = 'amove'; this.refresh(true); } if (k === 'x') Sim.command(this.G, this.myUnits().map(u => u.id), { k: 'stop' }); this.keys.add(k);
    }); addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase())); addEventListener('blur', () => this.keys.clear());
  }
  frame(dt) { const c = this.v.cam, k = this.keys, s = dt * 900 / c.z, has = (...a) => a.some(z => k.has(z)); const dx = (has('d', 'arrowright') ? 1 : 0) - (has('a', 'arrowleft') ? 1 : 0), dy = (has('s', 'arrowdown') ? 1 : 0) - (has('w', 'arrowup') ? 1 : 0); if (dx || dy) { c.x += dx * s; c.y += dy * s; this.v.clamp(); } if (!this.ptr.size && (Math.abs(this.vel[0]) > .1 || Math.abs(this.vel[1]) > .1)) { c.x -= this.vel[0]; c.y -= this.vel[1]; const f = Math.pow(.92, dt * 60); this.vel[0] *= f; this.vel[1] *= f; this.v.clamp(); } }

  // ---------- panel ----------
  refresh(force) {
    const G = this.G, p = this.me; if (!G) return; for (const r of RES) $(`[data-res=${r}]`).textContent = Math.floor(p.res[r]);
    const pop = $('#pop'); pop.querySelector('b').textContent = `${p.pop}/${p.cap}`; pop.classList.toggle('full', p.pop >= p.cap); $('.age').textContent = innerWidth > 480 ? AGES[p.age].name : ['I', 'II', 'III'][p.age];
    const idle = this.idlers().length, ib = $('[data-q=idle]'), n = ib.querySelector('b'); n.hidden = !idle; n.textContent = idle; ib.classList.toggle('off', !idle); $('[data-q=lasso]').classList.toggle('on', !!this.lasso);
    const s = Sim.sovereignOf(G, G.human), sb = $('[data-q=sov]'); sb.classList.toggle('warn', !!s && ((G.tick - (s.hurt || -99) < 50) || (!s.gar && s.hp < Sim.stat(G, s).hp * .5))); sb.classList.toggle('on', !!s?.gar);
    this.coach(); if (this.place) return this.barState();
    const es = this.ents(), panel = $('#panel'); if (!es.length) { if (!panel.hidden || force) { panel.hidden = true; this.sig = ''; this.hooks.layout(); } return; }
    const one = es.length === 1 && es[0], cnt = {}; for (const e of es) cnt[e.t] = (cnt[e.t] || 0) + 1;
    const sig = [Object.entries(cnt), es[0].o, one && [one.id, one.done, one.q?.map(q => q.key || q.kind), one.gar?.length, one.stall], p.age, Object.keys(p.tech).length, this.mode, es[0].stance, G.bell, G.over, this.arm].join('|');
    if (sig !== this.sig || force) { this.sig = sig; const cs = panel.querySelector('.cmds')?.scrollLeft || 0, keep = this.lastKey === es[0].t; this.lastKey = es[0].t; this.build(es, one, cnt); const c = panel.querySelector('.cmds'); if (c && keep) c.scrollLeft = cs; this.hooks.layout(); }
    if (one) { const m = Sim.stat(G, one).hp, hp = panel.querySelector('.hp i'); if (hp) hp.style.width = Math.max(0, one.hp / m * 100) + '%'; const st = panel.querySelector('.st'); if (st) st.textContent = this.status(one, m); const q = one.q?.[0], qi = panel.querySelector('.queue i'); if (q && qi) qi.style.width = (1 - q.left / q.time) * 100 + '%'; }
    this.btns.forEach(b => { if (!b.block) return; const r = b.block(); b.el.classList.toggle('off', !!r); b.el.querySelectorAll('.cost span').forEach(z => z.classList.toggle('lack', p.res[z.dataset.r] < +z.dataset.n)); if (b.em) b.em.textContent = r && r !== 'Not enough resources' ? r : b.desc; });
  }
  status(e, m) {
    const G = this.G, hp = `${Math.ceil(e.hp)}/${m}`, s = Sim.stat(G, e); if (e.k === 'b') return e.done ? (e.stall ? 'Build houses: no room for more people' : e.t === 'farm' ? (Sim.farmerOf(G, e) ? 'Being worked' : 'Needs a settler') : s.atk ? `${hp}, attack ${s.atk}, range ${s.rng}` : hp) : `Building ${Math.floor(e.prog * 100)}%`;
    if (e.o !== G.human) return hp; const o = e.order; if (e.t === 'settler') return `${hp}. ` + (!o ? (e.idleWhy === 'nodrop' ? 'Nowhere to store goods' : 'Idle') : { gather: 'Gathering ' + (RES_NAME[o.r] || '').toLowerCase(), farm: 'Farming', build: 'Building', move: 'Walking', garrison: 'Taking shelter', drop: 'Storing goods' }[o.k] || 'Fighting') + (e.carry ? `, carrying ${Math.floor(e.carry.n)}` : '');
    return `${hp}, attack ${s.atk}, armour ${s.am}/${s.ap}` + (s.rng ? `, range ${s.rng}` : '');
  }
  build(es, one, cnt) {
    const G = this.G, p = this.me, own = es[0].o === G.human, col = G.P[es[0].o].col; this.acts = []; this.btns = []; const act = f => this.acts.push(f) - 1; let h = '';
    const x = `<button class="x" aria-label="Deselect" data-i="${act(() => this.select([]))}">${I.x}</button>`, name = e => e.t === 'sovereign' ? G.P[e.o].ruler : (UNITS[e.t] || BLDS[e.t]).name;
    if (one) { h += `<div class="info"><img alt="" src="${iconURL(one.k === 'u' ? 'unit' : 'bld', one.t, col)}"><div class="t"><h2>${name(one)}${own ? '' : `, ${G.P[one.o].name}`}</h2><div class="hp"><i></i></div><p class="st"></p></div>${x}</div>`; }
    else h += `<div class="info"><div class="multi t">${Object.entries(cnt).map(([t, n]) => `<button aria-label="Select only ${UNITS[t]?.name || BLDS[t].name}" data-i="${act(() => this.select(es.filter(e => e.t === t)))}"><img alt="" src="${iconURL(es[0].k === 'u' ? 'unit' : 'bld', t, col)}"><b>${n}</b></button>`).join('')}</div>${x}</div>`;
    if (one && own && one.q?.length) h += `<div class="queue">${one.q.map((q, i) => `<button aria-label="Cancel" data-i="${act(() => { Sim.cancel(G, one.id, i); this.refresh(true); })}">${q.kind === 'unit' ? `<img alt="" src="${iconURL('unit', q.key, col)}">` : ''}${q.kind === 'unit' ? '' : q.kind === 'tech' ? TECHS[q.key].name : AGES[p.age + 1].name} ✕${i ? '' : '<i></i>'}</button>`).join('')}</div>`;
    const C = [], add = (o) => C.push(o), cmd = (icon, label, fn, cls = '') => add({ icon: I[icon], label, fn, cls });
    if (own && !G.over) {
      if (es[0].k === 'u') this.unitCmds(es, one, add, cmd); else if (one ? one.done : es.every(e => e.t === es[0].t && e.done)) this.bldCmds(es, add, cmd); 
      const all = es, key = all.map(e => e.id).join(); if (!all.some(e => e.t === 'sovereign' || e.t === 'keep')) cmd('trash', this.arm === key ? 'Sure?' : all[0].k === 'b' ? 'Demolish' : 'Dismiss', () => { if (this.arm === key) { this.arm = null; for (const e of this.mine()) { if (e.k === 'b' && !e.done) { const c = Sim.stat(G, e).cost, f = 1 - e.prog; for (const r in c) p.res[r] += c[r] * f; } Sim.kill(G, e); } this.refresh(true); } else { this.arm = key; this.refresh(true); setTimeout(() => { if (this.arm === key) { this.arm = null; this.refresh(true); } }, 2500); } }, 'red');
    }
    if (C.length) h += `<div class="cmds ${C.length < 5 ? 'one' : ''}">${C.map(c => { const i = act(() => { const r = c.block?.(); if (r) { play('no'); return this.toast(r, 'bad'); } c.fn(); }); c.i = i; return c.desc && c.wide ? `<button class="c wide" data-i="${i}"><strong>${c.label}</strong><em>${c.desc}</em>${c.cost ? costHTML(c.cost, p) : ''}</button>` : `<button class="c ${c.cls || ''}" data-i="${i}" title="${c.desc || ''}">${c.img ? `<img alt="" src="${c.img}">` : c.icon}<span>${c.label}</span>${c.cost ? costHTML(c.cost, p) : ''}</button>`; }).join('')}</div>`;
    const el = $('#panel'); el.innerHTML = h; el.hidden = false; for (const c of C) { const b = el.querySelector(`.cmds [data-i="${c.i}"]`); this.btns.push({ el: b, block: c.block, em: b.querySelector('em'), desc: c.desc }); }
  }
  unitCmds(es, one, add, cmd) {
    const G = this.G, p = this.me, ids = () => this.myUnits().map(u => u.id), S = es.some(e => e.t === 'settler'), M = es.some(e => isMil(e.t) && UNITS[e.t].atk);
    if (M) { cmd('charge', 'Attack to', () => { this.mode = this.mode === 'amove' ? null : 'amove'; if (this.mode) this.toast('Tap where to advance'); this.refresh(true); }, this.mode === 'amove' ? 'on' : ''); const hold = es.every(e => e.stance); cmd('hold', hold ? 'Holding' : 'Hold', () => { for (const u of this.myUnits()) u.stance = hold ? 0 : 1; this.refresh(true); }, hold ? 'on' : ''); }
    cmd('shelter', 'Shelter', () => { let ok = 0; for (const u of this.myUnits()) { if (UNITS[u.t].tags.includes('siege')) continue; const b = G.blds.filter(b => b.o === G.human && b.done && BLDS[b.t].gar > b.gar.length).sort((a, c) => (u.t === 'sovereign' ? (c.t === 'keep') - (a.t === 'keep') : 0) || Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(c.x - u.x, c.y - u.y))[0]; if (b) { Sim.setOrder(u, { k: 'garrison', id: b.id }); ok++; } } if (!ok) this.toast('No room to shelter', 'bad'); else play('go'); });
    cmd('stop', 'Stop', () => Sim.command(G, ids(), { k: 'stop' }));
    if (es.some(e => e.t === 'sovereign')) for (const k in DECREES) add({ label: 'Decree: ' + DECREES[k].name, desc: DECREES[k].desc, wide: 1, block: () => Sim.decreeBlock(G, G.human), fn: () => { Sim.decree(G, G.human, k); this.refresh(true); } });
    if (S) for (const t of BUILD_MENU) if (BLDS[t].age <= p.age + 1) add({ img: iconURL('bld', t, p.col), label: BLDS[t].name, desc: BLDS[t].desc, cost: BLDS[t].cost, block: () => BLDS[t].age > p.age ? 'Needs the ' + AGES[BLDS[t].age].name : Sim.canPay(p, BLDS[t].cost) ? null : 'Not enough resources', fn: () => this.startPlace(t) });
  }
  bldCmds(es, add, cmd) {
    const G = this.G, p = this.me, b = es[0], t = b.t, shortest = () => this.mine().filter(z => z.t === t && z.done).sort((a, c) => a.q.length - c.q.length)[0] || b;
    const go = (kind, key) => () => { const z = shortest(); if (Sim.train(G, z.id, kind, key)) play('tap'); else this.toast(z.q.length >= 10 ? 'Queue is full' : 'Cannot do that yet', 'bad'); this.refresh(true); };
    for (const k in UNITS) { const u = UNITS[k]; if (u.at === t && (!u.civ || u.civ === p.civ) && u.age <= p.age + 1) add({ img: iconURL('unit', k, p.col), label: u.name, desc: u.desc, cost: p.st[k].cost, block: () => Sim.trainBlock(G, shortest(), 'unit', k), fn: go('unit', k) }); }
    if (t === 'hall' && p.age < 2) add({ label: 'Advance: ' + AGES[p.age + 1].name, desc: p.age ? 'Keeps, lancers, stonethrowers' : 'Archers, stables, siege, walls', wide: 1, cost: AGES[p.age + 1].cost, block: () => Sim.trainBlock(G, b, 'age'), fn: go('age') });
    for (const k in TECHS) { const c = TECHS[k]; if (c.at === t && !p.tech[k] && c.age <= p.age + 1 && (!c.req || p.tech[c.req])) add({ label: c.name, desc: c.desc, wide: 1, cost: c.cost, block: () => Sim.trainBlock(G, b, 'tech', k), fn: go('tech', k) }); }
    if (t === 'market') for (const buy of [0, 1]) for (const r of ['food', 'wood', 'stone']) { const n = Sim.swapRate(p, r, buy); add({ label: buy ? `Buy 100 ${RES_NAME[r]}` : `Sell 100 ${RES_NAME[r]}`, desc: buy ? `Costs ${n} gold` : `Brings ${n} gold`, wide: 1, fn: () => { if (!Sim.swap(G, G.human, r, !!buy)) { play('no'); this.toast(buy ? 'Not enough gold' : `Not enough ${RES_NAME[r].toLowerCase()}`, 'bad'); } else play('tap'); this.refresh(true); } }); }
    if (b.gar.length) cmd('out', `Send out ${b.gar.length}`, () => { for (const z of this.mine()) Sim.ungarrison(G, z.id); G.bell = false; this.refresh(true); });
    if (t === 'hall') cmd('bell', G.bell ? 'All clear' : 'Alarm bell', () => { G.bell = !G.bell; Sim.ringBell(G, G.human, G.bell); play('bell'); this.refresh(true); }, G.bell ? 'on' : '');
    if (Object.values(UNITS).some(u => u.at === t)) cmd('rally', 'Rally point', () => { this.mode = this.mode === 'rally' ? null : 'rally'; if (this.mode) this.toast('Tap where new units should go'); this.refresh(true); }, this.mode === 'rally' ? 'on' : '');
  }

  // ---------- first-match checklist ----------
  coachInit() { let off = false; try { off = localStorage.getItem('oathkeep.coach') === 'off'; } catch { } this.coachOn = !off && this.G.human === 0 && this.G.tick < 3000; this.coachKey = ''; this.done = [0, 0, 0, 0]; }
  coach() {
    const el = $('#coach'); if (!this.coachOn) { el.hidden = true; return; } const G = this.G, mine = G.units.filter(u => !u.o), d = this.done; if (mine.filter(u => u.order?.k === 'gather').length > 4) d[0] = 1; if (G.blds.some(b => !b.o && b.q.length)) d[1] = 1; if (mine.some(u => u.t === 'sovereign' && u.gar)) d[2] = 1; if (G.blds.filter(b => !b.o && b.t === 'house').length > 2) d[3] = 1;
    const key = d.join(); if (key === this.coachKey) return; this.coachKey = key; const off = () => { this.coachOn = false; el.hidden = true; try { localStorage.setItem('oathkeep.coach', 'off'); } catch { } }; if (d.every(Boolean)) { off(); return this.toast('Well begun. Now find the rival sovereign', 'good'); }
    const T = ['Hold and drag around settlers, then tap berries or trees', 'Tap the Town Hall and train settlers', 'Tap the crown, then Shelter your sovereign', 'Select a settler and build a house']; el.hidden = false; el.innerHTML = `<div><p><b>First orders, ${d.findIndex(z => !z) + 1} of 4</b><br>${T[d.findIndex(z => !z)]}</p><button class="x" aria-label="Hide">${I.x}</button></div>`; el.querySelector('.x').onclick = off;
  }
}
