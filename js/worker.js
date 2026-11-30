// Search runs here, off the main thread, over the whole Bible held in memory.
let IDS = null, LOW = null, BOOKSTART = null;
async function gunzip(buf) {
  if (self.DecompressionStream) {
    try { const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')); return new Uint8Array(await new Response(s).arrayBuffer()); } catch (e) { /* fall through */ }
  }
  const m = await import('./vendor/fflate.js'); return m.gunzipSync(buf);
}
async function init(codes) {
  const res = await fetch('../data/txt/bsb.json.gz');
  let bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = await gunzip(bytes);
  const T = JSON.parse(new TextDecoder().decode(bytes));
  const ids = [], low = []; BOOKSTART = [];
  codes.forEach((code, bi) => {
    BOOKSTART.push(ids.length);
    T[code].forEach((ch, ci) => ch.forEach((t, vi) => { if (t) { ids.push((bi + 1) * 1000000 + (ci + 1) * 1000 + vi + 1); low.push(t.toLowerCase().replace(/[’ʼ]/g, "'")); } }));
  });
  BOOKSTART.push(ids.length);
  IDS = Int32Array.from(ids); LOW = low;
}
const STOP = new Set(['the', 'a', 'an', 'of', 'and', 'to', 'in', 'is', 'it', 'that', 'for', 'be', 'on', 'with', 'as', 'by', 'at', 'or', 'are', 'was', 'his', 'he', 'i', 'you', 'not', 'from', 'my', 'me', 'we', 'our', 'your', 'their', 'they', 'them', 'this', 'will', 'shall', 'have', 'has', 'who', 'what', 'when', 'how', 'do', 'does', 'about', 'but', 'so', 'if']);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function search(q, from, to) {
  q = q.toLowerCase().replace(/[’ʼ]/g, "'").trim();
  const quoted = /^["“].*["”]$/.test(q);
  const phrase = q.replace(/["“”]/g, '').replace(/[^a-z0-9' -]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!phrase) return { ids: [], per: new Array(66).fill(0), exact: 0, terms: [] };
  let words = phrase.split(' ');
  let terms = words.filter(w => !STOP.has(w));
  if (!terms.length) terms = words;
  const res = terms.map(t => new RegExp('(?:^|[^a-z])' + esc(t)));
  const a = BOOKSTART[from - 1], z = BOOKSTART[to];
  const top = [], rest = [], per = new Array(66).fill(0);
  for (let i = a; i < z; i++) {
    const s = LOW[i];
    if (quoted) { if (s.indexOf(phrase) < 0) continue; top.push(IDS[i]); }
    else {
      let ok = true;
      for (let k = 0; k < res.length; k++) if (!res[k].test(s)) { ok = false; break; }
      if (!ok) continue;
      if (words.length > 1 && s.indexOf(phrase) >= 0) top.push(IDS[i]); else rest.push(IDS[i]);
    }
    per[Math.floor(IDS[i] / 1000000) - 1]++;
  }
  return { ids: top.concat(rest), per, exact: top.length, terms: quoted ? [phrase] : terms };
}
let ready = null;
onmessage = async e => {
  const m = e.data;
  if (m.type === 'init') { ready = init(m.codes).then(() => postMessage({ type: 'ready' })).catch(err => postMessage({ type: 'error', error: String(err) })); return; }
  if (m.type === 'q') { await ready; const r = search(m.q, m.from || 1, m.to || 66); postMessage({ type: 'r', n: m.n, ...r }); }
};
