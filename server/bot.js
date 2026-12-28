// Bottarna: hittar vägen över kartan, letar fiender, siktar med mänskliga misstag
import { karta, blocked, ground, move, see, hitBody, R, EYE, EYEC } from './fysik.js'; import { WEAPONS } from './vapen.js'; import { KARTOR } from './kartor.js';
const C = .5, NAV = {}; let X0, Z0, NX, NZ, hg, FR, SPOTS, nu;
const cx = i => X0 + (i % NX + .5) * C, cz = i => Z0 + ((i / NX | 0) + .5) * C, at = (x, z) => { const a = Math.floor((x - X0) / C), b = Math.floor((z - Z0) / C); return a < 0 || b < 0 || a >= NX || b >= NZ ? -1 : b * NX + a; };
const ok = (a, b) => hg[b] > -5 && hg[b] - hg[a] <= .445 && hg[a] - hg[b] < 1.36;
// gångkartan för den karta som är vald, räknas ut första gången
function nav() {
  if (nu === karta) return; nu = karta; const K = KARTOR[karta], N = NAV[karta]; let sx, sz;[X0, Z0, NX, NZ, sx, sz] = K.nav; SPOTS = K.mal; if (N) { hg = N.hg; FR = N.FR; return; }
  hg = new Float32Array(NX * NZ).fill(-9); for (let i = 0; i < NX * NZ; i++) { const x = cx(i), z = cz(i), g = ground(x, z, K.tak - .4, .1); if (g > -1 && g < K.tak && !blocked(x, z, g, 1.75, .36)) hg[i] = g; }
  // bara rutor som går att nå från startplatsen
  const s = at(sx, sz), seen = new Uint8Array(NX * NZ), q = [s]; seen[s] = 1; while (q.length) { const a = q.pop(); for (const d of [1, -1, NX, -NX]) { const b = a + d; if (b < 0 || b >= NX * NZ || seen[b] || !ok(a, b) || (Math.abs(d) === 1 && (a / NX | 0) !== (b / NX | 0))) continue; seen[b] = 1; q.push(b); } }
  for (let i = 0; i < seen.length; i++) if (!seen[i]) hg[i] = -9; FR = [...hg.keys()].filter(i => hg[i] > -5); NAV[karta] = { hg, FR };
}
export const rutor = () => { nav(); return FR.map(i => [cx(i), hg[i], cz(i)]); };
export const nearest = (x, z) => { nav(); const c = at(x, z); if (c >= 0 && hg[c] > -5) return c; let b = -1, d = 1e9; for (const i of FR) { const e = (cx(i) - x) ** 2 + (cz(i) - z) ** 2; if (e < d) { d = e; b = i; } } return b; };
const GG = new Float32Array(16384), FF = new Int32Array(16384);
export function path(x, z, tx, tz) {
  const s = nearest(x, z), g = nearest(tx, tz), G = GG.subarray(0, NX * NZ).fill(1e9), from = FF.subarray(0, NX * NZ).fill(-1), gx = g % NX, gz = g / NX | 0, H = i => { const a = Math.abs(i % NX - gx), b = Math.abs((i / NX | 0) - gz); return a > b ? a + b * .414 : b + a * .414; }; if (s < 0 || g < 0) return []; G[s] = 0; const heap = [[H(s), s]];
  const push = e => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (; ;) { let m = i, a = 2 * i + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (a + 1 < heap.length && heap[a + 1][0] < heap[m][0]) m = a + 1; if (m === i) break;[heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return r; };
  while (heap.length) {
    const [e, a] = pop(); if (a === g) break; if (e > G[a] + H(a) + 1e-3) continue; const ax = a % NX;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const nx = ax + dx, b = a + dx + dz * NX; if (nx < 0 || nx >= NX || b < 0 || b >= NX * NZ || !ok(a, b) || (dx && dz && (!ok(a, a + dx) || !ok(a, a + dz * NX)))) continue;
      const w = G[a] + (dx && dz ? 1.414 : 1) * (1 + noiseCost(b)); if (w < G[b]) { G[b] = w; from[b] = a; push([w + H(b), b]); }
    }
  }
  const r = []; for (let i = g; i >= 0 && i !== s; i = from[i]) r.push([cx(i), cz(i)]); return r.reverse();
}
let seed = 1; const noiseCost = i => ((i * 7919 + seed * 104729) >>> 0) % 97 / 400;
const LV = { easy: { r: .75, s: .055, t: 3.2, b: 3 }, normal: { r: .42, s: .032, t: 5, b: 5 }, hard: { r: .24, s: .017, t: 8.5, b: 8 } };
const rnd = (a, b) => a + Math.random() * (b - a), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), gauss = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-9)) * Math.cos(6.283 * Math.random());
const chest = p => [p.x, p.y + (p.crouch ? .85 : 1.3), p.z], eye = p => [p.x, p.y + (p.crouch ? EYEC : EYE), p.z];
export function think(b, M, dt) {
  const L = LV[M.level] || LV.normal, A = b.ai ||= {}; b.vx = b.vz = 0; if (!b.alive || M.phase !== 'live') { A.path = null; A.foe = null; return; }
  if (!b.guns[b.w]) b.w = b.guns[0] ? 0 : 1; if (b.w === 0 && !b.guns[0].mag && !b.guns[0].res) b.w = 1; const now = M.time, W = WEAPONS[b.guns[b.w].id], G = b.guns[b.w];
  if (now > (A.look || 0)) { // spana
    A.look = now + .08 + Math.random() * .04; let best = null, bd = 1e9; const e = eye(b);
    for (const p of M.players.values()) if (p.alive && p.team !== b.team) { const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), a = Math.abs(wrap(Math.atan2(-dx, -dz) - b.yaw)); if (d < bd && (a < 1.05 || d < 3 || A.foe === p) && see(e, chest(p))) { best = p; bd = d; } }
    if (best) { if (A.foe !== best) { A.foe = best; A.react = now + L.r * rnd(.7, 1.4) + bd * .006; A.err = [gauss() * .09, gauss() * .05]; } A.last = [best.x, best.z]; A.seen = now; } else if (A.foe && now - A.seen > .35) { A.foe = null; A.goal = A.last; A.path = null; }
  }
  if (!A.foe && M.noise && now - M.noise.t < .2 && M.noise.team !== b.team && Math.random() < .08) { A.goal = [M.noise.x, M.noise.z]; A.path = null; }
  let vx = 0, vz = 0, sp = 4.4 * W.speed, ty = b.yaw, tp = 0;
  if (A.foe) {
    const f = A.foe, c = chest(f), e = eye(b), dx = c[0] - e[0], dy = c[1] - e[1] + (A.head ? .33 : 0), dz = c[2] - e[2], d = Math.hypot(dx, dz);
    A.err[0] *= 1 - dt * 1.6; A.err[1] *= 1 - dt * 1.6; ty = Math.atan2(-dx, -dz) + A.err[0]; tp = Math.atan2(dy, d) + A.err[1];
    if (now > (A.sw || 0)) { A.sw = now + rnd(.5, 1.3); A.side = Math.random() < .3 ? 0 : Math.random() < .5 ? 1 : -1; A.crouch = d > 11 && Math.random() < .3; A.head = Math.random() < .25; }
    const px = -dz / d, pz = dx / d; vx = px * A.side; vz = pz * A.side; if (d > 20) { vx += dx / d * .7; vz += dz / d * .7; } sp = A.side ? 2.6 : 0; if (d > 20) sp = 3; b.crouch = !!A.crouch; if (b.crouch) sp = 0;
    if (!G.mag && b.reload <= 0) M.reload(b);
    const off = Math.abs(wrap(ty - b.yaw)); if (now > A.react && G.mag && b.reload <= 0 && off < .16 && now >= b.next) {
      if (now > (A.pause || 0)) { M.botShot(b, W, L.s * (W.scope ? .55 : 1) * (1 + Math.hypot(b.lvx || 0, b.lvz || 0) * .16)); A.n = (A.n || 0) + 1; if (A.n >= (W.auto ? L.b + (d < 8 ? 6 : 0) : 1)) { A.n = 0; A.pause = now + (W.scope ? 60 / W.rpm + rnd(.1, .7) : W.auto ? rnd(.22, .6) : rnd(.18, .4)); } }
    }
  } else {
    b.crouch = false; if (G.mag < W.mag * .5 && b.reload <= 0 && G.res) M.reload(b);
    if (!A.path || !A.path.length) {
      if (A.goal && Math.hypot(A.goal[0] - b.x, A.goal[1] - b.z) < 1.4) { A.goal = null; A.wait = now + rnd(.3, M.until - now < 80 ? .9 : 2); A.ly = b.yaw + rnd(-1.6, 1.6); }
      if (!A.goal && now > (A.wait || 0)) { nav(); const l = [...SPOTS].sort(() => Math.random() - .5), side = b.team ? -1 : 1; A.goal = l.slice(0, 4).sort((p, q) => (q[0] - p[0]) * side)[Math.random() < .55 ? 0 : 1]; const kvar = M.until - now, f = [...M.players.values()].filter(p => p.alive && p.team !== b.team); if (kvar < 88 && f.length && Math.random() < (88 - kvar) / 45) { const p = f[Math.random() * f.length | 0], s = Math.max(1, kvar / 9); A.goal = [p.x + rnd(-s, s), p.z + rnd(-s, s)]; } }
      if (A.goal && M.vag !== now) { M.vag = now; seed = Math.random() * 1e4 | 0; A.path = path(b.x, b.z, ...A.goal); if (!A.path.length) A.goal = null; }
    }
    if (A.path?.length) {
      while (A.path.length > 1 && Math.hypot(A.path[0][0] - b.x, A.path[0][1] - b.z) < .45) A.path.shift(); if (A.path.length === 1 && Math.hypot(A.path[0][0] - b.x, A.path[0][1] - b.z) < .4) A.path = [];
      if (A.path[0]) { const q = A.path[0], l = A.path[Math.min(5, A.path.length - 1)]; vx = q[0] - b.x; vz = q[1] - b.z; ty = Math.atan2(-(l[0] - b.x), -(l[1] - b.z)); }
      if (Math.hypot(b.x - (A.px ?? 99), b.z - (A.pz ?? 99)) < .012) { A.stuck = (A.stuck || 0) + dt; if (A.stuck > .8) { A.stuck = 0; A.path = null; A.goal = null; } } else A.stuck = 0; A.px = b.x; A.pz = b.z;
    } else if (A.ly != null) ty = A.ly;
  }
  if (b.hurtBy && !A.foe) { const p = M.players.get(b.hurtBy); b.hurtBy = null; if (p) { A.ly = Math.atan2(-(p.x - b.x), -(p.z - b.z)); A.path = null; A.goal = null; A.wait = now + .9; } }
  const k = 1 - Math.exp(-dt * (A.foe ? L.t * 1.9 : L.t)); b.yaw = wrap(b.yaw + wrap(ty - b.yaw) * k); b.pitch += (tp - b.pitch) * k;
  const l = Math.hypot(vx, vz); if (l > 1e-3 && sp) { vx *= sp / l; vz *= sp / l; } else vx = vz = 0; const f = 1 - Math.exp(-dt * 9); b.lvx = (b.lvx || 0) + (vx - (b.lvx || 0)) * f; b.lvz = (b.lvz || 0) + (vz - (b.lvz || 0)) * f;
  move(b, b.lvx, b.lvz, dt); b.vx = b.lvx; b.vz = b.lvz;
}
