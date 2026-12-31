import { CIVS, DIFFS, MAPS, SCENS, AGES, UNITS, BLDS, TECHS, DECREES, TICK, SAYS } from './data.js';
import * as Sim from './sim.js';
import { View } from './render.js';
import { UI } from './ui.js';
import * as Snd from './audio.js';
import { Host, Guest, cleanName, cleanCode } from './net.js';
import { tr, setLang, guessLang, lang, LANGS } from './i18n.js';
import { arms, iconURL, bldSprite, unitSprite, treeSprite } from './art.js';
const $ = s => document.querySelector(s), KEY = 'oathkeep.save', WATCH = 'oathkeep.watch', EYES = 'oathkeep.eyes', ROOM = 'oathkeep.room', TAB = 'oathkeep.tab', scr = $('#screen');
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch { } } };
const tab = { get() { try { return JSON.parse(sessionStorage.getItem(TAB)); } catch { return null; } }, set(m) { try { sessionStorage.setItem(TAB, JSON.stringify(m)); } catch { } }, del() { try { sessionStorage.removeItem(TAB); } catch { } } };
let bye = false, was = null, G = null, running = false, speed = 1, acc = 0, last = 0, lastUI = 0, lastFog = 0, installEvt = null, lock = null, ended = false, net = null, room = null, invite = cleanCode(new URLSearchParams(location.search).get('join')), nick = '';
let opt = { civ: 'landi', foes: 1, diff: 'squire', map: 'greenwood', scen: '', siege: '' }; try { opt = { ...opt, ...JSON.parse(store.get('oathkeep.opt') || '{}') }; const s = JSON.parse(store.get('oathkeep.snd') || '{}'); Object.assign(Snd.prefs, s); if (!CIVS[opt.civ]) opt.civ = 'parma'; if (!Object.keys(MAPS).includes(opt.map)) opt.map = 'greenwood'; if (!SCENS[opt.scen]) opt.scen = ''; speed = +store.get('oathkeep.speed') || 1; nick = cleanName(store.get('oathkeep.nick')); } catch { }

setLang(store.get('oathkeep.lang') || guessLang(navigator.languages));
const view = new View($('#map'), $('#mini'));
const layout = () => { const p = $('#panel'), b = $('#bar'), el = !b.hidden ? b : !p.hidden ? p : null, side = matchMedia('(orientation:landscape) and (max-height:560px)').matches && el === p; view.pad = el ? (side ? { x: p.offsetWidth, y: -40 } : { x: 0, y: el.offsetHeight - 40 }) : { x: 0, y: -40 }; };
const ui = new UI(view, { pause, layout, online: () => !!net, act: c => (net ? net.act(c) : Sim.apply(G, G.human, c)) });
const onResize = () => { view.resize(); layout(); if (!G) hero(); }; addEventListener('resize', onResize); new ResizeObserver(onResize).observe($('#map'));

// This tab remembers what it is showing, so a refresh returns to it. The match
// itself, or the seat in a shared one, is in local storage and outlives the tab.
function save() {
  if (G?.over || (!G && !room)) return; if (G?.human < 0 && view.eyes) store.set(EYES, JSON.stringify(view.eyes.keep())); const at = net?.keep(); if (net && !at) return; if (!net) store.set(G.human < 0 ? WATCH : KEY, Sim.save(G)); else store.set(ROOM, JSON.stringify({ k: net.host ? 'host' : 'guest', t: Date.now(), game: !!G, at }));
  tab.set({ k: !net ? (G.human < 0 ? 'watch' : 'solo') : net.host ? 'host' : 'guest', at, paused: !!G && !running, ...(G && { cam: { x: view.cam.x, y: view.cam.y, z: view.cam.z }, film: ui.film, speed: ui.speed, eye: ui.eye, lens: ui.lens }) });
}
function notes() { try { return JSON.parse(store.get(EYES)); } catch { return null; } } // what each power had seen, for a spectator who comes back
function lastRoom() { try { const m = JSON.parse(store.get(ROOM)); return m?.at?.code && m.game && Date.now() - m.t < 6e5 ? m : null; } catch { return null; } } // the relay holds a room for ten minutes
function look(m) { if (!m?.cam) return; Object.assign(view.cam, m.cam); ui.glide = null; if (G.human < 0) { ui.film = m.film; ui.speed = m.speed || 1; ui.eye = G.P[m.eye] && !G.P[m.eye].calm ? m.eye : 0; ui.lens = !!m.lens; ui.aim(); view.fogStep(true); ui.refresh(true); } }
function reopen(m) {
  try {
    if (m.k === 'solo' || m.k === 'watch') { const s = store.get(m.k === 'solo' ? KEY : WATCH); if (!s) return false; begin(Sim.load(s)); look(m); if (m.paused) { running = false; pauseMenu(); } return true; }
    was = m; $('#hud').hidden = true; if (m.k === 'host') { net = Host.back(netHooks, m.at); net.online(); net.reopen(); } else { card(`<h2>${tr('Joining…')}</h2><p>${tr('Returning to your match.')}</p><button class="big alt" data-a="home">${tr('Cancel')}</button>`); net = new Guest(netHooks, { name: m.at.name }, m.at); net.online(m.at.code); } return true;
  } catch (err) { console.error(err); net?.leave(); net = null; if (m.k === 'solo') store.del(KEY); if (m.k === 'watch') store.del(WATCH); return false; }
}
async function awake(on) { try { if (on) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { } }
function begin(g) { G = g; ended = false; scr.innerHTML = ''; $('#hud').hidden = false; view.resize(); view.attach(G, G.human < 0 ? notes() : null); ui.attach(G); const s = G.P[Math.max(0, G.human)].start; fallen = false; view.cam.z = innerWidth < 700 ? .8 : 1; layout(); view.look(s.x, s.y); running = true; acc = 0; last = performance.now(); awake(true); save(); }
let fallen = false, fallAt = null;
function start() { store.set('oathkeep.opt', JSON.stringify(opt)); store.del(KEY); begin(Sim.newGame({ ...opt, seed: (Math.random() * 2 ** 31) | 0 })); const s = SCENS[opt.scen]; if (s) { running = false; return card(`<p class="note">${s.year}</p><h2>${s.name}</h2><p>${s.brief}</p><p><b>${s.goal}</b></p><button class="big" data-a="resume">${tr('To arms')}</button>`); } ui.toast(tr('{r} rules {n}. Protect your lord.', { r: G.P[0].ruler, n: G.P[0].name }), 'good'); }
function watch() { store.set('oathkeep.opt', JSON.stringify(opt)); begin(Sim.newGame({ ...opt, spectate: true, seed: (Math.random() * 2 ** 31) | 0 })); view.cam.z = innerWidth < 700 ? .62 : .85; view.look(G.P[0].start.x, G.P[0].start.y); ui.toast(tr('The camera follows the fighting until you move it. Tap a shield to visit a power.')); }
function resumeGame() { scr.innerHTML = ''; running = true; last = performance.now(); awake(true); Snd.resume(); }
function pause() { if (!G || G.over) return; if (net) return netMenu(); running = false; save(); awake(false); pauseMenu(); }

function events() {
  for (const e of G.ev) {
    view.event(e); const near = e.x === undefined || (() => { const [x, y] = view.toScreen(e.x, e.y); return x > -80 && y > -80 && x < view.w + 80 && y < view.h + 80 && view.sees(e); })(), me = e.o === G.human;
    if (G.human < 0) { if (e.e === 'alert') ui.action(e.x, e.y, false, e.o); else if (e.e === 'news' && e.k === 'join') ui.action(G.P[e.o].start.x, G.P[e.o].start.y); else if (e.e === 'fall') ui.action(...(fallAt || [G.P[e.o].start.x, G.P[e.o].start.y]), true); if (e.e === 'die' && e.t === 'sovereign') fallAt = [e.x, e.y]; }
    if (e.e === 'alert') { if (me) { Snd.play('alert'); view.pings.push({ x: e.x, y: e.y, t: performance.now() }); ui.toast(e.t === 'sovereign' ? tr('Your lord is under attack!') : e.t === 'settler' ? tr('Your settlers are under attack') : BLDS[e.t] ? tr('Your {x} is under attack', { x: BLDS[e.t].name.toLowerCase() }) : tr('Your troops are under attack'), 'bad', [e.x, e.y]); } }
    else if (e.e === 'age') { ui.toast(me ? tr('You have reached the {a}', { a: AGES[e.age].name }) : tr('{n} has reached the {a}', { n: G.P[e.o].name, a: AGES[e.age].name }), me ? 'good' : ''); if (me) Snd.play('age'); }
    else if (e.e === 'tech') { if (me) { ui.toast(tr('{x} researched', { x: TECHS[e.k].name }), 'good'); Snd.play('tech'); } }
    else if (e.e === 'built') { if (me) { Snd.play('built'); if (e.t !== 'wall') ui.toast(tr('{x} finished', { x: BLDS[e.t].name }), '', [e.x, e.y]); } }
    else if (e.e === 'trained') { if (me) Snd.play('trained'); }
    else if (e.e === 'march') { if (e.to === G.human) { Snd.play('march'); ui.toast(tr('{n} is marching on you', { n: G.P[e.o].name }), 'bad'); } else if (G.human < 0 && (!ui.lens || e.o === ui.eye || e.to === ui.eye)) { Snd.play('march'); ui.toast(tr('{n} marches on {m}', { n: G.P[e.o].name, m: G.P[e.to].name }), '', G.units.filter(u => u.o === e.o && u.t !== 'settler' && !u.gar).map(u => [u.x, u.y])[0]); } }
    else if (e.e === 'fall') { if (me && net && !G.over) { fallen = true; setTimeout(fallenCard, 2200); } Snd.play('fall'); ui.toast(tr('{r} has fallen. {n} is no more.', { r: G.P[e.o].ruler, n: G.P[e.o].name }), me ? 'bad' : 'good'); }
    else if (e.e === 'news' && e.k === 'mad') { if (e.by === G.human) { ui.toast(tr('{n} takes up arms against you', { n: G.P[e.o].name }), 'bad'); Snd.play('march'); } }
    else if (e.e === 'news' && e.k === 'join') { const n = G.P[e.o].name, mine = e.to === G.human, lost = e.from === G.human; ui.toast(mine ? tr('{n} joins you and will pay you tribute', { n }) : lost ? tr('{m} has taken {n} from you', { n, m: G.P[e.to].name }) : tr('{n} now answers to {m}', { n, m: G.P[e.to].name }), mine ? 'good' : lost ? 'bad' : '', [G.P[e.o].start.x, G.P[e.o].start.y]); if (mine) Snd.play('age'); else if (lost) Snd.play('alert'); }
    else if (e.e === 'news' && e.k === 'fort') { if (e.by === G.human) ui.toast(tr('The guards of {n} are beaten, but its castle or tower holds. Besiege it!', { n: G.P[e.o].name }), '', [G.P[e.o].start.x, G.P[e.o].start.y]); }
    else if (e.e === 'news' && e.k === 'levy') { if (e.to === G.human) ui.toast(tr('{n} sends you soldiers', { n: G.P[e.o].name }), 'good', [G.P[e.o].start.x, G.P[e.o].start.y]); }
    else if (e.e === 'news' && e.k === 'ride') { ui.toast(tr('{r} rides out to settle the war', { r: G.P[e.o].ruler }), 'good', G.P[e.o].alive ? ui.seat(e.o) : undefined); Snd.play('march'); }
    else if (e.e === 'news' && e.k === 'losing') { if (e.from === G.human) { ui.toast(tr('{n} is about to fall. Send soldiers!', { n: G.P[e.o].name }), 'bad', [G.P[e.o].start.x, G.P[e.o].start.y]); Snd.play('alert'); } }
    else if (e.e === 'news' && e.k === 'say') { ui.toast(SAYS[e.t].desc, e.tone, e.at ? [e.at.x, e.at.y] : undefined); Snd.play(e.tone === 'bad' ? 'alert' : 'age'); }
    else if (e.e === 'pay') { /* drawn over the village */ }
    else if (e.e === 'news') { ui.toast(e.k === 'hunt' ? tr('Frederick is out hunting and a feint has drawn off his men. The people of Parma take up arms at the west gate. Burn Vittoria!') : e.k === 'noboats' ? tr('No boats today: Cornocchio is not in our hands') : e.k === 'boats' ? tr('Boats from the Po got through with food and gold') : tr('The cathedral will be spared'), e.k === 'holy' ? '' : 'good'); if (e.k !== 'holy') Snd.play('age'); }
    else if (e.e === 'hunted') { if (near) Snd.play('die'); }
    else if (e.e === 'decree') { if (me || near) Snd.play('decree'); }
    else if (near) Snd.play(e.e);
  } G.ev.length = 0;
}
function loop(now) {
  requestAnimationFrame(loop); if (!G) return; const dt = Math.min(.25, (now - last) / 1000); last = now;
  if (net) { if (running && !G.over) net.pump(dt); if (!G) return; } else if (running && !G.over) { acc += dt * (G.human < 0 ? ui.speed : speed); let k = 0; while (acc >= TICK && k++ < (G.human < 0 ? 12 : 6)) { for (const l of [G.units, G.wild]) for (const u of l) { u._x = u.x; u._y = u.y; } Sim.step(G); acc -= TICK; } if (acc > TICK) acc = 0; if (G.ev.length) events(); }
  if (now - lastFog > 100) { lastFog = now; view.eyes?.look(G); view.fogStep(); if ((view.mt = !view.mt)) view.miniStep(); } ui.frame(dt); if (now - lastUI > 200) { lastUI = now; ui.refresh(); }
  view.draw(ui, running ? Math.min(1, net ? net.alpha : acc / TICK) : 1, now); view.drawMini(now);
  if (G.over && !ended) { ended = true; netWait([], 0); tab.del(); store.del(net ? ROOM : G.human < 0 ? WATCH : KEY); awake(false); ui.select([]); setTimeout(endScreen, 2200); }
}
requestAnimationFrame(loop); setInterval(() => { if (running || room) save(); }, 30000);
document.addEventListener('visibilitychange', () => { if (document.hidden) { Snd.suspend(); if (running && G && !G.over) { if (!net) { if (!bye) pause(); } else save(); } } else Snd.resume(); }); addEventListener('pagehide', () => { save(); bye = true; }); addEventListener('pageshow', () => { bye = false; });
addEventListener('pointerdown', Snd.unlock); addEventListener('pointerup', Snd.unlock); addEventListener('keydown', Snd.unlock);
for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });

// ---------- screens ----------
function hero() {
  const c = $('.hero'); if (!c) return; const d = 2, w = c.clientWidth, h = c.clientHeight; c.width = w * d; c.height = h * d; const g = c.getContext('2d'); g.scale(d, d); const col = CIVS[opt.civ].col, foe = (col + 1) % 4;
  g.fillStyle = '#8fb3ba'; g.fillRect(0, 0, w, h); g.fillStyle = '#e3b23c'; for (let y = 10; y < 110; y += 18) for (let x = (y / 18 & 1) * 12 + 6; x < w; x += 24) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
  g.fillStyle = '#aebb7c'; g.strokeStyle = '#2a1c14'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, h * .62); g.quadraticCurveTo(w * .3, h * .42, w * .62, h * .6); g.quadraticCurveTo(w * .85, h * .7, w, h * .55); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.stroke();
  const put = (s, x, y, k = 1, f) => { g.save(); g.translate(x, y); g.scale(f ? -k : k, k); g.drawImage(s.c, -s.ox, -s.oy, s.w, s.h); g.restore(); }; for (let i = 0; i < 9; i++) put(treeSprite(i), w * .5 + i * w * .065, h * .66 + (i % 3) * 5, .8); put(bldSprite('keep', col), w * .24, h * .5, .82); const M = ['swordsman', 'spearman', 'carroccio'];
  for (let i = 0; i < 3; i++) put(unitSprite(M[i], col, 'idle', 0), w * .5 + i * 17, h * .82 + i * 7, 1.15); put(unitSprite('sovereign', col, 'idle', 0), w * .44, h * .9, 1.4); put(unitSprite('lancer', foe, 'walk', 1), w * .8, h * .82, 1.2, 1); put(unitSprite('lancer', foe, 'walk', 4), w * .92, h * .92, 1.2, 1);
}
const seg = (k, o) => `<div class="seg" data-k="${k}">${o.map(([v, l]) => `<button data-v="${v}" aria-pressed="${String(opt[k]) === String(v)}">${l}</button>`).join('')}</div>`;
const hasForts = o => (o.scen ? SCENS[o.scen].who : MAPS[o.map].villages || []).some(w => w.calm && w.town.some(t => t === 'keep' || t === 'tower'));
const siegeOpts = () => [['', tr('Surrender with their guards')], ['1', tr('Must be besieged')]], siegeNote = v => `<p class="note">${v ? tr('Beat the guards, then batter the castle or tower until it yields. Bring rams.') : tr('A village joins whoever beats its guards.')}</p>`;
const langSeg = () => `<fieldset><legend>${tr('Language')}</legend><div class="seg">${Object.entries(LANGS).map(([k, v]) => `<button data-lang="${k}" lang="${k === 'pr' ? 'egl' : k}" aria-pressed="${k === lang}">${v}</button>`).join('')}</div></fieldset>`;
function changeLang(l) { setLang(l); store.set('oathkeep.lang', lang); ui.labels(); if (!G) return title(); for (const p of G.P) Sim.nameOf(G, p); ui.goalKey = ''; ui.sig = ui.coachKey = ''; ui.refresh(true); net ? netMenu() : pauseMenu(); }
function title() {
  leaveNet(); tab.del(); G = null; running = false; $('#hud').hidden = true; const has = !!store.get(KEY), seen = !!store.get(WATCH), back = lastRoom(), c = CIVS[opt.civ], sa = matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches || navigator.standalone;
  scr.innerHTML = `<div class="page"><canvas class="hero" aria-hidden="true"></canvas><h1>Regelium</h1><p class="sub">${tr('Rival powers fight for the lands of Parma. Guard your lord, topple theirs.')}</p>
  ${back ? `<button class="big" data-a="rejoin">${tr('Rejoin the shared match')}</button>` : ''}${has ? `<button class="big ${back ? 'alt' : ''}" data-a="cont">${tr('Continue your reign')}</button>` : ''}${seen ? `<button class="big alt" data-a="contwatch">${tr('Continue watching')}</button>` : ''}
  <fieldset><legend>${tr('Battle')}</legend>${seg('scen', [['', tr('Free match')], ...Object.entries(SCENS).map(([k, v]) => [k, v.name])])}<p class="note">${opt.scen ? `${SCENS[opt.scen].desc}, ${SCENS[opt.scen].year}.` : tr('Pick your realm, your rivals and the land.')}</p></fieldset>
  ${opt.scen ? '' : `<fieldset><legend>${tr('Your realm')}</legend><div class="realms">${Object.entries(CIVS).map(([k, v]) => `<button data-civ="${k}" aria-pressed="${k === opt.civ}"><img alt="" src="${arms(k)}">${v.name}</button>`).join('')}</div><p class="note"><b>${c.ruler}, ${c.full}.</b> ${c.lore}<br>${c.perk} ${tr('Elite troop: {x}.', { x: UNITS[c.uu].name })}</p></fieldset>
  <fieldset><legend>${tr('Rivals')}</legend>${seg('foes', [[1, tr('One')], [2, tr('Two')], [3, tr('Three')]])}</fieldset>`}
  <fieldset><legend>${tr('Difficulty')}</legend>${seg('diff', Object.entries(DIFFS).map(([k, v]) => [k, v.name]))}<p class="note">${DIFFS[opt.diff].desc}</p></fieldset>
  ${opt.scen ? '' : `<fieldset><legend>${tr('Land')}</legend>${seg('map', Object.entries(MAPS).map(([k, v]) => [k, v.name]))}<p class="note">${MAPS[opt.map].desc}</p></fieldset>`}
  ${hasForts(opt) ? `<fieldset><legend>${tr('Village castles')}</legend>${seg('siege', siegeOpts())}${siegeNote(opt.siege)}</fieldset>` : ''}
  <button class="big ${has ? 'alt' : ''}" data-a="start">${has ? tr('Start a new match') : tr('Start the match')}</button><button class="big alt" data-a="friends">${tr('Play with friends')}</button><button class="big alt" data-a="watch">${tr('Watch the computer play')}</button><div class="row"><button class="big alt" data-a="help">${tr('How to play')}</button>${sa ? '' : `<button class="big alt" data-a="install">${tr('Install')}</button>`}</div>${langSeg()}</div>`;
  hero();
}
// ---------- playing with friends ----------
const netHooks = {
  lobby(s) { const first = !room; room = s; if (!G) lobby(); if (first || net?.host) save(); }, start(g) { room = null; begin(g); const m = was; was = null; if (m?.cam) return look(m); if (g.human < 0) { view.cam.z = innerWidth < 700 ? .62 : .85; view.look(g.P[0].start.x, g.P[0].start.y); return ui.toast(tr('The camera follows the fighting until you move it. Tap a shield to visit a power.')); } ui.toast(tr('{r} rules {n}. Protect your lord.', { r: g.P[g.human].ruler, n: CIVS[g.P[g.human].civ].name }), 'good'); },
  swap(g) { G = g; view.G = g; ui.G = g; ui.sig = ''; }, before() { for (const l of [G.units, G.wild]) for (const u of l) { u._x = u.x; u._y = u.y; } }, after() { if (net) { G = net.G; if (G.ev.length) events(); } },
  watching(who) { if (G.human >= 0) for (const x of who) if (!eyes.includes(x)) ui.toast(tr('{x} is watching and sees the whole map', { x })); eyes = who; },
  wait: (who, ms) => netWait(who, ms), error(text) { const see = !net?.watch && net?.code && /already started|room is full/.test(text); if (see) invite = net.code; net = null; room = null; was = null; tab.del(); if (!/^Could not|^Lost|^Cannot/.test(text)) store.del(ROOM); card(`<h2>${tr('No match yet')}</h2><p>${tr(text)}</p>${see ? `<button class="big" data-a="watchroom">${tr('Watch their match')}</button>` : ''}<button class="big ${see ? 'alt' : ''}" data-a="friends">${tr('Try again')}</button><button class="big alt" data-a="home">${tr('Main menu')}</button>`); },
  end(why, g) { // everyone holds the full match, so it can carry on alone
    net = null; netWait([], 0); running = false; tab.del(); if (!/^Lost|^Cannot|another window/.test(why)) store.del(ROOM); const alone = g && !g.over && g.P[g.human]?.alive; ended = true; card(`<h2>${tr('Match interrupted')}</h2><p>${tr(why)}</p>${alone ? `<button class="big" data-a="alone">${tr('Play on against the computer')}</button>` : ''}<button class="big ${alone ? 'alt' : ''}" data-a="home">${tr('Main menu')}</button>`); },
};
let waitKey = '', eyes = []; // who is watching the shared match
function netWait(who, ms) {
  const el = $('#net'), key = who.join() + (net?.host && ms > 5000), back = who[0] === 'Reconnecting to the host'; if (key === waitKey) return; waitKey = key; el.hidden = !who.length; el.textContent = who.length ? (back ? tr('Reconnecting to the host') : tr('Waiting for {x}', { x: who.join(tr(' and ')) })) + '…' : '';
  if (who.length && net?.host && ms > 5000) { const b = document.createElement('button'); b.textContent = tr('Let the computer take over'); b.onclick = () => net.replaceMissing(); el.append(b); }
}
function leaveNet() { if (net) store.del(ROOM); net?.leave(); net = null; was = null; room = null; eyes = []; netWait([], 0); }
function friends(msg = '') {
  leaveNet(); tab.del(); G = null; running = false; $('#hud').hidden = true;
  scr.innerHTML = `<div class="page"><h1>${tr('Friends')}</h1><p class="sub">${tr('Two to four players, each on their own device. Last lord standing wins.')}</p><label for="nick">${tr('Your name')}</label><input class="field" id="nick" maxlength="14" autocomplete="off" value="${nick}">
  <label for="codein">${tr('Room code')}</label><input class="field codein" id="codein" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${invite}"><p class="note">${tr(msg || 'Ask your friend for the five characters on their screen.')}</p><button class="big ${invite ? '' : 'alt'}" data-a="join">${tr('Join their room')}</button><button class="big alt" data-a="watchroom">${tr('Watch their match')}</button><button class="big ${invite ? 'alt' : ''}" data-a="host">${tr('Open a new room')}</button><button class="big alt" data-a="home">${tr('Back')}</button></div>`; scr.scrollTop = 0;
}
function readName() { nick = cleanName($('#nick')?.value); store.set('oathkeep.nick', nick); return nick || tr('Player'); }
function enter(watch) { // join a room, as a player or to watch
  const field = $('#codein'), code = cleanCode(field ? field.value : invite), name = field ? readName() : nick || tr('Player'); invite = ''; if (location.search) history.replaceState(null, '', location.pathname); if (code.length !== 5) { $('.page .note').textContent = tr('A room code has five characters.'); return $('#codein').focus(); } net = new Guest(netHooks, { name, watch }); card(`<h2>${tr('Joining…')}</h2><p>${tr('Looking for the room.')}</p><button class="big alt" data-a="friends">${tr('Cancel')}</button>`); net.online(code);
}
function lobby() {
  const s = room, host = net?.host, me = s.players[s.you], free = 4 - s.players.length, top = scr.scrollTop; if (!me && !net?.watch) return;
  const ready = s.ready, link = `${location.origin}${location.pathname}?join=${s.code}`;
  scr.innerHTML = `<div class="page"><h1>${tr('Room')}</h1>${host ? (s.live ? `<p class="sub">${tr('Friends join with this code or link.')}</p><p class="code">${s.code}</p><button class="big alt" data-a="share" data-link="${link}">${tr('Share invite link')}</button>` : `<p class="sub">${tr('Opening your room…')}</p>`) : `<p class="sub">${me ? tr('You are in. The host starts the match.') : tr('You will watch. The host starts the match.')}</p>`}
  <fieldset><legend>${tr('Players')}</legend><ul class="seats">${s.players.map((p, i) => `<li><img alt="" src="${iconURL('unit', 'sovereign', CIVS[p.civ].col)}"><b>${p.name}${i === s.you ? tr(' (you)') : ''}</b><em>${CIVS[p.civ].name}</em></li>`).join('')}${s.ais ? `<li><b>${tr(s.ais > 1 ? '{n} computer realms' : '{n} computer realm', { n: s.ais })}</b><em>${DIFFS[s.diff].name}</em></li>` : ''}${s.watch.map(x => `<li><b>${x}</b><em>${tr('watching')}</em></li>`).join('')}</ul></fieldset>
  ${!me ? '' : `<fieldset><legend>${tr('Your realm')}</legend><div class="realms">${Object.entries(CIVS).map(([k, v]) => `<button data-netciv="${k}" aria-pressed="${k === me.civ}" ${k !== me.civ && s.players.some(p => p.civ === k) ? 'disabled' : ''}><img alt="" src="${arms(k)}">${v.name}</button>`).join('')}</div><p class="note">${CIVS[me.civ].perk}</p></fieldset>`}
  ${host ? `<fieldset><legend>${tr('Computer rivals')}</legend>${netSeg('ais', Array.from({ length: free + 1 }, (_, i) => [i, i || tr('None')]), s.ais)}</fieldset>${s.ais ? `<fieldset><legend>${tr('Their skill')}</legend>${netSeg('diff', Object.entries(DIFFS).map(([k, v]) => [k, v.name]), s.diff)}</fieldset>` : ''}<fieldset><legend>${tr('Land')}</legend>${netSeg('map', Object.entries(MAPS).map(([k, v]) => [k, v.name]), s.map)}</fieldset>${hasForts(s) ? `<fieldset><legend>${tr('Village castles')}</legend>${netSeg('siege', siegeOpts(), s.siege || '')}${siegeNote(s.siege)}</fieldset>` : ''}<button class="big" data-a="netstart" ${ready ? '' : 'disabled'}>${ready ? tr('Start the match') : tr('Waiting for a friend to join')}</button>` : `<p class="note">${tr('Land: {x}', { x: MAPS[s.map].name })}</p>${hasForts(s) && s.siege ? `<p class="note">${tr('Village castles must be besieged.')}</p>` : ''}`}<button class="big alt" data-a="friends">${tr('Leave room')}</button></div>`; scr.scrollTop = top;
}
const netSeg = (k, o, v) => `<div class="seg" data-net="${k}">${o.map(([a, l]) => `<button data-nv="${a}" aria-pressed="${String(a) === String(v)}">${l}</button>`).join('')}</div>`;
async function share(b) { const url = b.dataset.link; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ title: 'Regelium', text: tr('Join my Regelium match. Room code: {c}', { c: room.code }), url }); else { await navigator.clipboard.writeText(url); b.textContent = tr('Link copied'); } } catch (e) { if (e.name !== 'AbortError') b.textContent = tr('Share the code {c}', { c: room.code }); } }
function netMenu() {
  card(`<h2>${tr('Shared match')}</h2><p>${tr('The match keeps running while this is open.')}${eyes.length ? ' ' + tr('Watching: {x}', { x: eyes.join(', ') }) + '.' : ''}</p><button class="big" data-a="close">${tr('Back to the match')}</button><div class="row"><button class="big alt" data-a="sfx">${tr(Snd.prefs.sfx ? 'Effects: on' : 'Effects: off')}</button><button class="big alt" data-a="music">${tr(Snd.prefs.music ? 'Music: on' : 'Music: off')}</button></div><button class="big alt" data-a="help">${tr('How to play')}</button>${G.P[G.human]?.alive ? `<button class="big alt" data-a="resign">${tr('Abdicate')}</button>` : ''}<button class="big alt" data-a="netleave">${tr('Leave the match')}</button><p class="note">${net.host ? tr('You are the host. If you leave, the shared match ends.') : net.watch ? tr('You are watching. The match goes on without you.') : tr('If you leave, the computer takes over your realm.')}</p>${langSeg()}`);
}
function fallenCard() { if (net && G && !G.over && fallen) card(`<h2>${tr('{r} has fallen', { r: G.P[G.human].ruler })}</h2><p>${tr('Your realm is gone, but the match goes on.')}</p><button class="big" data-a="close">${tr('Watch the rest')}</button><button class="big alt" data-a="netleave">${tr('Leave the match')}</button>`); }
function card(html) { scr.innerHTML = `<div class="veil"><div class="card">${html}</div></div>`; }
function pauseMenu() {
  if (G.human < 0) return card(`<h2>${tr('Paused')}</h2><p>${tr('{n} minutes into this war. Progress is saved.', { n: Math.floor(G.tick / 600) })}</p><button class="big" data-a="resume">${tr('Resume')}</button>
  <div class="row"><button class="big alt" data-a="sfx">${tr(Snd.prefs.sfx ? 'Effects: on' : 'Effects: off')}</button><button class="big alt" data-a="music">${tr(Snd.prefs.music ? 'Music: on' : 'Music: off')}</button></div><button class="big alt" data-a="help">${tr('How to play')}</button><button class="big alt" data-a="quit">${tr('Save and quit')}</button>${langSeg()}`);
  card(`<h2>${tr('Paused')}</h2><p>${tr('{n} minutes into your reign. Progress is saved.', { n: Math.floor(G.tick / 600) })}</p><button class="big" data-a="resume">${tr('Resume')}</button><fieldset><legend>${tr('Speed')}</legend><div class="seg" data-k="speed">${[[.75, tr('Slow')], [1, tr('Normal')], [1.5, tr('Fast')], [2.5, tr('Rush')]].map(([v, l]) => `<button data-v="${v}" aria-pressed="${speed === v}">${l}</button>`).join('')}</div></fieldset>
  <div class="row"><button class="big alt" data-a="sfx">${tr(Snd.prefs.sfx ? 'Effects: on' : 'Effects: off')}</button><button class="big alt" data-a="music">${tr(Snd.prefs.music ? 'Music: on' : 'Music: off')}</button></div><div class="row"><button class="big alt" data-a="help">${tr('How to play')}</button><button class="big alt" data-a="quit">${tr('Save and quit')}</button></div><button class="big alt" data-a="resign">${tr('Abdicate')}</button>${langSeg()}`);
}
function endScreen() {
  if (!G) return; const see = G.human < 0, p = G.P[see ? G.over.winner ?? 0 : G.human], w = see ? G.over.winner !== undefined : G.over.winner === G.human, champ = G.P[G.over.winner], sc = SCENS[G.opts.scen]; card(`<h2>${see ? (w ? tr('{n} wins', { n: p.name }) : tr('Nobody is left')) : sc ? tr(w ? 'Victory' : 'Defeat') : w ? tr('Your lord stands alone') : net && champ ? tr('{n} wins', { n: champ.name }) : tr('{r} has fallen', { r: p.ruler })}</h2><p>${sc ? sc[(see ? !G.over.winner : w) ? G.over.why || 'razed' : G.over.why || 'lost'] : w ? tr('Every rival is beaten. The lands of Parma answer to {n}.', { n: p.name }) : tr('Next time, keep them behind thick walls.')}</p><dl><dt>${tr('Length of reign')}</dt><dd>${Math.floor(G.tick / 600)} min</dd><dt>${tr('Enemies felled')}</dt><dd>${p.kills}</dd><dt>${tr('Losses')}</dt><dd>${p.lost}</dd><dt>${tr('Goods gathered')}</dt><dd>${Math.round(p.gathered)}</dd></dl>${net ? '' : `<button class="big" data-a="${see ? 'watch' : 'again'}">${tr(see ? 'Watch another' : 'Play again')}</button>`}<div class="row"><button class="big alt" data-a="view">${tr('View the field')}</button><button class="big alt" data-a="home">${tr('Main menu')}</button></div>`);
}
function help() {
  scr.innerHTML = `<div class="page help"><h2>${tr('How to play')}</h2>
  <h3>${tr('Winning')}</h3><p>${tr('Every realm has one lord. When a lord dies, their realm collapses. Be the last one standing. A lord inside a rocca cannot be hurt until the rocca falls.')}</p>
  <h3>${tr('Touch')}</h3><p>${tr('Drag to look around, pinch to zoom. Tap a unit to select it, double tap to select all of that kind. Hold, then drag, to draw a selection box. With units selected, tap ground, a foe, trees, berries, gold or a building site to give the order.')}</p>
  <h3>${tr('Mouse and keys')}</h3><p>${tr('Left click or drag selects, right click orders, wheel zooms, WASD pans. Space finds your lord, full stop finds idle settlers, Q selects troops, F then click attacks on the way. Ctrl with a number saves a group.')}</p>
  <h3>${tr('Growing')}</h3><p>${tr('Keep training settlers. Build houses before you run out of room. Put timber yards beside forests and mining lodges beside ore. Two different Hearth Age buildings let you advance, such as a mill and a barracks.')}</p>
  <h3>${tr('Counters')}</h3><p>${tr('Spearmen beat riders. Riders beat archers. Archers beat infantry. Javelineers beat archers. Swordsmen beat spearmen. Rams and stonethrowers break roccas, so guard them.')}</p>
  <h3>${tr('Villages')}</h3><p>${tr('Some maps have independent villages. Beat the guards of one and it joins you with its people and fields, and pays tribute every 30 seconds. Leave soldiers there: three enemies who stand in an undefended village take it from you. Your rivals can do the same.')}</p><p>${tr('You can choose at set-up whether village castles must be besieged. If so, a village only yields once its guards are beaten and every castle or tower in it is down to a quarter of its strength.')}</p>
  <h3>${tr('Decrees')}</h3>${Object.values(DECREES).map(d => `<p><b>${d.name}.</b> ${d.desc}.</p>`).join('')}<p>${tr('A decree only works while your lord is outside, so each one is a risk.')}</p>
  <h3>${tr('The name')}</h3><p>${tr('Regelium was a name for the carroccio of medieval Parma, the war cart that the city militia rallied around in battle. It was also called Biancardo, the white one.')}</p>
  <h3>${tr('The powers')}</h3>${Object.values(CIVS).map(c => `<p><b>${c.full}.</b> ${c.lore}</p>`).join('')}<p>${tr('These lords and places are real, but they lived up to two centuries apart. This war, the troops and their strengths are invented.')}</p>
  <button class="big" data-a="back">${tr('Back')}</button></div>`; scr.scrollTop = 0;
}
async function install() {
  if (installEvt) { installEvt.prompt(); await installEvt.userChoice; installEvt = null; return; } const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  card(`<h2>${tr('Install Regelium')}</h2><p>${ios ? tr('In Safari, tap Share, then "Add to Home Screen". It then runs full screen and works offline.') : tr('Open your browser menu and choose "Install app" or "Add to Home screen". It then runs full screen and works offline.')}${isSecureContext ? '' : ' ' + tr('Installing needs a secure (https) address, which this page does not have.')}</p><button class="big" data-a="back">${tr('Back')}</button>`);
}
scr.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; Snd.play('tap'); const top = scr.scrollTop;
  if (b.dataset.lang) { changeLang(b.dataset.lang); scr.scrollTop = top; return; }
  if (b.dataset.civ) { opt.civ = b.dataset.civ; title(); scr.scrollTop = top; return; }
  if (b.dataset.netciv) return net?.setCiv(b.dataset.netciv); if (b.dataset.nv) return net?.set(b.parentNode.dataset.net, b.parentNode.dataset.net === 'ais' ? +b.dataset.nv : b.dataset.nv);
  if (b.dataset.v !== undefined) { const k = b.parentNode.dataset.k; if (k === 'speed') { speed = +b.dataset.v; store.set('oathkeep.speed', speed); return pauseMenu(); } opt[k] = k === 'foes' ? +b.dataset.v : b.dataset.v; title(); scr.scrollTop = top; return; }
  const snd = () => store.set('oathkeep.snd', JSON.stringify(Snd.prefs));
  const menu = () => (net ? netMenu() : pauseMenu()), sure = (t, f) => { if (b.dataset.sure) f(); else { b.dataset.sure = 1; b.textContent = t; } };
  ({
    friends: () => friends(), share: () => share(b), close: () => { scr.innerHTML = ''; }, netleave: () => sure(tr('Tap again to leave'), title), netstart: () => net?.start(),
    host() { const name = readName(); net = new Host(netHooks, { name, civ: opt.civ }, opt); room = net.view(0); lobby(); net.online(); },
    join: () => enter(false), watchroom: () => enter(true),
    alone() { for (const p of G.P) if (p.i !== G.human) Sim.takeover(G, p.i, true); ended = false; resumeGame(); },
    start, watch, again: start, resume: resumeGame, help, install, home: title, view: () => { scr.innerHTML = ''; }, back: () => (G ? menu() : title()), quit: () => { save(); title(); },
    cont() { if (!reopen({ k: 'solo' })) title(); }, contwatch() { if (!reopen({ k: 'watch' })) title(); }, rejoin() { const m = lastRoom(); if (!m || !reopen(m)) title(); }, sfx() { Snd.prefs.sfx = !Snd.prefs.sfx; snd(); menu(); }, music() { Snd.setMusic(!Snd.prefs.music); snd(); menu(); },
    resign() { if (b.dataset.sure) { if (net) { scr.innerHTML = ''; return ui.act({ t: 'resign' }); } resumeGame(); Sim.kill(G, Sim.sovereignOf(G, G.human)); events(); } else { b.dataset.sure = 1; b.textContent = tr('Tap again to end your reign'); } },
  })[b.dataset.a]?.();
});
$('#menuBtn').addEventListener('click', () => { if (G?.over) endScreen(); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
const here = tab.get(); if (invite || !here || !reopen(here)) title(); if (invite) friends('Your friend sent you this code. Tap join.');
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__ok = { get G() { return G; }, get net() { return net; }, view, ui, Sim, begin, set speed(v) { speed = v; } }; // debugging handle, local only
