// Multiplayer. Phones talk directly to each other over WebRTC; a public PeerJS
// broker only introduces them. The host orders everyone's commands into ticks,
// and every device runs the same simulation on them. Checksums catch any drift,
// which a fresh snapshot from the host then repairs.
import { TICK, CIVS, MAPS, DIFFS } from './data.js';
import { newGame, step, save, load, apply, checksum, takeover, setLocal } from './sim.js';

export const BUILD = 'dev'; // replaced with a content hash when packaged
const PREFIX = 'oathkeep-';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', CHUNK = 15000, MAXMSG = 6e6;
const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ABC[b % 32]).join('');
export const cleanName = s => String(s ?? '').replace(/[^\p{L}\p{N} .\-]/gu, '').trim().slice(0, 14);
export const cleanCode = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

// ---------- transport ----------
// PeerJS (MIT, in vendor/) handles introductions and falls back to its relays.
let lib; const peerLib = () => (lib ||= new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'vendor/peerjs.min.js'; e.onload = () => ok(window.peerjs.Peer); e.onerror = () => { lib = null; e.remove(); no(new Error('library missing')); }; document.head.append(e); }));
class Link { // one reliable, ordered channel, with long messages split up
  constructor(conn) {
    this.conn = conn; let buf = ''; conn.on('open', () => this.onopen?.()); conn.on('close', () => this.close()); conn.on('error', () => this.close()); conn.on('iceStateChanged', st => { if (st === 'failed' || st === 'closed') this.close(); });
    conn.on('data', d => { if (typeof d !== 'string') return; buf += d.slice(1); if (buf.length > MAXMSG) return this.close(); if (d[0] === '+') return; const t = buf; buf = ''; let m; try { m = JSON.parse(t); } catch { return; } if (m && typeof m === 'object') this.onmsg?.(m); });
  }
  send(m) { if (this.gone || !this.conn.open) return; const s = JSON.stringify(m); try { for (let i = 0; i < s.length; i += CHUNK) this.conn.send((i + CHUNK < s.length ? '+' : '.') + s.slice(i, i + CHUNK)); } catch { this.close(); } }
  close() { if (this.gone) return; this.gone = true; try { this.conn.close(); } catch { } this.onclose?.(); }
}

// ---------- host ----------
// hooks: lobby(state), start(G), swap(G), before(), after(), wait(list), end(reason), error(text)
export class Host {
  constructor(hooks, me, opt) { this.h = hooks; this.host = true; this.slots = [{ name: me.name, civ: me.civ, me: true, on: true }]; this.opt = { map: opt.map, diff: opt.diff, ais: 0 }; this.queue = []; this.phase = 'lobby'; this.epoch = 0; }
  async online() {
    this.links = new Set(); this.live = false; const fail = () => { if (!this.live && !this.dead) { this.leave(); this.h.error('Cannot reach the matching service. Check your connection.'); } };
    let Peer; try { Peer = await peerLib(); } catch { return fail(); } if (this.dead) return; this.code = rand(5); const p = this.peer = new Peer(PREFIX + this.code);
    p.on('open', () => { this.live = true; this.push(); }); p.on('error', e => { if (e.type === 'unavailable-id' && !this.live) { p.destroy(); this.online(); } else fail(); });
    // stay findable so that a dropped friend can come back
    p.on('disconnected', () => { if (this.live && !this.dead) setTimeout(() => { if (!this.dead && !p.destroyed && p.disconnected) p.reconnect(); }, 2500); });
    p.on('connection', c => { if (this.links.size >= 12) return c.close(); const l = new Link(c); this.links.add(l); l.onclose = () => { this.links.delete(l); this.drop(l); }; this.accept(l); setTimeout(() => { if (!l.slot) l.close(); }, 25000); });
  }
  accept(l) { l.onmsg = m => this.recv(l, m); }
  freeCiv() { return Object.keys(CIVS).find(c => !this.slots.some(s => s.civ === c)); }
  recv(l, m) {
    let s = l.slot;
    if (m.k === 'hello' && !s) {
      const no = why => { l.send({ k: 'no', why }); setTimeout(() => l.close(), 500); }; if (m.build !== BUILD) return no('You are on different versions of the game. Both close it, reopen it while online, and try again.'); const token = String(m.token).slice(0, 40);
      s = this.slots.find(z => !z.me && z.token === token); if (s) { const old = s.link; s.link = null; if (old && old !== l) { old.slot = null; old.close(); } }
      else { if (this.phase !== 'lobby') return no('That match has already started.'); if (this.slots.length >= 4) return no('That room is full.'); s = { token, civ: this.freeCiv() }; this.slots.push(s); }
      s.name = cleanName(m.name) || 'Guest'; s.link = l; s.on = true; l.slot = s; if (this.phase === 'game') { if (s.ai) { s.ai = false; this.queue.push([this.slots.indexOf(s), { t: 'ai', on: false }, 1]); } this.resync(); } else this.push(); return;
    } if (!s) return;
    if (m.k === 'civ' && this.phase === 'lobby') { if (Object.hasOwn(CIVS, m.civ) && !this.slots.some(z => z.civ === m.civ)) s.civ = m.civ; this.push(); }
    else if (m.k === 'c' && this.phase === 'game') { if ((s.n = (s.n || 0) + 1) <= 40) this.queue.push([this.slots.indexOf(s), m.c]); }
    else if (m.k === 'ack' && m.e === this.epoch && Number.isInteger(m.n)) { s.ack = Math.min(m.n, this.G.tick); if (m.h !== undefined && this.sums.has(m.n) && this.sums.get(m.n) !== m.h) { this.drift = (this.drift || 0) + 1; console.warn('drift at tick', m.n); this.resync(); } }
    else if (m.k === 'bye') { l.send({ k: 'ok' }); s.left = true; l.close(); }
  }
  drop(l) {
    const s = l.slot; if (!s || s.link !== l) return; s.link = null; s.on = false;
    if (this.phase === 'lobby') { this.slots.splice(this.slots.indexOf(s), 1); this.push(); } else if (s.left) this.replace(s);
  }
  replace(s) { if (s.ai) return; s.ai = true; this.queue.push([this.slots.indexOf(s), { t: 'ai', on: true }, 1]); }
  replaceMissing() { for (const s of this.slots) if (this.lagging(s)) this.replace(s); }
  setCiv(c) { if (!this.slots.some(z => z.civ === c)) this.slots[0].civ = c; this.push(); }
  set(k, v) { this.opt[k] = v; this.push(); }
  view(you) { const ais = this.opt.ais = Math.max(0, Math.min(this.opt.ais, 4 - this.slots.length)); return { k: 'lobby', you, code: this.code, live: this.live, players: this.slots.map(s => ({ name: s.name, civ: s.civ })), map: this.opt.map, diff: this.opt.diff, ais }; }
  push() { this.slots.forEach((s, i) => s.link?.send(this.view(i))); if (this.phase === 'lobby') this.h.lobby(this.view(0)); }
  start(seed = crypto.getRandomValues(new Int32Array(1))[0]) {
    if (this.slots.length < 2) return; this.G = newGame({ humans: this.slots.map(s => ({ civ: s.civ, nick: s.name })), foes: this.opt.ais, diff: this.opt.diff, map: this.opt.map, seed }); this.phase = 'game'; this.resync(true); this.h.start(this.G);
  }
  resync(first) { // everyone, host included, restarts from one identical snapshot
    const s = save(this.G); this.epoch++; this.G = load(s); setLocal(this.G, 0); this.sums = new Map(); this.slots.forEach((p, i) => { p.ack = this.G.tick; p.link?.send({ k: 'snap', e: this.epoch, you: i, s }); }); if (!first) this.h.swap(this.G);
  }
  lagging(s) { return !s.me && !s.ai && this.G.P[this.slots.indexOf(s)].alive && (!s.on || this.G.tick - s.ack > 30); }
  act(c) { this.queue.push([0, c]); return true; }
  pump(dt) {
    const late = this.slots.filter(s => this.lagging(s)), now = performance.now(); if (!late.length) this.since = 0; else this.since ||= now; const list = late.map(s => s.name), key = list.join(); if (key !== this.wk) { this.wk = key; for (const s of this.slots) s.link?.send({ k: 'wait', who: list }); } this.h.wait(list, now - (this.since || now));
    const system = this.queue.some(q => q[2]); if (late.length && !system) { this.acc = 0; return; } this.acc = Math.min(.6, (this.acc || 0) + dt); let k = 0;
    while ((this.acc >= TICK || system) && k++ < (system ? 1 : 6) && !this.G.over) {
      this.acc = Math.max(0, this.acc - TICK); const c = this.queue.splice(0), n = this.G.tick + 1; for (const s of this.slots) { s.n = 0; s.link?.send({ k: 't', e: this.epoch, n, c }); }
      this.h.before(); run(this.G, c); if (n % 20 === 0) { this.sums.set(n, checksum(this.G)); this.sums.delete(n - 1200); } this.h.after();
    }
  }
  get alpha() { return this.acc / TICK; }
  leave() { this.dead = true; for (const s of this.slots) s.link?.send({ k: 'end' }); setTimeout(() => this.peer?.destroy(), 400); this.phase = 'gone'; }
}
function run(G, cmds) { for (const [pi, c, sys] of cmds) { try { if (sys) takeover(G, pi, !!c.on); else apply(G, pi, c); } catch (e) { console.error('order failed', e); } } step(G); }

// ---------- guest ----------
export class Guest {
  constructor(hooks, me) { this.h = hooks; this.me = me; this.token = rand(16); this.phase = 'joining'; this.buf = []; this.acc = 0; this.tries = 0; }
  async online(code) {
    this.code = code; let Peer; try { Peer = await peerLib(); } catch { return this.lost(); } if (this.dead) return; const p = this.peer = new Peer(); let done = false; const fail = () => { if (done || this.link) return; done = true; clearTimeout(this.to); p.destroy(); if (this.peer === p) this.lost(); };
    p.on('error', fail); this.to = setTimeout(() => { if (this.link && !this.link.up) this.link.close(); else fail(); }, 20000);
    p.on('open', () => { if (this.link || this.dead) return; const l = new Link(p.connect(PREFIX + code, { reliable: true, serialization: 'raw' })); this.attach(l); l.onopen = () => { clearTimeout(this.to); this.hello(); }; p.on('error', () => { if (!l.up) l.close(); }); });
  }
  attach(l) { this.link = l; l.onmsg = m => this.recv(m); l.onclose = () => { if (this.link !== l) return; this.link = null; clearTimeout(this.to); this.peer?.destroy(); this.lost(); }; }
  hello() { this.link.up = true; this.link.send({ k: 'hello', build: BUILD, token: this.token, name: this.me.name }); }
  lost() {
    if (this.dead) return; if (this.phase !== 'game') { this.leave(); return this.h.error(this.phase === 'lobby' ? 'The host closed the room.' : 'Could not connect. Check the code and that the host still has the room open. Some mobile and office networks block direct connections; try the same Wi-Fi.'); }
    if (this.tries++ > 14) return this.over('Lost the connection to the host.'); this.h.wait(['Reconnecting to the host'], 0); clearTimeout(this.rt); this.rt = setTimeout(() => this.online(this.code), 2500);
  }
  over(why) { if (this.dead) return; this.leave(); this.h.end(why, this.G); }
  recv(m) {
    if (this.dead) return;
    if (m.k === 'no') { this.leave(); return this.h.error(String(m.why).slice(0, 200)); }
    if (m.k === 'end') { if (this.phase === 'game') { if (this.G?.over) return this.leave(); return this.over('The host has left the match.'); } this.leave(); return this.h.error('The host closed the room.'); }
    if (m.k === 'lobby' && this.phase !== 'game') { if (!Array.isArray(m.players)) return; this.phase = 'lobby'; this.h.lobby({ ...m, map: Object.hasOwn(MAPS, m.map) ? m.map : 'heath', diff: Object.hasOwn(DIFFS, m.diff) ? m.diff : 'knight', ais: m.ais | 0, code: this.code, live: true, players: m.players.slice(0, 4).filter(p => Object.hasOwn(CIVS, p?.civ)).map(p => ({ name: cleanName(p.name), civ: p.civ })) }); }
    if (m.k === 'snap') {
      let G; try { G = load(String(m.s)); for (const p of G.P) { const c = CIVS[p.civ]; p.nick = cleanName(p.nick); p.name = c.name + (p.nick ? ` (${p.nick})` : ''); p.kills |= 0; p.lost |= 0; } if (!G.P[m.you]) throw new Error('bad seat'); } catch (e) { console.error(e); return this.over('The match data did not arrive correctly.'); }
      setLocal(G, m.you | 0); const first = this.phase !== 'game'; this.phase = 'game'; this.G = G; this.epoch = m.e; this.buf = []; this.tries = 0; this.h.wait([], 0); first ? this.h.start(G) : this.h.swap(G); this.ack();
    }
    if (m.k === 't' && m.e === this.epoch && Array.isArray(m.c)) this.buf.push(m);
    if (m.k === 'wait' && Array.isArray(m.who)) this.h.wait(m.who.slice(0, 4).map(cleanName), 0);
  }
  ack(h) { this.link?.send({ k: 'ack', e: this.epoch, n: this.G.tick, h }); }
  setCiv(civ) { this.link?.send({ k: 'civ', civ }); }
  act(c) { this.link?.send({ k: 'c', c }); return !!this.link; }
  pump(dt) { // play a touch faster when ticks pile up, so delay never builds
    const q = this.buf.length; this.acc = Math.min(TICK * 2, this.acc + dt * (q > 3 ? 1.5 : 1)); let k = 0, max = q > 15 ? 12 : 2;
    while (this.buf.length && (this.acc >= TICK || q > 15) && k++ < max) { const m = this.buf.shift(); this.acc = Math.max(0, this.acc - TICK); if (m.n !== this.G.tick + 1) continue; this.h.before(); run(this.G, m.c); this.h.after(); if (m.n % 20 === 0) this.ack(checksum(this.G)); else if (m.n % 5 === 0) this.ack(); }
  }
  get alpha() { return this.acc / TICK; }
  leave() { if (this.dead) return; this.dead = true; clearTimeout(this.rt); clearTimeout(this.to); this.link?.send({ k: 'bye' }); const l = this.link, p = this.peer; setTimeout(() => { l?.close(); p?.destroy(); }, 400); }
}
