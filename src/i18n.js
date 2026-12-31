// Languages. The English text is the key, so a missing line falls back to English.
import { UNITS, BLDS, TECHS, AGES, DECREES, CIVS, DIFFS, MAPS, SCENS, WILD, RES_NAME, SAYS } from './data.js';
import it from './lang-it.js';
import pr from './lang-pr.js';
export const LANGS = { en: 'English', it: 'Italiano', pr: 'Pramzàn' };
export const DICTS = { it, pr };
const HTML = { en: 'en', it: 'it', pr: 'egl' }; // egl: Emilian
// every name and description in the game data, kept in English so it can be switched back
export const FIELDS = [];
for (const set of [UNITS, BLDS, TECHS, AGES, DECREES, CIVS, DIFFS, MAPS, WILD, SAYS, SCENS, ...Object.values(SCENS).map(s => s.who), ...Object.values(MAPS).map(m => m.villages || [])]) for (const o of Object.values(set)) for (const f of ['name', 'desc', 'full', 'perk', 'lore', 'lead', 'brief', 'goal', 'razed', 'held', 'lost', 'all', 'few', 'town0']) if (o[f]) FIELDS.push([o, f, o[f]]);
for (const r in RES_NAME) FIELDS.push([RES_NAME, r, RES_NAME[r]]);
export let lang = 'en';
export const tr = (s, v) => { const o = DICTS[lang]?.[s] ?? s; return v ? o.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m) : o; };
export function setLang(l) { lang = Object.hasOwn(LANGS, l) ? l : 'en'; for (const [o, f, en] of FIELDS) o[f] = tr(en); if (typeof document !== 'undefined') document.documentElement.lang = HTML[lang]; }
export const guessLang = list => ((list || []).map(l => String(l).slice(0, 2).toLowerCase()).find(l => l === 'it' || l === 'en') || 'en');
