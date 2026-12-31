// Plays short matches through a running relay: node relay/check.mjs [ws://localhost:8787]
globalThis.REGELIUM_RELAY = process.argv[2] || 'ws://localhost:8787';
const { Host, Guest } = await import('../src/net.js'), { checksum } = await import('../src/sim.js');
const W = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms = 9000) => { for (let t = 0; t < ms; t += 50) { if (f()) return true; await W(50); } return false; };
let bad = 0; const ok = (name, v) => { console.log(v ? 'ok  ' : 'FAIL', name); if (!v) bad++; };
const hooks = l => ({ lobby: s => l.lobby = s, start: () => l.start = 1, swap: () => l.swaps = (l.swaps || 0) + 1, before() { }, after() { }, wait: w => l.wait = w.join(), end: w => l.end = w, error: w => l.error = w });
const all = [], timer = setInterval(() => { for (const p of all) if (p.phase === 'game' && !p.dead && !p.asleep) p.pump(.05); }, 50);
const host = async () => { const l = {}, h = new Host(hooks(l), { name: 'Anna', civ: 'parma' }, { map: 'heath', diff: 'knight' }); h.l = l; h.online(); all.push(h); await until(() => h.live); return h; };
const guest = (code, name) => { const l = {}, g = new Guest(hooks(l), { name }); g.l = l; g.online(code); all.push(g); return g; };
const same = async (h, gs) => { const t = h.G.tick; await until(() => h.G.tick > t + 45); h.asleep = true; const r = await until(() => gs.every(g => g.G.tick === h.G.tick)); const v = r && gs.every(g => checksum(g.G) === checksum(h.G)) && !h.drift; h.asleep = false; return v; };
await Promise.all([
  (async () => { const g = guest('ZZZZZ', 'X'); await until(() => g.l.error); ok('a wrong code says so: ' + g.l.error, /no open room/.test(g.l.error)); })(),
  (async () => {
    const h = await host(); ok('room opens', h.live); const other = {}, t = new Host(hooks(other), { name: 'Z', civ: 'rossi' }, {}); t.links = new Map(); t.code = h.code; t.key = 'A'.repeat(24); t.live = false; t.dial(); await until(() => t.live); ok('a taken code is swapped for a new one', t.live && t.code !== h.code); t.leave();
    const gs = ['Marco', 'Lia', 'Ugo'].map(n => guest(h.code, n)); ok('three friends join', await until(() => h.slots.length === 4 && gs.every(g => g.l.lobby?.players.length === 4)));
    const five = guest(h.code, 'Five'); await until(() => five.l.error); ok('a fifth is told it is full', /full/.test(five.l.error));
    h.start(4); ok('match starts for all', await until(() => gs.every(g => g.l.start))); ok('four devices stay identical', await same(h, gs));
    h.asleep = true; h.sock.ws.close(); h.sock.dead = true; clearInterval(h.sock.beat); ok('guests see the host is away', await until(() => gs.every(g => g.l.wait === 'Anna'), 5000)); await W(1500); h.asleep = false; h.dial(); ok('the host comes back and play resumes', await until(() => gs.every(g => g.l.wait === '')) && await same(h, gs));
    h.asleep = true; ok('a silent host is noticed too', await until(() => gs.every(g => g.l.wait === 'Anna'), 6000)); h.asleep = false; ok('and play resumes', await until(() => gs.every(g => g.l.wait === '')));
    gs[1].sock.ws.close(); ok('a dropped guest is noticed', await until(() => h.l.wait === 'Lia')); ok('and gets back in', await until(() => h.l.wait === '' && gs[1].link) && await same(h, gs));
    gs[2].leave(); ok('the computer replaces a leaver', await until(() => h.G.P.find(p => p.nick === 'Ugo').ai && h.G.P.filter(p => p.ai).length === 1)); h.leave(); ok('everyone hears the host leave', await until(() => gs[0].l.end && gs[1].l.end)); await W(300); const late = guest(h.code, 'Late'); ok('the room is then gone', await until(() => /no open room/.test(late.l.error)));
  })(),
  (async () => { // the host switches apps in the lobby to send the code
    const h = await host(); h.sock.ws.close(); await W(300); const g = guest(h.code, 'Pia'); ok('a friend can join while the host is away', await until(() => g.l.lobby?.players.length === 2)); h.leave(); await until(() => g.l.error); ok('closing the lobby is announced', /closed/.test(g.l.error));
  })(),
]);
clearInterval(timer); console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
