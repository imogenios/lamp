// The reading page: book-like pages, side notes, study notes at the foot, touch, Pencil.
import { $, $$, h, esc, icon, sheet, popover, closePop, popJustClosed, toast, copyText, isPhone } from './ui.js';
import * as D from './data.js';
import { S, save, notesFor, isMarked } from './store.js';
import { app } from './bus.js';

const R = { b: 1, c: 1, page: 0, pages: 1, step: 0, vmap: {}, sel: new Set(), bk: null, xr: null, nt: null, chap: null, token: 0, leaf: null, speak: 0 };
let root, wrap, page, sheetEl, spread, margin, foot, footBody, bar, titleBtn, backBtn, markBtn, earBtn, trackI, pLabel, prevBtn, nextBtn;
const FOOT = { jfb: ['Study notes', 'Jamieson, Fausset & Brown'], mh: ['Reflection', 'Matthew Henry'] };
const alpha = i => { let s = ''; i++; while (i > 0) { i--; s = String.fromCharCode(97 + (i % 26)) + s; i = Math.floor(i / 26); } return s; };
const scrollMode = () => S.set.turn === 'scroll';

export function init() {
  root = $('#v-read');
  titleBtn = h('button', { class: 'rb-title', 'aria-label': 'Choose a book and chapter', onclick: () => app.openNav() });
  backBtn = h('button', { class: 'rb-back', hidden: true, onclick: goBack });
  earBtn = h('button', { class: 'ib', 'aria-label': 'Listen', html: icon('ear'), onclick: () => app.audioToggle() });
  markBtn = h('button', { class: 'ib', 'aria-label': 'Page marker', html: icon('ribbon', 'fillable'), onclick: toggleMarkHere });
  const aa = h('button', { class: 'ib txt', 'aria-label': 'Text and display', text: 'Aa', onclick: () => app.openAa() });
  const rbar = h('header', { class: 'rbar' }, titleBtn, backBtn, h('div', { class: 'sp' }), earBtn, markBtn, aa);
  page = h('div', { class: 'page' });
  wrap = h('div', { class: 'pagewrap' }, page);
  footBody = h('div', { class: 'ft-body' });
  foot = h('div', { class: 'foot' + (S.set.footSize ? ' ' + S.set.footSize : '') }, h('div', { class: 'ft-tabs' }), footBody);
  sheetEl = h('section', { class: 'sheet' }, wrap, foot);
  margin = h('aside', { class: 'margin', 'aria-label': 'Side notes' });
  spread = h('div', { class: 'spread' }, sheetEl, margin);
  prevBtn = h('button', { onclick: () => chapterStep(-1) });
  nextBtn = h('button', { onclick: () => chapterStep(1) });
  trackI = h('i'); pLabel = h('span');
  const pbar = h('footer', { class: 'pbar' }, prevBtn, h('div', { class: 'track' }, trackI), pLabel, nextBtn);
  root.append(rbar, spread, pbar);
  bindPointer();
  sheetEl.addEventListener('click', e => { if (e.target !== sheetEl || scrollMode()) return; const r = sheetEl.getBoundingClientRect(); if (e.clientX > r.left + r.width / 2) next(); else prev(); });
  footBody.addEventListener('click', sideClick); margin.addEventListener('click', sideClick);
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(relayout, 140); });
  document.addEventListener('keydown', e => {
    if (root.hidden || $('#layer').childElementCount || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); next(); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); prev(); }
    if (e.key === 'Escape') clearSel();
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => relayout());
  app.go = go; app.relayout = relayout; app.refreshMarks = () => { decorate(); updateSide(); };
  app.here = () => ({ b: R.b, c: R.c, v: firstVisible() });
  app.readerNext = next; app.speakMark = speakMark; app.readerOpen = open;
  app.setEar = on => earBtn.classList.toggle('on', !!on);
  app.barHost = () => spread;
}

// ---------- opening a chapter ----------
export async function open(b, c, o = {}) {
  const tk = ++R.token;
  const cd = D.code(b);
  const bk = await D.load('bsb/' + cd);
  if (tk !== R.token) return;
  const apply = () => {
    R.b = b; R.c = c; R.bk = bk; R.xr = null; R.nt = null;
    clearSel(true);
    render(); paginate();
    const p = o.v ? pageOf(o.v) : (o.at === 'end' ? R.pages - 1 : 0);
    setPage(p);
    if (scrollMode()) { wrap.scrollTop = 0; if (o.v) scrollToVerse(o.v); }
    if (o.flash && o.v) flash(o.v);
    paintTitle();
  };
  if (o.dir) turn(o.dir, apply); else apply();
  S.read[b + '.' + c] = Date.now(); save('read');
  D.load('xref/' + cd).then(x => { if (tk === R.token) { R.xr = x; updateSide(); } }).catch(() => {});
  D.load('notes/' + cd).then(x => { if (tk === R.token) { R.nt = x; updateSide(); } }).catch(() => {});
  if (!R.chap) D.load('chap').then(x => { R.chap = x; updateSide(); }).catch(() => {});
  D.ensureText('bsb');
}
function paintTitle() {
  const b = R.b, one = D.nch(b) === 1;
  titleBtn.innerHTML = `${esc(b === 19 ? 'Psalm' : D.bname(b))}${one ? '' : ` <i>${R.c}</i>`}${icon('down')}`;
  document.documentElement.style.setProperty('--spine', D.gcol(b));
  const p = D.prevCh(R.b, R.c), n = D.nextCh(R.b, R.c);
  prevBtn.textContent = p ? '‹ ' + D.bshort(p[0]) + ' ' + p[1] : ''; prevBtn.disabled = !p;
  nextBtn.textContent = n ? D.bshort(n[0]) + ' ' + n[1] + ' ›' : ''; nextBtn.disabled = !n;
}
function render() {
  let html = R.bk.ch[R.c - 1] || '';
  const one = D.nch(R.b) === 1;
  if (!one) {
    let done = false;
    html = html.replace(/<p class="(?!dr)(\w+)">/, (m, cls) => {
      if (/^(q1|q2|qr|d|li1|li2|pc)$/.test(cls)) return `<div class="cnum blk">${R.c}</div>` + m;   // poetry and lists: numeral on its own line
      done = true; return `<p class="${cls} cf"><span class="cnum">${R.c}</span>`;
    });
    if (done) html = html.replace('<sup class="n" data-v="1">', '<sup class="n hide" data-v="1">');
  }
  const head = R.c === 1 ? `<h2 class="btitle">${esc(D.bname(R.b))}</h2><p class="bsub">${esc(D.GROUPS[D.bgroup(R.b)])}</p>` : '';
  page.innerHTML = head + html;
  const f = page.firstElementChild; if (f) f.classList.add('cfirst');
  decorate();
}
function decorate() {
  const b = R.b, c = R.c;
  for (const el of $$('.v', page)) {
    const col = S.hl[D.vid(b, c, +el.dataset.v)];
    el.classList.remove('hl1', 'hl2', 'hl3', 'hl4', 'hl5');
    if (col) el.classList.add('hl' + col);
  }
  for (const el of $$('sup.n', page)) {
    const id = D.vid(b, c, +el.dataset.v);
    el.classList.toggle('note', notesFor(id).length > 0);
    el.classList.toggle('mark', isMarked(id));
  }
  paintMarkBtn();
}

// ---------- pages ----------
function paginate() {
  root.classList.toggle('scrollmode', scrollMode());
  R.vmap = {};
  if (scrollMode()) { page.style.cssText = ''; R.pages = 1; R.step = 0; return; }
  const W = wrap.clientWidth, fs = parseFloat(getComputedStyle(page).fontSize) || 20;
  if (!W) return;
  const cols = W >= fs * 46 ? 2 : 1, gap = Math.round(fs * 2.4);
  const cw = (W - (cols - 1) * gap) / cols;
  page.style.width = W + 'px'; page.style.columnWidth = cw + 'px'; page.style.columnGap = gap + 'px';
  R.step = W + gap;
  R.pages = Math.max(1, Math.round((page.scrollWidth + gap) / R.step));
  const left0 = page.getBoundingClientRect().left;
  for (const el of $$('.v', page)) {
    const rs = el.getClientRects(); if (!rs.length) continue;
    const p0 = Math.floor((rs[0].left - left0 + 3) / R.step), p1 = Math.floor((rs[rs.length - 1].left - left0 + 3) / R.step);
    const v = +el.dataset.v, m = R.vmap[v];
    if (!m) R.vmap[v] = [p0, p1]; else { m[0] = Math.min(m[0], p0); m[1] = Math.max(m[1], p1); }
  }
}
function pageOf(v) { const m = R.vmap[v]; return m ? m[0] : 0; }
function setPage(i) {
  R.page = Math.max(0, Math.min(R.pages - 1, i));
  if (!scrollMode()) page.style.transform = `translate3d(${-R.page * R.step}px,0,0)`;
  updateSide(); paintProgress();
  S.pos = { b: R.b, c: R.c, v: firstVisible() }; save('pos');
  paintMarkBtn();
}
function paintProgress() {
  const frac = scrollMode() ? (wrap.scrollTop + wrap.clientHeight) / Math.max(1, wrap.scrollHeight) : (R.page + 1) / R.pages;
  trackI.style.width = Math.round(frac * 100) + '%';
  pLabel.textContent = scrollMode() ? '' : `${R.page + 1} of ${R.pages}`;
}
function visible() {
  if (scrollMode()) {
    const r = wrap.getBoundingClientRect(), out = new Set();
    for (const el of $$('.v', page)) { const q = el.getBoundingClientRect(); if (q.bottom > r.top + 4 && q.top < r.bottom - 4) out.add(+el.dataset.v); }
    return [...out].sort((a, b) => a - b);
  }
  const out = [];
  for (const v in R.vmap) { const m = R.vmap[v]; if (m[0] <= R.page && m[1] >= R.page) out.push(+v); }
  return out.sort((a, b) => a - b);
}
function firstVisible() { const v = visible(); return v.length ? v[0] : 1; }
export function relayout() {
  if (!R.bk || root.hidden) return;
  const v = firstVisible();
  paginate(); setPage(pageOf(v));
  if (scrollMode()) scrollToVerse(v);
}
function scrollToVerse(v) { const el = $(`.v[data-v="${v}"]`, page); if (el) wrap.scrollTop = Math.max(0, el.offsetTop - 30); }
function flash(v) { requestAnimationFrame(() => $$(`.v[data-v="${v}"]`, page).forEach(el => { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); })); }

export function next() {
  if (!scrollMode() && R.page < R.pages - 1) return turn(1, () => setPage(R.page + 1));
  chapterStep(1);
}
export function prev() {
  if (!scrollMode() && R.page > 0) return turn(-1, () => setPage(R.page - 1));
  const p = D.prevCh(R.b, R.c); if (p) open(p[0], p[1], { dir: -1, at: scrollMode() ? 'start' : 'end' });
}
function chapterStep(d) {
  const n = d > 0 ? D.nextCh(R.b, R.c) : D.prevCh(R.b, R.c);
  if (n) open(n[0], n[1], { dir: d });
}
function turn(dir, apply) {
  const mode = S.set.turn;
  if (R.leaf) { R.leaf(); R.leaf = null; }
  if (mode === 'scroll' || matchMedia('(prefers-reduced-motion:reduce)').matches || !sheetEl.animate) { apply(); return; }
  const r = sheetEl.getBoundingClientRect();
  const clone = sheetEl.cloneNode(true);
  clone.style.width = r.width + 'px'; clone.style.height = r.height + 'px';
  $$('.actbar,.audiobar', clone).forEach(x => x.remove());
  let anim;
  const done = () => { clone.remove(); sheetEl.style.zIndex = ''; if (anim) anim.cancel(); R.leaf = null; };
  if (mode === 'flip') {
    const P = 'perspective(2600px) ';
    if (dir > 0) {
      clone.classList.add('leaf'); spread.append(clone); apply();
      anim = clone.animate([{ transform: P + 'rotateY(0deg)' }, { transform: P + 'rotateY(-94deg)' }], { duration: 520, easing: 'cubic-bezier(.5,0,.8,.45)', fill: 'forwards' });
    } else {
      clone.classList.add('under'); spread.insertBefore(clone, sheetEl); apply(); sheetEl.style.zIndex = 5;
      anim = sheetEl.animate([{ transform: P + 'rotateY(-94deg)', boxShadow: '12px 0 40px var(--shade)' }, { transform: P + 'rotateY(0deg)', boxShadow: '0 0 0 transparent' }], { duration: 520, easing: 'cubic-bezier(.2,.55,.5,1)' });
    }
  } else {
    clone.classList.add('under'); spread.insertBefore(clone, sheetEl); apply(); sheetEl.style.zIndex = 5;
    clone.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${-dir * 30}%)`, opacity: 0 }], { duration: 300, easing: 'ease-out', fill: 'forwards' });
    anim = sheetEl.animate([{ transform: `translateX(${dir * 100}%)` }, { transform: 'translateX(0)' }], { duration: 300, easing: 'cubic-bezier(.2,.7,.3,1)' });
  }
  R.leaf = done; anim.onfinish = done;
}

// ---------- going places ----------
export function go(id, o = {}) {
  const b = D.B(id), c = D.C(id) || 1, v = D.V(id);
  if (o.trail !== false && R.bk) {
    const here = D.vid(R.b, R.c, firstVisible());
    if (Math.floor(here / 1000) !== Math.floor(id / 1000) || app.view() !== 'read') { S.trail.push(here); if (S.trail.length > 30) S.trail.shift(); save('trail'); }
  }
  app.show('read');
  paintBack();
  if (R.bk && b === R.b && c === R.c) { if (v) { if (scrollMode()) scrollToVerse(v); else setPage(pageOf(v)); flash(v); } return Promise.resolve(); }
  return open(b, c, { v: v || 0, flash: !!v });
}
function paintBack() {
  const t = S.trail[S.trail.length - 1];
  backBtn.hidden = !t;
  if (t) backBtn.textContent = '‹ ' + D.fmt(t, true);
}
function goBack() {
  const t = S.trail.pop(); save('trail');
  if (t) go(t, { trail: false }); paintBack();
}
export function start() { paintBack(); return open(S.pos.b || 1, S.pos.c || 1, { v: S.pos.v || 0 }); }

// ---------- side notes (margin) and study notes (foot) ----------
function footnotesFor(v) {
  const fns = R.bk.fn[R.c - 1] || [], out = [];
  fns.forEach((f, i) => { if (f[0] === v) out.push([alpha(i), f[1]]); });
  return out;
}
function refLinks(list) {
  return list.map(t => Array.isArray(t)
    ? `<a class="x" data-r="${t[0]}-${t[1]}">${esc(D.fmt(t[0], t[1], true))}</a>`
    : `<a class="x" data-r="${t}">${esc(D.fmt(t, true))}</a>`).join('');
}
function userNoteHtml(n) {
  return `<div class="mu" data-note="${esc(n.id)}">${esc(n.text || '')}${n.ink ? `<img alt="Handwritten note" src="${n.ink}">` : ''}</div>`;
}
function marginHtml(vs, withOutline) {
  let out = '';
  const nt = R.nt && R.nt.ch[R.c - 1];
  if (withOutline && nt && nt.o.length) {
    out += '<div class="m-out"><div class="m-h">In this chapter</div>' + nt.o.map(o => `<button data-v="${o[1] || 1}"><b>${o[1] ? (o[1] === o[2] ? o[1] : o[1] + '–' + o[2]) : ''}</b><span>${esc(o[0])}</span></button>`).join('') + '</div>';
  }
  const xr = R.xr && R.xr[R.c - 1];
  for (const v of vs) {
    const refs = (xr && xr[v]) || [], fns = footnotesFor(v), mine = notesFor(D.vid(R.b, R.c, v));
    if (!refs.length && !fns.length && !mine.length) continue;
    out += `<div class="mv" data-v="${v}"><span class="mn">${v}</span><div class="mb">`
      + fns.map(f => `<div class="mf"><sup>${f[0]}</sup>${f[1]}</div>`).join('')
      + (refs.length ? `<div class="mx">${refLinks(refs)}</div>` : '')
      + mine.map(userNoteHtml).join('') + '</div></div>';
  }
  const ch = R.chap && R.chap[D.code(R.b)] && R.chap[D.code(R.b)][R.c - 1];
  if (ch && app.names) {
    const pp = ch[0].slice(0, 9).map(i => `<button class="chip" data-person="${i}">${esc(app.names.p(i))}</button>`).join('');
    const ll = ch[1].slice(0, 9).map(i => `<button class="chip" data-place="${i}">${esc(app.names.l(i))}</button>`).join('');
    if (pp) out += `<div class="m-in"><div class="m-h">People here</div><div class="chips">${pp}</div></div>`;
    if (ll) out += `<div class="m-in"><div class="m-h">Places here</div><div class="chips">${ll}</div>${`<button class="btn sm quiet" data-map="1" style="margin:8px 0 0 -12px">Show on the map</button>`}</div>`;
  }
  return out || '<p class="none">No side notes on this page.</p>';
}
function footHtml(vs, tab) {
  const nt = R.nt && R.nt.ch[R.c - 1];
  if (!R.nt) return '';
  const lo = vs[0] || 1, hi = vs[vs.length - 1] || lo;
  let out = '';
  if (tab === 'mh' && R.c === 1 && lo <= 1 && R.nt.intro) out += `<div class="fe long"><h6>About ${esc(D.bname(R.b))}</h6>${R.nt.intro}</div>`;
  const list = ((nt && nt[tab]) || []).filter(e => e[0] <= hi && e[1] >= lo);
  for (const e of list) {
    const lab = e[0] === e[1] ? e[0] : e[0] + '–' + e[1];
    out += `<div class="fe" data-a="${e[0]}" data-b="${e[1]}"><span class="fv">${R.c}:${lab}</span>${e[2]}</div>`;
  }
  return out || '<p class="none">No note on these verses.</p>';
}
function updateSide() {
  if (!R.bk || isPhone()) return;
  const vs = visible();
  margin.innerHTML = marginHtml(vs, R.page === 0 || scrollMode()); margin.scrollTop = 0;
  const tab = S.set.foot in FOOT ? S.set.foot : 'jfb';
  const tabs = foot.firstChild;
  tabs.innerHTML = Object.keys(FOOT).map(k => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${FOOT[k][0]}</button>`).join('')
    + `<span class="by">${FOOT[tab][1]}</span><button class="grow" aria-label="Make the notes bigger or smaller">${icon('up')}</button>`;
  tabs.onclick = e => {
    const t = e.target.closest('[data-tab]');
    if (t) { S.set.foot = t.dataset.tab; save('set'); if (foot.classList.contains('shut')) setFoot(''); updateSide(); return; }
    if (e.target.closest('.grow')) setFoot(foot.classList.contains('big') ? 'shut' : foot.classList.contains('shut') ? '' : 'big');
  };
  footBody.innerHTML = '<div class="ft-cols">' + footHtml(vs, tab) + '</div>'; footBody.scrollTop = 0;
  if (R.sel.size) syncSide([...R.sel][0]);
}
function setFoot(size) {
  const v = firstVisible();
  foot.classList.remove('big', 'shut'); if (size) foot.classList.add(size);
  S.set.footSize = size; save('set');
  setTimeout(() => { paginate(); setPage(pageOf(v)); }, 270);
}
function syncSide(v) {
  $$('.cur', margin).forEach(e => e.classList.remove('cur')); $$('.cur', footBody).forEach(e => e.classList.remove('cur'));
  const m = $(`.mv[data-v="${v}"]`, margin);
  if (m) { m.classList.add('cur'); margin.scrollTo({ top: Math.max(0, m.offsetTop - 20), behavior: 'smooth' }); }
  const f = $$('.fe', footBody).find(e => +e.dataset.a <= v && +e.dataset.b >= v);
  if (f) { f.classList.add('cur'); footBody.scrollTo({ top: Math.max(0, f.offsetTop - 6), behavior: 'smooth' }); }
}
function sideClick(e) {
  const o = e.target.closest('.m-out button'); if (o) { const v = +o.dataset.v; if (scrollMode()) scrollToVerse(v); else if (pageOf(v) !== R.page) turn(1, () => setPage(pageOf(v))); flash(v); return; }
  const n = e.target.closest('[data-note]'); if (n) { app.editNote(n.dataset.note); return; }
  const p = e.target.closest('[data-person]'); if (p) { app.person(+p.dataset.person); return; }
  const l = e.target.closest('[data-place]'); if (l) { app.place(+l.dataset.place); return; }
  if (e.target.closest('[data-map]')) { const ch = R.chap[D.code(R.b)][R.c - 1]; app.mapPlaces(ch[1], D.fmt(D.vid(R.b, R.c, 0))); return; }
  const mv = e.target.closest('.mv'); if (mv && !e.target.closest('a')) { selectOnly(+mv.dataset.v); }
}
// phone: the same notes in a sheet
function studySheet() {
  const vs = [...R.sel].sort((a, b) => a - b); if (!vs.length) return;
  const body = h('div');
  const paint = tab => {
    body.innerHTML = `<div class="seg" style="margin-bottom:14px"><button data-t="x" class="${tab === 'x' ? 'on' : ''}">Links</button><button data-t="jfb" class="${tab === 'jfb' ? 'on' : ''}">Study notes</button><button data-t="mh" class="${tab === 'mh' ? 'on' : ''}">Reflection</button></div>`
      + (tab === 'x' ? `<div style="font-size:16px;line-height:1.5">${marginHtml(vs, false)}</div>` : `<div style="font-size:16.5px;line-height:1.55">${footHtml(vs, tab)}</div><p class="sub" style="margin-top:14px">${FOOT[tab][1]}</p>`);
  };
  paint('x');
  body.addEventListener('click', e => { const t = e.target.closest('[data-t]'); if (t) paint(t.dataset.t); else sideClick(e); });
  sheet({ title: selLabel(), body });
}

// ---------- selection and the action bar ----------
function selIds() { return [...R.sel].sort((a, b) => a - b).map(v => D.vid(R.b, R.c, v)); }
function selLabel() {
  const vs = [...R.sel].sort((a, b) => a - b); if (!vs.length) return '';
  const runs = []; let a = vs[0], p = vs[0];
  for (let i = 1; i <= vs.length; i++) { if (vs[i] === p + 1) { p = vs[i]; continue; } runs.push(a === p ? '' + a : a + '–' + p); a = p = vs[i]; }
  return `${R.b === 19 ? 'Psalm' : D.bname(R.b)} ${R.c}:${runs.join(', ')}`;
}
function paintSel() {
  $$('.v.sel', page).forEach(e => e.classList.remove('sel'));
  for (const v of R.sel) $$(`.v[data-v="${v}"]`, page).forEach(e => e.classList.add('sel'));
}
function toggleSel(v) { if (R.sel.has(v)) R.sel.delete(v); else R.sel.add(v); paintSel(); showBar(); if (R.sel.has(v)) syncSide(v); }
function selectOnly(v) { R.sel.clear(); R.sel.add(v); paintSel(); showBar(); syncSide(v); }
export function clearSel(quiet) { R.sel.clear(); if (page) paintSel(); if (bar) { bar.remove(); bar = null; } closePop(); if (!quiet && margin) { $$('.cur', margin).forEach(e => e.classList.remove('cur')); $$('.cur', footBody).forEach(e => e.classList.remove('cur')); } }
function showBar() {
  if (bar) { bar.remove(); bar = null; }
  if (!R.sel.size) return;
  const ids = selIds();
  const dots = [1, 2, 3, 4, 5].map(k => h('button', { class: 'dot c' + k, 'aria-label': 'Highlight', onclick: () => colour(k) }));
  const anyHl = ids.some(id => S.hl[id]);
  const acts = [
    ['Note', () => app.openNote(ids)],
    (isPhone() || S.set.plain) && ['Study', studySheet],
    [isMarked(ids[0]) ? 'Unmark' : 'Mark', () => { toggleMark(ids[0]); clearSel(); }],
    ['Listen', () => { const v = D.V(ids[0]); clearSel(); app.audioStart(R.b, R.c, v); }],
    ['Compare', () => app.openCompare(ids)],
    ['Copy', () => { copyText(quote(ids)); clearSel(); }],
    ['Share', () => app.openCard(ids)],
    ['Pin to desk', () => { app.pin(ids); clearSel(); }],
  ].filter(Boolean);
  bar = h('div', { class: 'actbar' },
    h('div', { class: 'ab-top' }, h('span', { class: 'ab-ref', text: selLabel() }), ...dots, anyHl && h('button', { class: 'dot c0', 'aria-label': 'Remove highlight', onclick: () => colour(0) })),
    h('div', { class: 'ab-btns' }, ...acts.map(a => h('button', { text: a[0], onclick: a[1] }))));
  spread.append(bar);
}
function colour(k) {
  for (const id of selIds()) { if (k) S.hl[id] = k; else delete S.hl[id]; }
  if (k) { S.set.pen = k; save('set'); }
  save('hl'); decorate(); clearSel();
}
export function quote(ids) {
  const t = ids.map(id => D.text(id)).join(' ');
  const ref = ids.length > 1 && ids[ids.length - 1] - ids[0] === ids.length - 1 ? D.fmt(ids[0], ids[ids.length - 1]) : ids.map((id, i) => i ? D.V(id) : D.fmt(id)).join(', ');
  return `“${t.replace(/^[“"]|[”"]$/g, '')}” — ${ref} (BSB)`;
}
function toggleMark(id) {
  const i = S.bm.findIndex(b => b.v === id);
  if (i >= 0) { S.bm.splice(i, 1); toast('Marker removed'); }
  else { S.bm.unshift({ v: id, ts: Date.now() }); toast('Marked ' + D.fmt(id)); }
  save('bm'); decorate();
}
function toggleMarkHere() { toggleMark(D.vid(R.b, R.c, firstVisible())); }
function paintMarkBtn() { if (!markBtn || !R.bk) return; const vs = visible(); markBtn.classList.toggle('on', vs.some(v => isMarked(D.vid(R.b, R.c, v)))); }

// ---------- audio follows the page ----------
function speakMark(b, c, v) {
  $$('.v.speak', page).forEach(e => e.classList.remove('speak'));
  if (!v || b !== R.b || c !== R.c) return;
  if (!scrollMode() && pageOf(v) !== R.page) setPage(pageOf(v));
  const els = $$(`.v[data-v="${v}"]`, page); els.forEach(e => e.classList.add('speak'));
  if (scrollMode() && els[0]) els[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
}

// ---------- touch, mouse, Pencil ----------
function verseAt(x, y) { const el = document.elementFromPoint(x, y); const v = el && el.closest && el.closest('.pagewrap .v, .pagewrap sup.n'); return v ? +v.dataset.v : 0; }
function wordAt(x, y) {
  // Find the word under a point by measuring each word of the touched verse. Works whether or not text selection is allowed.
  const el = document.elementFromPoint(x, y); const span = el && el.closest && el.closest('.v');
  if (!span || !page.contains(span)) return null;
  const v = +span.dataset.v; let before = 0;
  for (const s of $$(`.v[data-v="${v}"]`, page)) { if (s === span) break; before += (s.textContent.match(D.TOKRE) || []).length; }
  const w = document.createTreeWalker(span, NodeFilter.SHOW_TEXT), rg = document.createRange(); let n, k = 0, best = null, bd = 1e9;
  while ((n = w.nextNode())) {
    const re = new RegExp(D.TOKRE.source, 'g'); let m;
    while ((m = re.exec(n.nodeValue))) {
      rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
      for (const r of rg.getClientRects()) {
        const dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0, dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0, d = dx + dy * 2;
        if (d < bd) { bd = d; best = { v, tok: before + k, word: m[0] }; }
      }
      k++;
    }
  }
  return best && bd < 14 ? best : null;
}
function bindPointer() {
  const act = new Map(); let st = null, lp = null, pen = null, pinch = null;
  const cancelLP = () => { clearTimeout(lp); lp = null; };
  const spanOf = () => { const a = [...act.values()]; return Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); };
  wrap.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    act.set(e.pointerId, [e.clientX, e.clientY]);
    if (act.size === 2 && e.pointerType !== 'pen') {   // two fingers: resize the text
      cancelLP(); st = null; pen = null; $$('.v.pen', page).forEach(x => x.classList.remove('pen'));
      pinch = { d: spanOf() || 1, base: app.fontPx(), moved: false }; return;
    }
    if (act.size > 1) return;
    closePop();
    st = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId, long: false, moved: false, type: e.pointerType, eat: popJustClosed() };
    if (e.pointerType === 'pen') { pen = new Set(); const v = verseAt(e.clientX, e.clientY); if (v) pen.add(v); try { wrap.setPointerCapture(e.pointerId); } catch (_) { /* fine */ } return; }
    lp = setTimeout(() => {
      if (!st || st.moved) return; st.long = true;
      const w = wordAt(st.x, st.y);
      if (w) { clearSel(); app.openWord(R.b, R.c, w.v, w.tok, w.word); }
    }, 470);
  });
  wrap.addEventListener('pointermove', e => {
    if (act.has(e.pointerId)) act.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch) { if (act.size >= 2) { const k = spanOf() / pinch.d; if (Math.abs(k - 1) > 0.04) { pinch.moved = true; app.setFontPx(pinch.base * k, true); } } return; }
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (Math.abs(dx) > 9 || Math.abs(dy) > 9) { st.moved = true; cancelLP(); }
    if (pen && st.moved) {
      const v = verseAt(e.clientX, e.clientY);
      if (v && !pen.has(v)) { pen.add(v); $$(`.v[data-v="${v}"]`, page).forEach(x => x.classList.add('pen')); }
      else if (pen.size === 1 && !$('.v.pen', page)) for (const pv of pen) $$(`.v[data-v="${pv}"]`, page).forEach(x => x.classList.add('pen'));
    }
  });
  const up = e => {
    act.delete(e.pointerId);
    if (pinch) { if (act.size < 2) { if (pinch.moved) app.setFontPx(app.fontPx()); pinch = null; st = null; } return; }
    if (!st || e.pointerId !== st.id) return;
    cancelLP();
    const s = st; st = null;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (pen) {
      const set = pen; pen = null;
      $$('.v.pen', page).forEach(x => x.classList.remove('pen'));
      if (s.moved && set.size && e.type !== 'pointercancel') {
        const k = S.set.pen || 1, ids = [...set].map(v => D.vid(R.b, R.c, v));
        const all = ids.every(id => S.hl[id] === k);
        for (const id of ids) { if (all) delete S.hl[id]; else S.hl[id] = k; }
        save('hl'); decorate(); clearSel(); return;
      }
    }
    if (s.long || e.type === 'pointercancel') return;
    if (!scrollMode() && Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.4) { clearSel(); if (dx < 0) next(); else prev(); return; }
    if (s.moved || s.eat) return;
    tap(e);
  };
  wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
  wrap.addEventListener('contextmenu', e => e.preventDefault());
  wrap.addEventListener('scroll', () => { if (!scrollMode()) return; if (!wrap._t) wrap._t = setTimeout(() => { wrap._t = 0; updateSide(); paintProgress(); S.pos = { b: R.b, c: R.c, v: firstVisible() }; save('pos'); }, 160); }, { passive: true });
  wrap.addEventListener('wheel', e => {
    if (e.ctrlKey) { e.preventDefault(); app.setFontPx(app.fontPx() * (e.deltaY < 0 ? 1.06 : 0.94)); return; }
    if (scrollMode()) return;
    if (wrap._w) return; if (Math.abs(e.deltaX) + Math.abs(e.deltaY) < 20) return;
    wrap._w = setTimeout(() => { wrap._w = 0; }, 420);
    if ((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) > 0) next(); else prev();
  }, { passive: false });
}
function tap(e) {
  const t = document.elementFromPoint(e.clientX, e.clientY); if (!t) return;
  const a = t.closest('a.x'); if (a) { app.refPop(a.dataset.r, e.clientX, e.clientY); return; }
  const f = t.closest('sup.f');
  if (f) { const fn = R.bk.fn[R.c - 1][+f.dataset.f]; if (fn) { const c = h('div', null, h('h3', { text: 'Translators’ note' }), h('div', { class: 'pt', style: 'font-size:16.5px', html: fn[1] })); popover(e.clientX, e.clientY, c); } return; }
  const v = t.closest('.v, sup.n');
  if (v && wrap.contains(v)) { toggleSel(+v.dataset.v); return; }
  if (R.sel.size) { clearSel(); return; }
  if (scrollMode()) return;
  const r = wrap.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
  if (x > 0.8) next(); else if (x < 0.2) prev();
}
