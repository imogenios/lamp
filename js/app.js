// Lamp — start-up, the five places (Read, Search, Notes, Desk, Explore), offline library.
import { $, $$, h, icon, closeSheets, closePop, toast } from './ui.js';
import * as D from './data.js';
import { S, init as storeInit } from './store.js';
import { app } from './bus.js';
import * as reader from './reader.js';
import { applySettings } from './sheets.js';
import './audio.js';

const VIEWS = [['read', 'Read'], ['search', 'Search'], ['notes', 'Notes'], ['desk', 'Desk'], ['explore', 'Explore']];
const MODS = { search: () => import('./search.js'), notes: () => import('./notes.js'), desk: () => import('./desk.js'), explore: () => import('./explore.js') };
const mods = {};
let current = 'read';

app.view = () => current;
app.closeSheets = closeSheets;
app.clearSel = () => reader.clearSel();
async function mod(name) {
  if (!mods[name]) { mods[name] = await MODS[name](); mods[name].mount($('#v-' + name)); }
  return mods[name];
}
app.mod = mod;
app.show = async (name, arg) => {
  if (name !== current) {
    closePop(); if (current === 'read') reader.clearSel();
    current = name;
    for (const [v] of VIEWS) $('#v-' + v).hidden = v !== name;
    $$('#rail .rb').forEach(b => b.classList.toggle('on', b.dataset.go === name));
    $('#app').dataset.view = name;
  }
  if (name === 'read') { requestAnimationFrame(() => app.relayout()); return; }
  try { const m = await mod(name); if (m.show) m.show(arg); }
  catch (e) { console.error(e); toast('That part could not open. Check the connection and try again.'); }
};
app.pin = async ids => { const m = await mod('desk'); m.pin(ids); };
app.pinWord = async w => { const m = await mod('desk'); m.pinWord(w); };
app.person = async i => { const m = await mod('explore'); m.person(i); };
app.place = async i => { const m = await mod('explore'); m.place(i); };
app.mapPlaces = async (list, title) => { const m = await mod('explore'); app.show('explore'); m.mapPlaces(list, title); };

function rail() {
  const r = $('#rail');
  for (const [v, label] of VIEWS) r.append(h('button', { class: 'rb' + (v === 'read' ? ' on' : ''), data: { go: v }, html: icon(v) + `<span>${label}</span>`, onclick: () => app.show(v) }));
}

// one handler for every scripture link outside the page itself
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a.x[data-r]');
  if (a && !a.closest('.pagewrap')) { e.preventDefault(); app.refPop(a.dataset.r, e.clientX, e.clientY); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closePop(); const l = $('#layer'); if (l.childElementCount) closeSheets(); } });
// keep iOS from zooming the whole app
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

// ---------- offline library ----------
const off = { total: 0, done: 0, state: 'idle' };
app.offlineText = () => off.state === 'done' ? 'Saved on this device. Lamp opens without the internet.'
  : off.state === 'saving' ? `Saving the library to this device: ${Math.round(off.done / Math.max(1, off.total) * 100)}%`
  : off.state === 'failed' ? 'Part of the library is not saved yet. It will finish next time Lamp is open with the internet on.' : '';
function paintOffline() { const el = $('#offline-line'); if (el) el.textContent = app.offlineText(); }
async function saveLibrary() {
  if (!('caches' in window) || !navigator.serviceWorker) return;
  try {
    const man = await (await fetch('data/manifest.json', { cache: 'no-cache' })).json();
    const cache = await caches.open('lamp-data-' + man.v);
    off.total = man.files.length; off.state = 'saving';
    for (const f of man.files) {
      const url = 'data/' + f;
      if (!(await cache.match(url))) { const res = await fetch(url); if (!res.ok) throw new Error(url); await cache.put(url, res); }
      off.done++; if (off.done % 8 === 0) paintOffline();
    }
    await cache.put('data/manifest.json', new Response(JSON.stringify(man), { headers: { 'Content-Type': 'application/json' } }));
    off.state = 'done'; paintOffline();
    for (const k of await caches.keys()) if (k.startsWith('lamp-data-') && k !== 'lamp-data-' + man.v) caches.delete(k);
  } catch (e) { off.state = 'failed'; paintOffline(); }
}

async function main() {
  await storeInit();
  applySettings(); rail(); reader.init();
  D.load('names').then(n => {
    const P = [], L = [];
    for (const r of n) { if (r[0] === 'p') P[r[2]] = r[1]; else if (r[0] === 'l') L[r[2]] = r[1]; }
    app.names = { p: i => P[i] || '', l: i => L[i] || '', all: n };
  }).catch(() => {});
  let target = null;
  if (location.hash.length > 1) { const r = D.parseRef(decodeURIComponent(location.hash.slice(1)).replace(/[._+]/g, ' ')); if (r) target = r; }
  if (target) { S.pos = { b: target.b, c: target.c, v: target.v }; history.replaceState(null, '', location.pathname); }
  try { await reader.start(); }
  catch (e) { console.error(e); $('#v-read').append(h('p', { class: 'empty', text: 'Lamp could not open the Bible text. Connect to the internet once, then open Lamp again.' })); }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    try { await navigator.serviceWorker.register('sw.js'); } catch (e) { /* not installable here */ }
    setTimeout(saveLibrary, 3500);
  }
}
main();
