import { RES, RES_NAME, UNITS, BLDS, BUILD_MENU, TECHS, AGES, DECREES, isMil, WILD, SCENS } from './data.js';
import * as Sim from './sim.js';
import { razed, isFort, YIELD } from './scen.js';
import { warHud } from './wars.js';
import { iconURL, arms } from './art.js';
import { I } from './icons.js';
import { play } from './audio.js';
import { tr } from './i18n.js';
const $ = s => document.querySelector(s), esc = s => s;
const costHTML = (c, p) => `<div class="cost">${RES.filter(r => c[r]).map(r => `<span data-r="${r}" data-n="${c[r]}" class="${p.res[r] < c[r] ? 'lack' : ''}">${I[r]}${c[r]}</span>`).join('')}</div>`;

export class UI {
  constructor(view, hooks) {
    this.v = view; this.hooks = hooks; this.sel = new Set(); this.place = null; this.mode = null; this.box = null; this.rally = null; this.ptr = new Map(); this.vel = [0, 0]; this.keys = new Set(); this.groups = {}; this.lastTap = { t: 0 };
    $('#menuBtn').innerHTML = I.menu; $('#menuBtn').onclick = () => hooks.pause();
    this.labels();
    $('#quick').onclick = e => { const b = e.target.closest('button'); if (b) this.quick(b.dataset.q); };
    $('#panel').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) this.acts[+b.dataset.i]?.(b); });
    this.bind();
  }
  labels() {
    $('#menuBtn').setAttribute('aria-label', tr('Pause and menu'));
    $('#res').innerHTML = RES.map(r => `<span title="${RES_NAME[r]}">${I[r]}<b data-res="${r}"></b></span>`).join('') + `<span id="pop" title="${tr('Population')}">${I.pop}<b></b></span><span class="age"></span>`;
    if (this.G?.human < 0) { $('#quick').innerHTML = `<button data-q="film" aria-label="${tr('Follow the action')}">${I.film}</button><button data-q="lens" aria-label="${tr('See through their eyes')}">${I.eye}</button>${this.hooks.online() ? '' : `<button data-q="speed" class="spd" aria-label="${tr('Speed')}"></button>`}` + this.G.P.filter(p => !p.calm).map(p => `<button data-q="p${p.i}" aria-label="${p.name}"><img alt="" src="${arms(p.civ)}"></button>`).join(''); return; }
    $('#quick').innerHTML = `<button data-q="sov" aria-label="${tr('Go to your lord')}">${I.crown}</button><button data-q="idle" aria-label="${tr('Next idle settler')}">${I.idle}<b hidden></b></button><button data-q="army" aria-label="${tr('Select all troops')}">${I.army}</button><button data-q="lasso" aria-label="${tr('Drag a box to select')}">${I.lasso}</button>`;
  }
  attach(G) { this.G = G; this.eye = 0; this.film = G.human < 0; this.lens = false; this.glide = null; this.cut = 0; this.speed = 1; this.goalKey = ''; this.labels(); this.sel.clear(); this.place = this.mode = this.box = this.rally = null; this.sig = ''; this.vel = [0, 0]; $('#bar').hidden = true; $('#toasts').innerHTML = ''; this.coachInit(); this.refresh(true); }
  act(c) { return this.hooks.act(c); }
  get me() { return this.G.P[this.G.human < 0 ? this.eye : this.G.human]; }
  // --- watching: the camera cuts to the fighting, and wanders when it is quiet
  see(x, y) { const c = this.v.cam, from = [c.x, c.y]; this.v.look(x, y); this.glide = [c.x, c.y]; if (Math.hypot(c.x - from[0], c.y - from[1]) < 1800) [c.x, c.y] = from; this.cut = performance.now(); }
  seat(i) { const G = this.G, s = Sim.sovereignOf(G, i), h = s?.gar ? G.byId.get(s.gar) : s; return h ? Sim.center(h) : [G.P[i].start.x, G.P[i].start.y]; }
  aim() { const y = this.v.eyes; if (y) { y.who = this.lens ? this.eye : -1; y.look(this.G); } } // whose sight the map shows
  action(x, y, big, o) { if (this.lens && !this.v.sees({ x, y })) return; if (this.film && performance.now() - this.cut > (big ? 1500 : 6000)) { this.see(x, y); if (o !== undefined && !this.G.P[o].calm && !this.lens) this.eye = o; } }
  watch(q) {
    if (q === 'speed') this.speed = { 1: 2, 2: 4, 4: 8, 8: 1 }[this.speed]; else if (q === 'film') { this.film = !this.film; if (!this.film) this.glide = null; else this.toast(tr('The camera follows the fighting')); } else if (q === 'lens') {
      this.lens = !this.lens; this.sel.clear(); this.aim(); const c = this.v.cam, [x, y] = this.v.toWorld(this.v.w / 2, this.v.h / 2); this.toast(this.lens ? tr('You see only what {n} sees', { n: this.me.name }) : tr('You see the whole map'));
      if (this.lens && this.me.alive && !this.v.sees({ x: Math.max(0, Math.min(this.G.n - 1, x)), y: Math.max(0, Math.min(this.G.n - 1, y)) })) this.see(...this.seat(this.eye));
    } else { const was = this.eye; this.eye = +q.slice(1); if (this.lens && was !== this.eye) { this.sel.clear(); $('#toasts').innerHTML = ''; this.toast(tr('You see only what {n} sees', { n: this.me.name })); } this.aim(); this.film = false; if (this.me.alive) this.see(...this.seat(this.eye)); }
    play('tap'); this.refresh(true);
  }
  watchFrame(dt) {
    const c = this.v.cam; if (this.moved) { this.film = false; this.glide = null; }
    if (this.glide) { const f = 1 - Math.pow(.04, dt); c.x += (this.glide[0] - c.x) * f; c.y += (this.glide[1] - c.y) * f; if (Math.hypot(this.glide[0] - c.x, this.glide[1] - c.y) < 3) this.glide = null; }
    if (this.film && performance.now() - this.cut > 14000 && !this.G.over) { const l = this.G.P.filter(p => p.alive && !p.calm); this.turn = ((this.turn || 0) + 1) % l.length; if (!this.lens) this.eye = l[this.turn].i; else if (!this.me.alive) return; this.see(...this.seat(this.eye)); }
    this.moved = false;
  }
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
    for (const b of G.blds) { if (!(v.all || v.knows(b))) continue; const [x, y] = v.toScreen(b.x + b.s / 2, b.y + b.s / 2), z = v.cam.z, dx = Math.abs(sx - x) / z, dy = (sy - y) / z, [tx, ty] = v.toWorld(sx, sy); const foot = tx >= b.x && tx < b.x + b.s && ty >= b.y && ty < b.y + b.s, wall = b.t !== 'farm' && dx < b.s * 24 && dy < 0 && dy > -(b.s > 3 ? 85 : b.s > 1 ? 38 : 30); if ((foot || wall) && b.x + b.y + (b.t === 'farm' ? 0 : 1) > bd) { bd = b.x + b.y + 1; best = b; } }
    return best;
  }
  wildAt(sx, sy, touch) { const G = this.G, v = this.v; let best = null, bs = touch ? 32 : 20; for (const w of G.wild) { if (!v.sees(w)) continue; const [x, y] = v.toScreen(w.x, w.y), d = Math.hypot(x - sx, (y - 9 * v.cam.z - sy) * .85); if (d < bs) { bs = d; best = w; } } return best; }
  resAt(sx, sy) { const G = this.G, n = G.n; for (const dy of [0, 14, 28]) { const [x, y] = this.v.toWorld(sx, sy + dy * this.v.cam.z), t = (y | 0) * n + (x | 0); if (x > 0 && y > 0 && x < n && y < n && G.res[t] && G.exp[t]) return t; } return -1; }

  // ---------- commands ----------
  order(sx, sy, touch) { // returns false when the tap should select instead
    const G = this.G, us = this.myUnits(); if (!us.length) return false; const ids = us.map(u => u.id), S = us.filter(u => u.t === 'settler'), sid = S.map(u => u.id), e = this.pick(sx, sy, touch, true), [x, y] = this.v.toWorld(sx, sy);
    const mark = (c, a = x, b = y) => { this.v.add({ e: 'mark', x: a, y: b, c }); play('go'); };
    if (this.mode === 'amove' && !(e && e.o !== G.human)) { this.mode = null; this.act({ t: 'amove', ids, x, y }); mark('#ff8d70'); this.refresh(true); return true; } this.mode = null;
    if (e && e.o !== G.human) {
      if (!Sim.hostile(G, e.o, G.human)) { const now = performance.now(); if (!(this.ask?.o === e.o && now - this.ask.t < 5000)) { this.ask = { o: e.o, t: now }; this.toast(tr('{n} is at peace with you. Tap again to attack: beat its guards and it joins you.', { n: G.P[e.o].name })); return true; } this.ask = null; }
      this.act({ t: 'attack', ids, id: e.id }); mark('#ff5a3c', ...Sim.center(e)); return true; }
    const w = !e && this.wildAt(sx, sy, touch); if (w) { this.act({ t: 'attack', ids, id: w.id }); mark('#ff5a3c', w.x, w.y); return true; }
    if (e && e.k === 'b') {
      const m = Sim.stat(G, e).hp, c = Sim.center(e);
      if (S.length && (!e.done || e.hp < m - 1)) { this.act({ t: 'build', ids: sid, id: e.id }); mark('#e3b23c', ...c); return true; }
      if (S.length && e.t === 'farm') { this.act({ t: 'farm', ids: sid, id: e.id }); mark('#86a24e', ...c); return true; }
      const car = S.filter(u => u.carry && BLDS[e.t].drop?.includes(u.carry.r)); if (car.length) { this.act({ t: 'drop', ids: car.map(u => u.id), id: e.id }); mark('#e3b23c', ...c); return true; }
      if (!touch && BLDS[e.t].gar) { this.act({ t: 'garrison', ids, id: e.id }); mark('#6f92dc', ...c); return true; }
      return touch ? false : true;
    }
    if (e && touch) return false;
    const t = this.resAt(sx, sy); if (t >= 0 && S.length) { this.act({ t: 'gather', ids, tile: t }); mark('#86a24e', t % G.n + .5, (t / G.n | 0) + .5); return true; }
    if (x < 0 || y < 0 || x > G.n || y > G.n) return true; this.act({ t: 'move', ids, x, y }); mark('#fff6d8'); return true;
  }
  tap(sx, sy, touch, shift) {
    if (this.G.over) return; if (this.place) return this.placeTap(sx, sy, touch, shift);
    if (this.mode === 'rally') { this.mode = null; return this.setRally(sx, sy); }
    const now = performance.now(), dbl = now - this.lastTap.t < 320 && Math.hypot(sx - this.lastTap.x, sy - this.lastTap.y) < 26; this.lastTap = { t: now, x: sx, y: sy };
    const e = this.pick(sx, sy, touch);
    if (dbl && e?.k === 'u' && e.o === this.G.human) return this.select(this.G.units.filter(u => { if (u.o !== e.o || u.t !== e.t || u.gar) return false; const [x, y] = this.v.toScreen(u.x, u.y); return x > 0 && y > 0 && x < this.v.w && y < this.v.h; }));
    if (touch || this.mode === 'amove') { if (this.order(sx, sy, touch)) return; }
    if (e) return this.select([e], shift); const w = this.wildAt(sx, sy, touch); if (w) { const d = WILD[w.t]; this.toast(`${d.name}. ${d.desc}`); } this.select([]);
  }
  setRally(sx, sy) { const b = this.mine().filter(z => z.k === 'b'), [x, y] = this.v.toWorld(sx, sy), t = this.resAt(sx, sy), r = t >= 0 ? { x: t % this.G.n + .5, y: (t / this.G.n | 0) + .5 } : { x, y }; if (b.length) { this.act({ t: 'rally', ids: b.map(z => z.id), ...r }); this.rally = r; play('go'); } this.refresh(true); }
  boxSelect() { const [a, b, c, d] = this.box, x0 = Math.min(a, c), x1 = Math.max(a, c), y0 = Math.min(b, d), y1 = Math.max(b, d); let l = this.G.units.filter(u => { if (u.o !== this.G.human || u.gar) return false; const [x, y] = this.v.toScreen(u.x, u.y), q = y - 12 * this.v.cam.z; return x >= x0 && x <= x1 && q >= y0 && q <= y1; }); const mil = l.filter(u => isMil(u.t)); if (mil.length && l.filter(u => u.t === 'settler').length < mil.length * 2) l = mil; else if (mil.length) l = l.filter(u => u.t === 'settler'); else if (l.length > 1) l = l.filter(u => u.t !== 'sovereign'); this.box = null; if (l.length) this.select(l); }
  quick(q) {
    const G = this.G; if (G.human < 0) { if (/^(film|speed|lens|p\d)$/.test(q)) this.watch(q); return; }
    if (q === 'sov') { const s = Sim.sovereignOf(G, G.human); if (!s) return; const h = s.gar && G.byId.get(s.gar); this.v.look(s.x, s.y); this.select([h || s]); }
    if (q === 'idle') { const l = this.idlers(); if (!l.length) return this.toast(tr('Every settler is working')); this.ii = ((this.ii || 0) + 1) % l.length; const u = l[this.ii]; this.v.look(u.x, u.y); this.select([u]); }
    if (q === 'army') { const l = G.units.filter(u => u.o === G.human && isMil(u.t) && !u.gar); if (!l.length) return this.toast(tr('You have no troops yet')); this.select(l); }
    if (q === 'lasso') { this.lasso = !this.lasso; this.refresh(); if (this.lasso) this.toast(tr('Drag a box around units')); }
  }
  idlers() { return this.G.units.filter(u => u.o === this.G.human && u.t === 'settler' && !u.order && !u.gar); }

  // ---------- placement ----------
  startPlace(t) {
    const [x, y] = this.v.toWorld(this.v.w / 2 - (this.v.pad?.x || 0) / 2, this.v.h / 2 - (this.v.pad?.y || 0) / 2), s = BLDS[t].s; const near = t === 'wall' || t === 'gate' ? null : Sim.spotNear(this.G, t, x, y, 0, 7, t === 'farm' ? 0 : 1, this.G.human);
    this.place = { t, x: near ? near[0] : Math.round(x - s / 2), y: near ? near[1] : Math.round(y - s / 2), line: null, ids: this.myUnits().filter(u => u.t === 'settler').map(u => u.id) }; this.bar();
  }
  ghosts() { const p = this.place; if (!p) return []; const c = BLDS[p.t].cost, me = this.me; let k = 1e9; for (const r in c) k = Math.min(k, me.res[r] / c[r] | 0); return (p.line || [[p.x, p.y]]).map(([x, y], i) => ({ t: p.t, x, y, ok: i < k && Sim.canPlace(this.G, this.G.human, p.t, x, y) })); }
  bar() { const b = $('#bar'), p = this.place; $('#panel').hidden = !!p || !this.sel.size; b.hidden = !p; if (!p) return this.refresh(true); b.innerHTML = `<p><b>${BLDS[p.t].name}</b><br>${p.t === 'wall' ? tr('Drag to draw a line') : tr('Tap or drag to position')}</p><button data-a="no">${tr('Cancel')}</button><button data-a="ok" class="go">${tr('Build')}</button>`; b.onclick = e => { const a = e.target.dataset.a; if (a === 'no') { this.place = null; this.bar(); } if (a === 'ok') this.confirm(); }; this.barState(); this.hooks.layout(); }
  barState() { const b = $('#bar .go'); if (b && this.place) b.disabled = !this.ghosts().some(g => g.ok); }
  confirm(stay) {
    const p = this.place, G = this.G, at = this.ghosts().filter(g => g.ok).map(g => [g.x, g.y]);
    if (!at.length) { play('no'); return this.toast(tr('Cannot build there'), 'bad'); } play('hammer'); this.act({ t: 'place', b: p.t, at, ids: p.ids });
    if (!stay && p.t !== 'farm') { this.place = null; return this.bar(); }
    // offer the next free spot; in a shared match the order lands a moment later
    const next = () => { if (this.place !== p) return; const s = Sim.spotNear(G, p.t, p.x + BLDS[p.t].s / 2, p.y + BLDS[p.t].s / 2, 0, 8, p.t === 'farm' ? 0 : 1, G.human); if (s && Sim.canPay(this.me, BLDS[p.t].cost)) { p.x = s[0]; p.y = s[1]; p.line = null; return this.barState(); } this.place = null; this.bar(); };
    if (this.hooks.online()) setTimeout(next, 500); else next();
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
      if (this.ptr.size === 2) { this.box = null; this.drag = 'pinch'; this.moved = true; for (const q of this.ptr.values()) q.moved = true; return; }
      if (mouse) { this.drag = p.btn === 1 || (p.btn === 0 && this.G.human < 0) ? 'pan' : p.btn === 0 ? (this.place?.t === 'wall' ? 'wall' : this.place ? 'none' : 'box') : 'none'; if (p.btn === 1) e.preventDefault(); }
      else { this.drag = 'pan'; if (this.place) { const [x, y] = this.v.toWorld(p.x, p.y), s = BLDS[this.place.t].s, q = this.place; if (q.t === 'wall') this.drag = 'wall'; else if (x > q.x - .7 && y > q.y - .7 && x < q.x + s + .7 && y < q.y + s + .7) this.drag = 'ghost'; } else if (this.lasso) this.drag = 'box'; else if (this.G.human >= 0) this.lp = setTimeout(() => { if (!p.moved && this.ptr.size === 1) { this.drag = 'box'; navigator.vibrate?.(15); this.box = [p.x, p.y, p.x, p.y]; p.long = true; } }, 340); }
      if (this.drag === 'wall') { const [x, y] = this.v.toWorld(p.x, p.y); this.place.x0 = x | 0; this.place.y0 = y | 0; }
    });
    cv.addEventListener('pointermove', e => {
      const p = this.ptr.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse' && this.place && this.G) this.ghostTo(e.clientX, e.clientY); return; } const dx = e.clientX - p.x, dy = e.clientY - p.y, c = this.v.cam;
      if (this.drag === 'pinch' && this.ptr.size === 2) { const [a, b] = [...this.ptr.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y); p.x = e.clientX; p.y = e.clientY; const d1 = Math.hypot(a.x - b.x, a.y - b.y); c.x -= dx / 2 / c.z; c.y -= dy / 2 / c.z; this.v.zoom(d1 / (d0 || 1), (a.x + b.x) / 2, (a.y + b.y) / 2); return; }
      if (!p.moved) { if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < (p.type === 'mouse' ? 4 : 9)) return; p.moved = true; clearTimeout(this.lp); }
      p.x = e.clientX; p.y = e.clientY;
      if (this.drag === 'pan') { this.moved = true; c.x -= dx / c.z; c.y -= dy / c.z; this.vel = [dx / c.z, dy / c.z]; p.last = performance.now(); this.v.clamp(); } else if (this.drag === 'box') this.box = [p.sx, p.sy, p.x, p.y]; else if (this.drag === 'ghost') this.ghostTo(p.x, p.y); else if (this.drag === 'wall') this.wallTo(p.x, p.y);
    });
    const up = e => {
      const p = this.ptr.get(e.pointerId); if (!p) return; this.ptr.delete(e.pointerId); clearTimeout(this.lp); if (this.drag === 'pinch') { if (!this.ptr.size) this.drag = null; return; } const cancel = e.type === 'pointercancel';
      if (this.box) { if (cancel) this.box = null; else if (p.moved) { this.boxSelect(); this.lasso = false; this.refresh(); } else this.box = null; return; }
      if (this.drag !== 'pan' || performance.now() - (p.last || 0) > 60) this.vel = [0, 0]; if (cancel || p.moved || p.long || p.btn === 1) { if (this.drag === 'wall' && p.type === 'mouse' && !cancel) this.confirm(); return; }
      if (p.type === 'mouse' && p.btn === 2) { if (this.place) { this.place = null; return this.bar(); } const m = this.mine(); if (m.length && m.every(z => z.k === 'b')) this.setRally(p.x, p.y); else this.order(p.x, p.y, false); return; }
      this.tap(p.x, p.y, p.type !== 'mouse', e.shiftKey);
    }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); if (this.G) this.v.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0014)), e.clientX, e.clientY); }, { passive: false });
    const mini = this.v.mini, go = e => { if (e.buttons || e.type === 'pointerdown') { this.film = false; this.glide = null; const r = mini.getBoundingClientRect(); this.v.look(...this.v.miniToWorld(e.clientX - r.left, e.clientY - r.top)); } }; mini.addEventListener('pointerdown', e => { mini.setPointerCapture(e.pointerId); go(e); }); mini.addEventListener('pointermove', go);
    addEventListener('keydown', e => {
      if (!this.G || !$('#screen').matches(':empty')) return; const k = e.key.toLowerCase(); if (/^[1-9]$/.test(k)) { if (e.ctrlKey || e.metaKey) { this.groups[k] = [...this.sel]; e.preventDefault(); } else if (this.groups[k]) this.select(this.groups[k].map(i => this.G.byId.get(i)).filter(z => z && !(z.k === 'u' && z.gar))); return; } if (e.metaKey || e.ctrlKey) return;
      if (k === 'escape') { if (this.place) { this.place = null; this.bar(); } else if (this.sel.size) this.select([]); else this.hooks.pause(); } if (k === ' ') { e.preventDefault(); this.quick('sov'); } if (k === '.') this.quick('idle'); if (k === 'q') this.quick('army'); if (k === 'f' && this.myUnits().length) { this.mode = 'amove'; this.refresh(true); } if (k === 'x') this.act({ t: 'stop', ids: this.myUnits().map(u => u.id) }); this.keys.add(k);
    }); addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase())); addEventListener('blur', () => this.keys.clear());
  }
  frame(dt) { if (this.G.human < 0) this.watchFrame(dt); const c = this.v.cam, k = this.keys, s = dt * 900 / c.z, has = (...a) => a.some(z => k.has(z)); const dx = (has('d', 'arrowright') ? 1 : 0) - (has('a', 'arrowleft') ? 1 : 0), dy = (has('s', 'arrowdown') ? 1 : 0) - (has('w', 'arrowup') ? 1 : 0); if (dx || dy) { this.moved = true; c.x += dx * s; c.y += dy * s; this.v.clamp(); } if (!this.ptr.size && (Math.abs(this.vel[0]) > .1 || Math.abs(this.vel[1]) > .1)) { c.x -= this.vel[0]; c.y -= this.vel[1]; const f = Math.pow(.92, dt * 60); this.vel[0] *= f; this.vel[1] *= f; this.v.clamp(); } }

  // ---------- panel ----------
  refresh(force) {
    const G = this.G, p = this.me; if (!G) return; for (const r of RES) $(`[data-res=${r}]`).textContent = Math.floor(p.res[r]);
    const pop = $('#pop'); pop.querySelector('b').textContent = `${p.pop}/${p.cap}`; pop.classList.toggle('full', p.pop >= p.cap); $('.age').textContent = innerWidth > 480 ? AGES[p.age].name : ['I', 'II', 'III'][p.age];
    if (G.human < 0) this.watchBar(); else {
    const go = G.goal, ge = $('#goal'); ge.hidden = !go || !!G.over; if (go && SCENS[G.opts.scen].war) { const t = warHud(G, tr); if (t.join() !== this.goalKey) { this.goalKey = t.join(); ge.innerHTML = `<b>${t[0]}</b>${t.slice(1).join('<br>')}`; } } else if (go) { const s = Math.max(0, Math.ceil((go.end - G.tick) / 10)), t = [[tr('Razed: {a} of {n}', { a: razed(G), n: go.n }), ...(G.P.some(p => p.calm) ? [tr('Villages: {a} yours, {b} theirs', { a: G.P.filter(p => p.liege === G.human).length, b: G.P.filter(p => p.liege === 1).length })] : [])].join('<br>'), go.end ? tr('Hold for {t}', { t: `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}` }) : '', go.hunt ? tr('Frederick is away. Strike now!') : ''].join('|'); if (t !== this.goalKey) { this.goalKey = t; const [a, b, c] = t.split('|'); ge.innerHTML = `${b ? `<b>${b}</b>` : ''}${b ? a : `<b>${a}</b>`}${c ? `<br>${c}` : ''}`; } }
    const idle = this.idlers().length, ib = $('[data-q=idle]'), n = ib.querySelector('b'); n.hidden = !idle; n.textContent = idle; ib.classList.toggle('off', !idle); $('[data-q=lasso]').classList.toggle('on', !!this.lasso);
    const s = Sim.sovereignOf(G, G.human), sb = $('[data-q=sov]'); sb.classList.toggle('warn', !!s && ((G.tick - (s.hurt || -99) < 50) || (!s.gar && s.hp < Sim.stat(G, s).hp * .5))); sb.classList.toggle('on', !!s?.gar);
    }
    this.coach(); if (this.place) return this.barState();
    const es = this.ents(), panel = $('#panel'); if (!es.length) { if (!panel.hidden || force) { panel.hidden = true; this.sig = ''; this.hooks.layout(); } return; }
    const one = es.length === 1 && es[0], cnt = {}; for (const e of es) cnt[e.t] = (cnt[e.t] || 0) + 1;
    const sig = [Object.entries(cnt), es[0].o, one && [one.id, one.done, one.q?.map(q => q.key || q.kind), one.gar?.length, one.stall], p.age, Object.keys(p.tech).length, this.mode, es[0].stance, p.bell, G.over, this.arm].join('|');
    if (sig !== this.sig || force) { this.sig = sig; const cs = panel.querySelector('.cmds')?.scrollLeft || 0, keep = this.lastKey === es[0].t; this.lastKey = es[0].t; this.build(es, one, cnt); const c = panel.querySelector('.cmds'); if (c && keep) c.scrollLeft = cs; this.hooks.layout(); }
    if (one) { const m = Sim.stat(G, one).hp, hp = panel.querySelector('.hp i'); if (hp) hp.style.width = Math.max(0, one.hp / m * 100) + '%'; const st = panel.querySelector('.st'), vil = one.k === 'b' && G.P.find(p => p.liege === one.o && p.ids.includes(one.id)); if (st) st.textContent = this.status(one, m) + (vil && one.o === G.human ? `. ${tr('{n} pays you {x} every 30 seconds', { n: vil.name, x: Object.entries(Sim.whoOf(G, vil).pays).map(([r, n]) => `${n} ${RES_NAME[r].toLowerCase()}`).join(', ') })}` : '') + (G.opts.siege && one.k === 'b' && isFort(one) && one.o !== G.human && (G.P[one.o].calm || G.P.some(z => z.liege === one.o && z.ids.includes(one.id))) ? `. ${tr('Yields at {n}', { n: Math.floor(m * YIELD) })}` : ''); const q = one.q?.[0], qi = panel.querySelector('.queue i'); if (q && qi) qi.style.width = (1 - q.left / q.time) * 100 + '%'; }
    this.btns.forEach(b => { if (!b.block) return; const r = b.block(); b.el.classList.toggle('off', !!r); b.el.querySelectorAll('.cost span').forEach(z => z.classList.toggle('lack', p.res[z.dataset.r] < +z.dataset.n)); if (b.em) b.em.textContent = r && r !== tr('Not enough resources') ? r : b.desc; });
  }
  watchBar() {
    const G = this.G, p = this.me, q = $('#quick'), men = G.units.filter(u => u.o === p.i), n = men.filter(u => isMil(u.t)).length, v = G.P.filter(z => z.liege === p.i).length, go = G.goal, ge = $('#goal'); ge.hidden = !!G.over;
    const s = go?.end ? Math.max(0, Math.ceil((go.end - G.tick) / 10)) : 0, t = `<b>${p.name}</b>${p.alive ? [tr('Troops: {n}', { n }), tr('Settlers: {n}', { n: men.filter(u => u.t === 'settler').length }), ...(v ? [tr('Villages: {n}', { n: v })] : []), ...(go && SCENS[G.opts.scen].war ? warHud(G, tr) : go ? [tr('Razed: {a} of {n}', { a: razed(G), n: go.n })] : []), ...(s && !SCENS[G.opts.scen].war ? [tr('Hold for {t}', { t: `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}` })] : [])].join('<br>') : tr('Fallen')}`;
    if (t !== this.goalKey) { this.goalKey = t; ge.innerHTML = t; } q.querySelector('[data-q=film]').classList.toggle('on', this.film); q.querySelector('[data-q=lens]').classList.toggle('on', this.lens); const sp = q.querySelector('.spd'); if (sp) sp.textContent = `${this.speed}×`;
    for (const z of G.P) { const b = q.querySelector(`[data-q=p${z.i}]`); if (b) { b.classList.toggle('off', !z.alive); b.classList.toggle('on', z.i === this.eye); } }
  }
  status(e, m) {
    const G = this.G, hp = `${Math.ceil(e.hp)}/${m}`, s = Sim.stat(G, e); if (e.k === 'b') return e.done ? (e.stall ? tr('Build houses: no room for more people') : e.t === 'farm' ? (Sim.farmerOf(G, e) ? tr('Being worked') : tr('Needs a settler')) : s.atk ? `${hp}, ${tr('attack')} ${s.atk}, ${tr('range')} ${s.rng}` : hp) : `${tr('Building')} ${Math.floor(e.prog * 100)}%`;
    if (e.o !== G.human && G.human >= 0) return hp; const o = e.order; if (e.t === 'settler') return `${hp}. ` + (!o ? (e.idleWhy === 'nodrop' ? tr('Nowhere to store goods') : tr('Idle')) : { gather: tr('Gathering {x}', { x: (RES_NAME[o.r] || '').toLowerCase() }), farm: tr('Farming'), build: tr('Building'), move: tr('Walking'), garrison: tr('Taking shelter'), drop: tr('Storing goods') }[o.k] || tr('Fighting')) + (e.carry ? tr(', carrying {n}', { n: Math.floor(e.carry.n) }) : '');
    return `${hp}, ${tr('attack')} ${s.atk}, ${tr('armour')} ${s.am}/${s.ap}` + (s.rng ? `, ${tr('range')} ${s.rng}` : '');
  }
  build(es, one, cnt) {
    const G = this.G, p = this.me, own = es[0].o === G.human, col = G.P[es[0].o].col; this.acts = []; this.btns = []; const act = f => this.acts.push(f) - 1; let h = '';
    const x = `<button class="x" aria-label="${tr('Deselect')}" data-i="${act(() => this.select([]))}">${I.x}</button>`, name = e => e.t === 'sovereign' ? G.P[e.o].ruler : (UNITS[e.t] || BLDS[e.t]).name;
    if (one) { h += `<div class="info"><img alt="" src="${iconURL(one.k === 'u' ? 'unit' : 'bld', one.t, col)}"><div class="t"><h2>${name(one)}${own ? '' : `, ${G.P[one.o].name}`}</h2><div class="hp"><i></i></div><p class="st"></p></div>${x}</div>`; }
    else h += `<div class="info"><div class="multi t">${Object.entries(cnt).map(([t, n]) => `<button aria-label="${tr('Select only {x}', { x: UNITS[t]?.name || BLDS[t].name })}" data-i="${act(() => this.select(es.filter(e => e.t === t)))}"><img alt="" src="${iconURL(es[0].k === 'u' ? 'unit' : 'bld', t, col)}"><b>${n}</b></button>`).join('')}</div>${x}</div>`;
    if (one && own && one.q?.length) h += `<div class="queue">${one.q.map((q, i) => `<button aria-label="${tr('Cancel')}" data-i="${act(() => { this.act({ t: 'cancel', ids: [one.id], i }); this.refresh(true); })}">${q.kind === 'unit' ? `<img alt="" src="${iconURL('unit', q.key, col)}">` : ''}${q.kind === 'unit' ? '' : q.kind === 'tech' ? TECHS[q.key].name : AGES[p.age + 1].name} ✕${i ? '' : '<i></i>'}</button>`).join('')}</div>`;
    const C = [], add = (o) => C.push(o), cmd = (icon, label, fn, cls = '') => add({ icon: I[icon], label, fn, cls });
    if (own && !G.over) {
      if (es[0].k === 'u') this.unitCmds(es, one, add, cmd); else if (one ? one.done : es.every(e => e.t === es[0].t && e.done)) this.bldCmds(es, add, cmd); 
      const all = es, key = all.map(e => e.id).join(); if (!all.some(e => e.t === 'sovereign' || e.t === 'keep')) cmd('trash', this.arm === key ? tr('Sure?') : all[0].k === 'b' ? tr('Demolish') : tr('Dismiss'), () => { if (this.arm === key) { this.arm = null; this.act({ t: 'scrap', ids: this.mine().map(e => e.id) }); this.refresh(true); } else { this.arm = key; this.refresh(true); setTimeout(() => { if (this.arm === key) { this.arm = null; this.refresh(true); } }, 2500); } }, 'red');
    }
    if (C.length) h += `<div class="cmds ${C.length < 5 ? 'one' : ''}">${C.map(c => { const i = act(() => { const r = c.block?.(); if (r) { play('no'); return this.toast(r, 'bad'); } c.fn(); }); c.i = i; return c.desc && c.wide ? `<button class="c wide" data-i="${i}"><strong>${c.label}</strong><em>${c.desc}</em>${c.cost ? costHTML(c.cost, p) : ''}</button>` : `<button class="c ${c.cls || ''}" data-i="${i}" title="${c.desc || ''}">${c.img ? `<img alt="" src="${c.img}">` : c.icon}<span>${c.label}</span>${c.cost ? costHTML(c.cost, p) : ''}</button>`; }).join('')}</div>`;
    const el = $('#panel'); el.innerHTML = h; el.hidden = false; for (const c of C) { const b = el.querySelector(`.cmds [data-i="${c.i}"]`); this.btns.push({ el: b, block: c.block, em: b.querySelector('em'), desc: c.desc }); }
  }
  unitCmds(es, one, add, cmd) {
    const G = this.G, p = this.me, ids = () => this.myUnits().map(u => u.id), S = es.some(e => e.t === 'settler'), M = es.some(e => isMil(e.t) && UNITS[e.t].atk);
    if (M) { cmd('charge', tr('Attack to'), () => { this.mode = this.mode === 'amove' ? null : 'amove'; if (this.mode) this.toast(tr('Tap where to advance')); this.refresh(true); }, this.mode === 'amove' ? 'on' : ''); const hold = es.every(e => e.stance); cmd('hold', hold ? tr('Holding') : tr('Hold'), () => { this.act({ t: 'stance', ids: ids(), on: !hold }); this.refresh(true); }, hold ? 'on' : ''); }
    cmd('shelter', tr('Shelter'), () => { const ok = G.blds.some(b => b.o === G.human && b.done && BLDS[b.t].gar > b.gar.length); if (ok) this.act({ t: 'shelter', ids: ids() }); if (!ok) this.toast(tr('No room to shelter'), 'bad'); else play('go'); });
    cmd('stop', tr('Stop'), () => this.act({ t: 'stop', ids: ids() }));
    if (es.some(e => e.t === 'sovereign')) for (const k in DECREES) add({ label: tr('Decree: {x}', { x: DECREES[k].name }), desc: DECREES[k].desc, wide: 1, block: () => Sim.decreeBlock(G, G.human), fn: () => { this.act({ t: 'decree', key: k }); this.refresh(true); } });
    if (S) for (const t of BUILD_MENU) if (BLDS[t].age <= p.age + 1) add({ img: iconURL('bld', t, p.col), label: BLDS[t].name, desc: BLDS[t].desc, cost: BLDS[t].cost, block: () => BLDS[t].age > p.age ? tr('Needs the {x}', { x: AGES[BLDS[t].age].name }) : Sim.canPay(p, BLDS[t].cost) ? null : tr('Not enough resources'), fn: () => this.startPlace(t) });
  }
  bldCmds(es, add, cmd) {
    const G = this.G, p = this.me, b = es[0], t = b.t, shortest = () => this.mine().filter(z => z.t === t && z.done).sort((a, c) => a.q.length - c.q.length)[0] || b;
    const go = (kind, key) => () => { const z = shortest(); if (this.act({ t: 'train', ids: [z.id], kind, key })) play('tap'); else this.toast(z.q.length >= 10 ? tr('Queue is full') : tr('Cannot do that yet'), 'bad'); this.refresh(true); };
    for (const k in UNITS) { const u = UNITS[k]; if (u.at === t && (!u.civ || u.civ === p.civ) && u.age <= p.age + 1) add({ img: iconURL('unit', k, p.col), label: u.name, desc: u.desc, cost: p.st[k].cost, block: () => Sim.trainBlock(G, shortest(), 'unit', k), fn: go('unit', k) }); }
    if (t === 'hall' && p.age < 2) add({ label: tr('Advance: {x}', { x: AGES[p.age + 1].name }), desc: p.age ? tr('Roccas, lancers, stonethrowers') : tr('Archers, stables, siege, walls'), wide: 1, cost: AGES[p.age + 1].cost, block: () => Sim.trainBlock(G, b, 'age'), fn: go('age') });
    for (const k in TECHS) { const c = TECHS[k]; if (c.at === t && !p.tech[k] && c.age <= p.age + 1 && (!c.req || p.tech[c.req])) add({ label: c.name, desc: c.desc, wide: 1, cost: c.cost, block: () => Sim.trainBlock(G, b, 'tech', k), fn: go('tech', k) }); }
    if (t === 'market') for (const buy of [0, 1]) for (const r of ['food', 'wood', 'stone']) { const n = Sim.swapRate(p, r, buy); add({ label: buy ? tr('Buy 100 {x}', { x: RES_NAME[r] }) : tr('Sell 100 {x}', { x: RES_NAME[r] }), desc: buy ? tr('Costs {n} gold', { n }) : tr('Brings {n} gold', { n }), wide: 1, fn: () => { if (!this.act({ t: 'swap', r, buy })) { play('no'); this.toast(buy ? tr('Not enough gold') : tr('Not enough {x}', { x: RES_NAME[r].toLowerCase() }), 'bad'); } else play('tap'); this.refresh(true); } }); }
    if (b.gar.length) cmd('out', tr('Send out {n}', { n: b.gar.length }), () => { this.act({ t: 'out', ids: this.mine().map(z => z.id) }); this.refresh(true); });
    if (t === 'hall') cmd('bell', p.bell ? tr('All clear') : tr('Alarm bell'), () => { this.act({ t: 'bell', on: !p.bell }); play('bell'); this.refresh(true); }, p.bell ? 'on' : '');
    if (Object.values(UNITS).some(u => u.at === t)) cmd('rally', tr('Rally point'), () => { this.mode = this.mode === 'rally' ? null : 'rally'; if (this.mode) this.toast(tr('Tap where new units should go')); this.refresh(true); }, this.mode === 'rally' ? 'on' : '');
  }

  // ---------- first-match checklist ----------
  coachInit() { let off = false; try { off = localStorage.getItem('oathkeep.coach') === 'off'; } catch { } this.coachOn = !off && !this.hooks.online() && !this.G.goal && this.G.human === 0 && this.G.tick < 3000; this.coachKey = ''; this.done = [0, 0, 0, 0]; }
  coach() {
    const el = $('#coach'); if (!this.coachOn) { el.hidden = true; return; } const G = this.G, mine = G.units.filter(u => !u.o), d = this.done; if (mine.filter(u => u.order?.k === 'gather').length > 4) d[0] = 1; if (G.blds.some(b => !b.o && b.q.length)) d[1] = 1; if (mine.some(u => u.t === 'sovereign' && u.gar)) d[2] = 1; if (G.blds.filter(b => !b.o && b.t === 'house').length > 2) d[3] = 1;
    const key = d.join(); if (key === this.coachKey) return; this.coachKey = key; const off = () => { this.coachOn = false; el.hidden = true; try { localStorage.setItem('oathkeep.coach', 'off'); } catch { } }; if (d.every(Boolean)) { off(); return this.toast(tr('Well begun. Now find the rival lord'), 'good'); }
    const T = [tr('Hold and drag around settlers, then tap berries or trees'), tr('Tap the Palazzo and train settlers'), tr('Tap the crown, then Shelter your lord'), tr('Select a settler and build a house')]; el.hidden = false; el.innerHTML = `<div><p><b>${tr('First orders, {n} of 4', { n: d.findIndex(z => !z) + 1 })}</b><br>${T[d.findIndex(z => !z)]}</p><button class="x" aria-label="${tr('Hide')}">${I.x}</button></div>`; el.querySelector('.x').onclick = off;
  }
}
