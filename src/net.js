// Multiplayer. Everything passes through the small relay in relay/, so players
// only need ordinary web access. The host orders everyone's commands into ticks,
// and every device runs the same simulation on them. Checksums catch any drift,
// which a fresh snapshot from the host then repairs. Watchers receive the same
// ticks as players, but hold no seat: they send no orders and never hold up a match.
import { TICK, CIVS, MAPS, DIFFS } from './data.js';
import { newGame, step, save, load, apply, checksum, takeover, setLocal, nameOf } from './sim.js';

export const BUILD = 'dev'; // replaced with a content hash when packaged
const LOCAL = ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname);
const RELAY = globalThis.REGELIUM_RELAY || (LOCAL ? 'ws://localhost:8787' : 'wss://regelium-relay.xorgol.workers.dev');
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', CHUNK = 60000, MAXMSG = 6e6, LINKS = 5; // the relay takes six guests; one place stays free so a player can always come back
const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ABC[b % 32]).join('');
export const cleanName = s => String(s ?? '').replace(/[^\p{L}\p{N} .\-]/gu, '').trim().slice(0, 14);
export const cleanCode = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

// ---------- transport ----------
class Sock { // a socket that notices when it has silently died, as happens when a phone sleeps
  constructor(path, on) {
    this.on = on; this.last = performance.now(); const w = this.ws = new WebSocket(RELAY + path); w.onmessage = e => { this.last = performance.now(); this.asked = 0; if (e.data !== 'pong' && !this.dead) on.data(String(e.data)); }; w.onerror = () => { }; w.onclose = e => this.down(e.code);
    this.beat = setInterval(() => this.check(), 3000); this.wake = () => { if (!document.hidden) this.check(true); }; globalThis.document?.addEventListener('visibilitychange', this.wake);
  }
  check(now) { const t = performance.now(); if (this.asked && t - this.asked > 5000) return this.down(0); if (!this.asked && (now || t - this.last > 8000)) { this.asked = t; this.send('ping'); } }
  send(s) { if (this.ws.readyState === 1) this.ws.send(s); }
  down(code) { if (this.dead) return; this.close(); this.on.down(code); }
  close() { this.dead = true; clearInterval(this.beat); globalThis.document?.removeEventListener('visibilitychange', this.wake); try { this.ws.close(); } catch { } }
}
const frames = m => { const s = JSON.stringify(m).replace(/[\ud800-\udfff]/g, c => '\\u' + c.charCodeAt(0).toString(16)), out = []; for (let i = 0; i < s.length; i += CHUNK) out.push((i + CHUNK < s.length ? '+' : '.') + s.slice(i, i + CHUNK)); return out; };
class Link { // messages to and from one player, with long ones split up
  constructor(put, shut) { this.put = put; this.shut = shut; this.buf = ''; }
  take(d) { this.buf += d.slice(1); if (this.buf.length > MAXMSG) return this.close(); if (d[0] === '+') return; const t = this.buf; this.buf = ''; let m; try { m = JSON.parse(t); } catch { return; } if (m && typeof m === 'object') this.onmsg?.(m); }
  send(m) { if (!this.gone) for (const f of frames(m)) this.put(f); }
  close(quiet) { if (this.gone) return; this.gone = true; if (!quiet) this.shut?.(); this.onclose?.(); }
}

// ---------- host ----------
// hooks: lobby(state), start(G), swap(G), before(), after(), wait(list), end(reason), error(text)
export class Host {
  constructor(hooks, me, opt) { this.h = hooks; this.host = true; this.slots = [{ name: me.name, civ: me.civ, me: true, on: true }]; this.opt = { map: opt.map, diff: opt.diff, siege: opt.siege || '', ais: 0 }; this.queue = []; this.watchers = []; this.phase = 'lobby'; this.epoch = 0; }
  get people() { return [...this.slots, ...this.watchers]; }
  room() { return this.watchers.length < (this.phase === 'lobby' ? 2 : LINKS + 1 - this.slots.length); }
  // what a refreshed page needs to go on hosting the same room
  keep() { return this.live && !this.dead ? { code: this.code, key: this.key, opt: this.opt, epoch: this.epoch, slots: this.slots.map(({ name, civ, token, ai, left }) => ({ name, civ, token, ai, left })), s: this.phase === 'game' ? save(this.G) : '' } : null; }
  static back(hooks, m) { const h = new Host(hooks, m.slots[0], m.opt); h.opt.ais = m.opt.ais; h.code = m.code; h.key = m.key; h.again = m; return h; }
  reopen() { // in the lobby guests say hello afresh; in a match they are known by their tokens
    const m = this.again; if (m.s) { this.slots = m.slots.map((s, i) => ({ ...s, me: !i, on: !i })); this.G = load(m.s); setLocal(this.G, 0); this.epoch = m.epoch + 100; this.sums = new Map(); this.phase = 'game'; for (const s of this.slots) s.ack = this.G.tick; this.h.start(this.G); } else this.h.lobby(this.view(0));
  }
  online() { this.links = new Map(); this.live = false; this.code ||= rand(5); this.key ||= rand(24); this.dial(); this.to = setTimeout(() => this.fail(), 12000); }
  fail() { if (!this.live && !this.dead) this.quit('Cannot reach the matching service. Check your connection.'); }
  quit(why) { const G = this.phase === 'game' && this.G; this.leave(); if (G) this.h.end(why, G); else this.h.error(why); }
  dial() { // the relay keeps the room open while the host is away, so just call again
    if (this.dead) return; this.sock = new Sock(`/room/${this.code}?as=host&key=${this.key}`, { data: d => this.frame(d), down: code => { if (this.dead) return; if (code === 4000) { this.sock = null; return this.quit('This match was opened in another window.'); } if (code === 4001 && !this.live) { if (this.again) return this.quit('There is no open room with that code.'); this.code = rand(5); return this.dial(); } this.re = setTimeout(() => this.dial(), 1500); } });
  }
  frame(d) {
    const c = d[0]; if (c === '+') return this.join(d.slice(1)); if (c === '-') return this.links.get(d.slice(1))?.close(true);
    if (c === '=') { const back = this.live, here = d.slice(1).split(',').filter(Boolean); this.live = true; clearTimeout(this.to); for (const [id, l] of [...this.links]) if (!here.includes(id)) l.close(true); for (const id of here) this.join(id); if (back && this.phase === 'game') this.resync(); return this.push(); }
    const i = d.indexOf(':'); this.links.get(d.slice(0, i))?.take(d.slice(i + 1));
  }
  join(id) { if (this.links.has(id)) return; const l = new Link(f => this.sock.send(id + ':' + f), () => this.sock.send('x:' + id)); this.links.set(id, l); l.onclose = () => { this.links.delete(id); this.drop(l); }; this.accept(l); setTimeout(() => { if (!l.slot) l.close(); }, 25000); }
  cast(m) { if (this.sock) for (const f of frames(m)) this.sock.send('*:' + f); else for (const s of this.people) s.link?.send(m); }
  accept(l) { l.onmsg = m => this.recv(l, m); }
  freeCiv() { return Object.keys(CIVS).find(c => !this.slots.some(s => s.civ === c)); }
  recv(l, m) {
    let s = l.slot;
    if (m.k === 'hello' && !s) {
      const no = why => { l.send({ k: 'no', why }); setTimeout(() => l.close(), 500); }; if (m.build !== BUILD) return no('You are on different versions of the game. Both close it, reopen it while online, and try again.'); const token = String(m.token).slice(0, 40);
      s = this.people.find(z => !z.me && z.token === token); if (s) { const old = s.link; s.link = null; if (old && old !== l) { old.slot = null; old.send({ k: 'no', why: 'This match was opened in another window.' }); setTimeout(() => old.close(), 500); } }
      else if (m.watch) { if (!this.room()) return no('There is no more room to watch.'); s = { token, watch: true }; this.watchers.push(s); }
      else { if (this.phase !== 'lobby') return no('That match has already started.'); if (this.slots.length >= 4) return no('That room is full.'); s = { token, civ: this.freeCiv() }; this.slots.push(s); }
      s.name = cleanName(m.name) || 'Guest'; s.link = l; s.on = true; l.slot = s; if (this.phase === 'game') { if (s.ai) { s.ai = false; this.queue.push([this.slots.indexOf(s), { t: 'ai', on: false }, 1]); } this.resync(); this.told(); } else this.push(); return;
    } if (!s) return;
    if (s.watch) { // a watcher only reports drift, and at most one repair in ten seconds
      if (m.k === 'bye') return l.close(); if (m.k === 'ack') s.ack = this.G?.tick; if (m.k === 'ack' && this.phase === 'game' && m.e === this.epoch && m.h !== undefined && this.sums.has(m.n) && this.sums.get(m.n) !== m.h && !(this.G.tick - s.fix < 100)) { s.fix = this.G.tick; this.drift = (this.drift || 0) + 1; this.resync(); } return;
    }
    if (m.k === 'civ' && this.phase === 'lobby') { if (Object.hasOwn(CIVS, m.civ) && !this.slots.some(z => z.civ === m.civ)) s.civ = m.civ; this.push(); }
    else if (m.k === 'c' && this.phase === 'game') { if ((s.n = (s.n || 0) + 1) <= 40) this.queue.push([this.slots.indexOf(s), m.c]); }
    else if (m.k === 'ack' && m.e === this.epoch && Number.isInteger(m.n)) { s.ack = Math.min(m.n, this.G.tick); if (m.h !== undefined && this.sums.has(m.n) && this.sums.get(m.n) !== m.h) { this.drift = (this.drift || 0) + 1; console.warn('drift at tick', m.n); this.resync(); } }
    else if (m.k === 'bye') { l.send({ k: 'ok' }); s.left = true; l.close(); }
  }
  drop(l) {
    const s = l.slot; if (!s || s.link !== l) return; s.link = null; s.on = false;
    if (s.watch) { this.watchers.splice(this.watchers.indexOf(s), 1); return this.phase === 'lobby' ? this.push() : this.told(); }
    if (this.phase === 'lobby') { this.slots.splice(this.slots.indexOf(s), 1); this.push(); } else if (s.left) this.replace(s);
  }
  replace(s) { if (s.ai) return; s.ai = true; this.queue.push([this.slots.indexOf(s), { t: 'ai', on: true }, 1]); }
  replaceMissing() { for (const s of this.slots) if (this.lagging(s)) this.replace(s); }
  setCiv(c) { if (!this.slots.some(z => z.civ === c)) this.slots[0].civ = c; this.push(); }
  set(k, v) { this.opt[k] = v; this.push(); }
  told() { const who = this.watchers.map(w => w.name); if (this.phase !== 'game') return; for (const s of this.people) s.link?.send({ k: 'watchers', who }); this.h.watching?.(who); }
  get ready() { return this.slots.length > 1 || (this.watchers.length > 0 && this.opt.ais > 0); }
  view(you) { const ais = this.opt.ais = Math.max(0, Math.min(this.opt.ais, 4 - this.slots.length)); return { k: 'lobby', you, code: this.code, live: this.live, players: this.slots.map(s => ({ name: s.name, civ: s.civ })), map: this.opt.map, diff: this.opt.diff, siege: this.opt.siege, ais, watch: this.watchers.map(w => w.name), ready: this.ready }; }
  push() { this.slots.forEach((s, i) => s.link?.send(this.view(i))); for (const w of this.watchers) w.link?.send(this.view(-1)); if (this.phase === 'lobby') this.h.lobby(this.view(0)); }
  start(seed = crypto.getRandomValues(new Int32Array(1))[0]) {
    this.view(0); if (!this.ready) return; this.G = newGame({ humans: this.slots.map(s => ({ civ: s.civ, nick: s.name })), foes: this.opt.ais, diff: this.opt.diff, map: this.opt.map, siege: this.opt.siege, seed }); this.phase = 'game'; this.resync(true); this.h.start(this.G); if (this.watchers.length) this.told();
  }
  resync(first) { // everyone, host included, restarts from one identical snapshot
    const s = save(this.G); this.epoch++; this.G = load(s); setLocal(this.G, 0); this.sums = new Map(); this.slots.forEach((p, i) => { p.ack = this.G.tick; p.link?.send({ k: 'snap', e: this.epoch, you: i, s }); }); for (const w of this.watchers) w.ack = this.G.tick, w.link?.send({ k: 'snap', e: this.epoch, you: -1, s }); if (!first) this.h.swap(this.G);
  }
  lagging(s) { return !s.me && !s.ai && this.G.P[this.slots.indexOf(s)].alive && (!s.on || this.G.tick - s.ack > 30); }
  act(c) { this.queue.push([0, c]); return true; }
  pump(dt) {
    for (const w of [...this.watchers]) if (this.G.tick - w.ack > 150) w.link?.close(); // a sleeping phone gives up its place, and calls back when it wakes
    const late = this.slots.filter(s => this.lagging(s)), now = performance.now(); if (!late.length) this.since = 0; else this.since ||= now; const list = late.map(s => s.name), key = list.join(); if (key !== this.wk) { this.wk = key; for (const s of this.people) s.link?.send({ k: 'wait', who: list }); } this.h.wait(list, now - (this.since || now));
    const system = this.queue.some(q => q[2]); if (late.length && !system) { this.acc = 0; return; } this.acc = Math.min(.6, (this.acc || 0) + dt); let k = 0;
    while ((this.acc >= TICK || system) && k++ < (system ? 1 : 6) && !this.G.over) {
      this.acc = Math.max(0, this.acc - TICK); const c = this.queue.splice(0), n = this.G.tick + 1; for (const s of this.slots) s.n = 0; this.cast({ k: 't', e: this.epoch, n, c });
      this.h.before(); run(this.G, c); if (n % 20 === 0) { this.sums.set(n, checksum(this.G)); this.sums.delete(n - 1200); } this.h.after();
    }
  }
  get alpha() { return this.acc / TICK; }
  leave() { this.dead = true; clearTimeout(this.to); clearTimeout(this.re); this.cast({ k: 'end' }); const k = this.sock; k?.send('end'); setTimeout(() => k?.close(), 400); this.phase = 'gone'; }
}
function run(G, cmds) { for (const [pi, c, sys] of cmds) { try { if (sys) takeover(G, pi, !!c.on); else apply(G, pi, c); } catch (e) { console.error('order failed', e); } } step(G); }

// ---------- guest ----------
const names = l => (Array.isArray(l) ? l.slice(0, LINKS).map(cleanName) : []);
export class Guest {
  constructor(hooks, me, again) { this.h = hooks; this.me = me; this.again = again; this.watch = !!(again || me).watch; this.token = again?.token || rand(16); this.phase = 'joining'; this.buf = []; this.acc = 0; this.tries = 0; }
  keep() { return this.phase !== 'joining' && !this.dead ? { code: this.code, token: this.token, name: this.me.name, watch: this.watch } : null; }
  online(code) {
    if (this.dead) return; this.code = code; const k = this.sock = new Sock(`/room/${code}?as=guest`, { data: d => this.frame(d), down: c => { if (this.sock !== k) return; clearTimeout(this.to); this.why = c; if (this.link) this.link.close(true); else this.lost(); } });
    clearTimeout(this.to); this.to = setTimeout(() => { if (!this.link) k.down(0); }, 20000);
  }
  frame(d) {
    if (d === 'h1') { if (!this.link) { const k = this.sock; this.attach(new Link(f => k.send(f))); } return this.hello(); } if (d === 'h0') return this.G && this.away(); if (d[0] === ':') this.link?.take(d.slice(1));
  }
  away() { if (!this.G.over) { this.stalled = true; this.h.wait([this.G.P[0].nick || 'Player'], 0); } }
  attach(l) { this.link = l; l.onmsg = m => this.recv(m); l.onclose = () => { if (this.link !== l) return; this.link = null; clearTimeout(this.to); this.sock?.close(); this.lost(); }; }
  hello() { this.link.up = true; this.link.send({ k: 'hello', build: BUILD, token: this.token, name: this.me.name, watch: this.watch }); }
  lost() {
    if (this.dead) return; const why = this.why; this.why = 0;
    if (why === 4010) return this.recv({ k: 'end' }); if (why === 4004 || why === 4003) { if (this.phase === 'game') return this.over('The host has left the match.'); this.leave(); return this.h.error(why === 4003 ? 'That room is full.' : 'There is no open room with that code.'); }
    if (this.phase === 'joining' && !this.again) { this.leave(); return this.h.error('Could not connect. Check your internet connection and try again.'); }
    if (this.tries++ > 14) { if (this.phase === 'game') return this.over('Lost the connection to the host.'); this.leave(); return this.h.error('Lost the connection to the host.'); } this.h.wait(['Reconnecting to the host'], 0); clearTimeout(this.rt); this.rt = setTimeout(() => this.online(this.code), 2500);
  }
  over(why) { if (this.dead) return; this.leave(); this.h.end(why, this.G); }
  recv(m) {
    if (this.dead) return;
    if (m.k === 'no') { if (this.phase === 'game') return this.over(String(m.why).slice(0, 200)); this.leave(); return this.h.error(String(m.why).slice(0, 200)); }
    if (m.k === 'end') { if (this.phase === 'game') { if (this.G?.over) return this.leave(); return this.over('The host has left the match.'); } this.leave(); return this.h.error('The host closed the room.'); }
    if (m.k === 'lobby' && this.phase !== 'game') { if (!Array.isArray(m.players)) return; this.phase = 'lobby'; this.tries = 0; this.h.lobby({ ...m, map: Object.hasOwn(MAPS, m.map) ? m.map : 'heath', diff: Object.hasOwn(DIFFS, m.diff) ? m.diff : 'knight', ais: m.ais | 0, siege: m.siege ? '1' : '', watch: names(m.watch), code: this.code, live: true, players: m.players.slice(0, 4).filter(p => Object.hasOwn(CIVS, p?.civ)).map(p => ({ name: cleanName(p.name), civ: p.civ })) }); }
    if (m.k === 'snap') {
      let G; try { G = load(String(m.s)); for (const p of G.P) { const c = CIVS[p.civ]; p.nick = cleanName(p.nick); if (!c) throw new Error('bad power'); nameOf(G, p); p.kills |= 0; p.lost |= 0; } if (this.watch ? m.you !== -1 : !G.P[m.you] || G.P[m.you].calm) throw new Error('bad seat'); } catch (e) { console.error(e); return this.over('The match data did not arrive correctly.'); }
      setLocal(G, m.you | 0); const first = this.phase !== 'game'; this.phase = 'game'; this.G = G; this.epoch = m.e; this.buf = []; this.tries = 0; this.heard = performance.now(); this.stalled = this.held = false; this.h.wait([], 0); first ? this.h.start(G) : this.h.swap(G); this.ack();
    }
    if (m.k === 't' && m.e === this.epoch && Array.isArray(m.c)) { this.buf.push(m); this.heard = performance.now(); if (this.stalled) { this.stalled = false; this.h.wait([], 0); } }
    if (m.k === 'watchers' && this.phase === 'game') this.h.watching?.(names(m.who));
    if (m.k === 'wait' && Array.isArray(m.who)) { this.held = m.who.length > 0; this.stalled = false; this.heard = performance.now(); this.h.wait(m.who.slice(0, 4).map(cleanName), 0); }
  }
  ack(h) { this.link?.send({ k: 'ack', e: this.epoch, n: this.G.tick, h }); }
  setCiv(civ) { this.link?.send({ k: 'civ', civ }); }
  act(c) { if (this.watch) return false; this.link?.send({ k: 'c', c }); return !!this.link; }
  pump(dt) { // play a touch faster when ticks pile up, so delay never builds
    if (this.link && !this.held && !this.stalled && performance.now() - this.heard > 3000) this.away(); // the host's phone is asleep or offline
    const q = this.buf.length; this.acc = Math.min(TICK * 2, this.acc + dt * (q > 3 ? 1.5 : 1)); let k = 0, max = q > 15 ? 12 : 2;
    while (this.buf.length && (this.acc >= TICK || q > 15) && k++ < max) { const m = this.buf.shift(); this.acc = Math.max(0, this.acc - TICK); if (m.n !== this.G.tick + 1) continue; this.h.before(); run(this.G, m.c); this.h.after(); if (m.n % 20 === 0) this.ack(checksum(this.G)); else if (m.n % 5 === 0) this.ack(); }
  }
  get alpha() { return this.acc / TICK; }
  leave() { if (this.dead) return; this.dead = true; clearTimeout(this.rt); clearTimeout(this.to); this.link?.send({ k: 'bye' }); const k = this.sock; setTimeout(() => k?.close(), 400); }
}
