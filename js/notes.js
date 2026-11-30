// Notes: everything she has written, highlighted, marked or kept, in one notebook.
import { $, $$, h, esc, icon, toast, shareText, confirmBox } from './ui.js';
import * as D from './data.js';
import { S, save } from './store.js';
import { app } from './bus.js';

let root, body, tab = 'notes', q = '', tag = '', colour = 0;
const TABS = [['notes', 'Notes'], ['hl', 'Highlights'], ['bm', 'Markers'], ['words', 'Words']];
const HLN = ['', 'Yellow', 'Green', 'Blue', 'Pink', 'Orange'];
const when = ts => new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const label = ids => ids.length > 1 && ids[ids.length - 1] - ids[0] === ids.length - 1 ? D.fmt(ids[0], ids[ids.length - 1]) : D.fmt(ids[0]) + (ids.length > 1 ? ' +' + (ids.length - 1) : '');

export function mount(el) {
  root = el;
  const seg = h('div', { class: 'seg' }, ...TABS.map(([k, t]) => h('button', { class: k === tab ? 'on' : '', text: t, data: { k }, onclick: () => { tab = k; $$('button', seg).forEach(b => b.classList.toggle('on', b.dataset.k === k)); paint(); } })));
  body = h('div', { class: 'col' });
  root.append(h('div', { class: 'topline' }, h('h1', { text: 'Notes' }), h('button', { class: 'btn sm', text: 'Share all', onclick: shareAll })),
    h('div', { style: 'padding:0 26px 6px;flex:none;overflow-x:auto' }, seg), h('div', { class: 'pad' }, body));
  app.notesChanged = () => { if (!root.hidden) paint(); };
}
export async function show() { await D.ensureText('bsb'); paint(); }

function paint() {
  body.innerHTML = '';
  if (tab === 'notes') return paintNotes();
  if (tab === 'hl') return paintHl();
  if (tab === 'bm') return paintBm();
  paintWords();
}
function paintNotes() {
  const tags = [...new Set(S.notes.flatMap(n => n.tags || []))].sort();
  const inp = h('input', { class: 'field', type: 'search', placeholder: 'Find in your notes', value: q, 'aria-label': 'Find in your notes', style: 'margin-bottom:10px' });
  const list = h('div');
  inp.addEventListener('input', () => { q = inp.value; fill(); });
  body.append(S.notes.length > 4 ? inp : null || '', tags.length ? h('div', { class: 'chips', style: 'margin-bottom:6px' }, ...tags.map(t => h('button', { class: 'chip' + (tag === t ? ' on' : ''), text: t, onclick: () => { tag = tag === t ? '' : t; paint(); } }))) : '', list);
  const fill = () => {
    list.innerHTML = '';
    const lq = q.toLowerCase();
    const src = S.notes.filter(n => (!tag || (n.tags || []).includes(tag)) && (!lq || (n.text || '').toLowerCase().includes(lq) || label(n.v).toLowerCase().includes(lq) || (n.tags || []).join(' ').toLowerCase().includes(lq)));
    if (!src.length) { list.append(h('p', { class: 'empty', text: S.notes.length ? 'No note matches that.' : 'Tap a verse while reading, then Note. What you write is kept here.' })); return; }
    for (const n of src) {
      const row = h('div', { class: 'vr' },
        h('div', { class: 'vf', text: label(n.v) + '  ·  ' + when(n.ts), onclick: () => app.go(n.v[0]) }),
        h('div', { class: 'vt', style: 'white-space:pre-wrap' }, n.text || '', n.ink ? h('img', { src: n.ink, alt: 'Handwritten note', style: 'display:block;max-width:340px;width:100%;background:#fff;border-radius:8px;margin-top:6px;border:1px solid var(--rule)' }) : null,
          (n.tags || []).length ? h('div', { class: 'chips', style: 'margin-top:8px' }, ...n.tags.map(t => h('span', { class: 'chip', style: 'font:13px var(--ui);padding:3px 10px', text: t }))) : null),
        h('button', { class: 'btn sm vp', text: 'Edit', onclick: () => app.editNote(n.id) }));
      $('.vt', row).addEventListener('click', () => app.go(n.v[0]));
      list.append(row);
    }
  };
  fill();
}
function paintHl() {
  const ids = Object.keys(S.hl).map(Number).sort((a, b) => a - b);
  if (!ids.length) { body.append(h('p', { class: 'empty', text: 'Tap a verse and choose a colour, or draw the Pencil across the text. Your highlights are kept here.' })); return; }
  const used = [...new Set(ids.map(id => S.hl[id]))].sort();
  body.append(h('div', { class: 'chips', style: 'margin-bottom:6px' }, ...used.map(k => h('button', { class: 'chip' + (colour === k ? ' on' : ''), onclick: () => { colour = colour === k ? 0 : k; paint(); } }, h('span', { style: `display:inline-block;width:12px;height:12px;border-radius:50%;background:var(--h${k});margin-right:7px;border:1px solid var(--rule2)` }), HLN[k]))));
  // join neighbouring verses of the same colour into one row
  const src = ids.filter(id => !colour || S.hl[id] === colour); const runs = [];
  for (const id of src) { const r = runs[runs.length - 1]; if (r && id === r[1] + 1 && S.hl[id] === r[2]) r[1] = id; else runs.push([id, id, S.hl[id]]); }
  for (const [a, z, k] of runs) { const row = app.verseRow(a, { end: z }); row.style.borderLeft = `5px solid var(--h${k})`; row.style.paddingLeft = '12px'; body.append(row); }
}
function paintBm() {
  if (!S.bm.length) { body.append(h('p', { class: 'empty', text: 'The ribbon at the top of the page marks your place. Your markers are kept here.' })); return; }
  for (const b of S.bm) {
    const row = h('div', { class: 'vr' }, h('div', { class: 'vf', text: D.fmt(b.v) + '  ·  ' + when(b.ts) }), h('div', { class: 'vt', text: D.text(b.v) }),
      h('button', { class: 'pin vp', 'aria-label': 'Remove marker', html: icon('trash'), onclick: () => { S.bm = S.bm.filter(x => x !== b); save('bm'); app.refreshMarks(); paint(); } }));
    row.firstChild.addEventListener('click', () => app.go(b.v)); row.children[1].addEventListener('click', () => app.go(b.v));
    body.append(row);
  }
}
function paintWords() {
  if (!S.words.length) { body.append(h('p', { class: 'empty', text: 'Press and hold any word while reading to see the Hebrew or Greek behind it. Words you keep are listed here.' })); return; }
  for (const w of S.words) body.append(h('div', { style: 'display:flex;align-items:center' },
    h('button', { class: 'wordrow', onclick: () => app.openLex(w.k) }, h('span', { class: 'ol', text: w.lemma, dir: w.k[0] === 'H' ? 'rtl' : 'ltr' }), h('span', { class: 'tl', text: w.tr }), h('span', { class: 'gl', text: w.gloss })),
    h('button', { class: 'pin', 'aria-label': 'Remove word', html: icon('trash'), onclick: () => { S.words = S.words.filter(x => x !== w); save('words'); paint(); } })));
}
function shareAll() {
  const parts = [];
  if (S.notes.length) parts.push('NOTES\n\n' + S.notes.map(n => `${label(n.v)}\n${n.text || '(handwritten)'}${(n.tags || []).length ? '\n#' + n.tags.join(' #') : ''}`).join('\n\n'));
  const ids = Object.keys(S.hl).map(Number).sort((a, b) => a - b);
  if (ids.length) parts.push('HIGHLIGHTS\n\n' + ids.map(id => `${D.fmt(id)}  ${D.text(id)}`).join('\n'));
  if (S.bm.length) parts.push('MARKERS\n\n' + S.bm.map(b => D.fmt(b.v)).join('\n'));
  if (!parts.length) { toast('Nothing to share yet'); return; }
  shareText(parts.join('\n\n\n'), 'My Bible notes');
}
