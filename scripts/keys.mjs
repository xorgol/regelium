// lists every translatable line in the game, for writing or checking a language
import { readFileSync } from 'node:fs';
import { FIELDS } from '../src/i18n.js';
export function keys() {
  const out = new Set(FIELDS.map(f => f[2])), unq = s => s.replace(/\\(.)/g, '$1');
  for (const f of ['main', 'ui', 'sim', 'wars']) { const s = readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'); for (const m of s.matchAll(/\btr\(([^{}\n]*?)(?:, \{|\))/g)) for (const q of m[1].matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)) out.add(unq(q[1] ?? q[2])); for (const m of s.matchAll(/\btr\(('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g)) out.add(unq(m[1].slice(1, -1))); for (const m of s.matchAll(/s\.ais > 1 \? '([^']+)' : '([^']+)'/g)) { out.add(m[1]); out.add(m[2]); } }
  const n = readFileSync(new URL('../src/net.js', import.meta.url), 'utf8'); for (const m of n.matchAll(/'([A-Z][^'\n]* [^'\n]*[.])'/g)) out.add(m[1]); out.add('Reconnecting to the host'); out.add('Your friend sent you this code. Tap join.');
  return [...out];
}
if (process.argv[1]?.endsWith('keys.mjs')) console.log(keys().join('\n'));
