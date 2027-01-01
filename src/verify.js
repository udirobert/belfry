import { CFG } from './config.js';
import { decodeTraceParam, verifyTrace, formatTraceTime, runCardText } from './trace.js';

const $ = id => document.getElementById(id);
const emptyEl = $('empty'), resultEl = $('result'), invalidEl = $('invalid');
const canvas = $('map');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const scale = Math.min((W - 58) / 21.6, (H - 58) / 21.6);
const CX = W / 2, CY = H / 2;
const X = x => CX + x * scale;
const Y = z => CY + z * scale;

let res = null;
let playing = false, playStart = 0, playFrom = 0, curTime = 0;

function duration() {
  if (!res || !Number.isFinite(res.time)) return 0.1;
  return Math.max(0.1, res.time + 0.35);
}

function showPanel(name) {
  emptyEl.classList.toggle('hidden', name !== 'empty');
  resultEl.classList.toggle('hidden', name !== 'result');
  invalidEl.classList.toggle('hidden', name !== 'invalid');
}

function parseInput(text) {
  let s = String(text || '').trim();
  if (!s) throw new Error('empty trace');
  if (s.startsWith('{')) return JSON.parse(s);
  const hashAt = s.indexOf('#run=');
  if (hashAt >= 0) s = s.slice(hashAt + 5);
  else {
    const qAt = s.indexOf('run=');
    if (qAt >= 0 && !s.startsWith('ey') && !/^[A-Za-z0-9_-]+$/.test(s)) s = s.slice(qAt + 4);
  }
  s = s.split('&')[0];
  const trace = decodeTraceParam(s);
  if (!trace) throw new Error('could not decode trace');
  return trace;
}

function sampleAt(t) {
  const s = res && res.samples;
  if (!s || !s.length) return null;
  if (t <= s[0].t) return s[0];
  if (t >= s[s.length - 1].t) return s[s.length - 1];
  let lo = 0, hi = s.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (s[mid].t <= t) lo = mid; else hi = mid;
  }
  const a = s[lo], b = s[hi], u = (t - a.t) / ((b.t - a.t) || 1);
  return {
    t,
    x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u,
    bx: a.bx + (b.bx - a.bx) * u, bz: a.bz + (b.bz - a.bz) * u,
  };
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#071019';
  ctx.fillRect(0, 0, W, H);

  // water depth grid
  ctx.strokeStyle = 'rgba(127, 214, 232, 0.05)';
  ctx.lineWidth = 1;
  for (let i = -10; i <= 10; i += 2) {
    ctx.beginPath(); ctx.moveTo(X(i), Y(-10.5)); ctx.lineTo(X(i), Y(10.5)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(-10.5), Y(i)); ctx.lineTo(X(10.5), Y(i)); ctx.stroke();
  }

  // tower wall
  ctx.strokeStyle = 'rgba(215, 166, 74, 0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(X(-10.5), Y(-10.5), 10.5 * 2 * scale, 10.5 * 2 * scale);
  ctx.fillStyle = 'rgba(215, 166, 74, 0.35)';
  ctx.font = '10px Georgia, serif';
  ctx.fillText('N', CX - 3, Y(-10.5) - 8);

  // gates
  for (let k = 0; k < CFG.gates.length; k++) {
    const g = CFG.gates[k];
    const woken = res && res.woken ? res.woken[k] : false;
    const crossed = res && res.events ? res.events.some(e => e.kind === 'gate' && e.gate === k) : false;
    ctx.strokeStyle = crossed ? 'rgba(242, 200, 119, 0.95)' : woken ? 'rgba(127, 214, 232, 0.85)' : 'rgba(215, 166, 74, 0.26)';
    ctx.lineWidth = crossed || woken ? 3 : 1.5;
    ctx.setLineDash(crossed ? [] : [5, 5]);
    ctx.beginPath();
    if (g.axis === 'z') {
      ctx.moveTo(X(-g.lat), Y(g.at)); ctx.lineTo(X(g.lat), Y(g.at));
    } else {
      ctx.moveTo(X(g.at), Y(-g.lat)); ctx.lineTo(X(g.at), Y(g.lat));
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = crossed ? 'rgba(242, 200, 119, 0.9)' : 'rgba(242, 230, 201, 0.36)';
    const lx = g.axis === 'z' ? X(-g.lat) - 20 : X(g.at) + 8;
    const ly = g.axis === 'z' ? Y(g.at) - 6 : Y(-g.lat) - 8;
    ctx.fillText('G' + (k + 1), lx, ly);
  }

  if (!res || !res.samples || !res.samples.length) return;
  const path = res.samples;

  // full path ghost
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(242, 230, 201, 0.16)';
  ctx.beginPath();
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    if (i === 0) ctx.moveTo(X(p.x), Y(p.z)); else ctx.lineTo(X(p.x), Y(p.z));
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(127, 214, 232, 0.18)';
  ctx.beginPath();
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    if (i === 0) ctx.moveTo(X(p.bx), Y(p.bz)); else ctx.lineTo(X(p.bx), Y(p.bz));
  }
  ctx.stroke();

  // traveled path
  const now = sampleAt(t);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(242, 200, 119, 0.82)';
  ctx.beginPath();
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    if (p.t > t) break;
    if (i === 0) ctx.moveTo(X(p.x), Y(p.z)); else ctx.lineTo(X(p.x), Y(p.z));
  }
  if (now) ctx.lineTo(X(now.x), Y(now.z));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(127, 214, 232, 0.92)';
  ctx.beginPath();
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    if (p.t > t) break;
    if (i === 0) ctx.moveTo(X(p.bx), Y(p.bz)); else ctx.lineTo(X(p.bx), Y(p.bz));
  }
  if (now) ctx.lineTo(X(now.bx), Y(now.bz));
  ctx.stroke();

  // gate crossing markers reached by now
  for (const e of res.events || []) {
    if (e.kind !== 'gate' || e.t > t) continue;
    const g = CFG.gates[e.gate];
    const px = g.axis === 'z' ? e.lat : g.at;
    const pz = g.axis === 'z' ? g.at : e.lat;
    ctx.beginPath();
    ctx.arc(X(px), Y(pz), 5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(242, 200, 119, 0.95)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  if (!now) return;
  // tow line
  ctx.strokeStyle = 'rgba(242, 230, 201, 0.4)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]);
  ctx.beginPath(); ctx.moveTo(X(now.x), Y(now.z)); ctx.lineTo(X(now.bx), Y(now.bz)); ctx.stroke();
  ctx.setLineDash([]);
  // Maud
  ctx.beginPath(); ctx.arc(X(now.bx), Y(now.bz), 8, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(127, 214, 232, 0.16)'; ctx.fill();
  ctx.beginPath(); ctx.arc(X(now.bx), Y(now.bz), 4, 0, Math.PI * 2);
  ctx.fillStyle = '#7fd6e8'; ctx.fill();
  // skiff
  ctx.beginPath(); ctx.arc(X(now.x), Y(now.z), 9, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(242, 200, 119, 0.16)'; ctx.fill();
  ctx.beginPath(); ctx.arc(X(now.x), Y(now.z), 5, 0, Math.PI * 2);
  ctx.fillStyle = '#f2c877'; ctx.fill();
}

function setClock(t) {
  curTime = Math.max(0, Math.min(duration(), t));
  $('vClock').textContent = formatTraceTime(curTime);
  $('scrub').value = String(Math.round((curTime / duration()) * 1000));
  draw(curTime);
}

function startPlay() {
  if (!res) return;
  if (playing) {
    playing = false;
    $('play').textContent = 'Play replay';
    return;
  }
  if (curTime >= duration() - 0.02) setClock(0);
  playFrom = curTime;
  playStart = performance.now();
  playing = true;
  $('play').textContent = 'Pause';
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!playing || !res) return;
  const t = playFrom + (now - playStart) / 1000;
  if (t >= duration()) {
    setClock(duration());
    playing = false;
    $('play').textContent = 'Play replay';
  } else {
    setClock(t);
  }
}
requestAnimationFrame(frame);

function showInvalid(reason, raw) {
  res = null; playing = false;
  $('invalidReason').textContent = reason || 'trace could not be verified';
  showPanel('invalid');
  if (raw) $('raw').textContent = raw;
}

function showTrace(trace, { demo = false } = {}) {
  const r = verifyTrace(trace, { samples: true });
  if (!r || !r.ok || !r.samples) {
    let raw = '';
    try { raw = JSON.stringify(r, (k, v) => (k === 'samples' || k === 'events' ? undefined : v), 2); } catch {}
    showInvalid((r && r.reason) || 'trace did not verify', raw);
    return;
  }
  res = r;
  playing = false;
  $('play').textContent = 'Play replay';
  $('badge').textContent = demo ? 'VERIFIED DEMO RUN' : 'VERIFIED RUN';
  $('badge').classList.remove('bad');
  $('vTime').textContent = formatTraceTime(r.time);
  $('vGates').textContent = `${r.gates}/${r.gatesTotal}`;
  $('vStreak').textContent = '×' + r.bestStreak;
  $('vSteps').textContent = `${r.steps} @ 120 Hz`;
  $('vHash').textContent = r.hash;
  $('vReason').textContent = '';
  const splits = (r.gateTimes || []).filter(Number.isFinite).map((s, i) => `G${i + 1} ${formatTraceTime(s)}`).join(' · ');
  const woken = (r.woken || []).filter(Boolean).length;
  const lead = demo ? 'Autopilot demonstration crossing · ' : '';
  $('vMeta').textContent = `${lead}${r.rings} ring${r.rings === 1 ? '' : 's'} · ${woken}/${r.gatesTotal} gate${r.gatesTotal === 1 ? '' : 's'} woken${splits ? ' · ' + splits : ''} · replayed locally, no server needed`;
  $('raw').textContent = JSON.stringify({
    ok: r.ok, time: +r.time.toFixed(3), gates: r.gates, gatesTotal: r.gatesTotal,
    bestStreak: r.bestStreak, hash: r.hash, steps: r.steps, rings: r.rings,
    gateTimes: r.gateTimes ? r.gateTimes.map(v => (v == null ? null : +v.toFixed(3))) : undefined,
    woken: r.woken,
    events: r.events,
  }, null, 2);
  showPanel('result');
  setClock(0);
  draw(0);
}

function loadFromText(text) {
  try {
    const trace = parseInput(text);
    showTrace(trace);
  } catch (e) {
    showInvalid('could not parse trace: ' + (e && e.message ? e.message : 'invalid input'));
  }
}

async function loadDemo() {
  try {
    const resp = await fetch('./demo-trace.json', { cache: 'no-cache' });
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const trace = await resp.json();
    showTrace(trace, { demo: true });
    startPlay();
  } catch (e) {
    showPanel('empty');
    setClock(0);
  }
}

function loadFromLocation() {
  const hash = location.hash || '';
  const search = location.search || '';
  let param = '';
  if (hash.startsWith('#run=')) param = hash.slice(5);
  else {
    const m = search.match(/[?&]run=([^&]+)/);
    if (m) param = m[1];
  }
  if (!param) { loadDemo(); return; }
  try {
    const trace = decodeTraceParam(decodeURIComponent(param));
    showTrace(trace);
  } catch (e) {
    showInvalid('could not decode shared run link: ' + (e && e.message ? e.message : 'bad link'));
  }
}

$('verifyBtn').addEventListener('click', () => loadFromText($('paste').value));
$('paste').addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') loadFromText($('paste').value);
});
$('file').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  try { loadFromText(await f.text()); } catch (err) { showInvalid('could not read trace file'); }
  e.target.value = '';
});
$('play').addEventListener('click', startPlay);
$('newTrace').addEventListener('click', () => {
  playing = false;
  $('play').textContent = 'Play replay';
  showPanel('empty');
  $('paste').focus();
});
$('scrub').addEventListener('input', e => {
  if (!res) return;
  playing = false;
  $('play').textContent = 'Play replay';
  setClock((+e.target.value / 1000) * duration());
});
$('copy').addEventListener('click', async () => {
  if (!res) return;
  const text = runCardText({ ...res, verifyUrl: location.href });
  try {
    await navigator.clipboard.writeText(text);
    $('copy').textContent = 'COPIED';
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); $('copy').textContent = 'COPIED'; } catch {}
    ta.remove();
  }
  setTimeout(() => { $('copy').textContent = 'Copy run card'; }, 1600);
});
window.addEventListener('hashchange', loadFromLocation);
loadFromLocation();
