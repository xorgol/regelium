import test from 'node:test';
import assert from 'node:assert/strict';
import { Host, Guest, cleanName, BUILD } from '../src/net.js';
import { checksum, sovereignOf, newGame, step, save, load } from '../src/sim.js';

// in-memory stand-in for the WebRTC link: JSON over an ordered queue with delay
function wire(host, guest, net) {
  const mk = () => ({ send(m) { if (!this.gone) net.push([net.t + 2, this.other, JSON.stringify(m)]); }, close() { if (this.gone) return; this.gone = true; const o = this.other; this.onclose?.(); if (!o.gone) o.close(); } });
  const a = mk(), b = mk(); a.other = b; b.other = a; host.accept(a); a.onclose = () => host.drop(a); guest.attach(b); guest.hello(); return b;
}
const flush = net => { net.t++; const due = net.filter(m => m[0] <= net.t); for (const m of due) { net.splice(net.indexOf(m), 1); if (!m[1].gone) m[1].onmsg(JSON.parse(m[2])); } };
function room(k, opt = {}) {
  const net = Object.assign([], { t: 0, n: 0 }), log = [], hooks = i => ({ lobby: s => log[i].lobby = s, start: () => log[i].start = true, swap: () => log[i].swaps++, before() { }, after() { }, wait: w => log[i].wait = w, end: w => log[i].end = w, error: w => log[i].error = w });
  for (let i = 0; i <= k; i++) log.push({ swaps: 0 }); const host = new Host(hooks(0), { name: 'Host', civ: 'landi' }, { map: 'heath', diff: 'knight', ...opt }), guests = [];
  for (let i = 1; i <= k; i++) { const g = new Guest(hooks(i), { name: 'G' + i }); g.online = () => { }; guests.push(g); wire(host, g, net); }
  const r = { net, log, host, guests, hooks }; r.run = n => { for (let i = 0; i < n; i++) { r.host.pump(.1); for (const g of guests) if (g.phase === 'game' && !g.dead) g.pump(.1); flush(net); } }; for (let i = 0; i < 6; i++) flush(net); return r;
}
const settle = r => { for (let i = 0; i < 12; i++) { flush(r.net); for (const g of r.guests) if (!g.dead && g.phase === 'game') g.pump(.2); } };

test('three players share one match and orders reach everyone', () => {
  const r = room(2); assert.equal(r.log[1].lobby.players.length, 3); assert.equal(new Set(r.log[2].lobby.players.map(p => p.civ)).size, 3); r.host.set('ais', 1); r.host.start(3); r.run(30); assert.ok(r.log[2].start);
  const g = r.guests[1], mine = g.G.units.filter(u => u.o === 2 && u.t === 'settler').map(u => u.id), s = g.G.P[2].start; assert.equal(g.G.human, 2);
  for (let i = 0; i < 40; i++) { g.act({ t: 'move', ids: mine.slice(0, 4), x: s.x + i % 5, y: s.y - 3 }); r.host.act({ t: 'train', ids: r.host.G.blds.filter(b => b.t === 'hall' && !b.o).map(b => b.id), kind: 'unit', key: 'settler' }); r.guests[0].act({ t: 'stop', ids: mine }); r.run(25); }
  settle(r); assert.ok(r.host.G.tick > 900); assert.equal(r.guests[0].G.tick, r.host.G.tick); for (const z of r.guests) assert.equal(checksum(z.G), checksum(r.host.G)); assert.equal(r.host.drift, undefined);
  assert.ok(r.host.G.units.filter(u => !u.o && u.t === 'settler').length > 11);
});
test('a device that drifts is repaired', () => {
  const r = room(1); r.host.start(5); r.run(50); r.guests[0].G.units[0].x += .5; r.guests[0].G.P[0].res.food += 9; r.run(80); settle(r); assert.equal(r.host.drift, 1); assert.equal(checksum(r.guests[0].G), checksum(r.host.G)); assert.ok(r.log[1].swaps >= 1);
});
test('a dropped player pauses the match, can return, or be replaced', () => {
  const r = room(1); r.host.start(5); r.run(60); const g = r.guests[0]; g.lost = () => { }; g.link.close(); const t = r.host.G.tick; r.run(40); assert.equal(r.host.G.tick, t); assert.deepEqual(r.log[0].wait, ['G1']);
  r.host.replaceMissing(); r.run(30); assert.ok(r.host.G.P[1].ai); assert.ok(r.host.G.tick > t); wire(r.host, g, r.net); r.run(40); settle(r); assert.equal(r.host.G.P[1].ai, null); assert.equal(checksum(g.G), checksum(r.host.G));
  g.leave(); r.run(20); assert.ok(r.host.G.P[1].ai);
});
test('full, started and mismatched rooms refuse politely', () => {
  const r = room(3), extra = () => { const g = new Guest({ error: w => g.err = w, lobby() { }, wait() { }, end() { } }, { name: 'X' }); wire(r.host, g, r.net); for (let i = 0; i < 6; i++) flush(r.net); return g; };
  assert.match(extra().err, /full/); r.host.start(1); assert.match(extra().err, /started/); const l = { send: m => l.got = m, close() { } }; r.host.recv(l, { k: 'hello', build: BUILD + 'x', token: 'q' }); assert.match(l.got.why, /version/); assert.equal(cleanName('<img src=x onerror=1>'), 'img srcx onerr');
});
test('the match ends for everyone when one sovereign is left', () => { const r = room(1); r.host.start(5); r.run(20); r.guests[0].act({ t: 'resign' }); r.run(20); settle(r); assert.equal(r.host.G.over.winner, 0); assert.equal(r.guests[0].G.over.winner, 0); assert.ok(sovereignOf(r.guests[0].G, 0)); });
test('a refreshed host or guest returns to the same match', () => {
  const r = room(2); r.host.start(5); r.run(60); const g = r.guests[0]; for (const z of r.guests) z.lost = () => { };
  r.host.live = true; r.host.code = 'ABCDE'; r.host.key = 'K'; const kept = JSON.parse(JSON.stringify(r.host.keep())), was = checksum(r.host.G), tick = r.host.G.tick; for (const z of r.guests) z.link.close();
  const h = Host.back(r.hooks(0), kept); h.reopen(); r.host = h; assert.equal(checksum(h.G), was); assert.equal(h.G.human, 0); r.run(10); assert.equal(h.G.tick, tick); assert.deepEqual(r.log[0].wait, ['G1', 'G2']);
  const a = new Guest(r.hooks(1), { name: 'G1' }, { ...g.keep() }); r.guests[0] = a; wire(h, a, r.net); wire(h, r.guests[1], r.net); r.run(60); settle(r); assert.ok(h.G.tick > tick); assert.equal(a.G.human, 1); for (const z of r.guests) assert.equal(checksum(z.G), checksum(h.G)); assert.deepEqual(r.log[0].wait, []);
  const dup = new Guest(r.hooks(1), { name: 'G1' }, a.keep()); a.leave = () => { a.dead = true; }; wire(h, dup, r.net); r.guests[0] = dup; r.run(30); settle(r); assert.match(r.log[1].end, /another window/); assert.equal(checksum(dup.G), checksum(h.G));
});
test('a watched match can be saved and picked up', () => { const G = newGame({ civ: 'parma', foes: 1, diff: 'knight', map: 'heath', seed: 4, spectate: true }); for (let i = 0; i < 900; i++) step(G); const L = load(save(G)); assert.equal(L.human, -1); assert.equal(checksum(G), checksum(L)); const t = L.tick; for (let i = 0; i < 600; i++) step(L); assert.equal(L.tick, t + 600); assert.ok(L.P.every(p => p.ai || p.calm)); });
const seat = (r, name) => { const i = r.log.push({ swaps: 0 }) - 1, k = r.hooks(i); k.watching = w => r.log[i].who = w; const g = new Guest(k, { name, watch: true }); g.online = () => { }; g.log = r.log[i]; g.wire = wire(r.host, g, r.net); r.guests.push(g); return g; };
test('watchers follow a match from the lobby or midway, and cannot touch it', () => {
  const r = room(1); r.host.h.watching = w => r.log[0].who = w; const a = seat(r, 'Eva'); r.run(0); for (let i = 0; i < 6; i++) flush(r.net); assert.equal(a.log.lobby.you, -1); assert.deepEqual(r.log[1].lobby.watch, ['Eva']); assert.equal(r.log[0].lobby.players.length, 2);
  r.host.start(5); r.run(40); assert.equal(a.G.human, -1); assert.equal(r.host.G.P.filter(p => p.hum).length, 2); assert.deepEqual(r.log[0].who, ['Eva']); const b = seat(r, 'Ugo'); r.run(60); assert.deepEqual(r.log[0].who, ['Eva', 'Ugo']); assert.equal(b.G.human, -1);
  const ids = r.host.G.units.filter(u => !u.o).map(u => u.id), n = r.host.queue.length; assert.equal(b.act({ t: 'stop', ids }), false); b.link.send({ k: 'c', c: { t: 'resign' } }); b.link.send({ k: 'civ', civ: 'rossi' }); r.run(10); assert.equal(r.host.queue.length, n); assert.ok(r.host.G.P.every(p => p.alive));
  r.guests[0].act({ t: 'train', ids: r.host.G.blds.filter(z => z.t === 'hall' && z.o === 1).map(z => z.id), kind: 'unit', key: 'settler' }); r.run(300); settle(r); for (const g of r.guests) assert.equal(checksum(g.G), checksum(r.host.G)); assert.equal(r.host.drift, undefined);
  a.lost = () => { }; a.link.close(); const t = r.host.G.tick; r.run(60); assert.ok(r.host.G.tick >= t + 50, 'nobody waits for a watcher'); assert.deepEqual(r.log[1].wait, []); assert.deepEqual(r.log[0].who, ['Ugo']);
  b.G.P[0].res.food += 50; r.run(60); settle(r); assert.equal(r.host.drift, 1); assert.equal(checksum(b.G), checksum(r.host.G)); const c = new Guest(r.hooks(2), { name: 'Eva' }, a.keep()); wire(r.host, c, r.net); r.guests.push(c); r.run(40); assert.equal(c.G.human, -1); assert.equal(r.host.watchers.length, 2);
  r.guests[0].act({ t: 'resign' }); r.run(20); settle(r); assert.equal(b.G.over.winner, 0);
});
test('watchers never take a place from players, and one friend can watch a host fight the computer', () => {
  const r = room(1), w = ['A', 'B', 'C'].map(n => seat(r, n)); for (let i = 0; i < 6; i++) flush(r.net); assert.equal(r.host.watchers.length, 2); assert.match(w[2].log.error, /no more room/); r.host.start(1); r.run(5); seat(r, 'D'); seat(r, 'E'); seat(r, 'F'); r.run(10); assert.equal(r.host.watchers.length, 4); assert.ok(r.host.people.length - 1 <= 5);
  const s = room(0), f = seat(s, 'Eva'); for (let i = 0; i < 6; i++) flush(s.net); assert.equal(s.host.ready, false); s.host.start(2); assert.equal(s.host.phase, 'lobby'); s.host.set('ais', 2); assert.ok(s.host.ready); s.host.start(2); s.run(80); settle(s); assert.equal(s.host.G.P.length, 3); assert.equal(checksum(f.G), checksum(s.host.G));
});
test('a watcher who falls silent gives up the place and can come back', () => {
  const r = room(1), a = seat(r, 'Eva'); for (let i = 0; i < 6; i++) flush(r.net); r.host.start(5); r.run(60); a.lost = () => { }; const pump = a.pump; a.pump = () => { }; r.run(100); assert.equal(r.host.watchers.length, 1); r.run(80); assert.equal(r.host.watchers.length, 0); assert.ok(r.host.G.tick > 200);
  a.pump = pump; wire(r.host, a, r.net); r.run(200); settle(r); assert.equal(r.host.watchers.length, 1); assert.equal(checksum(a.G), checksum(r.host.G));
});
test('the siege setting reaches everyone in the room and the match', () => {
  const r = room(1); r.host.set('map', 'province'); r.host.set('siege', '1'); for (let i = 0; i < 6; i++) flush(r.net); assert.equal(r.log[1].lobby.siege, '1'); r.host.start(3); r.run(20); assert.equal(r.guests[0].G.opts.siege, '1'); assert.equal(r.host.G.opts.siege, '1');
});
