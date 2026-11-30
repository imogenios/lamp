// The desk: begin with a title, a word or a phrase; gather from Scripture on the left; build the paper on the right.
import { $, $$, h, esc, icon, toast, shareText, confirmBox, autoGrow, debounce, popover, closePop, isPhone } from './ui.js';
import * as D from './data.js';
import { S, save, uid } from './store.js';
import { app } from './bus.js';
import { KINDS, NEEDS, THREADS } from './curated.js';
import { nameHits, openName, marker } from './search.js';

let root, cur = null, armed = -1, docPane = null, srcPane = null;
const STOP = new Set(['the', 'a', 'an', 'of', 'and', 'to', 'in', 'is', 'it', 'that', 'for', 'be', 'on', 'with', 'as', 'by', 'at', 'or', 'are', 'was', 'his', 'he', 'i', 'you', 'not', 'from', 'my', 'me', 'we', 'our', 'your', 'their', 'they', 'them', 'this', 'will', 'shall', 'have', 'has', 'who', 'what', 'when', 'how', 'do', 'does', 'about', 'but', 'so', 'if', 'god', 'lord']);
const when = ts => new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const label = ids => ids.length > 1 ? D.fmt(ids[0], ids[ids.length - 1]) : D.fmt(ids[0]);
const touch = () => { if (cur) { cur.ts = Date.now(); save('docs'); } };
function newDoc(title, kind) {
  const d = { id: uid(), kind, title, lookup: title, text: '', aim: '', sections: KINDS[kind][1].map(x => ({ h: x, body: '', v: [] })), tray: [], ts: Date.now() };
  S.docs.unshift(d); save('docs'); return d;
}

export function mount(el) { root = el; }
export async function show(arg) {
  await D.ensureText('bsb');
  if (arg && arg.title) { cur = newDoc(arg.title, 'sermon'); armed = -1; return board(); }
  if (cur && S.docs.includes(cur)) board(); else home();
}
export function pin(ids) {
  const d = (cur && S.docs.includes(cur)) ? cur : S.docs[0] || newDoc('Gathered verses', 'sermon');
  const dup = g => g.ids && g.ids.join() === ids.join();
  if (d === cur && armed >= 0 && d.sections[armed] && !root.hidden) { if (!d.sections[armed].v.some(x => x.join() === ids.join())) d.sections[armed].v.push(ids); toast(`Added under “${d.sections[armed].h}”`); }
  else { if (!d.tray.some(dup)) d.tray.push({ ids }); toast(`Pinned to “${d.title}”`); }
  d.ts = Date.now(); save('docs');
  if (d === cur && docPane && !root.hidden) paintDoc();
}
export function pinWord(w) {
  const d = (cur && S.docs.includes(cur)) ? cur : S.docs[0] || newDoc('Gathered verses', 'sermon');
  if (!d.tray.some(g => g.word && g.word.k === w.k)) d.tray.push({ word: w });
  d.ts = Date.now(); save('docs'); toast(`Pinned to “${d.title}”`);
  if (d === cur && docPane && !root.hidden) paintDoc();
}

// ---------- the list of papers ----------
function home() {
  cur = null; docPane = srcPane = null; root.innerHTML = '';
  let kind = 'sermon';
  const inp = h('input', { class: 'field dk-big', placeholder: 'Title, word or phrase', 'aria-label': 'Title, word or phrase', enterkeyhint: 'go', autocomplete: 'off' });
  const seg = h('div', { class: 'seg' }, ...Object.keys(KINDS).map(k => h('button', { class: k === kind ? 'on' : '', text: KINDS[k][0], onclick: e => { kind = k; $$('button', seg).forEach(b => b.classList.toggle('on', b === e.currentTarget)); } })));
  const begin = () => { const t = inp.value.trim(); if (!t) { inp.focus(); return; } cur = newDoc(t, kind); armed = -1; board(); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') begin(); });
  const list = h('ul', { class: 'rows' });
  for (const d of S.docs) {
    const n = d.tray.length + d.sections.reduce((a, s) => a + s.v.length, 0);
    list.append(h('li', null, h('button', { class: 'main', onclick: () => { cur = d; armed = -1; board(); } }, h('div', { class: 't', style: 'font:600 19px var(--read)', text: d.title }), h('div', { class: 's', text: `${KINDS[d.kind][0]}  ·  ${when(d.ts)}${n ? `  ·  ${n} passage${n === 1 ? '' : 's'}` : ''}` })),
      h('button', { class: 'pin', 'aria-label': 'Delete this paper', html: icon('trash'), onclick: async () => { if (await confirmBox(`Delete “${d.title}”? It cannot be brought back.`)) { S.docs = S.docs.filter(x => x !== d); save('docs'); home(); } } })));
  }
  root.append(h('div', { class: 'topline' }, h('h1', { text: 'Desk' })),
    h('div', { class: 'pad' }, h('div', { class: 'col' }, inp, h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-top:14px' }, seg, h('button', { class: 'btn pri', text: 'Begin', onclick: begin })),
      S.docs.length ? h('div', { class: 'sec', style: 'margin-top:38px', text: 'Your papers' }) : null, S.docs.length ? list : null)));
}

// ---------- one paper ----------
function board() {
  root.innerHTML = '';
  srcPane = h('div', { class: 'dk-src' }); docPane = h('div', { class: 'dk-doc' });
  const grid = h('div', { class: 'dk show-doc' }, srcPane, docPane);
  const flip = h('div', { class: 'seg', hidden: !isPhone() }, h('button', { text: 'Gather', onclick: () => { grid.classList.remove('show-doc'); mk(flip, 0); } }), h('button', { class: 'on', text: 'Paper', onclick: () => { grid.classList.add('show-doc'); mk(flip, 1); } }));
  const mk = (g, i) => $$('button', g).forEach((b, j) => b.classList.toggle('on', i === j));
  root.append(h('div', { class: 'topline' },
    h('button', { class: 'back', html: icon('back') + 'Papers', onclick: home }), flip, h('div', { class: 'sp' }),
    h('button', { class: 'btn sm', text: 'Print', onclick: printDoc }), h('button', { class: 'btn sm', text: 'Share', onclick: () => shareText(docText(), cur.title) })), grid);
  if (!isPhone()) grid.classList.remove('show-doc');
  if (isPhone() && !cur.sections.some(s => s.body || s.v.length) && !cur.tray.length) { grid.classList.remove('show-doc'); mk(flip, 0); }
  paintSrc(); paintDoc();
}
function paintDoc() {
  const d = cur, st = docPane.scrollTop; docPane.innerHTML = '';
  const title = h('input', { class: 'dk-title', value: d.title, 'aria-label': 'Title', oninput: e => { d.title = e.target.value; touch(); } });
  const kind = h('div', { class: 'seg' }, ...Object.keys(KINDS).map(k => h('button', { class: k === d.kind ? 'on' : '', style: 'min-height:36px;padding:6px 12px;font-size:14px', text: KINDS[k][0], onclick: e => { d.kind = k; touch(); $$('button', kind).forEach(b => b.classList.toggle('on', b === e.currentTarget)); } })));
  const prev = h('div');
  const showText = () => {
    prev.innerHTML = '';
    const rs = parseMany(d.text);
    for (const [s, e] of rs) { const ids = D.expand(s, e, 40); prev.append(h('div', { class: 'paper', style: 'margin-top:8px' }, h('div', { class: 'pv', style: 'border:0;padding:0' }, h('b', { text: D.fmt(s, e), onclick: () => app.go(s) }), h('span', { text: ids.slice(0, 8).map(i => D.text(i)).join(' ') + (ids.length > 8 ? ' …' : '') })))); }
  };
  const text = h('input', { class: 'field', value: d.text, placeholder: 'Ephesians 2:1-10', 'aria-label': 'Main text', autocapitalize: 'words', oninput: e => { d.text = e.target.value; touch(); }, onchange: () => { showText(); paintSrc(); } });
  const aim = autoGrow(h('textarea', { class: 'field', style: 'min-height:52px', placeholder: 'In one sentence', 'aria-label': 'The one thing to say', oninput: e => { d.aim = e.target.value; touch(); } })); aim.value = d.aim;
  docPane.append(title, h('div', { style: 'margin:4px 0 6px;overflow-x:auto' }, kind), h('span', { class: 'lab', text: 'Main text' }), text, prev, h('span', { class: 'lab', text: 'The one thing to say' }), aim);
  showText();
  d.sections.forEach((s, i) => docPane.append(sectionCard(s, i)));
  docPane.append(h('button', { class: 'btn', style: 'margin-top:14px', text: 'Add a section', onclick: () => { d.sections.push({ h: 'New section', body: '', v: [] }); armed = d.sections.length - 1; touch(); paintDoc(); } }));
  if (d.tray.length) {
    const tray = h('div', { class: 'tray' });
    d.tray.forEach((g, gi) => tray.append(g.word
      ? h('div', { class: 'pv' }, h('b', { text: g.word.lemma + ' · ' + g.word.tr, onclick: () => app.openLex(g.word.k) }), h('span', { text: g.word.gloss + (g.word.def ? ' — ' + g.word.def : '') }), moveBtn(gi), h('button', { 'aria-label': 'Remove', text: '×', onclick: () => { d.tray.splice(gi, 1); touch(); paintDoc(); } }))
      : h('div', { class: 'pv' }, h('b', { text: label(g.ids), onclick: () => app.go(g.ids[0]) }), h('span', { text: g.ids.map(i => D.text(i)).join(' ') }), moveBtn(gi), h('button', { 'aria-label': 'Remove', text: '×', onclick: () => { d.tray.splice(gi, 1); touch(); paintDoc(); } }))));
    docPane.append(h('div', { class: 'sec', text: 'Gathered, not yet placed' }), tray);
  }
  docPane.scrollTop = st;
}
function moveBtn(gi) {
  return h('button', { class: 'btn sm', style: 'min-height:32px;padding:3px 10px', text: 'Place', onclick: e => {
    const r = e.currentTarget.getBoundingClientRect();
    const box = h('div', null, h('h3', { text: 'Place under' }), ...cur.sections.map((s, i) => h('button', { class: 'row-b', text: s.h, onclick: () => {
      const g = cur.tray.splice(gi, 1)[0];
      if (g.word) s.body += (s.body ? '\n' : '') + `${g.word.lemma} (${g.word.tr}): ${g.word.gloss}${g.word.def ? ' — ' + g.word.def : ''}`; else s.v.push(g.ids);
      touch(); closePop(); paintDoc();
    } })));
    popover(r.left + r.width / 2, r.bottom, box);
  } });
}
function sectionCard(s, i) {
  const d = cur;
  const ta = autoGrow(h('textarea', { placeholder: 'Write here', 'aria-label': s.h, oninput: e => { s.body = e.target.value; touch(); } })); ta.value = s.body;
  const mv = dir => { const j = i + dir; if (j < 0 || j >= d.sections.length) return; [d.sections[i], d.sections[j]] = [d.sections[j], d.sections[i]]; if (armed === i) armed = j; touch(); paintDoc(); };
  const card = h('div', { class: 'paper' + (armed === i ? ' armed' : ''), data: { i } },
    h('h3', null, h('input', { value: s.h, 'aria-label': 'Section heading', oninput: e => { s.h = e.target.value; touch(); } }),
      h('button', { class: 'mini', 'aria-label': 'Move up', html: icon('moveup'), onclick: () => mv(-1) }), h('button', { class: 'mini', 'aria-label': 'Move down', html: icon('movedn'), onclick: () => mv(1) }),
      h('button', { class: 'mini', 'aria-label': 'Remove section', html: icon('trash'), onclick: async () => { if ((s.body || s.v.length) && !(await confirmBox(`Remove “${s.h}” and what is written under it?`, 'Remove'))) return; d.sections.splice(i, 1); armed = -1; touch(); paintDoc(); } })),
    ta,
    ...s.v.map((ids, vi) => h('div', { class: 'pv' }, h('b', { text: label(ids), onclick: () => app.go(ids[0]) }), h('span', { text: ids.map(x => D.text(x)).join(' ') }), h('button', { 'aria-label': 'Remove verse', text: '×', onclick: () => { s.v.splice(vi, 1); touch(); paintDoc(); } }))),
    h('div', { style: 'display:flex;align-items:center;gap:10px;margin-top:8px' },
      h('input', { class: 'field', style: 'font-size:15px;padding:8px 12px;max-width:230px', placeholder: 'Add a verse: Rom 8:28', 'aria-label': 'Add a verse by reference', enterkeyhint: 'done', onkeydown: e => {
        if (e.key !== 'Enter') return; const rs = parseMany(e.target.value);
        if (!rs.length) { toast('Try a reference like Romans 8:28'); return; }
        rs.forEach(([a, z]) => s.v.push(D.expand(a, z, 12))); touch(); paintDoc();
      } }),
      h('span', { class: 'arm', style: 'font-size:13px;color:var(--red);margin-left:auto', text: armed === i ? 'Pinned verses land here' : '' })));
  card.addEventListener('focusin', () => arm(i)); card.addEventListener('click', () => arm(i));
  return card;
}
function arm(i) {
  if (armed === i) return; armed = i;
  $$('.paper[data-i]', docPane).forEach(c => { const on = +c.dataset.i === i; c.classList.toggle('armed', on); const a = $('.arm', c); if (a) a.textContent = on ? 'Pinned verses land here' : ''; });
}
function parseMany(str) {
  const out = [];
  for (const part of String(str || '').split(/[;\n]+/)) {
    const m = part.trim().match(/^(.*?\d)\s*[-–]\s*(\d+)(?::(\d+))?$/);
    let r = D.parseRef(part);
    if (r && r.v) { out.push([D.vid(r.b, r.c, r.v), D.vid(r.b, r.c, r.v2 || r.v)]); continue; }
    if (m && m[3]) { const a = D.parseRef(m[1]); if (a && a.v) { out.push([D.vid(a.b, a.c, a.v), D.vid(a.b, +m[2], +m[3])]); continue; } }
    if (r) out.push([D.vid(r.b, r.c, 1), D.vid(r.b, r.c, D.nv(r.b, r.c))]);
  }
  return out;
}

// ---------- gathering ----------
let lex = null;
async function loadLex() { if (!lex) { const [g, hb] = await Promise.all([D.load('lex/g'), D.load('lex/h')]); lex = { G: g, H: hb }; } return lex; }
function paintSrc() {
  srcPane.innerHTML = '';
  const inp = h('input', { class: 'field', type: 'search', value: cur.lookup || cur.title, placeholder: 'A word or phrase to look up', 'aria-label': 'Look up in Scripture', autocapitalize: 'off' });
  const out = h('div');
  srcPane.append(h('span', { class: 'lab', text: 'Gather from Scripture' }), inp, out);
  const run = debounce(() => { cur.lookup = inp.value; save('docs'); gather(inp.value.trim(), out); }, 220);
  inp.addEventListener('input', run);
  gather(inp.value.trim(), out);
}
async function gather(q, out) {
  const my = q; out.dataset.q = q; out.innerHTML = '';
  await studyBlock(out); if (out.dataset.q !== my) return;
  if (q.length < 2) return;
  const terms = q.toLowerCase().replace(/[^a-z0-9' -]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w)).slice(0, 4);
  const all = await app.mod('search').then(m => m.ask(q));
  if (out.dataset.q !== my) return;
  const verseBlock = (title, r) => {
    if (!r.ids.length) return;
    const mk = marker(r.terms), list = h('div'); let shown = 0;
    const more = h('button', { class: 'btn sm', style: 'margin-top:10px', text: 'Show more', onclick: () => paint(20) });
    const paint = n => { r.ids.slice(shown, shown + n).forEach(id => list.append(app.verseRow(id, { mark: mk }))); shown += n; more.hidden = shown >= r.ids.length; };
    const mx = Math.max(1, ...r.per);
    out.append(h('div', { class: 'sec' }, title, h('small', { text: r.ids.length.toLocaleString() })),
      r.ids.length > 12 ? h('div', { class: 'heat', style: 'height:38px' }, ...r.per.map((n, i) => h('i', { style: `height:${Math.max(4, n / mx * 100)}%;background:${n ? `var(--g${D.bgroup(i + 1)})` : 'var(--rule)'}`, title: `${D.bname(i + 1)}: ${n}`, onclick: () => { list.innerHTML = ''; r.ids.filter(id => D.B(id) === i + 1).slice(0, 80).forEach(id => list.append(app.verseRow(id, { mark: mk }))); more.hidden = true; } }))) : null, list, more);
    paint(5);
  };
  if (all.ids.length >= 3 || terms.length < 2) verseBlock('Verses', all);
  if (all.ids.length < 3 && terms.length > 1) for (const t of terms) { const r = await app.mod('search').then(m => m.ask(t)); if (out.dataset.q !== my) return; verseBlock(`Verses with “${t}”`, r); }
  // topics, people, places
  const seen = new Set(), names = [];
  for (const t of [q].concat(terms)) for (const n of nameHits(t, 6)) { const k = n[0] + n[2]; if (!seen.has(k)) { seen.add(k); names.push(n); } }
  const tp = names.filter(n => n[0] === 't' || n[0] === 'd'), pl = names.filter(n => n[0] === 'p' || n[0] === 'l');
  if (tp.length) out.append(h('div', { class: 'sec', text: 'Topics' }), h('ul', { class: 'rows' }, ...tp.slice(0, 8).map(n => h('li', null, h('button', { class: 'main', onclick: () => openName(n) }, h('div', { class: 't', text: n[1] }), h('div', { class: 's', text: n[0] === 't' ? `Topical index  ·  ${n[3]} references` : 'Bible dictionary' })), h('span', { class: 'go', html: icon('go') })))));
  if (pl.length) out.append(h('div', { class: 'sec', text: 'People and places' }), h('div', { class: 'chips', style: 'margin-top:10px' }, ...pl.slice(0, 10).map(n => h('button', { class: 'chip', onclick: () => openName(n) }, n[1], h('small', { text: n[0] === 'p' ? 'Person' : 'Place' })))));
  // prepared lists
  const hit = s => terms.some(t => s.toLowerCase().includes(t)) || s.toLowerCase().includes(q.toLowerCase());
  const needs = NEEDS.filter(n => hit(n[0])), threads = THREADS.filter(t => hit(t[0]));
  if (needs.length || threads.length) out.append(h('div', { class: 'sec', text: 'Passages gathered by theme' }), h('ul', { class: 'rows' },
    ...needs.map(n => h('li', null, h('button', { class: 'main', onclick: () => app.mod('explore').then(m => m.need(NEEDS.indexOf(n))) }, h('div', { class: 't', text: n[0] }), h('div', { class: 's', text: `${n[1].length} passages` })), h('span', { class: 'go', html: icon('go') }))),
    ...threads.map(t => h('li', null, h('button', { class: 'main', onclick: () => app.mod('explore').then(m => m.thread(THREADS.indexOf(t))) }, h('div', { class: 't', text: t[0] }), h('div', { class: 's', text: t[1] })), h('span', { class: 'go', html: icon('go') })))));
  // words in the original
  if (terms.length) {
    const L = await loadLex(); if (out.dataset.q !== my) return;
    const found = [];
    for (const k of ['H', 'G']) for (const num in L[k]) { const e = L[k][num]; const g = (e[3] || '').toLowerCase(); if (!g || !e[7]) continue; for (const t of terms) { if (g === t || g === 'to ' + t || g.split(/[ ,/]+/).includes(t)) { found.push([g === t || g === 'to ' + t ? 0 : 1, k + num, e]); break; } } }
    found.sort((a, b) => a[0] - b[0] || b[2][7] - a[2][7]);
    if (found.length) out.append(h('div', { class: 'sec', text: 'Words in the Hebrew and Greek' }), ...found.slice(0, 8).map(([_, key, e]) => h('button', { class: 'wordrow', onclick: () => app.openLex(key) },
      h('span', { class: 'ol', text: e[0], dir: key[0] === 'H' ? 'rtl' : 'ltr' }), h('span', { class: 'tl', text: e[1] }), h('span', { class: 'gl', text: e[3] }), h('small', { text: `${key[0] === 'H' ? 'Hebrew' : 'Greek'} · ${e[7]}×` }))));
  }
  if (!out.childElementCount) out.append(h('p', { class: 'empty', text: `Nothing found for “${q}”. Try one main word.` }));
}

// what the study notes say about the main text
async function studyBlock(out) {
  const rs = parseMany(cur.text); if (!rs.length) return;
  const [s, e] = rs[0], b = D.B(s), c = D.C(s), v1 = D.V(s), v2 = D.C(e) === c ? D.V(e) : D.nv(b, c), cd = D.code(b);
  let nt, xr, chap;
  try { [nt, xr, chap] = await Promise.all([D.load('notes/' + cd), D.load('xref/' + cd), D.load('chap')]); } catch (err) { return; }
  const ch = nt.ch[c - 1] || { o: [], mh: [], jfb: [] };
  const box = h('div');
  box.append(h('div', { class: 'sec' }, 'Your main text', h('small', { text: D.fmt(s, e) })));
  if (ch.o.length) box.append(h('div', { class: 'm-out', style: 'border:0;margin:8px 0 0;padding:0;font-size:15.5px' }, ...ch.o.map(o => h('button', { onclick: () => app.go(D.vid(b, c, o[1] || 1)) }, h('b', { text: o[1] ? (o[1] === o[2] ? '' + o[1] : o[1] + '–' + o[2]) : '' }), h('span', { text: o[0] })))));
  const fold = (title, html) => { const d = h('details', { class: 'fold' }, h('summary', { text: title }), h('div', { class: 'prose', style: 'font-size:16px', html })); box.append(d); };
  const pick = list => list.filter(x => x[0] <= v2 && x[1] >= v1).map(x => `<p><b style="color:var(--red);font:700 13.5px var(--ui)">${c}:${x[0] === x[1] ? x[0] : x[0] + '–' + x[1]}</b> ${x[2].replace(/<\/?p>/g, ' ').replace(/<h6>/g, '<b>').replace(/<\/h6>/g, '</b> ')}</p>`).join('');
  const mh = pick(ch.mh), jfb = pick(ch.jfb);
  if (mh) fold('Matthew Henry on these verses', mh);
  if (jfb) fold('Verse by verse: Jamieson, Fausset & Brown', jfb);
  const seen = new Set(), links = [];
  for (let v = v1; v <= v2; v++) for (const t of ((xr[c - 1] || {})[v] || [])) { const k = Array.isArray(t) ? t.join('-') : '' + t; if (!seen.has(k)) { seen.add(k); links.push(t); } }
  if (links.length) fold(`Linked passages (${links.length})`, '<div class="mx" style="line-height:2">' + links.slice(0, 90).map(t => Array.isArray(t) ? `<a class="x" data-r="${t[0]}-${t[1]}">${esc(D.fmt(t[0], t[1], true))}</a>` : `<a class="x" data-r="${t}">${esc(D.fmt(t, true))}</a>`).join('') + '</div>');
  const cp = chap[cd] && chap[cd][c - 1];
  if (cp && app.names && (cp[0].length || cp[1].length)) box.append(h('div', { class: 'chips', style: 'margin-top:12px' },
    ...cp[0].slice(0, 8).map(i => h('button', { class: 'chip', text: app.names.p(i), onclick: () => app.person(i) })),
    ...cp[1].slice(0, 8).map(i => h('button', { class: 'chip', onclick: () => app.place(i) }, app.names.l(i), h('small', { text: 'Place' }))),
    cp[1].length ? h('button', { class: 'chip', text: 'Show on the map', onclick: () => app.mapPlaces(cp[1], D.fmt(D.vid(b, c, 0))) }) : null));
  out.append(box);
}

// ---------- taking it out ----------
function docText() {
  const d = cur, L = [d.title.toUpperCase(), KINDS[d.kind][0] + (d.text ? '  |  ' + d.text : '')];
  if (d.aim) L.push('', d.aim);
  for (const s of d.sections) { if (!s.body && !s.v.length) continue; L.push('', s.h.toUpperCase()); if (s.body) L.push(s.body); for (const ids of s.v) L.push(`  ${label(ids)} — ${ids.map(i => D.text(i)).join(' ')}`); }
  return L.join('\n');
}
function printDoc() {
  const d = cur; let p = $('#print'); if (!p) { p = h('div', { id: 'print' }); document.body.append(p); }
  p.innerHTML = `<h1>${esc(d.title)}</h1><div class="meta">${esc(KINDS[d.kind][0])}${d.text ? ' · ' + esc(d.text) : ''} · ${esc(when(Date.now()))}</div>${d.aim ? `<p><i>${esc(d.aim)}</i></p>` : ''}`
    + d.sections.filter(s => s.body || s.v.length).map(s => `<h2>${esc(s.h)}</h2>${s.body ? `<p>${esc(s.body)}</p>` : ''}${s.v.map(ids => `<div class="pv"><b>${esc(label(ids))}</b> ${esc(ids.map(i => D.text(i)).join(' '))}</div>`).join('')}`).join('');
  setTimeout(() => window.print(), 50);
}
