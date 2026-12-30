// All sound is synthesised: short effects plus an endless plucked tune that is
// composed on the fly from a small set of modal phrases.
let ac, out, music, last = {}, timer; export const prefs = { sfx: true, music: true };
export function unlock() { if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination); music = ac.createGain(); music.gain.value = prefs.music ? .16 : 0; music.connect(ac.destination); nextAt = ac.currentTime + 1; timer = setInterval(compose, 400); }
export function setMusic(on) { prefs.music = on; if (music) music.gain.setTargetAtTime(on ? .16 : 0, ac.currentTime, .3); }
export const suspend = () => ac?.suspend(), resume = () => ac?.resume();
function env(g, t, a, v, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
function tone(f, d, v, type = 'sine', to, t = ac.currentTime, dest = out, a = .004) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, a, v, d); o.connect(g).connect(dest); o.start(t); o.stop(t + a + d + .05); }
let nb; function noise(d, v, f, q = 1, type = 'bandpass', t = ac.currentTime) { if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const x = nb.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; b.type = type; b.frequency.value = f; b.Q.value = q; env(g, t, .002, v, d); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + d + .05); }
const horn = (notes, v = .16) => { let t = ac.currentTime; for (const [f, d] of notes) { for (const k of [1, 2, 3]) tone(f * k, d, v / k / k, 'sawtooth', 0, t, out, .05); t += d * .8; } };
const S = {
  chop() { noise(.07, .35, 900, 2); tone(190, .06, .2, 'triangle', 90); }, mine() { tone(2100 + Math.random() * 500, .09, .07, 'triangle'); noise(.04, .2, 3200, 3); }, hoe() { noise(.08, .15, 500, 1); }, pickb() { noise(.05, .08, 2400, 2); }, hammer() { noise(.04, .25, 1500, 3); tone(420, .05, .12, 'square', 200); },
  hit() { tone(1500 + Math.random() * 900, .13, .07, 'square', 900); noise(.06, .22, 4000, 2); }, shoot() { noise(.13, .16, 1800, 1.5); tone(300, .07, .1, 'triangle', 120); }, sling() { noise(.3, .3, 500); tone(110, .25, .25, 'triangle', 60); }, ram() { tone(80, .25, .5, 'sine', 40); noise(.12, .3, 300); }, boom() { tone(70, .4, .5, 'sine', 30); noise(.3, .4, 250, .7); },
  die() { noise(.2, .16, 400, 1); tone(200, .18, .07, 'sawtooth', 90); }, collapse() { noise(.9, .5, 220, .6); tone(60, .7, .4, 'sine', 28); }, heal() { tone(880, .25, .04); }, trained() { tone(392, .12, .1, 'triangle'); tone(587, .2, .1, 'triangle', 0, ac.currentTime + .1); }, built() { for (const [i, f] of [392, 494, 587].entries()) tone(f, .22, .1, 'triangle', 0, ac.currentTime + i * .09); }, tech() { for (const [i, f] of [440, 554, 659, 880].entries()) tone(f, .3, .08, 'triangle', 0, ac.currentTime + i * .08); },
  age() { horn([[196, .35], [262, .35], [330, .35], [392, .9]]); }, alert() { horn([[294, .22], [294, .22], [220, .5]], .13); }, march() { horn([[147, .5], [139, .8]], .14); }, decree() { horn([[262, .2], [392, .6]]); }, fall() { horn([[220, .5], [208, .5], [175, .5], [147, 1.4]]); }, tap() { tone(620, .04, .06, 'triangle'); }, go() { tone(330, .06, .09, 'triangle', 440); }, no() { tone(170, .14, .12, 'square', 130); }, bell() { for (const f of [523, 1051, 1590]) tone(f, 1.2, .1); },
};
const GAP = { chop: .09, mine: .09, hoe: .2, hammer: .1, hit: .07, shoot: .08, die: .1, pickb: .2, heal: .5, trained: .3 };
export function play(k, v) { if (!ac || !prefs.sfx || ac.state !== 'running' || !S[k]) return; const t = ac.currentTime; if (t - (last[k] || -9) < (GAP[k] || .12)) return; last[k] = t; const g = out.gain.value; S[k](); }
// music: D dorian, walking phrases over a drone
const SC = [146.8, 164.8, 174.6, 196, 220, 246.9, 261.6, 293.7, 329.6, 349.2, 392, 440]; let nextAt = 0, deg = 7, bar = 0;
function pluck(f, t, v) { tone(f, 1.1, v, 'triangle', 0, t, music, .003); tone(f * 2, .5, v * .35, 'sine', 0, t, music, .003); }
function compose() {
  if (!ac || ac.state !== 'running' || !prefs.music) { if (ac) nextAt = Math.max(nextAt, ac.currentTime + .5); return; }
  while (nextAt < ac.currentTime + 1.2) {
    const b = .34, pat = [[2, 1, 1, 2], [1, 1, 1, 1, 2], [3, 1, 2], [2, 2, 1, 1]][Math.random() * 4 | 0], root = [0, 0, 3, 4, 1, 0][bar % 6]; let t = nextAt;
    if (bar % 8 < 6) { pluck(SC[root] / 2, t, .5); pluck(SC[root + 4] / 2, t + b * 3, .3); for (const l of pat) { deg += [-2, -1, -1, 1, 1, 2][Math.random() * 6 | 0]; if (deg < 3 || deg > 11) deg = 7; pluck(SC[deg], t, .42); t += l * b; } }
    nextAt += 6 * b; bar++;
  }
}
