// Bottarna: hittar vägen över kartan, letar fiender, siktar med mänskliga misstag
import { lutning } from './falt.js'; import { karta, valj, markhojd, blocked, ground, move, see, hitBody, R, EYE, EYEC } from './fysik.js'; import { WEAPONS, KAST } from './vapen.js'; import { KARTOR } from './kartor.js';
const C = .5, NAV = {}; let X0, Z0, NX, NZ, hg, FR, nu;
const cx = i => X0 + (i % NX + .5) * C, cz = i => Z0 + ((i / NX | 0) + .5) * C, at = (x, z) => { const a = Math.floor((x - X0) / C), b = Math.floor((z - Z0) / C); return a < 0 || b < 0 || a >= NX || b >= NZ ? -1 : b * NX + a; };
const ok = (a, b) => hg[b] > -5 && hg[b] - hg[a] <= .445 && hg[a] - hg[b] < 1.36;
// marken är för brant att gå på om någon punkt i rutan lutar mer än man orkar uppför
const brant = (F, x, z) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const [p, q] = lutning(F, x + a * .24, z + b * .24); if (p * p + q * q > 1.4) return true; } return false; };
// gångkartan för den karta som är vald, räknas ut första gången
function nav() {
  if (nu === karta) return; nu = karta; const K = KARTOR[karta], N = NAV[karta]; let sx, sz;[X0, Z0, NX, NZ, sx, sz] = K.nav; if (N) { hg = N.hg; FR = N.FR; return; }
  hg = new Float32Array(NX * NZ).fill(-9); for (let i = 0; i < NX * NZ; i++) { const x = cx(i), z = cz(i), m = K.falt ? markhojd(x, z) : 0, g = ground(x, z, m + K.tak - .4, .1); if (g > m - 1 && g < m + K.tak && !(K.falt && g < m + .1 && brant(K.falt, x, z)) && !blocked(x, z, g, 1.75, .36)) hg[i] = g; }
  // bara rutor som går att nå från startplatsen
  const s = at(sx, sz), seen = new Uint8Array(NX * NZ), q = [s]; seen[s] = 1; while (q.length) { const a = q.pop(); for (const d of [1, -1, NX, -NX]) { const b = a + d; if (b < 0 || b >= NX * NZ || seen[b] || !ok(a, b) || (Math.abs(d) === 1 && (a / NX | 0) !== (b / NX | 0))) continue; seen[b] = 1; q.push(b); } }
  for (let i = 0; i < seen.length; i++) if (!seen[i]) hg[i] = -9; FR = [...hg.keys()].filter(i => hg[i] > -5); NAV[karta] = { hg, FR };
}
// egna banor får sina vägar uträknade: från varje start flödar vi ut, och rutter via olika hörn av banan blir bottarnas vägar
function flod(x, z) { const d = new Float32Array(NX * NZ).fill(1e9), f = new Int32Array(NX * NZ).fill(-1), s = nearest(x, z); if (s < 0) return { d, f }; const q = [s]; d[s] = 0; for (let i = 0; i < q.length; i++) { const a = q[i], X = a % NX; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = X + dx, b = a + dx + dz * NX; if (n < 0 || n >= NX || b < 0 || b >= NX * NZ || d[b] < 1e9 || !ok(a, b)) continue; d[b] = d[a] + C; f[b] = a; q.push(b); } } return { d, f }; }
export function forbered(id) {
  const K = KARTOR[id]; if (!K.egen || K.vagar) return; const fore = karta; valj(id); nav(); const [A, B] = K.mitt, a = flod(...A), b = flod(...B), sa = nearest(...A), sb = nearest(...B), L = sb < 0 ? 1e9 : a.d[sb], V = []; K.nar = sa >= 0 && sb >= 0 && L < 1e8 && Math.hypot(cx(sb) - B[0], cz(sb) - B[1]) < 3 && Math.hypot(cx(sa) - A[0], cz(sa) - A[1]) < 3;
  if (FR.length) {
    const spar = (F, i) => { const r = []; for (let n = 0; i >= 0 && n < 4000; i = F.f[i], n++) r.push([cx(i), cz(i)]); return r; }, rutt = w => { const r = [...spar(a, w).reverse(), ...spar(b, w).slice(1)], n = Math.max(2, Math.round(r.length * C / 9)); return Array.from({ length: n }, (_, i) => r[Math.round((i + .7) / (n + .4) * (r.length - 1))]); };
    const val = [sb < 0 ? FR[0] : sb], nd = FR.map(i => (cx(i) - cx(val[0])) ** 2 + (cz(i) - cz(val[0])) ** 2); for (let k = 0; k < 18; k++) { let m = 0; for (let i = 1; i < FR.length; i++) if (nd[i] > nd[m]) m = i; if (nd[m] < 9) break; val.push(FR[m]); const x = cx(FR[m]), z = cz(FR[m]); for (let i = 0; i < FR.length; i++) nd[i] = Math.min(nd[i], (cx(FR[i]) - x) ** 2 + (cz(FR[i]) - z) ** 2); }
    for (const w of val) if (a.d[w] + b.d[w] < L * 2.1 + 14) V.push(rutt(w)); K.mal = val.map(i => [cx(i), cz(i)]); if (!V.length) V.push(K.mal.slice(0, 4)); if (V.length === 1) V.push(V[0]);
  }
  K.vagar = V.length ? V : [[A, B], [A, B]]; if (fore && fore !== id) valj(fore);
}
export const slappNav = id => { delete NAV[id]; if (nu === id) nu = null; };
export const rutor = () => { nav(); return FR.map(i => [cx(i), hg[i], cz(i)]); };
export const nearest = (x, z) => { nav(); const c = at(x, z); if (c >= 0 && hg[c] > -5) return c; let b = -1, d = 1e9; for (const i of FR) { const e = (cx(i) - x) ** 2 + (cz(i) - z) ** 2; if (e < d) { d = e; b = i; } } return b; };
const GG = new Float32Array(40000), FF = new Int32Array(40000);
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
let seed = 1; const noiseCost = i => ((i * 7919 + seed * 104729) >>> 0) % 97 / 400 + bit(i % NX >> 3, (i / NX | 0) >> 3) * .9, bit = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7 + seed * .7131) * 43758.5; return s - Math.floor(s); }; // olika delar av kartan kostar olika varje gång, så vägen varierar
// ---------- planer: laget delar upp sig på nya sätt varje runda, och ingen tar samma väg två gånger i rad
const slump = l => l[Math.random() * l.length | 0], blanda = l => l.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
function vag(b, M) {
  const V = KARTOR[karta].vagar, P = M.plan ||= {}, k = b.team; let p = P[k]; if (!p || p.r !== M.round) { const o = blanda(V.map((_, i) => i)), s = Math.random(); p = P[k] = { r: M.round, i: 0, l: s < .5 ? o : s < .75 ? [o[0], o[0], o[1], o[0], o[2]] : [o[0], o[1], o[0], o[1], o[2]] }; }
  let v = p.l[p.i++ % p.l.length]; if (v === b.sist) v = slump(V.map((_, i) => i).filter(i => i !== b.sist)); b.sist = v; return v;
}
const fler = (b, v) => { const l = KARTOR[karta].vagar[v]; return (b.team ? [...l].reverse() : l).map(q => [q[0] + rnd(-1.3, 1.3), q[1] + rnd(-1.3, 1.3)]); };
function nyttMal(b, M, A, now) {
  const kvar = M.until - now, f = [...M.players.values()].filter(p => p.alive && p.team !== b.team), K = KARTOR[karta], V = K.vagar, fx = K.mitt ? (K.mitt[1 - b.team][0] - K.mitt[b.team][0]) : b.team ? -1 : 1, fz = K.mitt ? (K.mitt[1 - b.team][1] - K.mitt[b.team][1]) : 0, fl = Math.hypot(fx, fz) || 1;
  if (!A.rutt) { A.rutt = fler(b, vag(b, M)); A.vakt = Math.random() < .28 ? 1 + (Math.random() * Math.min(2, A.rutt.length - 1) | 0) : -1; A.n2 = 0; }
  if (kvar < 62 && f.length && Math.random() < (62 - kvar) / 40) { const p = slump(f), s = Math.max(1, kvar / 8); return [p.x + rnd(-s, s), p.z + rnd(-s, s)]; } // letar upp dem när tiden rinner
  if (A.rutt.length && A.n2 && Math.random() < .2) { const v = slump(V.map((_, i) => i)), r = fler(b, v).filter(q => ((q[0] - b.x) * fx + (q[1] - b.z) * fz) / fl > 2); if (r.length) { A.rutt = r; b.sist = v; } } // byter väg på vägen
  if (!A.rutt.length) { A.rutt = fler(b, slump(V.map((_, i) => i))); if (Math.hypot(A.rutt[0][0] - b.x, A.rutt[0][1] - b.z) > Math.hypot(A.rutt.at(-1)[0] - b.x, A.rutt.at(-1)[1] - b.z)) A.rutt.reverse(); }
  A.n2++; return A.rutt.shift();
}
// rök skymmer sikten för bottarna precis som för spelarna
const iRok = (M, a, b) => M.rokar.some(r => { if (M.time < r.t + .5 || M.time > r.slut - 1.5) return false; const c = [r.p[0], r.p[1] + 1.1, r.p[2]], d = b.map((x, i) => x - a[i]), L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-6, t = Math.max(0, Math.min(1, ((c[0] - a[0]) * d[0] + (c[1] - a[1]) * d[1] + (c[2] - a[2]) * d[2]) / L)); return Math.hypot(a[0] + d[0] * t - c[0], a[1] + d[1] * t - c[1], a[2] + d[2] * t - c[2]) < KAST.rokR - .6; });
// kasta så att den landar ungefär på en plats; false om något är i vägen
function botKast(b, M, typ, x, z) {
  const dx = x - b.x, dz = z - b.z, D = Math.hypot(dx, dz); if (D < 5 || D > 26) return false; let a = -.2, R = 0; for (; a < .85; a += .03) { const u = KAST.fart * Math.sin(a) + KAST.upp, h = KAST.fart * Math.cos(a); R = h * (u + Math.sqrt(u * u + 24 * 1.5)) / 12; if (R > D * .86) break; }
  const c = Math.cos(a), d = [dx / D * c, Math.sin(a), dz / D * c], o = [b.x, b.y + EYE, b.z]; if (!see(o, o.map((q, i) => q + d[i] * 3.2))) return false; M.kasta(b, typ, o, [d[0] * KAST.fart + rnd(-.7, .7), d[1] * KAST.fart + KAST.upp, d[2] * KAST.fart + rnd(-.7, .7)]); b.next = M.time + .9; return true;
}
const LV = { easy: { r: .75, s: .055, t: 3.2, b: 3 }, normal: { r: .42, s: .032, t: 5, b: 5 }, hard: { r: .24, s: .017, t: 8.5, b: 8 } };
const rnd = (a, b) => a + Math.random() * (b - a), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), gauss = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-9)) * Math.cos(6.283 * Math.random());
const chest = p => [p.x, p.y + (p.crouch ? .85 : 1.3), p.z], eye = p => [p.x, p.y + (p.crouch ? EYEC : EYE), p.z];
export function think(b, M, dt) {
  const L = LV[M.level] || LV.normal, A = b.ai ||= {}; b.vx = b.vz = 0; if (!b.alive || M.phase !== 'live') { A.path = null; A.foe = null; return; }
  if (!b.guns[b.w]) b.w = b.guns[0] ? 0 : 1; if (b.w === 0 && !b.guns[0].mag && !b.guns[0].res) b.w = 1; const now = M.time, W = WEAPONS[b.guns[b.w].id], G = b.guns[b.w];
  if (now > (A.look || 0)) { // spana
    A.look = now + .08 + Math.random() * .04; let best = null, bd = 1e9; const e = eye(b);
    for (const p of M.players.values()) if (p.alive && p.team !== b.team) { const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), a = Math.abs(wrap(Math.atan2(-dx, -dz) - b.yaw)); if (d < bd && (a < 1.05 || d < 3 || A.foe === p) && !(d > 1.6 && iRok(M, e, chest(p))) && see(e, chest(p))) { best = p; bd = d; } }
    if (best) { if (A.foe !== best) { A.foe = best; A.react = now + L.r * rnd(.7, 1.4) + bd * .006; A.err = [gauss() * .09, gauss() * .05]; } A.last = [best.x, best.z]; A.seen = now; } else if (A.foe && now - A.seen > .35) { A.foe = null; A.goal = A.last; A.path = null; }
  }
  if (!A.foe && M.noise && M.noise !== A.hord && M.noise.team !== b.team && (A.hord = M.noise) && now > (A.lyss || 0) && Math.hypot(M.noise.x - b.x, M.noise.z - b.z) < 24 && (A.lyss = now + 2.5) && Math.random() < .22) { A.goal = [M.noise.x, M.noise.z]; A.path = null; }
  if (!A.foe && A.last && b.guns[2] && now - A.seen > .5 && now - A.seen < 4 && now > (A.kt || 0)) { A.kt = now + .6; if (Math.hypot(A.last[0] - b.x, A.last[1] - b.z) > 8.5 && Math.random() < .5) botKast(b, M, 'he', ...A.last); }
  if (!A.foe && b.guns[3] && A.goal && A.n2 >= 2 && now > (A.kr || 0)) { A.kr = now + 4; if (Math.random() < .35) botKast(b, M, 'rok', ...A.goal); }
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
      if (A.goal && Math.hypot(A.goal[0] - b.x, A.goal[1] - b.z) < 1.4) { A.goal = null; const Q = KARTOR[karta].mitt, fr = Q ? Math.atan2(b.x - Q[1 - b.team][0], b.z - Q[1 - b.team][1]) : b.team ? Math.PI / 2 : -Math.PI / 2; if (A.n2 === A.vakt) { A.wait = now + rnd(5, 16); A.ly = fr + rnd(-.6, .6); } else { A.wait = now + (Math.random() < .7 ? 0 : rnd(.5, 2.4)); A.ly = b.yaw + rnd(-1.3, 1.3); } }
      if (!A.goal && now >= (A.wait || 0)) { nav(); A.goal = nyttMal(b, M, A, now); }
      if (A.goal && M.vag !== now) { M.vag = now; seed = Math.random() * 1e4 | 0; A.path = path(b.x, b.z, ...A.goal); if (!A.path.length) A.goal = null; }
    }
    if (A.path?.length) {
      // knuffad eller trillat ner från vägen: räkna ut en ny härifrån i stället för att gå rakt in i väggen
      if (now > (A.om || 0) && !b.air) { const q = A.path[0], i = (nav(), at(q[0], q[1])); if (Math.hypot(q[0] - b.x, q[1] - b.z) > 1.7 || (i >= 0 && hg[i] > b.y + .8)) { A.om = now + .6; A.path = A.goal ? path(b.x, b.z, ...A.goal) : null; } }
      if (now > (A.kollT || 0)) { if (A.path && now - A.kollT < .3 && Math.hypot(b.x - A.kx, b.z - A.kz) < .35) { A.path = null; A.goal = null; } A.kollT = now + 1.2; A.kx = b.x; A.kz = b.z; }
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
