// Radarn uppe till vänster: kartan sedd uppifrån, du i mitten och lagkamraterna runt om. Motståndare visas aldrig.
import { KARTOR } from '../server/kartor.js'; import { rutor, slappNav } from '../server/bot.js'; import { valj, markhojd } from '../server/fysik.js';
const PX = 7, SYN = 25; // bildpunkter per meter i den färdiga bilden, meter från mitten till kanten
let bild = null, klar = null;
function rita(id) {
  if (klar && klar !== id && !['oken', 'gard'].includes(klar)) slappNav(klar);
  valj(id); const K = KARTOR[id], R = rutor(), F = !!K.falt; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, lo = 1e9, hi = -1e9;
  for (const [x, y, z] of R) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); lo = Math.min(lo, y); hi = Math.max(hi, y); } x0 -= 2; z0 -= 2; x1 += 2; z1 += 2;
  const c = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * PX); c.height = Math.ceil((z1 - z0) * PX); const g = c.getContext('2d'); g.scale(PX, PX); g.translate(-x0, -z0);
  // väggarna är kanten runt det man kan gå på, golvet blir ljusare ju högre upp det ligger
  const ruta = (d, f) => { for (const [x, y, z] of R) { g.fillStyle = f(y); g.fillRect(x - .25 - d, z - .25 - d, .5 + 2 * d, .5 + 2 * d); } };
  ruta(.72, () => '#c3ccd1'); R.sort((a, b) => a[1] - b[1]); ruta(.36, y => { const t = hi - lo > .5 ? (y - lo) / (hi - lo) : .35; return `rgb(${62 + t * 58 | 0},${72 + t * 56 | 0},${79 + t * 52 | 0})`; });
  const H = new Map(R.map(r => [Math.floor(r[0] * 2) + ',' + Math.floor(r[2] * 2), r[1]]));
  const inne = []; for (const b of K.boxes) { const X = (b[0] + b[3]) / 2, Z = (b[2] + b[5]) / 2, l = b[3] - b[0], d = b[5] - b[2], m = F ? markhojd(X, Z) : 0, h = b[4] - Math.max(m, b[1]), gang = H.get(Math.floor(X * 2) + ',' + Math.floor(Z * 2));
    if (h < .3 || b[1] - m > 1.5 || l * d > 90 || (gang != null && Math.abs(gang - b[4]) < .3)) continue; g.fillStyle = h > 1.5 ? '#c3ccd1' : '#939fa6'; g.fillRect(b[0], b[2], Math.max(l, .3), Math.max(d, .3)); if (h > 1.5 && l > 2 && d > 2) inne.push([b[0] + .4, b[2] + .4, l - .8, d - .8]); }
  g.fillStyle = '#20272c'; for (const q of inne) g.fillRect(...q);
  bild = { c, x0, z0 }; klar = id;
}
// du = {x, z, yaw}, lag = [{x, z, yaw, dod}]
export function radar(cv, id, du, lag, farg) {
  if (klar !== id) rita(id); const r = Math.min(devicePixelRatio || 1, 2), s = Math.round(cv.clientWidth * r); if (!s) return; if (cv.width !== s) cv.width = cv.height = s;
  const g = cv.getContext('2d'), m = s / 2, k = m / SYN; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, s, s); g.save(); g.beginPath(); g.arc(m, m, m, 0, 7); g.clip(); g.fillStyle = 'rgba(13,17,20,.72)'; g.fillRect(0, 0, s, s);
  g.translate(m, m); g.rotate(du.yaw); g.scale(k, k); g.translate(-du.x, -du.z); g.globalAlpha = .92; g.drawImage(bild.c, bild.x0, bild.z0, bild.c.width / PX, bild.c.height / PX); g.restore();
  const co = Math.cos(du.yaw), si = Math.sin(du.yaw), u = s / 168, pil = (x, y, v, f, q) => { g.save(); g.translate(x, y); g.rotate(v); g.beginPath(); g.moveTo(0, -8 * q); g.lineTo(5.6 * q, 6 * q); g.lineTo(0, 3 * q); g.lineTo(-5.6 * q, 6 * q); g.closePath(); g.lineWidth = 2.6 * u; g.strokeStyle = '#0a0d0f'; g.stroke(); g.fillStyle = f; g.fill(); g.restore(); };
  for (const p of lag) { const dx = (p.x - du.x) * k, dz = (p.z - du.z) * k; let x = dx * co - dz * si, y = dx * si + dz * co; const d = Math.hypot(x, y), M = m - 9 * u, ute = d > M; if (ute) { x *= M / d; y *= M / d; } x += m; y += m;
    if (p.dod) { if (ute) continue; const a = 4.5 * u; for (const [w, f] of [[5, '#0a0d0f'], [2.4, farg]]) { g.lineWidth = w * u; g.strokeStyle = f; g.beginPath(); g.moveTo(x - a, y - a); g.lineTo(x + a, y + a); g.moveTo(x + a, y - a); g.lineTo(x - a, y + a); g.stroke(); } }
    else if (ute) { g.beginPath(); g.arc(x, y, 4.4 * u, 0, 7); g.lineWidth = 2.6 * u; g.strokeStyle = '#0a0d0f'; g.stroke(); g.fillStyle = farg; g.fill(); } else pil(x, y, du.yaw - p.yaw, farg, u); }
  if (!du.dod) pil(m, m, 0, '#fff', 1.15 * u); g.beginPath(); g.arc(m, m, m - .75 * u, 0, 7); g.lineWidth = 1.5 * u; g.strokeStyle = 'rgba(255,255,255,.28)'; g.stroke();
}
