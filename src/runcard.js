// Shareable run-card PNG: verified stats + the replayed route, drawn locally
// on a canvas so the end screen can export a keepsake with no server.
import { CFG } from './config.js';
import { formatTraceTime } from './trace.js';

export const RUN_CARD_W = 1200;
export const RUN_CARD_H = 675;

const INK = '#061017';
const CREAM = '#f2e6c9';
const BRASS = '#d7a64a';
const BRASS_HI = '#f2c877';
const TIDE = '#7fd6e8';

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function drawRunCard(result, { verifyUrl = '' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = RUN_CARD_W;
  canvas.height = RUN_CARD_H;
  const g = canvas.getContext('2d');
  const W = RUN_CARD_W, H = RUN_CARD_H;

  // Deep-water background with a warm brass glow in the lower right.
  let bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#061019');
  bg.addColorStop(0.55, '#08151e');
  bg.addColorStop(1, '#0d1b20');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W * 0.78, H * 0.92, 10, W * 0.78, H * 0.92, W * 0.62);
  glow.addColorStop(0, 'rgba(215, 166, 74, 0.20)');
  glow.addColorStop(0.45, 'rgba(127, 214, 232, 0.07)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  // Hairline frame.
  g.strokeStyle = 'rgba(215, 166, 74, 0.42)';
  g.lineWidth = 1.5;
  g.strokeRect(30.5, 30.5, W - 61, H - 61);
  g.strokeStyle = 'rgba(215, 166, 74, 0.13)';
  g.strokeRect(40.5, 40.5, W - 81, H - 81);

  // Header.
  g.fillStyle = BRASS;
  g.font = '600 13px Georgia, "Times New Roman", serif';
  g.textBaseline = 'alphabetic';
  if ('letterSpacing' in g) g.letterSpacing = '4px';
  g.fillText('BELLWAKE  ·  CHAPTER ZERO', 72, 92);
  if ('letterSpacing' in g) g.letterSpacing = '0px';

  g.fillStyle = CREAM;
  g.font = '400 58px Georgia, "Times New Roman", serif';
  g.fillText('The Flooded Belfry', 70, 160);

  g.fillStyle = BRASS_HI;
  g.font = '600 12px Georgia, "Times New Roman", serif';
  if ('letterSpacing' in g) g.letterSpacing = '4.5px';
  g.fillText('VERIFIED RUN CARD', 842, 108);
  g.fillStyle = 'rgba(242, 230, 201, 0.56)';
  g.font = '400 11px ui-monospace, Menlo, monospace';
  if ('letterSpacing' in g) g.letterSpacing = '1.5px';
  g.fillText('SOUND IS THE ONLY LIGHT', 842, 130);
  if ('letterSpacing' in g) g.letterSpacing = '0px';

  // Divider under the header.
  g.strokeStyle = 'rgba(215, 166, 74, 0.26)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(72, 184);
  g.lineTo(W - 72, 184);
  g.stroke();

  // ---- Route map (left) ----
  const mx = 72, my = 216, mw = 500, mh = 372;
  rr(g, mx, my, mw, mh, 4);
  g.fillStyle = 'rgba(3, 9, 14, 0.62)';
  g.fill();
  g.strokeStyle = 'rgba(215, 166, 74, 0.24)';
  g.stroke();

  // Square map centred in the panel.
  const size = Math.min(mw, mh) - 58;
  const scale = size / 21.6;
  const CX = mx + mw / 2, CY = my + mh / 2;
  const X = x => CX + x * scale;
  const Y = z => CY + z * scale;

  // Water grid.
  g.strokeStyle = 'rgba(127, 214, 232, 0.055)';
  g.lineWidth = 1;
  for (let i = -10; i <= 10; i += 2) {
    g.beginPath(); g.moveTo(X(i), Y(-10.5)); g.lineTo(X(i), Y(10.5)); g.stroke();
    g.beginPath(); g.moveTo(X(-10.5), Y(i)); g.lineTo(X(10.5), Y(i)); g.stroke();
  }

  // Tower wall.
  g.strokeStyle = 'rgba(215, 166, 74, 0.46)';
  g.lineWidth = 2;
  g.strokeRect(X(-10.5), Y(-10.5), 21 * scale, 21 * scale);

  // Gate bars.
  for (let k = 0; k < CFG.gates.length; k++) {
    const gate = CFG.gates[k];
    const crossed = result.events
      ? result.events.some(e => e.kind === 'gate' && e.gate === k)
      : k < result.gates;
    g.strokeStyle = crossed ? 'rgba(242, 200, 119, 0.9)' : 'rgba(127, 214, 232, 0.45)';
    g.lineWidth = crossed ? 4 : 2;
    g.beginPath();
    if (gate.axis === 'z') {
      g.moveTo(X(-gate.lat), Y(gate.at));
      g.lineTo(X(gate.lat), Y(gate.at));
    } else {
      g.moveTo(X(gate.at), Y(-gate.lat));
      g.lineTo(X(gate.at), Y(gate.lat));
    }
    g.stroke();
    g.fillStyle = 'rgba(242, 230, 201, 0.62)';
    g.font = '600 11px ui-monospace, Menlo, monospace';
    g.fillText(`G${k + 1}`, gate.axis === 'z' ? X(-gate.lat) - 22 : X(gate.at) + 12, gate.axis === 'z' ? Y(gate.at) + 4 : Y(-gate.lat) - 8);
  }
  g.fillStyle = 'rgba(242, 230, 201, 0.42)';
  g.font = '600 10px Georgia, serif';
  g.fillText('N', CX - 3, Y(-10.5) - 8);

  // Replayed route: a tide-cyan line with a gold pulse where Maud crossed.
  const samples = result.samples || [];
  if (samples.length > 1) {
    g.save();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    // soft glow pass
    g.strokeStyle = 'rgba(127, 214, 232, 0.20)';
    g.lineWidth = 9;
    g.beginPath();
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (i === 0) g.moveTo(X(s.x), Y(s.z)); else g.lineTo(X(s.x), Y(s.z));
    }
    g.stroke();
    // crisp route
    g.strokeStyle = TIDE;
    g.lineWidth = 2.4;
    g.beginPath();
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (i === 0) g.moveTo(X(s.x), Y(s.z)); else g.lineTo(X(s.x), Y(s.z));
    }
    g.stroke();

    const start = samples[0], end = samples[samples.length - 1];
    g.fillStyle = BRASS;
    g.beginPath(); g.arc(X(start.x), Y(start.z), 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = BRASS_HI;
    g.beginPath(); g.arc(X(end.x), Y(end.z), 5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(242, 200, 119, 0.5)';
    g.lineWidth = 1.5;
    g.beginPath(); g.arc(X(end.x), Y(end.z), 10, 0, Math.PI * 2); g.stroke();
    g.restore();
  }

  // Map caption.
  g.fillStyle = 'rgba(242, 230, 201, 0.46)';
  g.font = '500 10px ui-monospace, Menlo, monospace';
  if ('letterSpacing' in g) g.letterSpacing = '1.5px';
  g.fillText('REPLAYED ROUTE  ·  120 HZ INPUT TRACE', mx + 16, my + mh - 14);
  if ('letterSpacing' in g) g.letterSpacing = '0px';

  // ---- Stats (right) ----
  const sx = 642, sw = W - 72 - sx;
  const stats = [
    ['TIME', formatTraceTime(result.time)],
    ['GATES', `${result.gates}/${result.gatesTotal}`],
    ['BEST STREAK', `×${result.bestStreak}`],
  ];
  let y = 248;
  for (const [label, value] of stats) {
    g.fillStyle = 'rgba(242, 230, 201, 0.56)';
    g.font = '600 11px Georgia, serif';
    if ('letterSpacing' in g) g.letterSpacing = '3px';
    g.fillText(label, sx, y);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    g.fillStyle = label === 'TIME' ? BRASS_HI : CREAM;
    g.font = label === 'TIME' ? '400 52px Georgia, serif' : '400 40px Georgia, serif';
    g.fillText(value, sx, y + (label === 'TIME' ? 54 : 44));
    y += label === 'TIME' ? 108 : 96;
    g.strokeStyle = 'rgba(127, 214, 232, 0.12)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(sx, y - 22);
    g.lineTo(sx + sw, y - 22);
    g.stroke();
  }

  // Replay hash plate.
  const hy = 540;
  rr(g, sx, hy, sw, 72, 3);
  g.fillStyle = 'rgba(127, 214, 232, 0.06)';
  g.fill();
  g.strokeStyle = 'rgba(127, 214, 232, 0.28)';
  g.stroke();
  g.fillStyle = 'rgba(242, 230, 201, 0.52)';
  g.font = '600 10px Georgia, serif';
  if ('letterSpacing' in g) g.letterSpacing = '2.5px';
  g.fillText('REPLAY HASH', sx + 16, hy + 24);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.fillStyle = TIDE;
  g.font = '500 20px ui-monospace, Menlo, monospace';
  g.fillText(String(result.hashShort || result.hash || '').slice(0, 16), sx + 16, hy + 52);
  g.fillStyle = 'rgba(242, 230, 201, 0.42)';
  g.font = '500 10px ui-monospace, Menlo, monospace';
  g.fillText('VERIFIED BY REPLAY', sx + sw - 142, hy + 52);

  // Footer: call to action + optional verifier link.
  g.strokeStyle = 'rgba(215, 166, 74, 0.26)';
  g.beginPath();
  g.moveTo(72, 614);
  g.lineTo(W - 72, 614);
  g.stroke();
  g.fillStyle = CREAM;
  g.font = '400 13px Georgia, serif';
  g.fillText('Tow Maud, the fog bell, into the drowned tower.', 72, 640);
  g.fillStyle = BRASS;
  g.font = '600 11px Georgia, serif';
  if ('letterSpacing' in g) g.letterSpacing = '2px';
  g.fillText('BELFRY.TIINY.SITE', W - 72 - 148, 640);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  if (verifyUrl) {
    // Keep the printed footer short; the full verify URL lives in the copied run card.
    g.fillStyle = 'rgba(242, 230, 201, 0.34)';
    g.font = '400 9px ui-monospace, Menlo, monospace';
    g.fillText('verify.html#run=…', 72, 660);
  }

  return canvas;
}

export function runCardFilename(result) {
  const time = formatTraceTime(result && result.time).replace(/[:.]/g, '-');
  const hash = String((result && (result.hashShort || result.hash)) || 'run').slice(0, 12);
  return `bellwake-run-${time}-${hash}.png`;
}

export function downloadRunCard(result, { verifyUrl = '' } = {}) {
  const canvas = drawRunCard(result, { verifyUrl });
  const filename = runCardFilename(result);
  return new Promise((resolve, reject) => {
    if (canvas.toBlob) {
      canvas.toBlob(blob => {
        if (!blob) { reject(new Error('could not encode run card')); return; }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        resolve(filename);
      }, 'image/png');
    } else {
      try {
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        resolve(filename);
      } catch (e) { reject(e); }
    }
  });
}
