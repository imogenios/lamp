// Explore: people, places, maps, the timeline, family trees, the Gospels side by side, threads, passages by need, plans.
import { $, $$, h, esc, icon, sheet, toast, debounce, popover, closePop, isPhone } from './ui.js';
import * as D from './data.js';
import { S, save } from './store.js';
import { app } from './bus.js';
import { HARMONY, PROPHECY, THREADS, NEEDS, JOURNEYS, SEAS, REGIONS, ERAS } from './curated.js';

let root, P = null, PL = null, EV = null, DICT = null, TOPICS = null;
const need = {
  P: async () => P || (P = await D.load('people')), PL: async () => PL || (PL = await D.load('places')), EV: async () => EV || (EV = await D.load('events')),
  DICT: async () => DICT || (DICT = await D.load('dict')), TOPICS: async () => TOPICS || (TOPICS = await D.load('topics')),
};
const yr = y => y == null ? '' : y < 0 ? `${-y} BC` : `AD ${y}`;
function ref1(str) { const r = D.parseRef(str); if (!r) return null; const s = D.vid(r.b, r.c, r.v || 1); return [s, r.v2 ? D.vid(r.b, r.c, r.v2) : (r.v ? s : D.vid(r.b, r.c, D.nv(r.b, r.c)))]; }
function refX(str) { // "Gen 22:7-14" or "Matt 8:31-9:1"
  const m = str.match(/^(.*?)(\d+):(\d+)-(\d+):(\d+)$/);
  if (m) { const b = D.parseRef(m[1].trim() + ' 1'); if (b) return [D.vid(b.b, +m[2], +m[3]), D.vid(b.b, +m[4], +m[5])]; }
  return ref1(str);
}
const link = (s, e, short) => `<a class="x" data-r="${s}${e && e !== s ? '-' + e : ''}">${esc(D.fmt(s, e, short))}</a>`;

export function mount(el) { root = el; home(); }
export function show() { }

function frame(title, back = home) {
  root.innerHTML = '';
  const body = h('div', { class: 'col' });
  root.append(h('div', { class: 'topline' }, back ? h('button', { class: 'back', html: icon('back') + (back === home ? 'Explore' : 'Back'), onclick: back }) : null, h('h1', { text: title })), h('div', { class: 'pad' }, body));
  return body;
}
function home() {
  root.innerHTML = '';
  const item = (g, t, s, fn) => h('button', { onclick: fn }, h('span', { class: 'sw', style: `background:var(--g${g})` }), h('span', null, h('div', { class: 't', text: t }), h('div', { class: 's', text: s })), h('span', { html: icon('go') }));
  const body = h('div', { class: 'col ex-nav' },
    h('div', { class: 'sec', text: 'People and places' }),
    item(4, 'People', 'Who they were, their families, every mention', peopleView),
    item(5, 'Places', 'Where things happened', placesView),
    item(2, 'Maps and journeys', 'Abraham, the Exodus, Jesus, Paul, the seven churches', () => mapView()),
    item(3, 'Family trees', 'From Adam to Jesus, one household at a time', () => treeView()),
    h('div', { class: 'sec', text: 'The story' }),
    item(1, 'Timeline', 'The events of Scripture in order', timelineView),
    item(4, 'The Gospels side by side', 'Where each event is told in Matthew, Mark, Luke and John', harmonyView),
    item(7, 'Promise and fulfilment', 'What the prophets said, and where it came to pass', prophecyView),
    item(6, 'Threads through the Bible', 'One theme followed from Genesis to Revelation', threadsView),
    h('div', { class: 'sec', text: 'For prayer and preaching' }),
    item(0, 'Passages by need', 'Comfort, hope, guidance, healing, thanksgiving and more', needsView),
    item(2, 'Topics', 'A topical index to the whole Bible', topicsView),
    item(1, 'Bible dictionary', 'People, places, customs and terms explained', dictView),
    h('div', { class: 'sec', text: 'Reading' }),
    item(5, 'Reading plans', 'A year, ninety days, or a month', plansView));
  root.append(h('div', { class: 'topline' }, h('h1', { text: 'Explore' })), h('div', { class: 'pad' }, body));
}

// ---------- lists you can search ----------
function searchList(body, { placeholder, count, rows }) {
  const inp = h('input', { class: 'field', type: 'search', placeholder, 'aria-label': placeholder, autocapitalize: 'off', autocomplete: 'off' });
  const list = h('ul', { class: 'rows' }), sub = h('div', { class: 'sub', style: 'margin:8px 0 2px' });
  const paint = () => { list.innerHTML = ''; const r = rows(inp.value.trim().toLowerCase()); sub.textContent = inp.value.trim() ? `${r.total} found` : count; r.items.forEach(x => list.append(x)); };
  inp.addEventListener('input', debounce(paint, 100));
  body.append(inp, sub, list); paint();
}
const li = (t, s, fn) => h('li', null, h('button', { class: 'main', onclick: fn }, h('div', { class: 't', text: t }), s ? h('div', { class: 's', text: s }) : null), h('span', { class: 'go', html: icon('go') }));
function ranked(arr, q, nameOf, weightOf, max = 70) {
  let idx = arr.map((_, i) => i);
  if (q) idx = idx.filter(i => nameOf(arr[i]).toLowerCase().includes(q)).sort((a, b) => (nameOf(arr[a]).toLowerCase().startsWith(q) ? 0 : 1) - (nameOf(arr[b]).toLowerCase().startsWith(q) ? 0 : 1) || weightOf(arr[b]) - weightOf(arr[a]));
  else idx.sort((a, b) => weightOf(arr[b]) - weightOf(arr[a]));
  return { total: idx.length, idx: idx.slice(0, max) };
}
async function peopleView() {
  const body = frame('People'); await need.P();
  searchList(body, { placeholder: 'Find a person', count: `${P.length.toLocaleString()} people. The most mentioned are listed first.`, rows: q => { const r = ranked(P, q, p => p[0] + ' ' + p[11], p => p[10].length); return { total: r.total, items: r.idx.map(i => li(P[i][0], `${P[i][10].length} verse${P[i][10].length === 1 ? '' : 's'}${P[i][11] ? '  ·  also called ' + P[i][11].split(',').slice(0, 3).join(', ') : ''}${P[i][10][0] ? '  ·  first in ' + D.fmt(P[i][10][0], true) : ''}`, () => person(i))) }; } });
}
async function placesView() {
  const body = frame('Places'); await need.PL();
  searchList(body, { placeholder: 'Find a place', count: `${PL.length.toLocaleString()} places. The most mentioned are listed first.`, rows: q => { const r = ranked(PL, q, p => p[0], p => p[5].length); return { total: r.total, items: r.idx.map(i => li(PL[i][0], `${PL[i][1] || 'Place'}  ·  ${PL[i][5].length} verse${PL[i][5].length === 1 ? '' : 's'}`, () => place(i))) }; } });
}
async function topicsView() {
  const body = frame('Topics'); await need.TOPICS();
  const w = t => t[1].reduce((a, s) => a + s[1].length, 0);
  searchList(body, { placeholder: 'Find a topic', count: `${TOPICS.length.toLocaleString()} topics from Nave’s Topical Bible.`, rows: q => { const r = ranked(TOPICS, q, t => t[0], w); return { total: r.total, items: r.idx.map(i => li(TOPICS[i][0], `${w(TOPICS[i])} references`, () => topic(i))) }; } });
}
async function dictView() {
  const body = frame('Bible dictionary'); await need.DICT();
  searchList(body, { placeholder: 'Find a word', count: `${DICT.length.toLocaleString()} entries from Easton’s Bible Dictionary.`, rows: q => { const r = ranked(DICT, q, d => d[0], d => q ? -d[0].length : 0, 80); return { total: r.total, items: r.idx.map(i => li(DICT[i][0], DICT[i][1].replace(/<[^>]+>/g, '').slice(0, 110), () => dict(i))) }; } });
}

// ---------- dossiers ----------
function mentions(body, ids, word = 'Mentioned') {
  if (!ids.length) return;
  const per = new Array(66).fill(0); ids.forEach(id => per[D.B(id) - 1]++);
  const mx = Math.max(...per), list = h('div'); let shown = 0, src = ids;
  const more = h('button', { class: 'btn sm', style: 'margin-top:10px', text: 'Show more', onclick: () => paint() });
  const paint = () => { src.slice(shown, shown + 20).forEach(id => list.append(app.verseRow(id))); shown += 20; more.hidden = shown >= src.length; };
  body.append(h('span', { class: 'lab', text: `${word} in ${ids.length} verse${ids.length === 1 ? '' : 's'}` }),
    ids.length > 15 ? h('div', { class: 'heat' }, ...per.map((n, i) => h('i', { style: `height:${Math.max(3, n / mx * 100)}%;background:${n ? `var(--g${D.bgroup(i + 1)})` : 'var(--rule)'}`, title: `${D.bname(i + 1)}: ${n}`, onclick: () => { src = ids.filter(id => D.B(id) === i + 1); shown = 0; list.innerHTML = ''; paint(); } }))) : null, list, more);
  paint();
}
function aboutBlock(body, html) {
  if (!html) return;
  const box = h('div', { class: 'prose', style: 'font-size:16.5px', html });
  const ps = $$('p', box);
  if (ps.length > 2 || box.textContent.length > 900) {
    ps.slice(2).forEach(p => { p.hidden = true; });
    const btn = h('button', { class: 'btn sm', text: 'Read it all', onclick: () => { ps.forEach(p => { p.hidden = false; }); btn.remove(); } });
    body.append(h('span', { class: 'lab', text: 'From Easton’s Bible Dictionary' }), box, ps.length > 2 ? btn : null || '');
  } else body.append(h('span', { class: 'lab', text: 'From Easton’s Bible Dictionary' }), box);
}
export async function person(i) {
  const [, , dic] = await Promise.all([need.P(), D.ensureText('bsb'), need.DICT()]);
  const p = P[i]; if (!p) return;
  const body = h('div');
  const s = sheet({ title: p[0], body });
  const life = [p[2] != null ? 'born about ' + yr(p[2]) : '', p[3] != null ? 'died about ' + yr(p[3]) : ''].filter(Boolean).join('  ·  ');
  if (p[11] || life) body.append(h('p', { class: 'sub', style: 'margin:-4px 0 6px', text: [p[11] ? 'Also called ' + p[11].split(',').slice(0, 8).join(', ') : '', life].filter(Boolean).join('  ·  ') }));
  const fam = [['Father', p[4]], ['Mother', p[5]], ['Married to', p[6]], ['Children', p[7]], ['Brothers and sisters', p[8]]].filter(f => f[1].length);
  if (fam.length) {
    const dl = h('dl', { class: 'kv' });
    for (const [k, list] of fam) dl.append(h('dt', { text: k }), h('dd', null, h('div', { class: 'chips' }, ...list.slice(0, 24).map(j => h('button', { class: 'chip', text: P[j][0], onclick: () => { s.close(); person(j); } })))));
    body.append(h('span', { class: 'lab', text: 'Family' }), dl, h('button', { class: 'btn sm', text: 'See the family tree', onclick: () => { s.close(); app.show('explore'); treeView(i); } }));
  }
  if (p[9] >= 0) aboutBlock(body, dic[p[9]][1]);
  mentions(body, p[10]);
}
export async function place(i) {
  const [, , dic] = await Promise.all([need.PL(), D.ensureText('bsb'), need.DICT()]);
  const p = PL[i]; if (!p) return;
  const body = h('div');
  const s = sheet({ title: p[0], body });
  if (p[1]) body.append(h('p', { class: 'sub', style: 'margin:-4px 0 6px', text: p[1] }));
  if (p[2] != null) body.append(h('button', { class: 'btn sm', text: 'Show on the map', onclick: () => { s.close(); app.show('explore'); mapView({ places: [i], title: p[0] }); } }));
  if (p[4] >= 0) aboutBlock(body, dic[p[4]][1]);
  mentions(body, p[5]);
}
export async function topic(i) {
  await need.TOPICS(); const t = TOPICS[i]; if (!t) return;
  const body = h('div');
  for (const [head, refs] of t[1]) {
    const links = refs.slice(0, 60).map(r => Array.isArray(r) ? link(r[0], r[1], true) : link(r, 0, true)).join('  ');
    body.append(h('div', { style: 'padding:10px 0;border-bottom:1px solid var(--rule)' }, head ? h('div', { style: 'font-weight:600;margin-bottom:3px', text: head }) : null, h('div', { class: 'mx', style: 'font-size:15.5px;line-height:1.9', html: links + (refs.length > 60 ? ` <span class="none">and ${refs.length - 60} more</span>` : '') })));
  }
  sheet({ title: t[0], body, wide: true });
}
export async function dict(i) {
  await need.DICT(); const d = DICT[i]; if (!d) return;
  sheet({ title: d[0], body: h('div', { class: 'prose', html: d[1] }) });
}
export async function need_(i) { // passages by need
  await D.ensureText('bsb'); const n = NEEDS[i]; const body = h('div');
  const pairs = n[1].map(refX).filter(Boolean);
  pairs.forEach(([s, e]) => body.append(app.verseRow(s, { end: e })));
  body.append(h('button', { class: 'btn', style: 'margin-top:18px', text: 'Begin a prayer paper with these', onclick: async () => { sh.close(); const m = await app.mod('desk'); await app.show('desk', { title: n[0] }); pairs.forEach(([s, e]) => m.pin(D.expand(s, e, 12))); } }));
  const sh = sheet({ title: n[0], body });
}
export { need_ as need };
export async function thread(i) {
  await D.ensureText('bsb'); const t = THREADS[i]; const body = h('div');
  body.append(h('p', { class: 'prose', style: 'color:var(--soft);margin-bottom:8px', text: t[1] }));
  const tl = h('div', { class: 'tl' });
  t[2].map(refX).filter(Boolean).forEach(([s, e]) => { const row = app.verseRow(s, { end: e }); row.classList.add('tl-e'); row.style.borderBottom = '0'; tl.append(row); });
  body.append(tl);
  sheet({ title: t[0], body });
}
function needsView() { const body = frame('Passages by need'); body.append(h('ul', { class: 'rows' }, ...NEEDS.map((n, i) => li(n[0], `${n[1].length} passages`, () => need_(i))))); }
function threadsView() { const body = frame('Threads through the Bible'); body.append(h('ul', { class: 'rows' }, ...THREADS.map((t, i) => li(t[0], t[1], () => thread(i))))); }

// ---------- the Gospels side by side ----------
function harmonyCell(b, str) {
  if (!str) return '';
  let lastC = 0;
  return str.split(',').map(part => {
    let m = part.match(/^(\d+):(\d+)-(\d+):(\d+)$/), s, e;
    if (m) { s = D.vid(b, +m[1], +m[2]); e = D.vid(b, +m[3], +m[4]); lastC = +m[3]; }
    else if ((m = part.match(/^(\d+):(\d+)(?:-(\d+))?$/))) { lastC = +m[1]; s = D.vid(b, lastC, +m[2]); e = D.vid(b, lastC, +(m[3] || m[2])); }
    else if ((m = part.match(/^(\d+)(?:-(\d+))?$/))) { s = D.vid(b, lastC, +m[1]); e = D.vid(b, lastC, +(m[2] || m[1])); }
    else return esc(part);
    return `<a class="x" data-r="${s}${e !== s ? '-' + e : ''}">${esc(part.replace(/-/g, '–'))}</a>`;
  }).join(', ');
}
function harmonyView() {
  const body = frame('The Gospels side by side'); body.classList.remove('col'); body.style.maxWidth = '980px'; body.style.margin = '0 auto';
  let html = '<table class="tbl"><thead><tr><th>Event</th><th>Matthew</th><th>Mark</th><th>Luke</th><th>John</th></tr></thead><tbody>';
  for (const r of HARMONY) html += r.length === 1 ? `<tr class="grp"><td colspan="5">${esc(r[0])}</td></tr>` : `<tr><td>${esc(r[0])}</td>${[1, 2, 3, 4].map(k => `<td>${harmonyCell(39 + k, r[k])}</td>`).join('')}</tr>`;
  body.append(h('div', { style: 'overflow-x:auto', html: html + '</tbody></table>' }));
}
async function prophecyView() {
  const body = frame('Promise and fulfilment'); await D.ensureText('bsb');
  for (const [title, a, b] of PROPHECY) {
    const A = refX(a), B = refX(b); if (!A || !B) continue;
    const side = (lab, r) => h('div', null, h('div', { class: 'rf', text: D.fmt(r[0], r[1]), onclick: () => app.go(r[0]) }), h('p', { text: D.expand(r[0], r[1], 5).map(i => D.text(i)).join(' ') + (D.expand(r[0], r[1], 6).length > 5 ? ' …' : '') }));
    body.append(h('div', { style: 'padding-top:16px' }, h('h4', { style: 'font:600 19px/1.25 var(--read)', text: title }), h('div', { class: 'pair' }, side('Promised', A), h('div', { class: 'mid', text: '→' }), side('Fulfilled', B))));
  }
}

// ---------- timeline ----------
async function timelineView() {
  root.innerHTML = '';
  const body = h('div', { class: 'col' }), pad = h('div', { class: 'pad' }, body);
  const eras = h('div', { class: 'eras' });
  root.append(h('div', { class: 'topline' }, h('button', { class: 'back', html: icon('back') + 'Explore', onclick: home }), h('h1', { text: 'Timeline' })), eras, pad);
  await Promise.all([need.EV(), need.P(), need.PL()]);
  const tl = h('div', { class: 'tl' }); body.append(tl);
  ERAS.forEach((era, k) => {
    const evs = EV.map((e, i) => [e, i]).filter(([e]) => e[1] != null && e[1] >= era[1] && e[1] < era[2] && !/^Lifetime of/.test(e[0]));
    if (!evs.length) return;
    const head = h('div', { class: 'tl-era', text: era[0] }); tl.append(head);
    eras.append(h('button', { class: 'chip', text: era[0], onclick: () => pad.scrollTo({ top: head.offsetTop - 8, behavior: 'smooth' }) }));
    for (const [e, i] of evs) tl.append(h('button', { class: 'tl-e', onclick: ev => eventPop(i, ev) }, h('div', { class: 'y', text: (e[1] < -1100 ? 'about ' : '') + yr(e[1]) }), h('div', { class: 't', text: e[0] }), h('div', { class: 's', text: [e[5].length ? D.fmt(e[5][0], true) : '', e[3].slice(0, 3).map(j => P[j][0]).join(', ')].filter(Boolean).join('  ·  ') })));
  });
}
function eventPop(i, ev) {
  const e = EV[i];
  const c = h('div', null, h('h3', { text: e[0] }), h('div', { class: 'sub', text: (e[1] < -1100 ? 'About ' : '') + yr(e[1]) + (e[5].length ? '  ·  ' + D.fmt(e[5][0], e[5][1]) : '') }),
    e[3].length ? h('div', { class: 'chips', style: 'margin-top:10px' }, ...e[3].slice(0, 8).map(j => h('button', { class: 'chip', text: P[j][0], onclick: () => { closePop(); person(j); } }))) : null,
    e[4].length ? h('div', { class: 'chips', style: 'margin-top:8px' }, ...e[4].slice(0, 6).map(j => h('button', { class: 'chip', text: PL[j][0], onclick: () => { closePop(); place(j); } }))) : null,
    e[5].length ? h('div', { class: 'row' }, h('button', { class: 'btn sm pri', text: 'Read it', onclick: () => { closePop(); app.go(e[5][0]); } }), h('button', { class: 'btn sm', text: 'Pin to desk', onclick: () => { app.pin(D.expand(e[5][0], e[5][1], 12)); closePop(); } })) : null);
  popover(ev.clientX, ev.clientY, c);
}

// ---------- family trees ----------
async function treeView(i) {
  const body = frame('Family trees'); await need.P();
  const find = name => { let best = -1; P.forEach((p, k) => { if (p[0] === name && (best < 0 || p[10].length > P[best][10].length)) best = k; }); return best; };
  if (i == null) i = find('Abraham');
  const quick = ['Adam', 'Noah', 'Abraham', 'Isaac', 'Jacob', 'Judah', 'Moses', 'Ruth', 'David', 'Solomon', 'Jesus Christ'].map(find).filter(k => k >= 0);
  const inp = h('input', { class: 'field', type: 'search', placeholder: 'Find a person', 'aria-label': 'Find a person', style: 'max-width:340px' });
  const sug = h('div', { class: 'chips', style: 'margin-top:10px' }), tree = h('div', { class: 'tree' });
  const chipsFor = list => { sug.innerHTML = ''; list.forEach(k => sug.append(h('button', { class: 'chip' + (k === i ? ' on' : ''), text: P[k][0], onclick: () => { i = k; inp.value = ''; chipsFor(quick); draw(); } }))); };
  inp.addEventListener('input', debounce(() => { const q = inp.value.trim().toLowerCase(); if (!q) return chipsFor(quick); chipsFor(ranked(P, q, p => p[0], p => p[10].length, 12).idx); }, 120));
  const node = (k, cls = '') => h('button', { class: 'pn ' + cls + (P[k][1] === 'F' ? ' f' : ''), text: P[k][0], onclick: () => { i = k; chipsFor(quick); draw(); } });
  const draw = () => {
    const p = P[i]; tree.innerHTML = '';
    const parents = p[4].concat(p[5]);
    if (parents.length) tree.append(h('div', { class: 'lbl', text: 'Parents' }), h('div', { class: 'gen' }, ...parents.map(k => node(k))), h('div', { class: 'stem' }));
    tree.append(h('div', { class: 'gen', style: 'align-items:center' }, node(i, 'me'), ...p[6].map(k => node(k))));
    if (p[6].length) tree.append(h('div', { class: 'lbl', style: 'margin-top:6px', text: p[1] === 'F' ? 'with her husband' : p[6].length > 1 ? 'with his wives' : 'with his wife' }));
    if (p[7].length) tree.append(h('div', { class: 'stem' }), h('div', { class: 'lbl', style: 'margin-top:0', text: 'Children' }), h('div', { class: 'gen' }, ...p[7].map(k => node(k))));
    if (p[8].length) tree.append(h('div', { class: 'lbl', style: 'margin-top:26px', text: 'Brothers and sisters' }), h('div', { class: 'gen' }, ...p[8].slice(0, 30).map(k => node(k))));
    tree.append(h('button', { class: 'btn sm', style: 'margin-top:26px', text: `About ${p[0]}`, onclick: () => person(i) }));
    tree.animate && tree.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 220 });
  };
  body.append(inp, sug, tree); chipsFor(quick); draw();
}

// ---------- reading plans ----------
const PLANS = [['year', 'The whole Bible in a year', 365, 1, 66], ['nt90', 'The New Testament in 90 days', 90, 40, 66], ['gospels', 'The four Gospels in a month', 30, 40, 43], ['wisdom', 'Psalms and Proverbs in two months', 60, 19, 20], ['paul', 'Paul’s letters in a month', 30, 45, 57]];
function planDays(p) {
  const ch = []; let total = 0;
  for (let b = p[3]; b <= p[4]; b++) for (let c = 1; c <= D.nch(b); c++) { ch.push([b, c, D.nv(b, c)]); total += D.nv(b, c); }
  const days = []; let acc = 0, k = 0;
  for (let d = 1; d <= p[2]; d++) { const target = total * d / p[2]; const day = []; while (k < ch.length && (acc + ch[k][2] / 2 <= target || !day.length) && ch.length - k > p[2] - d) { acc += ch[k][2]; day.push(ch[k]); k++; } if (d === p[2]) while (k < ch.length) day.push(ch[k++]); if (!day.length && k < ch.length) { acc += ch[k][2]; day.push(ch[k++]); } days.push(day); }
  return days;
}
function dayLabel(day) {
  const parts = []; let i = 0;
  while (i < day.length) { let j = i; while (j + 1 < day.length && day[j + 1][0] === day[i][0]) j++; parts.push(`${D.bshort(day[i][0])} ${day[i][1]}${j > i ? '–' + day[j][1] : ''}`); i = j + 1; }
  return parts.join('; ');
}
function plansView() {
  const body = frame('Reading plans');
  body.append(h('ul', { class: 'rows' }, ...PLANS.map(p => { const st = S.plans[p[0]]; const n = st ? Object.keys(st.done).length : 0; return li(p[1], n ? `${n} of ${p[2]} days read` : `${p[2]} days`, () => planView(p)); })));
}
function planView(p) {
  const body = frame(p[1], plansView); const days = planDays(p);
  const st = S.plans[p[0]] || (S.plans[p[0]] = { done: {} });
  const list = h('div'), top = h('div');
  const paint = () => {
    const nextI = days.findIndex((_, i) => !st.done[i]);
    top.innerHTML = '';
    if (nextI >= 0) top.append(h('div', { class: 'paper', style: 'margin:0 0 18px;display:flex;align-items:center;gap:14px' }, h('div', { style: 'flex:1' }, h('div', { class: 'sub', style: 'margin:0', text: `Day ${nextI + 1}` }), h('div', { style: 'font:600 21px/1.3 var(--read)', text: dayLabel(days[nextI]) })), h('button', { class: 'btn pri', text: 'Read', onclick: () => app.go(D.vid(days[nextI][0][0], days[nextI][0][1], 0)) })));
    else top.append(h('p', { class: 'empty', text: 'Every day is read.' }));
    list.innerHTML = '';
    days.forEach((day, i) => { if (!day.length) return; list.append(h('div', { class: 'plan-d' + (st.done[i] ? ' done' : '') }, h('button', { class: 'ck', 'aria-label': st.done[i] ? 'Mark as not read' : 'Mark as read', onclick: () => { if (st.done[i]) delete st.done[i]; else st.done[i] = 1; save('plans'); paint(); } }), h('span', { class: 'n', text: 'Day ' + (i + 1) }), h('button', { style: 'flex:1;text-align:left;font-size:16px;padding:6px 0', text: dayLabel(day), onclick: () => app.go(D.vid(day[0][0], day[0][1], 0)) }))); });
  };
  body.append(top, list); paint();
  const nx = $('.plan-d:not(.done)', list); if (nx) setTimeout(() => nx.scrollIntoView({ block: 'center' }), 60);
}

// ---------- maps ----------
let MAP = null;
const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
export async function mapPlaces(list, title) { return mapView({ places: list, title }); }
async function mapView(o = {}) {
  root.innerHTML = '';
  const wrap = h('div', { class: 'map-wrap' });
  root.append(h('div', { class: 'topline' }, h('button', { class: 'back', html: icon('back') + 'Explore', onclick: home }), h('h1', { text: o.title ? 'Map: ' + o.title : 'Maps and journeys' })), wrap);
  if (!MAP) MAP = await D.load('map'); await need.PL();
  const m = MAP, proj = (lat, lon) => [(lon - m.lon0) * m.k * m.s, (m.lat1 - lat) * m.s];
  const svg = sv('svg', { width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid slice', role: 'img', 'aria-label': 'Map of the Bible lands' });
  svg.style.position = 'absolute'; svg.style.inset = '0';
  svg.append(sv('path', { class: 'map-land', d: m.land, 'fill-rule': 'evenodd' }), sv('path', { class: 'map-lake', d: m.lakes, 'fill-rule': 'evenodd' }));
  for (const r of m.rivers) svg.append(sv('path', { class: 'map-river', d: r[1] }));
  const gLab = sv('g', {}), gRoute = sv('g', {}), gPts = sv('g', {});
  svg.append(gLab, gRoute, gPts); wrap.append(svg);
  const V = { cx: m.w / 2, cy: m.h / 2, z: 0.2 };  // centre in map units, pixels per map unit
  let hot = new Set(o.places || []), journey = null;
  const size = () => { const r = wrap.getBoundingClientRect(); return [r.width || 800, r.height || 600]; };
  const clamp = () => { const [W, H] = size(); const zmin = Math.max(W / m.w, H / m.h); V.z = Math.max(zmin, Math.min(9, V.z)); const hw = W / V.z / 2, hh = H / V.z / 2; V.cx = Math.max(hw, Math.min(m.w - hw, V.cx)); V.cy = Math.max(hh, Math.min(m.h - hh, V.cy)); };
  const apply = () => { clamp(); const [W, H] = size(); svg.setAttribute('viewBox', `${V.cx - W / V.z / 2} ${V.cy - H / V.z / 2} ${W / V.z} ${H / V.z}`); };
  const fit = (pts, pad = 90) => {
    const [W, H] = size(); if (!pts.length) return;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const side = isPhone() ? 0 : 350;
    V.z = Math.min((W - side - pad * 2) / Math.max(40, x1 - x0), (H - pad * 2) / Math.max(40, y1 - y0), 6);
    V.cx = (x0 + x1) / 2 - side / 2 / V.z; V.cy = (y0 + y1) / 2 + (isPhone() ? H * 0.2 / V.z : 0);
  };
  const labels = () => {
    const u = 1 / V.z; gLab.innerHTML = ''; gPts.innerHTML = '';
    for (const [name, lat, lon] of SEAS) { const [x, y] = proj(lat, lon); gLab.append(sv('text', { class: 'map-sea', x, y, 'text-anchor': 'middle', 'font-size': 15 * u }, name)); }
    if (V.z < 0.75) for (const [name, lat, lon] of REGIONS) { const [x, y] = proj(lat, lon); gLab.append(sv('text', { class: 'map-sea', x, y, 'text-anchor': 'middle', 'font-size': 13 * u, style: 'fill:var(--muted);letter-spacing:.2em;font-style:normal' }, name.toUpperCase())); }
    const [W, H] = size(), x0 = V.cx - W / V.z / 2, y0 = V.cy - H / V.z / 2, boxes = [];
    const place_ = (x, y, name, cls, onClick, num) => {
      const sx = (x - x0) * V.z, sy = (y - y0) * V.z; if (sx < -40 || sy < -20 || sx > W + 40 || sy > H + 20) return false;
      const bw = name.length * 7.2 + 20, box = [sx - 8, sy - 10, sx + bw, sy + 10];
      if (!cls && boxes.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return false;
      boxes.push(box);
      const g = sv('g', { class: 'map-pt ' + (cls || ''), style: 'cursor:pointer' });
      g.append(sv('circle', { cx: x, cy: y, r: (cls ? 6.5 : 4) * u }));
      if (num) g.append(sv('text', { x, y: y + 3.6 * u, 'text-anchor': 'middle', 'font-size': 10 * u, style: 'fill:#fff;stroke:none' }, num));
      g.append(sv('text', { x: x + 10 * u, y: y + 4 * u, 'font-size': (cls ? 13.5 : 12) * u }, name));
      if (onClick) g.addEventListener('click', onClick);
      gPts.append(g); return true;
    };
    if (journey) { const seen = {}; journey[2].forEach((s, i) => { const [x, y] = proj(s[2], s[3]); const k = s[0]; if (seen[k]) return; seen[k] = 1; place_(x, y, s[0], 'hot', ev => app.refPop(refStr(s[1]), ev.clientX, ev.clientY), String(i + 1)); }); }
    for (const i of hot) { const p = PL[i]; if (p && p[2] != null) { const [x, y] = proj(p[2], p[3]); place_(x, y, p[0], 'hot', () => place(i)); } }
    const cap = V.z < 0.3 ? 16 : V.z < 0.6 ? 40 : V.z < 1.4 ? 110 : V.z < 3 ? 320 : 2000; let n = 0;
    for (const i of order) { if (n >= cap) break; if (hot.has(i)) continue; const p = PL[i]; const [x, y] = proj(p[2], p[3]); if (x < 0 || y < 0 || x > m.w || y > m.h) continue; if (place_(x, y, p[0], '', () => place(i))) n++; }
  };
  const refStr = s => { const r = refX(s); return r ? (r[0] + (r[1] !== r[0] ? '-' + r[1] : '')) : ''; };
  const order = PL.map((_, i) => i).filter(i => PL[i][2] != null && !/Region|Country|Continent|Province|Kingdom|State|Nation|Empire|District|People|Water|Sea/i.test(PL[i][1] || '') && !/^(South|North|East|West|Great Sea|Baal|Sea|Wilderness|Plain|Canaan|Israel|Judah|Egypt|Asia|Arabia)$/.test(PL[i][0])).sort((a, b) => PL[b][5].length - PL[a][5].length);
  const route = () => { gRoute.innerHTML = ''; if (!journey) return; const pts = journey[2].map(s => proj(s[2], s[3])); gRoute.append(sv('polyline', { class: 'map-route', points: pts.map(p => p.join(',')).join(' ') })); };
  const redraw = () => { apply(); labels(); };
  // side panel
  const side = h('div', { class: 'map-side' }), inner = h('div', { class: 'in' });
  const paintSide = () => {
    inner.innerHTML = '';
    if (journey) {
      side.firstChild.firstChild.textContent = journey[0];
      inner.append(h('p', { class: 'sub', style: 'margin:0 0 6px', text: journey[1] }), ...journey[2].map((s, i) => h('button', { class: 'stop', onclick: ev => { const [x, y] = proj(s[2], s[3]); V.cx = x; V.cy = y; V.z = Math.max(V.z, 1.1); redraw(); app.refPop(refStr(s[1]), ev.clientX + 200, ev.clientY); } }, h('b', { text: i + 1 }), h('span', null, h('div', { style: 'font-weight:600', text: s[0] }), h('div', { class: 's', text: s[1] })))),
        h('button', { class: 'btn sm', style: 'margin-top:12px', text: 'All journeys', onclick: () => { journey = null; route(); paintSide(); redraw(); } }));
    } else {
      side.firstChild.firstChild.textContent = 'Journeys';
      inner.append(h('ul', { class: 'rows' }, ...JOURNEYS.map(j => li(j[0], j[1], () => { journey = j; hot = new Set(); fit(j[2].map(s => proj(s[2], s[3]))); route(); paintSide(); redraw(); }))));
    }
  };
  side.append(h('div', { class: 'sh-h', style: 'padding:10px 8px 6px 16px' }, h('h2', { style: 'font-size:19px' }), h('button', { class: 'x', 'aria-label': 'Fold', html: icon('movedn'), onclick: () => side.classList.toggle('shut') })), inner);
  wrap.append(side); paintSide();
  // pan and zoom
  const pts = new Map(); let pinch = 0, moved = false, lt;
  wrap.addEventListener('pointerdown', e => { if (e.target.closest('.map-side')) return; pts.set(e.pointerId, [e.clientX, e.clientY]); moved = false; if (pts.size === 2) { const a = [...pts.values()]; pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); } });
  wrap.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    if (pts.size === 1) { if (Math.abs(dx) + Math.abs(dy) > 3) moved = true; V.cx -= dx / V.z; V.cy -= dy / V.z; pts.set(e.pointerId, [e.clientX, e.clientY]); apply(); }
    else if (pts.size === 2) { pts.set(e.pointerId, [e.clientX, e.clientY]); const a = [...pts.values()]; const d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch) { V.z *= d / pinch; pinch = d; apply(); } moved = true; }
    clearTimeout(lt); lt = setTimeout(labels, 140);
  });
  const end = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (moved) labels(); };
  wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', end); wrap.addEventListener('pointerleave', end);
  wrap.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); } }, true);
  wrap.addEventListener('wheel', e => { if (e.target.closest('.map-side')) return; e.preventDefault(); const r = wrap.getBoundingClientRect(), [W, H] = size(); const mx = V.cx + (e.clientX - r.left - W / 2) / V.z, my = V.cy + (e.clientY - r.top - H / 2) / V.z; V.z *= e.deltaY < 0 ? 1.18 : 0.85; clamp(); V.cx = mx - (e.clientX - r.left - W / 2) / V.z; V.cy = my - (e.clientY - r.top - H / 2) / V.z; apply(); clearTimeout(lt); lt = setTimeout(labels, 120); }, { passive: false });
  wrap.append(h('div', { style: 'position:absolute;right:14px;bottom:calc(14px + var(--sb));display:flex;flex-direction:column;gap:6px' },
    h('button', { class: 'btn', style: 'width:46px;padding:0;font-size:22px', 'aria-label': 'Zoom in', text: '+', onclick: () => { V.z *= 1.5; redraw(); } }),
    h('button', { class: 'btn', style: 'width:46px;padding:0;font-size:22px', 'aria-label': 'Zoom out', text: '−', onclick: () => { V.z /= 1.5; redraw(); } })));
  // first view
  if (hot.size) { const ps = [...hot].map(i => PL[i]).filter(p => p && p[2] != null).map(p => proj(p[2], p[3])); if (ps.length === 1) { V.cx = ps[0][0]; V.cy = ps[0][1]; V.z = 1.6; } else fit(ps, 110); side.classList.add('shut'); }
  else { const a = proj(33.6, 33.4), b = proj(29.4, 37.2); fit([a, b], 20); }
  requestAnimationFrame(redraw);
}
