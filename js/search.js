// Search: a reference, a word or phrase, a person, a place or a topic. Answers as she types.
import { $, $$, h, esc, icon, debounce, toast } from './ui.js';
import * as D from './data.js';
import { S, save } from './store.js';
import { app } from './bus.js';

let worker = null, seq = 0; const waits = new Map();
export function ask(q, from, to) {
  if (!worker) { worker = new Worker('js/worker.js'); worker.onmessage = e => { const m = e.data; if (m.type === 'r' && waits.has(m.n)) { waits.get(m.n)(m); waits.delete(m.n); } }; worker.postMessage({ type: 'init', codes: D.BOOKS.map(b => b[0]) }); }
  return new Promise(res => { const n = ++seq; waits.set(n, res); worker.postMessage({ type: 'q', n, q, from, to }); });
}
app.ask = ask;
export function marker(terms) {
  if (!terms || !terms.length) return t => esc(t);
  const rx = new RegExp('(^|[^A-Za-z])(' + terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’ʼ]")).join('|') + ')([A-Za-z]*)', 'gi');
  return t => esc(t).replace(rx, '$1<mark>$2$3</mark>');
}
export function nameHits(q, max = 8) {
  const all = app.names && app.names.all; if (!all || q.length < 2) return [];
  const lq = q.toLowerCase(), out = [];
  for (const r of all) { const n = r[1].toLowerCase(); if (n === lq) out.push([0, r]); else if (n.startsWith(lq)) out.push([1, r]); else if (lq.length > 3 && n.includes(lq)) out.push([2, r]); }
  out.sort((a, b) => a[0] - b[0] || b[1][3] - a[1][3] || a[1][1].length - b[1][1].length);
  return out.slice(0, max).map(x => x[1]);
}
const KIND = { p: 'Person', l: 'Place', t: 'Topic', d: 'Dictionary' };
export function openName(r) {
  if (r[0] === 'p') app.person(r[2]); else if (r[0] === 'l') app.place(r[2]);
  else app.mod('explore').then(m => (r[0] === 't' ? m.topic(r[2]) : m.dict(r[2])));
}

let root, input, out, scope = 0, last = null, shown = 0;
export function mount(el) {
  root = el;
  input = h('input', { class: 'field', type: 'search', placeholder: 'A word, a phrase, a name, or John 3:16', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': 'Search the Bible' });
  const clr = h('button', { class: 'clr', 'aria-label': 'Clear', text: '×', hidden: true, onclick: () => { input.value = ''; run(); input.focus(); } });
  out = h('div', { class: 'col' });
  root.append(h('div', { class: 's-top' }, h('div', { class: 's-in' }, h('span', { html: icon('search') }), input, clr)), h('div', { class: 'pad' }, out));
  const go = debounce(run, 110);
  input.addEventListener('input', () => { clr.hidden = !input.value; go(); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { remember(); const r = D.parseRef(input.value); if (r && !r.bookOnly) app.go(D.vid(r.b, r.c, r.v)); input.blur(); } });
  ask('light'); // warm the engine
  run();
}
export function show(arg) {
  if (arg && arg.q != null) { input.value = arg.q; $('.clr', root).hidden = !arg.q; run(); }
  if (!matchMedia('(pointer:coarse)').matches || !input.value) setTimeout(() => input.focus(), 50);
}
function remember() {
  const q = input.value.trim(); if (q.length < 2) return;
  S.recent = [q].concat(S.recent.filter(x => x.toLowerCase() !== q.toLowerCase())).slice(0, 14); save('recent');
}
async function run() {
  const q = input.value.trim();
  if (!q) {
    out.innerHTML = '';
    if (S.recent.length) out.append(h('div', { class: 'sec', text: 'Recent' }), h('div', { class: 'chips', style: 'margin-top:12px' }, ...S.recent.map(r => h('button', { class: 'chip', text: r, onclick: () => show({ q: r }) }))));
    return;
  }
  const my = q;
  await D.ensureText('bsb');
  const here = app.here();
  const range = scope === 1 ? [1, 39] : scope === 2 ? [40, 66] : scope === 3 ? [here.b, here.b] : [1, 66];
  const r = q.length > 1 ? await ask(q, range[0], range[1]) : { ids: [], per: [], terms: [] };
  if (input.value.trim() !== my) return;
  last = r; shown = 0; out.innerHTML = '';
  const ref = D.parseRef(q);
  if (ref) out.append(h('button', { class: 'row-b', onclick: () => { remember(); app.go(D.vid(ref.b, ref.c, ref.v)); } }, h('span', { class: 'btn sm pri', text: 'Go to' }), h('span', { style: 'font:600 19px var(--read)', text: D.fmt(D.vid(ref.b, ref.c, ref.v), ref.v2 ? D.vid(ref.b, ref.c, ref.v2) : undefined) })));
  const names = nameHits(q);
  if (names.length) out.append(h('div', { class: 'chips', style: 'margin:14px 0 2px' }, ...names.map(n => h('button', { class: 'chip', onclick: () => { remember(); openName(n); } }, n[1], h('small', { text: KIND[n[0]] })))));
  if (q.length > 1 && !(ref && !r.ids.length)) {
    const mx = Math.max(1, ...r.per);
    const filt = h('div', { class: 'filters' }, ...[['Whole Bible', 0], ['Old Testament', 1], ['New Testament', 2], [D.bname(here.b), 3]].map(([t, v]) => h('button', { class: 'chip' + (scope === v ? ' on' : ''), text: t, onclick: () => { scope = v; run(); } })));
    out.append(h('div', { class: 'sec' }, `${r.ids.length.toLocaleString()} verse${r.ids.length === 1 ? '' : 's'}`, r.exact && r.exact < r.ids.length ? h('small', { text: `${r.exact} with the exact phrase first` }) : null,
      h('button', { class: 'more', text: 'Take to desk', onclick: () => { remember(); app.show('desk', { title: q }); } })), filt);
    if (r.ids.length > 12 && scope !== 3) {
      out.append(h('div', { class: 'heat' }, ...r.per.map((n, i) => h('i', { style: `height:${Math.max(3, n / mx * 100)}%;background:${n ? `var(--g${D.bgroup(i + 1)})` : 'var(--rule)'}`, title: `${D.bname(i + 1)}: ${n}`, onclick: () => jump(i + 1) }))),
        h('div', { class: 'heat-l' }, h('span', { text: 'Genesis' }), h('span', { text: 'Malachi · Matthew' }), h('span', { text: 'Revelation' })));
    }
    const list = h('div', { id: 's-list' }); out.append(list);
    const more = h('button', { class: 'btn', style: 'margin-top:14px', text: 'Show more', onclick: () => paint() });
    out.append(more);
    const paint = () => { const mk = marker(r.terms); r.ids.slice(shown, shown + 40).forEach(id => list.append(app.verseRow(id, { mark: mk }))); shown += 40; more.hidden = shown >= r.ids.length; };
    const jump = b => { const i = r.ids.findIndex(id => D.B(id) === b); if (i < 0) return; const sorted = r.ids.filter(id => D.B(id) === b); list.innerHTML = ''; const mk = marker(r.terms); list.append(h('div', { class: 'sub', style: 'margin:10px 0 0', text: `${D.bname(b)}: ${sorted.length}` })); sorted.slice(0, 120).forEach(id => list.append(app.verseRow(id, { mark: mk }))); more.hidden = true; };
    if (!r.ids.length && !ref && !names.length) list.append(h('p', { class: 'empty', text: `Nothing found for “${q}”. Try fewer words, or one main word.` }));
    paint();
  }
  out.addEventListener('click', remember, { once: true });
}
