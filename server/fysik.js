// Rörelse och strålar mot kartans lådor. Samma kod i webbläsaren och på servern.
import { KARTOR } from './kartor.js'; import { mark, lutning, strale } from './falt.js';
export const R = .32, STEP = .45, H = 1.78, HC = 1.25, EYE = 1.62, EYEC = 1.08, HOPP = 6.05, KANT = .3; // hoppet når 1.15 m, och fötterna tar i kanten upp till 0.3 m till
let grid, BOXES, F = null; export let karta; const BRANT = 1.25; // brantare än så (51 grader) går inte att gå uppför
export const markhojd = (x, z) => mark(F, x, z);
const GN = 4, key = (x, z) => (x + 64) * 256 + z + 64, GR = {};
// flera kartor kan vara igång samtidigt på servern: valj(id) byter vilken som räknas
export function laggTill(id, K) { const grid = GR[id] = new Map(); K.boxes.forEach((b, i) => { for (let x = Math.floor((b[0] - 1) / GN); x <= Math.floor((b[3] + 1) / GN); x++) for (let z = Math.floor((b[2] - 1) / GN); z <= Math.floor((b[5] + 1) / GN); z++) { const k = key(x, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b); } }); if (id === karta) { karta = null; valj(id); } }
for (const id in KARTOR) laggTill(id, KARTOR[id]);
export function valj(id) { if (id === karta) return; karta = id; grid = GR[id]; BOXES = KARTOR[id].boxes; F = KARTOR[id].falt || null; } valj('gard'); export function taBort(id) { delete GR[id]; if (karta === id) valj('gard'); }
const near = (x, z) => grid.get(key(Math.floor(x / GN), Math.floor(z / GN))) || [];
// cirkel mot låda: närmaste punkt
const hit = (b, x, z, r) => { const cx = Math.max(b[0], Math.min(x, b[3])), cz = Math.max(b[2], Math.min(z, b[5])); return (x - cx) ** 2 + (z - cz) ** 2 < r * r; };
export function ground(x, z, y, r = R * .8) { let g = F ? mark(F, x, z) : -10; for (const b of near(x, z)) if (b[4] <= y + STEP + 1e-3 && b[4] > g && hit(b, x, z, r)) g = b[4]; return g; }
export function ceiling(x, z, y, r = R * .8) { let c = 50; for (const b of near(x, z)) if (b[1] >= y + 1 && b[1] < c && hit(b, x, z, r)) c = b[1]; return c; }
export const blocked = (x, z, y, h, r = R) => (F !== null && mark(F, x, z) > y + STEP) || near(x, z).some(b => b[4] > y + STEP && b[1] < y + h && hit(b, x, z, r));
// p: {x,y,z,vy,air}, flyttar med fart vx,vz och glider längs väggar
export function move(p, vx, vz, dt, h = H) {
  const n = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / .12)), sx = vx * dt / n, sz = vz * dt / n;
  if (F && !p.air) { const m = mark(F, p.x, p.z); if (p.y < m + .06) { const [gx, gz] = lutning(F, p.x, p.z), g = Math.hypot(gx, gz); if (g > BRANT) { p.x -= gx / g * dt * 5; p.z -= gz / g * dt * 5; } } } // kasar ner från branter
  let fy = p.y; for (let i = 0; i < n; i++) {
    if (F) { // marken: gå uppför det som inte är för brant, glid annars längs med
      const m0 = mark(F, p.x, p.z), pa = !p.air && fy < m0 + .06, hogt = (x, z, l) => { const h = mark(F, x, z); return pa ? h - m0 > BRANT * l + 1e-3 : h > fy + (p.air ? .06 : STEP); }; let X = p.x + sx, Z = p.z + sz, l = Math.hypot(sx, sz);
      if (l > 1e-6 && hogt(X, Z, l)) { const [gx, gz] = lutning(F, X, Z), g = Math.hypot(gx, gz) || 1, k = Math.max(0, (sx * gx + sz * gz) / g); X -= gx / g * k; Z -= gz / g * k; if (hogt(X, Z, l)) { X = p.x; Z = p.z; } } p.x = X; p.z = Z; if (pa) fy = mark(F, X, Z);
    } else { p.x += sx; p.z += sz; }
    for (let it = 0; it < 3; it++) for (const b of near(p.x, p.z)) {
      if (!(b[4] > fy + (p.air ? KANT : STEP) && b[1] < fy + h)) continue;
      const cx = Math.max(b[0], Math.min(p.x, b[3])), cz = Math.max(b[2], Math.min(p.z, b[5])); let dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue;
      if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (R - d) / d; p.x += dx * k; p.z += dz * k; }
      else { const o = [p.x - b[0], b[3] - p.x, p.z - b[2], b[5] - p.z], m = o.indexOf(Math.min(...o)); if (m === 0) p.x = b[0] - R; else if (m === 1) p.x = b[3] + R; else if (m === 2) p.z = b[2] - R; else p.z = b[5] + R; }
    }
  }
  p.land = p.lyft = 0; const g = ground(p.x, p.z, p.y);
  if (p.air || p.y > g + STEP) {
    if (!p.air) { p.air = true; p.vy = Math.min(p.vy, 0); }
    p.vy -= 16 * dt; let y = p.y + p.vy * dt; const c = ceiling(p.x, p.z, p.y); if (p.vy > 0 && y + h > c) { y = c - h; p.vy = 0; }
    const g2 = ground(p.x, p.z, Math.max(p.y, y) - STEP + (p.vy <= 0 ? KANT : .02)); if (y <= g2 && p.vy <= 0) { p.lyft = Math.max(0, g2 - Math.max(p.y, y)); p.land = -p.vy; y = g2; p.vy = 0; p.air = false; } p.y = y;
  } else { p.y = g; p.vy = 0; }
}
// stråle: avstånd till närmaste låda (och normal)
export function ray(ox, oy, oz, dx, dy, dz, max = 200, nrm) {
  let best = max;
  for (const b of BOXES) {
    let t0 = 0, t1 = best, ax = -1, s = 0, ok = true;
    for (let a = 0; a < 3; a++) {
      const o = a === 0 ? ox : a === 1 ? oy : oz, d = a === 0 ? dx : a === 1 ? dy : dz;
      if (Math.abs(d) < 1e-9) { if (o < b[a] || o > b[a + 3]) { ok = false; break; } continue; }
      let n = (b[a] - o) / d, f = (b[a + 3] - o) / d, q = -1; if (n > f) { [n, f] = [f, n]; q = 1; }
      if (n > t0) { t0 = n; ax = a; s = q; } if (f < t1) t1 = f; if (t0 > t1) { ok = false; break; }
    }
    if (ok && ax >= 0 && t0 < best) { best = t0; if (nrm) { nrm[0] = nrm[1] = nrm[2] = 0; nrm[ax] = s; } }
  }
  if (F) { const t = strale(F, ox, oy, oz, dx, dy, dz, best, nrm ? fn : null); if (t < best) { best = t; if (nrm) { if (nrm.sann) { nrm[0] = fn[0]; nrm[1] = fn[1]; nrm[2] = fn[2]; } else { const a = fn[1] > .6 ? 1 : Math.abs(fn[0]) > Math.abs(fn[2]) ? 0 : 2; nrm[0] = nrm[1] = nrm[2] = 0; nrm[a] = Math.sign(fn[a]); } } } }
  return best;
}
const fn = [0, 1, 0];
// kastad granat: flyger, studsar mot väggar och golv och lägger sig. Samma steg (1/60 s) på server och i webbläsare
const KR = .045, nn = Object.assign([0, 0, 0], { sann: true });
export function kastSteg(n, dt = 1 / 60) {
  if (n.vila) return 0; let kvar = dt, slag = 0; n.v[1] -= 12 * dt;
  for (let i = 0; i < 4 && kvar > 1e-5; i++) {
    const f = Math.hypot(...n.v); if (f < 1e-4) break; const d = n.v.map(x => x / f), L = f * kvar, t = ray(...n.p, ...d, L + KR, nn); if (t >= L + KR - 1e-6) { n.p = n.p.map((x, j) => x + d[j] * L); break; }
    const g = Math.max(0, t - KR); n.p = n.p.map((x, j) => x + d[j] * g); kvar -= Math.max(g / f, 1e-3); const vn = n.v[0] * nn[0] + n.v[1] * nn[1] + n.v[2] * nn[2]; slag = Math.max(slag, -vn); const golv = nn[1] > .5, e = golv ? (-vn < 1.3 ? 0 : .38) : .45; n.v = n.v.map((x, j) => { const s = nn[j] * vn; return (x - s) * (golv ? .74 : .8) - s * e; });
    if (golv && Math.hypot(...n.v) < .55) { n.vila = true; n.v = [0, 0, 0]; break; }
  }
  return slag;
}
export const see = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], d = Math.hypot(x, y, z) || 1e-6; return ray(a[0], a[1], a[2], x / d, y / d, z / d, d) >= d - .02; };
// träffytor: huvud, kropp, ben. Returnerar {t, part} eller null
export function hitBody(p, crouch, ox, oy, oz, dx, dy, dz, lean = 0) {
  const top = crouch ? 1.27 : 1.8, parts = [['h', top - .13, .135], ['b', top - .42, .25], ['b', top - .72, .23], ['l', crouch ? .42 : .72, .2], ['l', .25, .19]]; let r = null;
  for (const [part, y, rad] of parts) {
    const X = p.x + (part === 'h' ? lean : 0) - ox, Y = p.y + y - oy, Z = p.z - oz, b = X * dx + Y * dy + Z * dz, c = X * X + Y * Y + Z * Z - b * b; if (b < 0 || c > rad * rad) continue;
    const t = b - Math.sqrt(rad * rad - c); if (!r || t < r.t) r = { t, part };
  }
  return r;
}
