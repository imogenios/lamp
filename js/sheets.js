// Panels that open over the page: book picker, display, references, compare, word study, notes, verse cards.
import { $, $$, h, esc, icon, sheet, popover, closePop, toast, copyText, shareText, confirmBox, autoGrow, isPhone } from './ui.js';
import * as D from './data.js';
import { S, save, uid, exportAll, importAll, flush } from './store.js';
import { app } from './bus.js';
import { BOOKFACTS } from './curated.js';

// ---------- display settings ----------
const FONTS = { literata: ['"Literata",Georgia,serif', 'Book'], garamond: ['"Garamond","Literata",Georgia,serif', 'Classic'], atkinson: ['"Atkinson",-apple-system,Arial,sans-serif', 'Clear'], dyslexic: ['"Dyslexic","Atkinson",Arial,sans-serif', 'Dyslexic'] };
const THEMES = { paper: ['Paper', '#fcfbf7', '#1c1b19'], sepia: ['Sepia', '#f4e9d2', '#35291b'], dusk: ['Dusk', '#2c2b29', '#ebe6da'], night: ['Night', '#000000', '#d9d4c8'] };
export function applySettings() {
  const st = document.documentElement.style, s = S.set;
  if (s.fs) st.setProperty('--fs', s.fs + 'px'); else st.removeProperty('--fs');
  st.setProperty('--lh', s.lh);
  st.setProperty('--read', (FONTS[s.font] || FONTS.literata)[0]);
  st.setProperty('--dim', s.dim); st.setProperty('--warm', s.warm);
  document.documentElement.dataset.theme = THEMES[s.theme] ? s.theme : 'paper';
  document.documentElement.dataset.redletter = s.red ? 'on' : 'off';
  document.documentElement.dataset.plain = s.plain ? 'on' : 'off';
  const m = $('meta[name=theme-color]'); if (m) m.content = (THEMES[s.theme] || THEMES.paper)[1];
}
app.fontPx = () => S.set.fs || parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs')) || 20;
let fsT;
app.setFontPx = (px, live) => {
  px = Math.round(Math.max(14, Math.min(38, px)) * 2) / 2;
  S.set.fs = px; document.documentElement.style.setProperty('--fs', px + 'px');
  if (live) return;
  save('set'); clearTimeout(fsT); fsT = setTimeout(() => app.relayout(), 60);
};

export function openAa() {
  const s = S.set, body = h('div');
  const relay = () => { applySettings(); save('set'); app.relayout(); };
  const size = h('input', { type: 'range', min: 14, max: 36, step: 0.5, value: app.fontPx(), 'aria-label': 'Text size', oninput: e => app.setFontPx(+e.target.value, true), onchange: e => app.setFontPx(+e.target.value) });
  const fonts = h('div', { class: 'fonts' }, ...Object.keys(FONTS).map(k => h('button', { class: s.font === k ? 'on' : '', onclick: e => { s.font = k; relay(); mark(fonts, e.currentTarget); } }, h('b', { style: `font-family:${FONTS[k][0]}`, text: 'Ag' }), h('span', { text: FONTS[k][1] }))));
  const themes = h('div', { class: 'themes' }, ...Object.keys(THEMES).map(k => h('button', { class: s.theme === k ? 'on' : '', style: `background:${THEMES[k][1]};color:${THEMES[k][2]}`, text: THEMES[k][0], onclick: e => { s.theme = k; relay(); mark(themes, e.currentTarget); } })));
  const mark = (box, el) => { $$('button', box).forEach(b => b.classList.toggle('on', b === el)); };
  const seg = (opts, cur, set) => { const g = h('div', { class: 'seg' }); opts.forEach(([val, lab]) => g.append(h('button', { class: cur === val ? 'on' : '', text: lab, onclick: e => { set(val); mark(g, e.currentTarget); } }))); return g; };
  const slider = (key, max, lab) => h('input', { type: 'range', min: 0, max, step: 0.01, value: s[key], 'aria-label': lab, oninput: e => { s[key] = +e.target.value; document.documentElement.style.setProperty('--' + key, s[key]); }, onchange: () => save('set') });
  body.append(
    h('span', { class: 'lab', text: 'Size' }),
    h('div', { class: 'aa-size' }, h('span', { style: 'font-size:15px', text: 'A' }), size, h('span', { style: 'font-size:28px', text: 'A' })),
    h('span', { class: 'lab', text: 'Typeface' }), fonts,
    h('span', { class: 'lab', text: 'Page' }), themes,
    h('span', { class: 'lab', text: 'Brightness' }),
    h('div', { class: 'aa-size' }, h('span', { text: 'Bright' , style: 'font:14px var(--ui)'}), slider('dim', 0.7, 'Dim the page'), h('span', { text: 'Dim', style: 'font:14px var(--ui)' })),
    h('span', { class: 'lab', text: 'Warmth' }),
    h('div', { class: 'aa-size' }, h('span', { text: 'Cool', style: 'font:14px var(--ui)' }), slider('warm', 0.45, 'Warm the page'), h('span', { text: 'Warm', style: 'font:14px var(--ui)' })),
    h('span', { class: 'lab', text: 'Line spacing' }), seg([[1.45, 'Close'], [1.62, 'Normal'], [1.85, 'Open']], s.lh, v => { s.lh = v; relay(); }),
    h('span', { class: 'lab', text: 'Turning pages' }), seg([['flip', 'Flip'], ['slide', 'Slide'], ['scroll', 'Scroll']], s.turn, v => { s.turn = v; relay(); }),
    h('span', { class: 'lab', text: 'Notes beside the text' }), seg([[false, 'Show'], [true, 'Hide']], !!s.plain, v => { s.plain = v; relay(); }),
    h('span', { class: 'lab', text: 'Words of Jesus in red' }), seg([[true, 'On'], [false, 'Off']], !!s.red, v => { s.red = v; relay(); }),
    h('span', { class: 'lab', text: 'Your notes and this copy' }),
    h('div', { style: 'display:flex;flex-wrap:wrap;gap:8px' },
      h('button', { class: 'btn', text: 'Back up my notes', onclick: backup }),
      h('button', { class: 'btn', text: 'Restore a backup', onclick: restore }),
      h('button', { class: 'btn', text: 'About and sources', onclick: about })),
    h('p', { class: 'sub', id: 'offline-line', style: 'margin-top:14px', text: app.offlineText ? app.offlineText() : '' }));
  sheet({ title: 'Text and display', body });
}
async function backup() {
  flush();
  const name = `lamp-notes-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([exportAll()], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Lamp backup' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = h('a', { href: URL.createObjectURL(file), download: name }); document.body.append(a); a.click(); a.remove(); toast('Backup saved to Downloads');
}
function restore() {
  const inp = h('input', { type: 'file', accept: '.json,application/json', style: 'display:none' });
  inp.addEventListener('change', async () => {
    const f = inp.files[0]; if (!f) return;
    try { importAll(await f.text()); applySettings(); toast('Backup restored'); setTimeout(() => location.reload(), 700); }
    catch (e) { toast(e.message || 'That file could not be read'); }
  });
  document.body.append(inp); inp.click(); setTimeout(() => inp.remove(), 60000);
}
function about() {
  const body = h('div', { class: 'prose', style: 'font-size:16px', html: `
<p>Lamp is a study Bible made to be read, studied and preached from. Everything in it is stored on this device and works without the internet. Your highlights, notes and papers never leave it unless you back them up yourself.</p>
<p><b>Bible text.</b> Berean Standard Bible (public domain), with the King James Version and the New Heart English Bible for comparison.</p>
<p><b>Study notes.</b> Verse notes from the <i>Commentary Critical and Explanatory on the Whole Bible</i> by Robert Jamieson, A. R. Fausset and David Brown (1871). Reflections and book introductions from Matthew Henry’s <i>Concise Commentary on the Whole Bible</i>. Both are in the public domain and are given in their authors’ own words.</p>
<p><b>Cross-references.</b> OpenBible.info (CC BY), drawn from the Treasury of Scripture Knowledge.</p>
<p><b>Hebrew and Greek.</b> Word-by-word alignment from the Berean Interlinear tables (public domain). Parsing and brief glosses from STEPBible.org data, Tyndale House, Cambridge (CC BY 4.0). Definitions from Strong’s dictionaries (public domain).</p>
<p><b>Topics and dictionary.</b> Nave’s Topical Bible and Easton’s Bible Dictionary (public domain).</p>
<p><b>People, places and events.</b> Theographic Bible Metadata by Robert Rouse (CC BY-SA 4.0). Dates before the kings of Israel follow the traditional chronology and are approximate.</p>
<p><b>Maps.</b> Coastlines, lakes and rivers from Natural Earth (public domain).</p>
<p><b>Typefaces.</b> Literata, EB Garamond, Atkinson Hyperlegible Next and OpenDyslexic (SIL Open Font License).</p>` });
  sheet({ title: 'About Lamp', kind: 'center', body });
}

// ---------- book and chapter picker ----------
export function openNav() {
  const here = app.here(); let pick = here.b;
  const go = h('input', { class: 'field', type: 'search', placeholder: 'Go to…  John 3:16', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go', 'aria-label': 'Go to a passage' });
  const books = h('div', { class: 'nav-books' }), chs = h('div', { class: 'nav-ch' });
  const nav = h('div', { class: 'nav' }, books, chs);
  const s = sheet({ title: 'Books', kind: 'full' });
  s.body.replaceWith(h('div', { style: 'padding:0 22px 10px;flex:none;max-width:560px' }, go), nav);
  go.addEventListener('keydown', e => { if (e.key !== 'Enter') return; const r = D.parseRef(go.value); if (r) { s.close(); app.go(D.vid(r.b, r.c, r.v)); } else toast('Try a book and chapter, like Romans 8'); });
  const paintBooks = () => {
    books.innerHTML = '';
    let lastG = -1, box, test = 0;
    D.BOOKS.forEach((bk, i) => {
      const b = i + 1;
      if (b === 1 || b === 40) books.append(h('div', { class: 'sec', text: b === 1 ? 'Old Testament' : 'New Testament' }));
      if (bk[3] !== lastG) { lastG = bk[3]; books.append(h('div', { class: 'nav-g', style: `--gc:var(--g${bk[3]})`, text: D.GROUPS[bk[3]] })); box = h('div', { class: 'nav-bl', style: `--gc:var(--g${bk[3]})` }); books.append(box); }
      box.append(h('button', { class: b === pick ? 'on' : '', text: bk[1], onclick: () => { pick = b; paintBooks(); paintCh(); nav.classList.add('picked'); } }));
    });
  };
  const paintCh = () => {
    const f = BOOKFACTS[D.code(pick)] || [];
    chs.innerHTML = '';
    chs.append(...[
      isPhone() ? h('button', { class: 'btn sm quiet', style: 'margin:10px 0 0 -12px', text: '‹ All books', onclick: () => nav.classList.remove('picked') }) : null,
      h('h3', { text: D.bname(pick) }),
      h('p', { class: 'sub', text: f[2] || '' }),
      h('div', { class: 'nav-cg' }, ...D.BOOKS[pick - 1][4].map((n, i) => h('button', { class: (pick === here.b && i + 1 === here.c ? 'on ' : '') + (S.read[pick + '.' + (i + 1)] ? 'read' : ''), text: i + 1, onclick: () => { s.close(); app.go(D.vid(pick, i + 1, 0)); } }))),
      f.length ? h('dl', { class: 'kv', style: 'margin-top:22px' }, h('dt', { text: 'Written by' }), h('dd', { text: f[0] }), h('dt', { text: 'When' }), h('dd', { text: f[1] })) : null].filter(Boolean));
  };
  paintBooks(); paintCh();
  const on = $('.nav-bl .on', books); if (on) on.scrollIntoView({ block: 'center' });
}

// ---------- a reference, shown where you tapped ----------
export async function refPop(r, x, y) {
  const [s0, e0] = D.parseR(r);
  await D.ensureText('bsb');
  const chapterOnly = !D.V(s0);
  const { ids, more } = D.passage(chapterOnly ? D.vid(D.B(s0), D.C(s0), 1) : s0, chapterOnly ? D.vid(D.B(s0), D.C(s0), 4) : e0, 'bsb', 8);
  const many = ids.length > 1;
  const html = ids.map(id => (many ? `<sup>${D.V(id)}</sup>` : '') + esc(D.text(id))).join(' ') + (more || chapterOnly ? ' …' : '');
  const c = h('div', null,
    h('h3', { text: D.fmt(s0, e0) }),
    h('div', { class: 'pt', html }),
    h('div', { class: 'row' },
      h('button', { class: 'btn sm pri', text: chapterOnly ? 'Open the chapter' : 'Open', onclick: () => { closePop(); app.closeSheets(); app.go(chapterOnly ? D.vid(D.B(s0), D.C(s0), 0) : s0); } }),
      h('button', { class: 'btn sm', text: 'Pin to desk', onclick: () => { app.pin(ids); closePop(); } }),
      h('button', { class: 'btn sm', text: 'Copy', onclick: () => { copyText(`“${ids.map(id => D.text(id)).join(' ')}” — ${D.fmt(s0, e0)} (BSB)`); closePop(); } })));
  popover(x == null ? innerWidth / 2 : x, y == null ? innerHeight / 3 : y, c);
}

// ---------- compare translations + the words behind them ----------
export async function openCompare(ids) {
  ids = ids.slice(0, 8);
  const body = h('div', { html: '<p class="none">Opening…</p>' });
  const s = sheet({ title: ids.length > 1 ? D.fmt(ids[0], ids[ids.length - 1]) : D.fmt(ids[0]), body, wide: true });
  await Promise.all([D.ensureText('bsb'), D.ensureText('kjv'), D.ensureText('nheb')]);
  const orig = await D.load('orig/' + D.code(D.B(ids[0]))).catch(() => null);
  body.innerHTML = '';
  for (const id of ids) {
    if (ids.length > 1) body.append(h('div', { class: 'sec', text: D.fmt(id) }));
    for (const tr of ['bsb', 'kjv', 'nheb']) body.append(h('div', { class: 'cmp' }, h('b', { text: D.TR[tr] }), h('p', { text: D.text(id, tr) || '—' })));
    const ents = orig && orig.ch[D.C(id) - 1][D.V(id)];
    if (ents) {
      const vt = D.text(id).match(D.TOKRE) || [];
      const heb = orig.t[ents[0][2]][2][0] === 'H';
      const box = h('div', { class: 'inter' });
      ents.forEach(en => {
        const t = orig.t[en[2]];
        const eng = en[0] >= 0 ? vt.slice(en[0], en[0] + en[1]).join(' ') : '';
        box.append(h('button', { onclick: () => openLex(t[2], { form: t[0], tr: t[1], m: t[3], eng, id }) }, h('b', { text: t[0], dir: heb ? 'rtl' : 'ltr' }), h('i', { text: t[1] }), h('span', { text: eng || '·' })));
      });
      body.append(h('span', { class: 'lab', text: heb ? 'The Hebrew behind it, in English order' : 'The Greek behind it, in English order' }), box);
    }
  }
}

// ---------- word study ----------
export async function openWord(b, c, v, tok, word) {
  const orig = await D.load('orig/' + D.code(b)).catch(() => null);
  const ents = orig && orig.ch[c - 1][v];
  const id = D.vid(b, c, v);
  const hit = ents && ents.find(e => e[0] >= 0 && tok >= e[0] && tok < e[0] + e[1]);
  if (hit) { const t = orig.t[hit[2]]; const vt = D.text(id).match(D.TOKRE) || []; return openLex(t[2], { form: t[0], tr: t[1], m: t[3], eng: vt.slice(hit[0], hit[0] + hit[1]).join(' '), id }); }
  const body = h('div', null, h('p', { class: 'prose', text: `“${word}” was supplied by the translators to make the English read smoothly. It does not stand for one single word in the ${b < 40 ? 'Hebrew' : 'Greek'}.` }),
    h('button', { class: 'btn', style: 'margin-top:14px', text: 'See every word in this verse', onclick: () => { s.close(); openCompare([id]); } }));
  const s = sheet({ title: `${word}`, kind: 'center', body });
}
export async function openLex(key, ctx) {
  const L = key[0].toLowerCase(), num = key.slice(1);
  const body = h('div', { html: '<p class="none">Opening…</p>' });
  const s = sheet({ title: key[0] === 'H' ? 'Hebrew word' : 'Greek word', body });
  const [lex, conc] = await Promise.all([D.load('lex/' + L), D.load('conc/' + L), D.ensureText('bsb')]);
  const e = lex[num];
  body.innerHTML = '';
  if (!e) { body.append(h('p', { class: 'none', text: 'No entry for this word.' })); return; }
  const kept = S.words.some(w => w.k === key);
  body.append(
    h('div', { class: 'lemma', text: e[0], dir: key[0] === 'H' ? 'rtl' : 'ltr', style: key[0] === 'H' ? 'text-align:left' : '' }),
    h('div', { class: 'translit', text: e[1] + (e[2] ? `  ·  say “${e[2]}”` : '') }),
    h('div', { class: 'gloss', text: e[3] || e[4].split(/[;,]/)[0] }));
  if (ctx && ctx.form) {
    body.append(h('span', { class: 'lab', text: 'In ' + D.fmt(ctx.id) }),
      h('p', { class: 'prose', html: `${ctx.eng ? `“${esc(ctx.eng)}” is ` : ''}<span style="font:500 21px 'Times New Roman',serif" dir="${key[0] === 'H' ? 'rtl' : 'ltr'}">${esc(ctx.form)}</span>${ctx.tr ? ` <i>(${esc(ctx.tr)})</i>` : ''}${ctx.m ? `<br><span style="font:15px var(--ui);color:var(--muted)">${esc(D.morph(ctx.m, key))}</span>` : ''}` }));
  }
  const def = h('div', { class: 'prose' });
  if (e[4]) def.append(h('p', { text: e[4].charAt(0).toUpperCase() + e[4].slice(1) + '.' }));
  if (e[8] && e[8].length) def.append(h('p', { style: 'font:15.5px/1.5 var(--ui);color:var(--soft)', html: e[8].map(x => { const sub = /^\d+[a-z]/.test(x); return `<span style="display:block;padding-left:${sub ? 1.6 : 0}em">${esc(x)}</span>`; }).join('') }));
  if (e[5]) def.append(h('p', { style: 'font:15.5px/1.5 var(--ui);color:var(--soft)', text: 'In the King James it is rendered: ' + e[5].replace(/\.$/, '') + '.' }));
  if (e[6]) { const p = h('p', { style: 'font:15.5px/1.5 var(--ui);color:var(--soft)' }); p.innerHTML = 'Root: ' + esc(e[6]).replace(/\b([GH])(\d+)\b/g, (m, a, n) => `<a class="x" data-lex="${a}${n}">${m}</a>`); def.append(p); }
  body.append(h('span', { class: 'lab', text: 'Meaning' }), def);
  def.addEventListener('click', ev => { const a = ev.target.closest('[data-lex]'); if (a) { ev.stopPropagation(); openLex(a.dataset.lex); } });
  const list = (conc[num] || []).map(D.fromOrd);
  const perBook = new Array(66).fill(0); list.forEach(id => perBook[D.B(id) - 1]++);
  const mx = Math.max(1, ...perBook);
  const lo = key[0] === 'H' ? 0 : 39, hi = key[0] === 'H' ? 39 : 66;
  let shown = 0, filter = 0;
  const rows = h('div'), more = h('button', { class: 'btn', style: 'margin-top:12px', text: 'Show more', onclick: () => paint() });
  const heat = h('div', { class: 'heat' }, ...perBook.slice(lo, hi).map((n, i) => h('i', { style: `height:${Math.max(4, n / mx * 100)}%;background:${n ? `var(--g${D.bgroup(lo + i + 1)})` : 'var(--rule)'}`, title: D.bname(lo + i + 1) + ': ' + n, onclick: () => { filter = filter === lo + i + 1 ? 0 : lo + i + 1; shown = 0; rows.innerHTML = ''; paint(); } })));
  const paint = () => {
    const src = filter ? list.filter(id => D.B(id) === filter) : list;
    src.slice(shown, shown + 30).forEach(id => rows.append(verseRow(id)));
    shown += 30; more.hidden = shown >= src.length;
    cap.textContent = filter ? `${D.bname(filter)}: ${src.length} verse${src.length === 1 ? '' : 's'} (tap the bar again for all)` : `${D.bshort(lo + 1)} to ${D.bshort(hi)} · tap a bar to see one book`;
  };
  const cap = h('div', { class: 'sub', style: 'font-size:13px' });
  body.append(h('span', { class: 'lab', text: `Used ${e[7] || list.length} times, in ${list.length} verses` }), heat, cap, rows, more,
    h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:22px' },
      h('button', { class: 'btn', text: kept ? 'In my word list' : 'Keep in my word list', onclick: ev => { if (!S.words.some(w => w.k === key)) { S.words.unshift({ k: key, lemma: e[0], tr: e[1], gloss: e[3] || '', ts: Date.now() }); save('words'); } ev.currentTarget.textContent = 'In my word list'; toast('Kept in your word list'); } }),
      h('button', { class: 'btn', text: 'Pin this word to desk', onclick: () => { app.pinWord({ k: key, lemma: e[0], tr: e[1], gloss: e[3] || '', def: e[4] }); } })));
  paint();
}
// a verse row used in lists everywhere: tap to open, + to pin
export function verseRow(id, o = {}) {
  const e = o.end && o.end !== id ? o.end : 0;
  const ids = e ? D.expand(id, e, 6) : [id];
  let t = ids.map(i => D.text(i)).join(' ') || (D.V(id) ? '' : 'Whole chapter');
  if (e && D.expand(id, e, 7).length > 6) t += ' …';
  const vt = h('div', { class: 'vt' });
  if (o.mark) vt.innerHTML = o.mark(t); else vt.textContent = t;
  const open = () => { app.closeSheets(); app.go(id); };
  const row = h('div', { class: 'vr' },
    h('div', { class: 'vf', text: D.fmt(id, e || undefined), onclick: open }), vt,
    h('button', { class: 'pin vp', 'aria-label': 'Pin to desk', html: icon('pin'), onclick: ev => { app.pin(ids); ev.currentTarget.innerHTML = icon('pinned'); ev.currentTarget.classList.add('on'); } }));
  vt.addEventListener('click', open);
  return row;
}

// ---------- notes (typed, or written by hand) ----------
export function openNote(ids, noteId) {
  const old = noteId ? S.notes.find(n => n.id === noteId) : null;
  if (old) ids = old.v;
  const label = ids.length > 1 && ids[ids.length - 1] - ids[0] === ids.length - 1 ? D.fmt(ids[0], ids[ids.length - 1]) : D.fmt(ids[0]) + (ids.length > 1 ? ' +' + (ids.length - 1) : '');
  const ta = h('textarea', { class: 'field', placeholder: 'Write your note', 'aria-label': 'Note' }); ta.value = old ? old.text || '' : '';
  const tags = h('input', { class: 'field', placeholder: 'Tags, separated by commas', 'aria-label': 'Tags', autocapitalize: 'off', style: 'font-size:15.5px;padding:10px 13px' }); tags.value = old && old.tags ? old.tags.join(', ') : '';
  let ink = old ? old.ink || null : null, pad = null;
  const inkBox = h('div');
  const showInk = () => {
    inkBox.innerHTML = '';
    const cv = h('canvas', { 'aria-label': 'Handwriting area' });
    const wrap = h('div', { class: 'ink-wrap' }, cv, h('div', { class: 'ink-tools' }, h('button', { class: 'btn sm', text: 'Clear', onclick: () => { pad.clear(); ink = null; } })));
    inkBox.append(wrap); pad = inkPad(cv, ink);
  };
  const handBtn = h('button', { class: 'btn sm', text: ink ? 'Handwriting' : 'Write by hand', onclick: () => { if (pad) { inkBox.innerHTML = ''; pad = null; } else showInk(); } });
  const body = h('div', null, ta, h('div', { style: 'display:flex;gap:8px;margin-top:10px;align-items:center' }, handBtn, h('span', { class: 'sub', style: 'margin:0', text: 'Pencil or finger' })), inkBox, h('span', { class: 'lab', text: 'Tags' }), tags,
    h('div', { style: 'display:flex;gap:10px;margin-top:20px' },
      old ? h('button', { class: 'btn quiet', text: 'Delete', onclick: async () => { if (await confirmBox('Delete this note? It cannot be brought back.')) { S.notes = S.notes.filter(n => n.id !== old.id); save('notes'); s.close(); app.refreshMarks(); app.notesChanged && app.notesChanged(); } } }) : null,
      h('div', { class: 'sp', style: 'flex:1' }),
      h('button', { class: 'btn pri', text: 'Save note', onclick: () => {
        const text = ta.value.trim(); if (pad) ink = pad.data();
        if (!text && !ink) { toast('Nothing to save yet'); return; }
        const tg = tags.value.split(',').map(t => t.trim()).filter(Boolean);
        if (old) Object.assign(old, { text, ink, tags: tg, ts: Date.now() });
        else S.notes.unshift({ id: uid(), v: ids, text, ink, tags: tg, ts: Date.now() });
        save('notes'); s.close(); app.refreshMarks(); app.clearSel && app.clearSel(); app.notesChanged && app.notesChanged(); toast('Note saved');
      } })));
  const s = sheet({ title: label, kind: 'center', body });
  autoGrow(ta); if (ink) showInk();
  if (!old && !isPhone()) setTimeout(() => ta.focus(), 60);
}
function inkPad(cv, initial) {
  const dpr = Math.min(3, devicePixelRatio || 1);
  const fit = () => { const r = cv.getBoundingClientRect(); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); };
  fit();
  const cx = cv.getContext('2d'); let dirty = false;
  cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.strokeStyle = '#1c1b19';
  if (initial) { const im = new Image(); im.onload = () => cx.drawImage(im, 0, 0, cv.width, cv.height); im.src = initial; dirty = true; }
  let last = null;
  const pt = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr, p: e.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5 }; };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); last = pt(e); dirty = true; cx.beginPath(); cx.arc(last.x, last.y, dpr * 0.9, 0, 7); cx.fillStyle = '#1c1b19'; cx.fill(); });
  cv.addEventListener('pointermove', e => {
    if (!last) return; e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of (evs.length ? evs : [e])) { const p = pt(ev); cx.lineWidth = dpr * (1.2 + p.p * 2.6); cx.beginPath(); cx.moveTo(last.x, last.y); cx.lineTo(p.x, p.y); cx.stroke(); last = p; }
  });
  const end = () => { last = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  return { clear() { cx.clearRect(0, 0, cv.width, cv.height); dirty = false; }, data() { return dirty ? cv.toDataURL('image/png') : null; } };
}

// ---------- verse cards ----------
const CARDS = {
  paper: { name: 'Paper', bg: '#fbf8f0', ink: '#1c1b19', acc: '#a8201a' },
  night: { name: 'Night', bg: '#0e0d0c', ink: '#efe9da', acc: '#d2ab57' },
  kente: { name: 'Gold', bg: '#b0852a', ink: '#17120a', acc: '#17120a' },
};
async function drawCard(cv, ids, style) {
  const W = 2160, H = 2700, c = CARDS[style]; cv.width = W; cv.height = H;
  const cx = cv.getContext('2d');
  try { await Promise.all([document.fonts.load('500 100px Literata'), document.fonts.load('italic 500 60px Literata'), document.fonts.load('600 60px Atkinson')]); } catch (e) { /* use fallbacks */ }
  cx.fillStyle = c.bg; cx.fillRect(0, 0, W, H);
  // woven band down the left edge
  const cols = ['#1f6b45', '#b0852a', '#1e5aa8', '#7a1f3d', '#a8201a', '#c4621a', '#0f6e6e', '#5b3a8c'];
  if (style !== 'kente') for (let i = 0; i < 8; i++) { cx.fillStyle = cols[i]; cx.fillRect(0, i * H / 8, 46, H / 8); } else { cx.fillStyle = '#17120a'; cx.fillRect(0, 0, 46, H); }
  const text = '“' + ids.map(id => D.text(id)).join(' ').replace(/^[“"]|[”"]$/g, '') + '”';
  const ref = ids.length > 1 ? D.fmt(ids[0], ids[ids.length - 1]) : D.fmt(ids[0]);
  const maxW = W - 520; let size = 150, lines;
  const wrapText = fs => { cx.font = `500 ${fs}px Literata, Georgia, serif`; const out = []; let line = ''; for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (cx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; } out.push(line); return out; };
  do { lines = wrapText(size); if (lines.length * size * 1.42 <= H - 900) break; size -= 6; } while (size > 54);
  const lh = size * 1.42, total = lines.length * lh; let y = (H - total) / 2 - 40 + size;
  cx.fillStyle = c.ink; cx.textBaseline = 'alphabetic';
  for (const l of lines) { cx.fillText(l, 280, y); y += lh; }
  cx.fillStyle = c.acc; cx.fillRect(280, y - lh * 0.25, 150, 8);
  cx.font = '600 76px Atkinson, Arial, sans-serif'; cx.fillStyle = c.acc; cx.fillText(ref, 280, y + 120);
  cx.font = '400 46px Atkinson, Arial, sans-serif'; cx.fillStyle = c.ink; cx.globalAlpha = 0.55; cx.fillText('Berean Standard Bible', 280, H - 170); cx.globalAlpha = 1;
}
export async function openCard(ids) {
  ids = ids.slice(0, 6); await D.ensureText('bsb');
  let style = 'paper';
  const cv = h('canvas', { class: 'card-prev', 'aria-label': 'Verse card preview' });
  const seg = h('div', { class: 'seg' }, ...Object.keys(CARDS).map(k => h('button', { class: k === style ? 'on' : '', text: CARDS[k].name, onclick: e => { style = k; $$('button', seg).forEach(b => b.classList.toggle('on', b === e.currentTarget)); drawCard(cv, ids, style); } })));
  const quote = `“${ids.map(id => D.text(id)).join(' ')}” — ${ids.length > 1 ? D.fmt(ids[0], ids[ids.length - 1]) : D.fmt(ids[0])} (BSB)`;
  const body = h('div', null, h('div', { style: 'max-width:300px;margin:0 auto 14px' }, cv), h('div', { style: 'text-align:center' }, seg),
    h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:18px' },
      h('button', { class: 'btn pri', text: 'Share the card', onclick: () => cv.toBlob(async blob => {
        const file = new File([blob], 'verse.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { /* cancelled */ } }
        else { const a = h('a', { href: URL.createObjectURL(blob), download: 'verse.png' }); document.body.append(a); a.click(); a.remove(); toast('Card saved to Downloads'); }
      }, 'image/png') }),
      h('button', { class: 'btn', text: 'Share the words', onclick: () => shareText(quote) }),
      h('button', { class: 'btn', text: 'Copy', onclick: () => copyText(quote) })));
  sheet({ title: 'Share', kind: 'center', body });
  drawCard(cv, ids, style);
  app.clearSel && app.clearSel();
}

app.openAa = openAa; app.openNav = openNav; app.refPop = refPop; app.openCompare = openCompare; app.openWord = openWord; app.openLex = openLex;
app.openNote = openNote; app.editNote = id => openNote(null, id); app.openCard = openCard; app.verseRow = verseRow;
