// Data loading (gzip packs, cached) and scripture reference utilities.
import { BOOKS, GROUPS, ALIAS } from './books.js';
export { BOOKS, GROUPS };

const cache = new Map();
async function gunzip(buf) {
  if (self.DecompressionStream) {
    try {
      const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Uint8Array(await new Response(s).arrayBuffer());
    } catch (e) { /* fall through */ }
  }
  const m = await import('./vendor/fflate.js');
  return m.gunzipSync(buf);
}
async function fetchPack(path) {
  const res = await fetch('data/' + path + '.json.gz');
  if (!res.ok) throw new Error('Could not load ' + path);
  let bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = await gunzip(bytes);
  return JSON.parse(new TextDecoder().decode(bytes));
}
export function load(path) {
  if (!cache.has(path)) {
    const p = fetchPack(path).catch(e => { cache.delete(path); throw e; });
    cache.set(path, p);
  }
  return cache.get(path);
}

// ---- verse ids: book*1e6 + chapter*1e3 + verse ----
export const vid = (b, c, v) => b * 1000000 + c * 1000 + v;
export const B = id => Math.floor(id / 1000000);
export const C = id => Math.floor(id / 1000) % 1000;
export const V = id => id % 1000;
export const code = b => BOOKS[b - 1][0];
export const bname = b => BOOKS[b - 1][1];
export const bshort = b => BOOKS[b - 1][2];
export const bgroup = b => BOOKS[b - 1][3];
export const nch = b => BOOKS[b - 1][4].length;
export const nv = (b, c) => BOOKS[b - 1][4][c - 1] || 0;
export const gcol = b => `var(--g${bgroup(b)})`;

const chapStart = []; let total = 0;
BOOKS.forEach((bk, i) => { chapStart[i] = []; bk[4].forEach((n, c) => { chapStart[i][c] = total; total += n; }); });
export const TOTAL = total;
export const ord = id => chapStart[B(id) - 1][C(id) - 1] + V(id) - 1;
export function fromOrd(n) {
  let b = 0; while (b < 65 && chapStart[b + 1][0] <= n) b++;
  const cs = chapStart[b]; let c = 0; while (c < cs.length - 1 && cs[c + 1] <= n) c++;
  return vid(b + 1, c + 1, n - cs[c] + 1);
}
export function nextCh(b, c) { if (c < nch(b)) return [b, c + 1]; if (b < 66) return [b + 1, 1]; return null; }
export function prevCh(b, c) { if (c > 1) return [b, c - 1]; if (b > 1) return [b - 1, nch(b - 1)]; return null; }

export function fmt(s, e, short) {
  if (Array.isArray(s)) { short = e; e = s[1]; s = s[0]; }
  if (typeof e === 'boolean') { short = e; e = undefined; }
  const b = B(s), c = C(s), v = V(s);
  let name = short ? bshort(b) : bname(b);
  if (!short && b === 19) name = 'Psalm';
  let out = name + ' ' + c + (v ? ':' + v : '');
  if (e && e !== s) {
    if (C(e) === c) out += '–' + V(e);
    else out += '–' + C(e) + (V(e) ? ':' + V(e) : '');
  }
  return out;
}
export function parseR(r) { // "s" or "s-e" from data-r
  const p = String(r).split('-').map(Number);
  return [p[0], p[1] || p[0]];
}
export function parseRef(q) {
  const m = String(q).trim().toLowerCase().match(/^([1-3]?\s*[a-z][a-z .]*?)\.?\s*(\d{1,3})?(?:\s*[:.,v ]\s*(\d{1,3}))?(?:\s*[-–]\s*(\d{1,3}))?$/);
  if (!m) return null;
  const b = ALIAS[m[1].replace(/[^a-z0-9]/g, '')];
  if (!b) return null;
  let c = m[2] ? +m[2] : 1, v = m[3] ? +m[3] : 0, v2 = m[4] ? +m[4] : 0;
  if (nch(b) === 1 && m[2] && !m[3] && +m[2] > 1) { v = +m[2]; c = 1; }
  if (c < 1 || c > nch(b)) return null;
  if (v > nv(b, c)) return null;
  if (v2 && (v2 <= v || v2 > nv(b, c))) v2 = 0;
  return { b, c, v, v2, bookOnly: !m[2] };
}
// expand a range into verse ids (same book), capped
export function expand(s, e, cap = 120) {
  const out = []; const b = B(s);
  let c = C(s), v = V(s) || 1;
  const ec = e ? C(e) : c, ev = e ? (V(e) || nv(b, ec)) : (V(s) ? V(s) : nv(b, c));
  while (out.length < cap && (c < ec || (c === ec && v <= ev))) {
    if (v > nv(b, c)) { c++; v = 1; if (c > nch(b)) break; continue; }
    out.push(vid(b, c, v)); v++;
  }
  return out;
}

// ---- verse text ----
export const T = {};
export const TR = { bsb: 'Berean Standard Bible', kjv: 'King James Version', nheb: 'New Heart English Bible' };
export async function ensureText(tr = 'bsb') { if (!T[tr]) T[tr] = await load('txt/' + tr); return T[tr]; }
export function text(id, tr = 'bsb') {
  const t = T[tr]; if (!t) return '';
  const ch = t[code(B(id))][C(id) - 1];
  return (ch && ch[V(id) - 1]) || '';
}
export function passage(s, e, tr = 'bsb', cap = 12) {
  const ids = expand(s, e, cap + 1); const more = ids.length > cap;
  return { ids: ids.slice(0, cap), more };
}
export const TOKRE = /[A-Za-z0-9À-ɏ]+(?:[’ʼ'][A-Za-z]+)*/g;

// ---- Hebrew / Greek grammar codes in plain words ----
const G_POS = { N: 'Noun', V: 'Verb', A: 'Adjective', T: 'Article', P: 'Personal pronoun', R: 'Relative pronoun', C: 'Reciprocal pronoun', D: 'Demonstrative pronoun', K: 'Correlative pronoun', I: 'Interrogative pronoun', X: 'Indefinite pronoun', Q: 'Correlative or interrogative pronoun', F: 'Reflexive pronoun', S: 'Possessive pronoun', ADV: 'Adverb', CONJ: 'Conjunction', COND: 'Conditional', PRT: 'Particle', PREP: 'Preposition', INJ: 'Interjection', ARAM: 'Aramaic word', HEB: 'Hebrew word', 'N-PRI': 'Proper noun', 'A-NUI': 'Numeral', 'N-LI': 'Letter', 'N-OI': 'Noun' };
const G_CASE = { N: 'nominative (subject)', G: 'genitive (of…)', D: 'dative (to / for…)', A: 'accusative (object)', V: 'vocative (address)' };
const G_NUM = { S: 'singular', P: 'plural' }, G_GEN = { M: 'masculine', F: 'feminine', N: 'neuter' };
const G_TENSE = { P: 'present', I: 'imperfect', F: 'future', A: 'aorist', R: 'perfect', L: 'pluperfect', '2A': 'aorist', '2F': 'future', '2R': 'perfect', '2L': 'pluperfect', '2P': 'present' };
const G_VOICE = { A: 'active', M: 'middle', P: 'passive', E: 'middle or passive', D: 'middle (deponent)', O: 'passive (deponent)', N: 'middle or passive (deponent)', Q: 'active', X: '' };
const G_MOOD = { I: 'indicative', S: 'subjunctive', O: 'optative', M: 'imperative', N: 'infinitive', P: 'participle', R: 'imperative participle' };
function greekMorph(m) {
  if (G_POS[m]) return G_POS[m];
  const p = m.split('-');
  if (p[0] === 'V' && p[1]) {
    let t = p[1], tense, i = 0;
    if (t[0] === '2') { tense = G_TENSE[t.slice(0, 2)]; i = 2; } else { tense = G_TENSE[t[0]]; i = 1; }
    const voice = G_VOICE[t[i]] || '', mood = G_MOOD[t[i + 1]] || '';
    const out = ['Verb', tense, voice, mood].filter(Boolean);
    if (p[2]) {
      if (/^[123][SP]$/.test(p[2])) out.push(({ 1: '1st', 2: '2nd', 3: '3rd' })[p[2][0]] + ' person ' + G_NUM[p[2][1]]);
      else if (p[2].length >= 3) out.push(G_CASE[p[2][0]], G_NUM[p[2][1]], G_GEN[p[2][2]]);
    }
    return out.filter(Boolean).join(', ');
  }
  const out = [G_POS[p[0]] || p[0]];
  const x = p[1] || '';
  if (/^[123]/.test(x)) { out.push(({ 1: '1st', 2: '2nd', 3: '3rd' })[x[0]] + ' person'); if (x[1]) out.push(G_CASE[x[1]]); if (x[2]) out.push(G_NUM[x[2]]); }
  else if (x.length >= 2) { out.push(G_CASE[x[0]], G_NUM[x[1]]); if (x[2]) out.push(G_GEN[x[2]]); }
  if (p[2] === 'C') out.push('comparative'); if (p[2] === 'S') out.push('superlative');
  return out.filter(Boolean).join(', ');
}
const H_STEM = { q: 'Qal (simple action)', N: 'Niphal (passive or reflexive)', p: 'Piel (intensive)', P: 'Pual (intensive passive)', h: 'Hiphil (causative)', H: 'Hophal (causative passive)', t: 'Hithpael (reflexive)', o: 'Polel', O: 'Polal', r: 'Hithpolel', m: 'Poel', M: 'Poal', k: 'Palel', K: 'Pulal', Q: 'Qal passive', l: 'Pilpel', L: 'Polpal', f: 'Hithpalpel', D: 'Nithpael', j: 'Pealal', i: 'Pilel', u: 'Hothpaal', c: 'Tiphil', v: 'Hishtaphel', w: 'Nithpalel', y: 'Nithpoel', z: 'Hithpoel' };
const A_STEM = { q: 'Peal (simple action)', Q: 'Peil (simple passive)', u: 'Hithpeel', p: 'Pael (intensive)', P: 'Ithpaal', M: 'Hithpaal', a: 'Aphel (causative)', h: 'Haphel (causative)', s: 'Saphel', e: 'Shaphel', H: 'Hophal', i: 'Ithpeel', t: 'Hishtaphel', v: 'Ishtaphel', w: 'Hithaphel', o: 'Polel', z: 'Ithpoel', r: 'Hithpolel', f: 'Hithpalpel', b: 'Hephal', c: 'Tiphel', m: 'Poel', l: 'Palpel', L: 'Ithpalpel', O: 'Ithpolel', G: 'Ittaphal' };
const H_TYPE = { p: 'perfect (completed)', q: 'sequential perfect', i: 'imperfect (ongoing or future)', w: 'sequential imperfect (narrative past)', h: 'cohortative', j: 'jussive', v: 'imperative (command)', r: 'participle', s: 'passive participle', a: 'infinitive absolute', c: 'infinitive construct' };
const H_PER = { 1: '1st person', 2: '2nd person', 3: '3rd person' }, H_GEN = { m: 'masculine', f: 'feminine', b: 'masculine or feminine', c: 'common' }, H_NUM = { s: 'singular', p: 'plural', d: 'dual' }, H_ST = { a: 'absolute', c: 'construct (joined to the next word)', d: 'determined' };
function hebMorph(m) {
  const aram = m[0] === 'A'; m = m.slice(1);
  const pos = m[0], r = m.slice(1), out = [];
  if (pos === 'V') {
    out.push('Verb', (aram ? A_STEM : H_STEM)[r[0]] || '', H_TYPE[r[1]] || '');
    let i = 2;
    if (H_PER[r[i]]) { out.push(H_PER[r[i]]); i++; }
    if (H_GEN[r[i]]) { out.push(H_GEN[r[i]]); i++; }
    if (H_NUM[r[i]]) { out.push(H_NUM[r[i]]); i++; }
    if (H_ST[r[i]]) out.push(H_ST[r[i]]);
  } else if (pos === 'N' || pos === 'A') {
    out.push(pos === 'A' ? ({ a: 'Adjective', c: 'Cardinal number', g: 'Adjective (of a people)', o: 'Ordinal number' }[r[0]] || 'Adjective') : ({ c: 'Noun', g: 'Noun (of a people)', p: 'Proper name', t: 'Title' }[r[0]] || 'Noun'));
    let i = 1;
    if (H_GEN[r[i]]) { out.push(H_GEN[r[i]]); i++; }
    if (H_NUM[r[i]]) { out.push(H_NUM[r[i]]); i++; }
    if (H_ST[r[i]]) out.push(H_ST[r[i]]);
  } else {
    out.push({ C: 'Conjunction', D: 'Adverb', P: 'Pronoun', R: 'Preposition', S: 'Suffix', T: 'Particle' }[pos] || 'Word');
    if (pos === 'T') out.push({ a: 'affirmation', d: 'definite article', e: 'exhortation', i: 'interrogative', j: 'interjection', m: 'demonstrative', n: 'negative', o: 'direct object marker', r: 'relative', c: 'conjunction' }[r[0]] || '');
    if (pos === 'P') { out.push({ d: 'demonstrative', f: 'indefinite', i: 'interrogative', p: 'personal', r: 'relative' }[r[0]] || ''); let i = 1; if (H_PER[r[i]]) { out.push(H_PER[r[i]]); i++; } if (H_GEN[r[i]]) { out.push(H_GEN[r[i]]); i++; } if (H_NUM[r[i]]) out.push(H_NUM[r[i]]); }
  }
  if (aram) out.push('Aramaic');
  return out.filter(Boolean).join(', ');
}
export function morph(m, strong) {
  if (!m) return '';
  try { return strong[0] === 'G' ? greekMorph(m) : hebMorph(m); } catch (e) { return ''; }
}
