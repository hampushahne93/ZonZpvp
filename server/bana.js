// Egna banor: en lista med byggdelar blir kollision, startplatser och ljus. Samma kod på servern och i webbläsaren
import { KIT } from './kit.js'; import { KARTOR } from './kartor.js'; import { avkoda, koda, andraStorlek, mark, granser, FMIN, FMAX } from './falt.js'; import { laggTill, taBort, valj, karta, ground, blocked } from './fysik.js';
// delar man drar ut till valfri storlek: l = längd, h = höjd, d = djup
export const DEL = {
  vagg: { namn: 'Vägg', l: 4, h: 4, d: .4, m: 'sandputs', dra: 1 }, valv: { namn: 'Vägg med valv', l: 4.5, h: 4.4, d: .4, m: 'sandputs', dra: 1, min: 2 }, oppning: { namn: 'Vägg med dörröppning', l: 4, h: 4, d: .4, m: 'puts', dra: 1, min: 2 }, glugg: { namn: 'Vägg med fönsteröppning', l: 4, h: 4, d: .4, m: 'puts', dra: 1, min: 2.2 },
  hus: { namn: 'Hus', l: 6, h: 5.5, d: 5, m: 'sandputs', yta: 1 }, block: { namn: 'Block', l: 2, h: 1, d: 2, m: 'betong', yta: 1 }, golv: { namn: 'Golv och tak', l: 4, h: .2, d: 4, m: 'lada', yta: 1 }, matta: { namn: 'Markyta', l: 4, h: .02, d: 4, m: 'gata', yta: 1 },
  platt: { namn: 'Platt tak', l: 5, h: .3, d: 5, m: 'sandputs', yta: 1, tak: 1 }, snedtak: { namn: 'Snedtak', l: 5, h: 1.2, d: 5, m: 'pannor', yta: 1, tak: 1 }, sadeltak: { namn: 'Sadeltak', l: 6, h: 1.8, d: 5, m: 'pannor', yta: 1, tak: 1 },
  trappa: { namn: 'Trappa', l: 2.4, h: 1.32, d: 2.16, m: 'sandsten' }, ramp: { namn: 'Ramp', l: 2.4, h: 1.2, d: 3.2, m: 'betong' }
};
export const MAT = { sandputs: 'Ökenputs', sandsten: 'Sandsten', puts: 'Puts', tegel: 'Tegel', pannor: 'Takpannor', betong: 'Betong', plat: 'Korrugerad plåt', lack: 'Målad plåt', stal: 'Stål', lada: 'Trä', kakel: 'Kakel', gata: 'Gatsten', golv: 'Betonggolv', asfalt: 'Asfalt', sand: 'Sand', palmstam: 'Bark', tyg: 'Tyg' };
export const FARG = [['Röd', [.62, .16, .1]], ['Blå', [.16, .3, .42]], ['Grön', [.15, .36, .3]], ['Gul', [.75, .5, .14]], ['Grå', [.3, .32, .34]], ['Vit', [.85, .85, .82]], ['Svart', [.06, .065, .07]], ['Orange', [.75, .26, .06]], ['Brun', [.4, .24, .14]], ['Turkos', [.16, .4, .42]], ['Sand', [.8, .66, .46]], ['Rosa', [.75, .38, .36]]];
export const TEMA = { oken: 'Öken, dag', gard: 'Storstad, kväll' }, MAXDEL = 500, MAXSIDA = 50;
export const vrid = (x, z, r) => r === 1 ? [z, -x] : r === 2 ? [-x, -z] : r === 3 ? [-z, x] : [x, z];
const lada = (p, b) => { const [ax, az] = vrid(b[0], b[2], p.r), [bx, bz] = vrid(b[3], b[5], p.r); return [Math.min(ax, bx) + p.x, b[1] + p.y, Math.min(az, bz) + p.z, Math.max(ax, bx) + p.x, b[4] + p.y, Math.max(az, bz) + p.z]; };
// öppningen i en vägg: bredd, hur högt den går och var bågen börjar
export function hal(p) {
  if (p.t === 'valv') { const w = Math.min(2.3, p.l - .8), r = w / 2, R = r * 1.35, stig = Math.sqrt(R * R - (R - r) ** 2), hs = Math.max(.3, Math.min(1.9, p.h - .35 - stig)); return { w, y0: 0, hs, y1: hs + stig }; }
  if (p.t === 'oppning') return { w: Math.min(1.5, p.l - .5), y0: 0, y1: Math.min(2.35, p.h - .3) }; return { w: Math.min(1.7, p.l - .6), y0: Math.min(.98, p.h * .4), y1: Math.min(2.15, p.h - .25) };
}
export const TT = .16; // sluttande tak: tjocklek, och hur många remsor kollisionen delas i
const remsor = p => Math.max(2, Math.min(8, Math.ceil(p.h / .3)));
export const steg = p => p.t === 'trappa' ? Math.max(1, Math.ceil(p.h / .24)) : Math.max(1, Math.ceil(p.h / .11));
// kollisionslådorna för en del, i banans mått
export function lador(p) {
  const K = KIT[p.t]; if (K) return K.kol.map(b => lada(p, b)); const { l, h, d } = p, a = l / 2, c = d / 2, o = [];
  if (p.t === 'matta') return []; if (p.t === 'valv' || p.t === 'oppning' || p.t === 'glugg') { const H = hal(p), w = H.w / 2; o.push([-a, 0, -c, -w, h, c], [w, 0, -c, a, h, c], [-w, H.y1 - (p.t === 'valv' ? .12 : 0), -c, w, h, c]); if (H.y0) o.push([-w, 0, -c, w, H.y0, c]); }
  else if (p.t === 'trappa' || p.t === 'ramp') { const n = steg(p); for (let i = 0; i < n; i++) o.push([-a, 0, -c, a, h * (n - i) / n, -c + d * (i + 1) / n]); }
  else if (p.t === 'snedtak') { const n = remsor(p); for (let i = 0; i < n; i++) { const y1 = h * (n - i) / n + TT, y0 = Math.max(0, h * (n - i - 1) / n); o.push([-a, y0, -c + d * i / n, a, y1, -c + d * (i + 1) / n]); } }
  else if (p.t === 'sadeltak') { const n = remsor(p); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const z0 = s * c * (n - i) / n, z1 = s * c * (n - i - 1) / n, y0 = h * i / n, y1 = h * (i + 1) / n + TT, q = [Math.min(z0, z1), Math.max(z0, z1)]; o.push([-a, y0, q[0], a, y1, q[1]]); if (i) for (const e of [-1, 1]) o.push([e < 0 ? -a + .3 : a - .5, 0, q[0], e < 0 ? -a + .5 : a - .3, y0, q[1]]); } }
  else o.push([-a, 0, -c, a, h, c]); return o.map(b => lada(p, b));
}
export const ram = p => { const K = KIT[p.t]; return lada(p, K ? K.b : [-p.l / 2, 0, -p.d / 2, p.l / 2, p.h + (p.t === 'snedtak' || p.t === 'sadeltak' ? TT : 0), p.d / 2]); };
// tar bara emot det som är rimligt: banan kan komma från vem som helst
const tal = (v, a, b, d) => typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.max(a, Math.min(b, v)) * 100) / 100 : d, ar = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
export function tvatta(D) {
  if (!D || typeof D !== 'object' || !Array.isArray(D.p)) throw Error('Banan går inte att läsa.'); if (D.p.length > MAXDEL) throw Error('Banan har för många delar. Högst ' + MAXDEL + ' får plats.');
  const b = { v: 1, namn: String(D.namn || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24) || 'Min bana', tema: ar(TEMA, D.tema) ? D.tema : 'oken', w: Math.round(tal(D.w, 12, MAXSIDA, 24)), d: Math.round(tal(D.d, 10, MAXSIDA, 18)), mark: ar(MAT, D.mark) ? D.mark : 'sand', mur: ar(MAT, D.mur) ? D.mur : 'sandputs', murh: tal(D.murh, 3, 9, 5.5), start: [], p: [] }; if (D.oppen === true) b.oppen = true;
  if (typeof D.falt === 'string' && D.falt.length < 24000) { const w0 = Math.round(tal(D.fw, 12, MAXSIDA, b.w)), d0 = Math.round(tal(D.fd, 10, MAXSIDA, b.d)); let F = avkoda(D.falt, w0, d0); if (F && (w0 !== b.w || d0 !== b.d)) F = andraStorlek(F, b.w, b.d); if (F && F.H.some(h => h)) { b.fw = b.w; b.fd = b.d; b.falt = koda(F); } } const F = faltAv(b);
  for (const i of [0, 1]) { const s = D.start?.[i] || {}; b.start.push({ x: tal(s.x, 1.5 - b.w, b.w - 1.5, i ? b.w - 4 : 4 - b.w), y: tal(s.y, FMIN, 12, 0), z: tal(s.z, 1.5 - b.d, b.d - 1.5, 0), r: [0, 1, 2, 3].includes(s.r) ? s.r : i ? 1 : 3 }); const q = b.start[i], m = mark(F, q.x, q.z); if (F && q.y < m + .4) q.y = Math.round(m * 100) / 100; }
  for (const q of D.p) {
    if (!q || !(ar(DEL, q.t) || ar(KIT, q.t))) continue; const p = { t: q.t, x: tal(q.x, -b.w - 1, b.w + 1, 0), y: tal(q.y, FMIN, 18, 0), z: tal(q.z, -b.d - 1, b.d + 1, 0), r: [0, 1, 2, 3].includes(q.r) ? q.r : 0 }, E = DEL[q.t];
    if (E) { p.l = tal(q.l, E.min || .1, 100, E.l); p.h = tal(q.h, E.min ? 2.4 : .02, 12, E.h); p.d = tal(q.d, .1, 100, E.d); if (p.t === 'matta') p.h = .02; p.m = ar(MAT, q.m) ? q.m : E.m; if (q.k === 0) p.k = 0; if (p.t === 'sadeltak' || p.t === 'snedtak') p.g = ar(MAT, q.g) ? q.g : 'sandputs'; } if (Number.isInteger(q.c) && q.c >= 0 && q.c < FARG.length) p.c = q.c; b.p.push(p);
  }
  return b;
}
// den uppackade marken, sparas så länge texten är densamma
let senast = ['', 0, null]; export function faltAv(b) { if (!b.falt) return null; const k = b.fw + 'x' + b.fd; if (senast[0] !== b.falt || senast[1] !== k) senast = [b.falt, k, avkoda(b.falt, b.fw, b.fd)]; return senast[2]; }
export function banId(b) { const s = JSON.stringify(b); let a = 0xdeadbeef, c = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const k = s.charCodeAt(i); a = Math.imul(a ^ k, 2654435761); c = Math.imul(c ^ k, 1597334677); } return 'e' + (a >>> 0).toString(36) + (c >>> 0).toString(36); }
export function bygg(b) { // tvättad bana -> samma sorts karta som de färdiga
  const T = KARTOR[b.tema], W = b.w, D = b.d, F = faltAv(b), [lo, hi] = F ? granser(F) : [0, 0], X = 12 + hi, Y = lo - 1, B = [F ? [-W - 1, lo - 2, -D - 1, W + 1, lo - 1, D + 1] : [-W - 1, -1, -D - 1, W + 1, 0, D + 1], [-W - 1, Y, -D - 1, -W, X, D + 1], [W, Y, -D - 1, W + 1, X, D + 1], [-W, Y, -D - 1, W, X, -D], [-W, Y, D, W, X, D + 1]], tyg = []; for (const p of b.p) { B.push(...lador(p)); if (KIT[p.t]?.tyg) { const r = ram(p); tyg.push([r[0], r[2], r[3], r[5]]); } }
  return { egen: true, bana: b, falt: F, lo, hi, namn: b.namn, boxes: B, tyg, kop: 0, nav: [-W, -D, W * 4, D * 4, b.start[0].x, b.start[0].z], tak: 1.75, start: b.start.map(s => [[s.x, s.z, s.y]]), yaw: b.start.map(s => s.r * Math.PI / 2), mitt: b.start.map(s => [s.x, s.z]), mal: [], vagar: null, sol: T.sol, solstyrka: T.solstyrka, solfarg: T.solfarg, expo: T.expo, himmel: T.himmel, skugga: [Math.hypot(W, D) + 3, Math.hypot(W, D) * .9 + 3], fil: T.fil, inne: () => .42, ute: T.ute, kam: t => { const a = t * .5, R = Math.max(W, D) * .95; return [[Math.cos(a) * R, 9 + R * .45, Math.sin(a) * R], [0, 1, 0]]; } };
}
const SPR = [[0, 0], [1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3], [1.3, 1.3], [-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]];
export function registrera(b, id = banId(b)) { // b måste vara tvättad
  if (Object.hasOwn(KARTOR, id) && id !== 'bygg') return id; const K = bygg(b), fore = karta; KARTOR[id] = K; laggTill(id, K); valj(id);
  K.start = b.start.map(s => { const y0 = ground(s.x, s.z, s.y + .3), o = []; for (const [dx, dz] of SPR) { const x = s.x + dx, z = s.z + dz; if (Math.abs(x) > b.w - .5 || Math.abs(z) > b.d - .5) continue; const y = ground(x, z, s.y + .3); if (Math.abs(y - y0) < .5 && !blocked(x, z, y, 1.8, .36)) o.push([x, z, y]); if (o.length === 5) break; } if (!o.length) { o.push([s.x, s.z, y0]); K.trangt = true; } while (o.length < 5) o.push(o[o.length % Math.max(1, o.length)] || o[0]); return o; });
  if (fore && Object.hasOwn(KARTOR, fore)) valj(fore); return id;
}
export const oppna = D => registrera(tvatta(D));
export const stada = anvands => { for (const id in KARTOR) if (KARTOR[id].egen && id !== 'bygg' && !anvands(id)) { delete KARTOR[id]; taBort(id); } };
