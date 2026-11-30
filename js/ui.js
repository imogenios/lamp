// Small DOM helpers, sheets, popovers, toasts, icons.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'data') for (const d in v) el.dataset[d] = v[d];
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(kid));
  }
  return el;
}

const P = {
  read: '<path d="M4 5.5c2.6-1 5.3-1 8 .6 2.7-1.6 5.4-1.6 8-.6v13c-2.6-1-5.3-1-8 .6-2.7-1.6-5.4-1.6-8-.6z"/><path d="M12 6.1v13"/>',
  search: '<circle cx="11" cy="11" r="6.2"/><path d="m20 20-4.4-4.4"/>',
  notes: '<path d="M6 3.5h9l4 4V20.5H6z"/><path d="M15 3.5v4h4M9 12h7M9 15.5h7M9 8.5h3"/>',
  desk: '<path d="M4 9.5 12 5l8 4.5-8 4.5z"/><path d="M12 14v6.5M7.5 20.5h9M7 11.2v3.3"/>',
  explore: '<circle cx="12" cy="12" r="8.5"/><path d="m15.2 8.8-1.9 4.5-4.5 1.9 1.9-4.5z"/>',
  down: '<path d="m3 5 4 4 4-4" transform="scale(.93)"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="m11 4-6 6 6 6" transform="translate(1 -1)"/>',
  go: '<path d="m7 4 6 6-6 6" transform="translate(-1 -1)"/>',
  ribbon: '<path d="M7 3.5h10v17l-5-3.8-5 3.8z"/>',
  ear: '<path d="M4 10v4h3l5 4V6L7 10z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  play: '<path d="M8 5.5v13l11-6.5z"/>',
  pause: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>',
  prev: '<path d="m13 6-6 6 6 6M19 6l-6 6 6 6"/>',
  next: '<path d="m11 6 6 6-6 6M5 6l6 6-6 6"/>',
  pin: '<path d="M12 5v14M5 12h14"/>',
  pinned: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  up: '<path d="m5 15 7-7 7 7"/>',
  trash: '<path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7"/>',
  share: '<path d="M12 15V4M8 7.5 12 3.5l4 4M6 11.5v8h12v-8"/>',
  moveup: '<path d="m6 14 6-6 6 6"/>',
  movedn: '<path d="m6 10 6 6 6-6"/>',
};
export function icon(name, cls) {
  const d = P[name] || '';
  return `<svg viewBox="0 0 ${name === 'down' ? '14 14' : name === 'back' || name === 'go' ? '18 18' : '24 24'}" ${cls ? `class="${cls}"` : ''} aria-hidden="true">${d}</svg>`;
}

const layer = () => $('#layer');
const stack = [];

// A sheet: side panel on wide screens, bottom sheet on phones.
export function sheet({ title = '', kind = 'side', body, onClose, wide } = {}) {
  const bg = h('div', { class: 'sbg' });
  const sh = h('section', { class: `sh ${kind}${wide ? ' wide' : ''}`, role: 'dialog', 'aria-label': title });
  const head = h('header', { class: 'sh-h' }, h('h2', { text: title }), h('button', { class: 'x', 'aria-label': 'Close', html: icon('x') }));
  const b = h('div', { class: 'sh-b' });
  if (body) b.append(body);
  sh.append(head, b);
  const wrap = h('div', { style: 'position:absolute;inset:0' }, bg, sh);
  const api = {
    el: sh, body: b, head, title: t => { head.firstChild.textContent = t; },
    close() {
      const i = stack.indexOf(api); if (i < 0) return;
      stack.splice(i, 1); wrap.remove(); if (onClose) onClose();
    },
  };
  bg.addEventListener('click', api.close);
  head.lastChild.addEventListener('click', api.close);
  layer().append(wrap); stack.push(api);
  return api;
}
export function closeSheets() { while (stack.length) stack[stack.length - 1].close(); closePop(); }
export function topSheet() { return stack[stack.length - 1]; }

let popEl = null, popOff = null, popClosed = 0;
export const popJustClosed = () => Date.now() - popClosed < 380;
export function closePop() { if (popEl) { popEl.remove(); popEl = null; popClosed = Date.now(); } if (popOff) { popOff(); popOff = null; } }
// A small card near a point (x,y in viewport coordinates).
export function popover(x, y, content) {
  closePop();
  const p = h('div', { class: 'pop' }, content);
  layer().append(p);
  const vw = innerWidth, vh = innerHeight, r = p.getBoundingClientRect();
  let left = Math.min(Math.max(12, x - r.width / 2), vw - r.width - 12);
  let top = y + 18;
  if (top + r.height > vh - 12) top = Math.max(12, y - r.height - 18);
  p.style.left = left + 'px'; p.style.top = top + 'px';
  popEl = p;
  const off = e => { if (popEl && !popEl.contains(e.target)) closePop(); };
  setTimeout(() => document.addEventListener('pointerdown', off, true), 0);
  popOff = () => document.removeEventListener('pointerdown', off, true);
  return p;
}

let toastT;
export function toast(msg) {
  $$('.toast').forEach(t => t.remove());
  const t = h('div', { class: 'toast', role: 'status', text: msg });
  layer().append(t);
  clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 2200);
}

export function confirmBox(msg, yes = 'Delete') {
  return new Promise(res => {
    const b = h('div', null,
      h('p', { class: 'prose', text: msg }),
      h('div', { style: 'display:flex;gap:10px;justify-content:flex-end;margin-top:18px' },
        h('button', { class: 'btn', text: 'Keep', onclick: () => { s.close(); res(false); } }),
        h('button', { class: 'btn red', text: yes, onclick: () => { s.close(); res(true); } })));
    const s = sheet({ title: 'Are you sure?', kind: 'center', body: b });
  });
}

export function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
export function autoGrow(ta) {
  const fit = () => { ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 2) + 'px'; };
  ta.addEventListener('input', fit); requestAnimationFrame(fit); return ta;
}
export async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('Copied'); }
  catch (e) {
    const ta = h('textarea', { style: 'position:fixed;opacity:0' }); ta.value = t; document.body.append(ta); ta.select();
    try { document.execCommand('copy'); toast('Copied'); } catch (_) { toast('Could not copy'); } ta.remove();
  }
}
export async function shareText(text, title) {
  if (navigator.share) { try { await navigator.share({ text, title }); } catch (e) { /* cancelled */ } }
  else copyText(text);
}
export const isPhone = () => matchMedia('(max-width:719px)').matches;
