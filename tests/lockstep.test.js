import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../src/dmath.js';
import { newGame, step, save, load, apply, checksum, takeover, sovereignOf } from '../src/sim.js';

test('shared maths agrees with the built-in maths', () => {
  for (let i = -4000; i <= 4000; i++) { const x = i * .0137, y = Math.sin(i) * 9; assert.ok(Math.abs(D.sin(x) - Math.sin(x)) < 1e-9); assert.ok(Math.abs(D.cos(x) - Math.cos(x)) < 1e-9); assert.ok(Math.abs(D.atan2(y, x) - Math.atan2(y, x)) < 1e-9, `${y} ${x}`); }
});
test('two copies of a match stay identical', () => {
  const G = newGame({ humans: [{ civ: 'landi', nick: 'A' }, { civ: 'rossi', nick: 'B' }], foes: 1, diff: 'knight', map: 'heath', seed: 4 }), s = save(G), A = load(s), B = load(s);
  B.human = 1; for (let i = 0; i < 5000; i++) { step(A); step(B); A.ev.length = B.ev.length = 0; if (i % 100 === 0) assert.equal(checksum(A), checksum(B), 'tick ' + i); }
  const A2 = load(save(A)), B2 = load(save(A)); for (let i = 0; i < 600; i++) { step(A2); step(B2); } assert.equal(checksum(A2), checksum(B2));
});
test('hostile or broken orders are refused without harm', () => {
  const G = newGame({ humans: [{ civ: 'landi' }, { civ: 'rossi' }], foes: 0, diff: 'knight', map: 'heath', seed: 4 }), before = checksum(G), foe = G.units.filter(u => u.o === 1).map(u => u.id), hall = G.blds.find(b => b.t === 'hall' && b.o === 0).id;
  for (const c of [null, 5, 'x', {}, { t: '__proto__' }, { t: 'move', ids: foe, x: 5, y: 5 }, { t: 'move', ids: 'zz', x: NaN, y: 1 }, { t: 'scrap', ids: foe }, { t: 'train', ids: [hall], kind: 'unit', key: 'constructor' }, { t: 'train', ids: [hall], kind: 'unit', key: 'lancer' }, { t: 'train', ids: [hall], kind: 'unit', key: 'sovereign' }, { t: 'place', b: 'toString', at: [[1, 1]] }, { t: 'place', b: 'house', at: [['a', {}], [1.5, 2], null] }, { t: 'gather', ids: [1], tile: 'x' }, { t: 'swap', r: 'gold', buy: 1 }, { t: 'decree', key: 'nope' }, { t: 'cancel', ids: [hall], i: -1 }]) apply(G, 0, c);
  apply(G, 9, { t: 'resign' }); assert.equal(checksum(G), before); assert.ok(sovereignOf(G, 1)); step(G);
});
test('a fallen player does not end the match for the rest; leavers go to the computer', () => {
  const G = newGame({ humans: [{ civ: 'landi' }, { civ: 'rossi' }, { civ: 'pallavicino' }], foes: 0, diff: 'knight', map: 'heath', seed: 4 });
  apply(G, 0, { t: 'resign' }); assert.equal(G.over, null); takeover(G, 1, true); assert.ok(G.P[1].ai); for (let i = 0; i < 300; i++) step(G); takeover(G, 1, false); assert.equal(G.P[1].ai, null);
  apply(G, 1, { t: 'resign' }); assert.equal(G.over.winner, 2);
});
