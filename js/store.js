// Everything she makes (highlights, notes, markers, papers, settings) lives on this device in IndexedDB.
const DEF = {
  set: { fs: 0, font: 'literata', theme: 'paper', lh: 1.62, dim: 0, warm: 0, turn: 'flip', red: true, pen: 1, rate: 1, voice: '', foot: 'jfb', footSize: '', plain: false },
  pos: { b: 1, c: 1, v: 1 },
  hl: {},        // verseId -> colour 1..5
  notes: [],     // {id, v:[ids], text, ink, tags:[], ts}
  bm: [],        // {v, ts, label}
  docs: [],      // desk papers
  trail: [],     // back stack of verse ids
  plans: {},     // planId -> {start, done:{day:true}}
  words: [],     // personal word list: {k:'G26', ts}
  recent: [],    // recent searches
  read: {},      // "b.c" -> ts  (chapters opened)
};
export const S = JSON.parse(JSON.stringify(DEF));
let db = null;
const timers = {};

function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('lamp', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
function idb(mode, fn) {
  return new Promise((res, rej) => {
    const tx = db.transaction('kv', mode); const st = tx.objectStore('kv');
    const rq = fn(st);
    tx.oncomplete = () => res(rq && rq.result);
    tx.onerror = () => rej(tx.error);
  });
}
export async function init() {
  try {
    db = await openDB();
    const keys = Object.keys(DEF);
    const vals = await Promise.all(keys.map(k => idb('readonly', st => st.get(k))));
    keys.forEach((k, i) => {
      if (vals[i] == null) return;
      S[k] = (k === 'set') ? Object.assign({}, DEF.set, vals[i]) : vals[i];
    });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch (e) {
    db = null;
    try { const raw = localStorage.getItem('lamp'); if (raw) Object.assign(S, JSON.parse(raw)); } catch (_) { /* memory only */ }
  }
}
function write(k) {
  if (db) return idb('readwrite', st => st.put(S[k], k)).catch(() => {});
  try { localStorage.setItem('lamp', JSON.stringify(S)); } catch (_) { /* ignore */ }
}
export function save(k) { clearTimeout(timers[k]); timers[k] = setTimeout(() => write(k), 250); }
export function flush() { for (const k in timers) { clearTimeout(timers[k]); write(k); delete timers[k]; } }
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
addEventListener('pagehide', flush);

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function exportAll() {
  const out = { app: 'lamp', version: 1, saved: new Date().toISOString() };
  for (const k in DEF) out[k] = S[k];
  return JSON.stringify(out);
}
export function importAll(json) {
  const d = JSON.parse(json);
  if (!d || d.app !== 'lamp') throw new Error('This is not a Lamp backup file.');
  for (const k in DEF) if (d[k] != null && typeof d[k] === typeof DEF[k]) { S[k] = (k === 'set') ? Object.assign({}, DEF.set, d[k]) : d[k]; write(k); }
}
// notes helpers
export const notesFor = v => S.notes.filter(n => n.v.includes(v));
export const isMarked = v => S.bm.some(b => b.v === v);
