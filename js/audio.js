// Read aloud, verse by verse, using the voices built into the device.
import { h, icon, toast, $ } from './ui.js';
import * as D from './data.js';
import { S, save } from './store.js';
import { app } from './bus.js';

const A = { on: false, playing: false, b: 1, c: 1, v: 1, bar: null, sleepAt: 0, sleepEnd: false, gen: 0, fresh: true };
const synth = () => window.speechSynthesis;
const enVoices = () => (synth() ? synth().getVoices().filter(v => /^en/i.test(v.lang)) : []);
function pickVoice() {
  const vs = enVoices();
  return vs.find(v => v.voiceURI === S.set.voice) || vs.find(v => /Samantha|Daniel|Karen|Moira|Serena|Ava|Allison|Kate|Google UK English Female/i.test(v.name)) || vs.find(v => v.default) || vs[0];
}
async function speak() {
  const gen = ++A.gen;
  await D.ensureText('bsb');
  if (gen !== A.gen) return;
  let t = D.text(D.vid(A.b, A.c, A.v));
  if (!t) return advance();
  const here = app.here();
  if (here.b !== A.b || here.c !== A.c) { await app.readerOpen(A.b, A.c, { v: A.v, dir: 1 }); if (gen !== A.gen) return; }
  app.speakMark(A.b, A.c, A.v);
  t = t.replace(/[“”"‘]/g, '').replace(/—/g, ', ').replace(/\bLORD\b/g, 'Lord').replace(/\bGOD\b/g, 'God');
  if (A.fresh || A.v === 1) { t = `${A.b === 19 ? 'Psalm' : D.bname(A.b)}${D.nch(A.b) > 1 ? ', chapter ' + A.c : ''}. ${A.v > 1 ? 'Verse ' + A.v + '. ' : ''}` + t; A.fresh = false; }
  const u = new SpeechSynthesisUtterance(t);
  u.rate = S.set.rate || 1;
  const vo = pickVoice(); if (vo) { u.voice = vo; u.lang = vo.lang; } else u.lang = 'en-GB';
  u.onend = () => { if (gen === A.gen && A.playing) advance(); };
  u.onerror = e => { if (gen !== A.gen) return; if (e.error === 'interrupted' || e.error === 'canceled') return; A.playing = false; paint(); };
  A.u = u; // keep a reference so it is not collected mid-sentence
  synth().speak(u);
}
function advance() {
  if (A.sleepAt && Date.now() > A.sleepAt) return stop();
  if (A.v < D.nv(A.b, A.c)) A.v++;
  else { if (A.sleepEnd) return stop(); const n = D.nextCh(A.b, A.c); if (!n) return stop(); A.b = n[0]; A.c = n[1]; A.v = 1; }
  speak();
}
function play() { A.playing = true; paint(); synth().cancel(); setTimeout(speak, 70); }
function pause() { A.playing = false; A.gen++; synth().cancel(); paint(); }
export function stop() {
  A.playing = false; A.on = false; A.gen++; if (synth()) synth().cancel();
  if (A.bar) { A.bar.remove(); A.bar = null; }
  app.speakMark(0, 0, 0); app.setEar(false);
}
function step(d) {
  if (d > 0) { if (A.v < D.nv(A.b, A.c)) A.v++; else { const n = D.nextCh(A.b, A.c); if (n) { A.b = n[0]; A.c = n[1]; A.v = 1; } } }
  else if (A.v > 1) A.v--;
  if (A.playing) play(); else app.speakMark(A.b, A.c, A.v);
}
function paint() {
  if (!A.bar) return;
  $('.big', A.bar).innerHTML = icon(A.playing ? 'pause' : 'play');
  $('.big', A.bar).setAttribute('aria-label', A.playing ? 'Pause' : 'Play');
  $('.lbl', A.bar).textContent = (S.set.rate || 1).toFixed(1) + '×';
}
function build() {
  const rate = d => { S.set.rate = Math.round(Math.max(0.6, Math.min(1.6, (S.set.rate || 1) + d)) * 10) / 10; save('set'); paint(); if (A.playing) play(); };
  const sleep = h('select', { 'aria-label': 'Stop after', onchange: e => { const v = e.target.value; A.sleepEnd = v === 'end'; A.sleepAt = +v ? Date.now() + +v * 60000 : 0; } },
    ...[['0', 'Keep reading'], ['end', 'Stop at chapter end'], ['10', 'Stop in 10 min'], ['20', 'Stop in 20 min'], ['30', 'Stop in 30 min'], ['60', 'Stop in 1 hour']].map(o => h('option', { value: o[0], text: o[1] })));
  const voice = h('select', { 'aria-label': 'Voice', onchange: e => { S.set.voice = e.target.value; save('set'); if (A.playing) play(); } });
  const fill = () => { const cur = pickVoice(); voice.innerHTML = ''; enVoices().forEach(v => voice.append(h('option', { value: v.voiceURI, text: v.name.replace(/\s*\(.*?\)\s*$/, '') + ' · ' + v.lang.replace('en-', '').replace('_', ' '), selected: cur && v.voiceURI === cur.voiceURI }))); voice.hidden = voice.options.length < 2; };
  fill(); if (synth().addEventListener) synth().addEventListener('voiceschanged', fill);
  A.bar = h('div', { class: 'audiobar', role: 'group', 'aria-label': 'Listening' },
    h('button', { class: 'ib', 'aria-label': 'Previous verse', html: icon('prev'), onclick: () => step(-1) }),
    h('button', { class: 'ib big', onclick: () => (A.playing ? pause() : play()) }),
    h('button', { class: 'ib', 'aria-label': 'Next verse', html: icon('next'), onclick: () => step(1) }),
    h('button', { class: 'ib', 'aria-label': 'Slower', text: '−', style: 'font-size:22px', onclick: () => rate(-0.1) }),
    h('span', { class: 'lbl' }),
    h('button', { class: 'ib', 'aria-label': 'Faster', text: '+', style: 'font-size:22px', onclick: () => rate(0.1) }),
    sleep, voice,
    h('button', { class: 'ib', 'aria-label': 'Stop listening', html: icon('x'), onclick: stop }));
  app.barHost().append(A.bar);
}
export function start(b, c, v) {
  if (!synth()) { toast('This device has no reading voice available'); return; }
  A.b = b; A.c = c; A.v = v || 1; A.on = true; A.fresh = true; A.sleepAt = 0; A.sleepEnd = false;
  if (!A.bar) build();
  app.setEar(true); play();
}
app.audioStart = start;
app.audioToggle = () => { if (A.on) stop(); else { const p = app.here(); start(p.b, p.c, p.v); } };
app.audioStop = stop;
