// Copies only what players need into dist/ and stamps the offline cache with a
// content hash, so every release replaces the previous one.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist');
const icons = readdirSync('icons').filter(f => f.endsWith('.png')).map(f => 'icons/' + f);
const src = readdirSync('src').map(f => 'src/' + f);
const files = ['index.html', 'style.css', 'manifest.webmanifest', ...icons, ...src].sort();
const sw = readFileSync('sw.js', 'utf8'), hash = createHash('sha256').update(sw);
for (const f of files) { hash.update(f).update(readFileSync(f)); cpSync(f, 'dist/' + f); }
const build = hash.digest('hex').slice(0, 10), net = readFileSync('src/net.js', 'utf8'), netOut = net.replace("BUILD = 'dev'", `BUILD = '${build}'`);
if (net === netOut) throw new Error('BUILD marker not found in net.js');
if (net.includes('SUBDOMAIN')) throw new Error('put the relay address in net.js first (see relay/)');
writeFileSync('dist/src/net.js', netOut); // friends in one room must run the same version
const stamped = sw.replace("'oathkeep-1'", `'oathkeep-${build}'`);
if (stamped === sw) throw new Error('cache name not found in sw.js');
writeFileSync('dist/sw.js', stamped);
// every script must be in the offline list, and every listed file must exist
const list = new Function('self', 'caches', sw + ';return FILES')({ addEventListener() {} }, {});
for (const f of src) if (!list.includes(f)) throw new Error(`${f} is missing from sw.js`);
for (const f of list) if (f !== './' && !existsSync('dist/' + f)) throw new Error(`sw.js lists ${f}, which does not exist`);
console.log(`dist/ ready: ${files.length + 1} files`);
