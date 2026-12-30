import { CIVS, DIFFS, MAPS, AGES, UNITS, BLDS, TECHS, DECREES, TICK } from './data.js';
import * as Sim from './sim.js';
import { View } from './render.js';
import { UI } from './ui.js';
import * as Snd from './audio.js';
import { iconURL, bldSprite, unitSprite, treeSprite } from './art.js';
const $ = s => document.querySelector(s), KEY = 'oathkeep.save', scr = $('#screen');
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch { } } };
let G = null, running = false, speed = 1, acc = 0, last = 0, lastUI = 0, lastFog = 0, installEvt = null, lock = null, ended = false;
let opt = { civ: 'alder', foes: 1, diff: 'squire', map: 'greenwood' }; try { opt = { ...opt, ...JSON.parse(store.get('oathkeep.opt') || '{}') }; const s = JSON.parse(store.get('oathkeep.snd') || '{}'); Object.assign(Snd.prefs, s); speed = +store.get('oathkeep.speed') || 1; } catch { }

const view = new View($('#map'), $('#mini'));
const layout = () => { const p = $('#panel'), b = $('#bar'), el = !b.hidden ? b : !p.hidden ? p : null, side = matchMedia('(orientation:landscape) and (max-height:560px)').matches && el === p; view.pad = el ? (side ? { x: p.offsetWidth, y: -40 } : { x: 0, y: el.offsetHeight - 40 }) : { x: 0, y: -40 }; };
const ui = new UI(view, { pause, layout });
const onResize = () => { view.resize(); layout(); if (!G) hero(); }; addEventListener('resize', onResize); new ResizeObserver(onResize).observe($('#map'));

function save() { if (G && !G.over && G.human >= 0) store.set(KEY, Sim.save(G)); }
async function awake(on) { try { if (on) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { } }
function begin(g) { G = g; ended = false; scr.innerHTML = ''; $('#hud').hidden = false; view.resize(); view.attach(G); ui.attach(G); const s = G.P[0].start; view.cam.z = innerWidth < 700 ? .8 : 1; layout(); view.look(s.x, s.y); running = true; acc = 0; last = performance.now(); awake(true); }
function start() { store.set('oathkeep.opt', JSON.stringify(opt)); store.del(KEY); begin(Sim.newGame({ ...opt, seed: (Math.random() * 2 ** 31) | 0 })); ui.toast(`${G.P[0].ruler} rules ${G.P[0].name}. Keep them alive.`, 'good'); }
function resumeGame() { scr.innerHTML = ''; running = true; last = performance.now(); awake(true); Snd.resume(); }
function pause() { if (!G || G.over) return; running = false; save(); awake(false); pauseMenu(); }

function events() {
  for (const e of G.ev) {
    view.event(e); const near = e.x === undefined || (() => { const [x, y] = view.toScreen(e.x, e.y); return x > -80 && y > -80 && x < view.w + 80 && y < view.h + 80 && (G.human < 0 || G.vis[(e.y | 0) * G.n + (e.x | 0)]); })(), me = e.o === G.human;
    if (e.e === 'alert') { if (me) { Snd.play('alert'); view.pings.push({ x: e.x, y: e.y, t: performance.now() }); ui.toast(e.t === 'sovereign' ? 'Your sovereign is under attack!' : e.t === 'settler' ? 'Your settlers are under attack' : BLDS[e.t] ? `Your ${BLDS[e.t].name.toLowerCase()} is under attack` : 'Your troops are under attack', 'bad', [e.x, e.y]); } }
    else if (e.e === 'age') { ui.toast(`${me ? 'You have' : G.P[e.o].name + ' has'} reached the ${AGES[e.age].name}`, me ? 'good' : ''); if (me) Snd.play('age'); }
    else if (e.e === 'tech') { if (me) { ui.toast(`${TECHS[e.k].name} researched`, 'good'); Snd.play('tech'); } }
    else if (e.e === 'built') { if (me) { Snd.play('built'); if (e.t !== 'wall') ui.toast(`${BLDS[e.t].name} finished`, '', [e.x, e.y]); } }
    else if (e.e === 'trained') { if (me) Snd.play('trained'); }
    else if (e.e === 'march') { if (e.to === G.human) { Snd.play('march'); ui.toast(`${G.P[e.o].name} is marching on you`, 'bad'); } }
    else if (e.e === 'fall') { Snd.play('fall'); ui.toast(`${G.P[e.o].ruler} has fallen. ${G.P[e.o].name} is no more.`, me ? 'bad' : 'good'); }
    else if (e.e === 'decree') { if (me || near) Snd.play('decree'); }
    else if (near) Snd.play(e.e);
  } G.ev.length = 0;
}
function loop(now) {
  requestAnimationFrame(loop); if (!G) return; const dt = Math.min(.25, (now - last) / 1000); last = now;
  if (running && !G.over) { acc += dt * speed; let k = 0; while (acc >= TICK && k++ < 6) { for (const u of G.units) { u._x = u.x; u._y = u.y; } Sim.step(G); acc -= TICK; } if (acc > TICK) acc = 0; if (G.ev.length) events(); }
  if (now - lastFog > 100) { lastFog = now; view.fogStep(); if ((view.mt = !view.mt)) view.miniStep(); } ui.frame(dt); if (now - lastUI > 200) { lastUI = now; ui.refresh(); }
  view.draw(ui, running ? Math.min(1, acc / TICK) : 1, now); view.drawMini(now);
  if (G.over && !ended) { ended = true; store.del(KEY); awake(false); ui.select([]); setTimeout(endScreen, 2200); }
}
requestAnimationFrame(loop); setInterval(() => { if (running) save(); }, 30000);
document.addEventListener('visibilitychange', () => { if (document.hidden) { Snd.suspend(); if (running && G && !G.over) pause(); } else Snd.resume(); }); addEventListener('pagehide', save);
addEventListener('pointerdown', Snd.unlock); addEventListener('pointerup', Snd.unlock); addEventListener('keydown', Snd.unlock);
for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });

// ---------- screens ----------
function hero() {
  const c = $('.hero'); if (!c) return; const d = 2, w = c.clientWidth, h = c.clientHeight; c.width = w * d; c.height = h * d; const g = c.getContext('2d'); g.scale(d, d); const col = CIVS[opt.civ].col, foe = (col + 1) % 4;
  g.fillStyle = '#8fb3ba'; g.fillRect(0, 0, w, h); g.fillStyle = '#e3b23c'; for (let y = 10; y < 110; y += 18) for (let x = (y / 18 & 1) * 12 + 6; x < w; x += 24) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
  g.fillStyle = '#aebb7c'; g.strokeStyle = '#2a1c14'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, h * .62); g.quadraticCurveTo(w * .3, h * .42, w * .62, h * .6); g.quadraticCurveTo(w * .85, h * .7, w, h * .55); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.stroke();
  const put = (s, x, y, k = 1, f) => { g.save(); g.translate(x, y); g.scale(f ? -k : k, k); g.drawImage(s.c, -s.ox, -s.oy, s.w, s.h); g.restore(); }; for (let i = 0; i < 9; i++) put(treeSprite(i), w * .5 + i * w * .065, h * .66 + (i % 3) * 5, .8); put(bldSprite('keep', col), w * .24, h * .5, .82); const M = ['swordsman', 'spearman', 'thornbow'];
  for (let i = 0; i < 3; i++) put(unitSprite(M[i], col, 'idle', 0), w * .5 + i * 17, h * .82 + i * 7, 1.15); put(unitSprite('sovereign', col, 'idle', 0), w * .44, h * .9, 1.4); put(unitSprite('lancer', foe, 'walk', 1), w * .8, h * .82, 1.2, 1); put(unitSprite('lancer', foe, 'walk', 4), w * .92, h * .92, 1.2, 1);
}
const seg = (k, o) => `<div class="seg" data-k="${k}">${o.map(([v, l]) => `<button data-v="${v}" aria-pressed="${String(opt[k]) === String(v)}">${l}</button>`).join('')}</div>`;
function title() {
  G = null; running = false; $('#hud').hidden = true; const has = !!store.get(KEY), c = CIVS[opt.civ], sa = matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches || navigator.standalone;
  scr.innerHTML = `<div class="page"><canvas class="hero" aria-hidden="true"></canvas><h1>Oathkeep</h1><p class="sub">Regicide: guard your sovereign, topple theirs.</p>
  ${has ? '<button class="big" data-a="cont">Continue your reign</button>' : ''}
  <fieldset><legend>Your realm</legend><div class="realms">${Object.entries(CIVS).map(([k, v]) => `<button data-civ="${k}" aria-pressed="${k === opt.civ}"><img alt="" src="${iconURL('unit', v.uu, v.col)}">${v.name}</button>`).join('')}</div><p class="note"><b>${c.ruler}.</b> ${c.perk} Elite troop: ${UNITS[c.uu].name}.</p></fieldset>
  <fieldset><legend>Rivals</legend>${seg('foes', [[1, 'One'], [2, 'Two'], [3, 'Three']])}</fieldset>
  <fieldset><legend>Difficulty</legend>${seg('diff', Object.entries(DIFFS).map(([k, v]) => [k, v.name]))}<p class="note">${DIFFS[opt.diff].desc}</p></fieldset>
  <fieldset><legend>Land</legend>${seg('map', Object.entries(MAPS).map(([k, v]) => [k, v.name]))}<p class="note">${MAPS[opt.map].desc}</p></fieldset>
  <button class="big ${has ? 'alt' : ''}" data-a="start">${has ? 'Start a new match' : 'Start the match'}</button><div class="row"><button class="big alt" data-a="help">How to play</button>${sa ? '' : '<button class="big alt" data-a="install">Install</button>'}</div></div>`;
  hero();
}
function card(html) { scr.innerHTML = `<div class="veil"><div class="card">${html}</div></div>`; }
function pauseMenu() {
  card(`<h2>Paused</h2><p>${Math.floor(G.tick / 600)} minutes into your reign. Progress is saved.</p><button class="big" data-a="resume">Resume</button><fieldset><legend>Speed</legend><div class="seg" data-k="speed">${[[.75, 'Slow'], [1, 'Normal'], [1.5, 'Fast'], [2.5, 'Rush']].map(([v, l]) => `<button data-v="${v}" aria-pressed="${speed === v}">${l}</button>`).join('')}</div></fieldset>
  <div class="row"><button class="big alt" data-a="sfx">Effects: ${Snd.prefs.sfx ? 'on' : 'off'}</button><button class="big alt" data-a="music">Music: ${Snd.prefs.music ? 'on' : 'off'}</button></div><div class="row"><button class="big alt" data-a="help">How to play</button><button class="big alt" data-a="quit">Save and quit</button></div><button class="big alt" data-a="resign">Abdicate</button>`);
}
function endScreen() {
  if (!G) return; const p = G.P[0], w = G.over.won; card(`<h2>${w ? 'Your sovereign stands alone' : `${p.ruler} has fallen`}</h2><p>${w ? `Every rival crown is broken. ${p.name} endures.` : 'Next time, keep them behind thick walls.'}</p><dl><dt>Length of reign</dt><dd>${Math.floor(G.tick / 600)} min</dd><dt>Enemies felled</dt><dd>${p.kills}</dd><dt>Losses</dt><dd>${p.lost}</dd><dt>Goods gathered</dt><dd>${Math.round(p.gathered)}</dd></dl><button class="big" data-a="again">Play again</button><div class="row"><button class="big alt" data-a="view">View the field</button><button class="big alt" data-a="home">Main menu</button></div>`);
}
function help() {
  scr.innerHTML = `<div class="page help"><h2>How to play</h2>
  <h3>Winning</h3><p>Every realm has one sovereign. When a sovereign dies, their realm collapses. Be the last one standing. A sovereign inside a keep cannot be hurt until the keep falls.</p>
  <h3>Touch</h3><p>Drag to look around, pinch to zoom. Tap a unit to select it, double tap to select all of that kind. Hold, then drag, to draw a selection box. With units selected, tap ground, a foe, trees, berries, gold or a building site to give the order.</p>
  <h3>Mouse and keys</h3><p>Left click or drag selects, right click orders, wheel zooms, WASD pans. Space finds your sovereign, full stop finds idle settlers, Q selects troops, F then click attacks on the way. Ctrl with a number saves a group.</p>
  <h3>Growing</h3><p>Keep training settlers. Build houses before you run out of room. Put timber yards beside forests and mining lodges beside ore. Two different Hearth Age buildings let you advance, such as a mill and a barracks.</p>
  <h3>Counters</h3><p>Spearmen beat riders. Riders beat archers. Archers beat infantry. Javelineers beat archers. Swordsmen beat spearmen. Rams and stonethrowers break keeps, so guard them.</p>
  <h3>Decrees</h3>${Object.values(DECREES).map(d => `<p><b>${d.name}.</b> ${d.desc}.</p>`).join('')}<p>A decree only works while your sovereign is outside, so each one is a risk.</p>
  <button class="big" data-a="back">Back</button></div>`; scr.scrollTop = 0;
}
async function install() {
  if (installEvt) { installEvt.prompt(); await installEvt.userChoice; installEvt = null; return; } const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  card(`<h2>Install Oathkeep</h2><p>${ios ? 'In Safari, tap Share, then "Add to Home Screen". It then runs full screen and works offline.' : 'Open your browser menu and choose "Install app" or "Add to Home screen". It then runs full screen and works offline.'}${isSecureContext ? '' : ' Installing needs a secure (https) address, which this page does not have.'}</p><button class="big" data-a="back">Back</button>`);
}
scr.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; Snd.play('tap'); const top = scr.scrollTop;
  if (b.dataset.civ) { opt.civ = b.dataset.civ; title(); scr.scrollTop = top; return; }
  if (b.dataset.v) { const k = b.parentNode.dataset.k; if (k === 'speed') { speed = +b.dataset.v; store.set('oathkeep.speed', speed); return pauseMenu(); } opt[k] = k === 'foes' ? +b.dataset.v : b.dataset.v; title(); scr.scrollTop = top; return; }
  const snd = () => store.set('oathkeep.snd', JSON.stringify(Snd.prefs));
  ({
    start, again: start, resume: resumeGame, help, install, home: title, view: () => { scr.innerHTML = ''; }, back: () => (G ? pauseMenu() : title()), quit: () => { save(); title(); },
    cont() { try { begin(Sim.load(store.get(KEY))); } catch (err) { console.error(err); store.del(KEY); title(); } }, sfx() { Snd.prefs.sfx = !Snd.prefs.sfx; snd(); pauseMenu(); }, music() { Snd.setMusic(!Snd.prefs.music); snd(); pauseMenu(); },
    resign() { if (b.dataset.sure) { resumeGame(); Sim.kill(G, Sim.sovereignOf(G, 0)); events(); } else { b.dataset.sure = 1; b.textContent = 'Tap again to end your reign'; } },
  })[b.dataset.a]?.();
});
$('#menuBtn').addEventListener('click', () => { if (G?.over) endScreen(); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
title();
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__ok = { get G() { return G; }, view, ui, Sim, begin, set speed(v) { speed = v; } }; // debugging handle, local only
