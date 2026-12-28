// Egna banor i 3D: väggar och golv byggs här, föremålen kommer från kitet, och ljuset räknas ut mot banans lådor
import * as T from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { gltf, A, FLAT, trip } from './varld.js'; import { KIT } from '../server/kit.js'; import { DEL, FARG, hal, steg, lador, vrid } from '../server/bana.js'; import { KARTOR } from '../server/kartor.js';
const SC = { asfalt: 4, betong: 3, golv: 4, puts: 4, plat: 1.25, lack: 2.2, stal: 1.5, lada: 1.1, tegel: 2.4, sandputs: 4, sandsten: 2.4, sand: 5, gata: 2.6, kakel: .9, tyg: 1, palmstam: .55 }, PI = Math.PI, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// ---------- former: en kontur dras ut på djupet, med fasade kanter
function form(m, pts, djup, o = {}) {
  const b = Math.min(o.fas ?? .02, djup * .3), s = new T.Shape(pts.map(p => new T.Vector2(...p))); for (const h of o.hal || []) s.holes.push(new T.Path(h.map(p => new T.Vector2(...p))));
  const g = new T.ExtrudeGeometry(s, b > .002 ? { depth: djup - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2 } : { depth: djup, bevelEnabled: false }); g.translate(0, 0, -djup / 2 + (b > .002 ? b : 0)); if (o.fram) g.translate(0, 0, o.fram);
  if (o.ligg) g.rotateX(-PI / 2); if (o.sida) g.rotateY(PI / 2); if (o.flytt) g.translate(...o.flytt); return ytor(g, m, o.ton, o.uv);
}
function ytor(g, m, ton = [1, 1, 1], uvm) { // bilden läggs i verkliga mått efter vart ytan vetter
  const P = g.attributes.position, N = g.attributes.normal, U = new Float32Array(P.count * 2), C = new Float32Array(P.count * 3), s = SC[m] || 1; for (let i = 0; i < P.count; i += 3) { const x = Math.abs(N.getX(i)), y = Math.abs(N.getY(i)), z = Math.abs(N.getZ(i)), a = y > x && y > z ? 1 : x > z ? 0 : 2; for (let j = i; j < i + 3; j++) { let u = a === 0 ? P.getZ(j) : P.getX(j), v = a === 1 ? -P.getZ(j) : P.getY(j); if (uvm === 'v') [u, v] = [v, u]; U[j * 2] = u / s; U[j * 2 + 1] = -v / s; C.set(ton, j * 3); } }
  g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.clearGroups(); g.userData = { m }; return g;
}
const rekt = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], boll = (m, x0, y0, z0, x1, y1, z1, o = {}) => form(m, rekt(x0, y0, x1, y1), z1 - z0, { fram: (z0 + z1) / 2, ...o });
function bage(w, hs, n = 16) { const r = w / 2, R = r * 1.35, c = R - r, o = []; for (let i = 0; i <= n; i++) { const x = -r + w * i / n; o.push([x, hs + Math.sqrt(Math.max(0, R * R - (Math.abs(x) + c) ** 2))]); } return o; }
const SKRUD = { sandputs: 'sandsten', puts: 'betong', tegel: 'betong', plat: 'betong' };
export function delGeo(p) { // -> [geometri med userData.m]
  const { l, h, d, m } = p, a = l / 2, c = d / 2, o = [], ton = p.c != null ? FARG[p.c][1].map(v => Math.min(1.6, v * 1.35 + .08)) : [1, 1, 1], T0 = { ton }, sk = p.k !== 0 && SKRUD[m];
  if (p.t === 'vagg' || p.t === 'valv' || p.t === 'oppning' || p.t === 'glugg') {
    const H = p.t === 'vagg' ? null : hal(p), w = H ? H.w / 2 : 0;
    if (p.t === 'vagg') o.push(form(m, rekt(-a, 0, a, h), d, T0));
    if (p.t === 'glugg') { o.push(form(m, rekt(-a, 0, a, h), d, { ...T0, hal: [rekt(-w, H.y0, w, H.y1).reverse()] })); o.push(boll('betong', -w - .1, H.y0 - .07, -c - .07, w + .1, H.y0 + .015, c + .07)); }
    if (p.t === 'oppning') { o.push(form(m, [[-a, 0], [-w, 0], [-w, H.y1], [w, H.y1], [w, 0], [a, 0], [a, h], [-a, h]], d, T0)); const K = m === 'sandputs' || m === 'sandsten' ? 'lada' : 'stal'; for (const s of [-1, 1]) o.push(boll(K, s * w - .07, 0, -c - .035, s * w + .07, H.y1 + .07, c + .035, { fas: .008, uv: 'v' })); o.push(boll(K, -w - .07, H.y1 - .05, -c - .036, w + .07, H.y1 + .09, c + .036, { fas: .008 })); }
    if (p.t === 'valv') { const B = bage(H.w, H.hs); o.push(form(m, [[-a, 0], [-w, 0], ...B, [w, 0], [a, 0], [a, h], [-a, h]], d, T0)); const K = sk || (m === 'betong' ? 'sandsten' : 'betong'), I = bage(H.w - .03, H.hs), U = bage(H.w + .44, H.hs); o.push(form(K, [[-w + .015, 0], ...I, [w - .015, 0], [w + .22, 0], ...U.reverse(), [-w - .22, 0]], d + .12, { fas: .015, ton: [1.06, 1.04, 1] })); }
    if (sk) { o.push(boll(sk, -a - .05, h, -c - .08, a + .05, h + .14, c + .08)); const sh = Math.min(.7, h * .2), q = w ? w + (p.t === 'valv' ? .22 : .07) : 0; if (!w || H.y0) o.push(boll(sk, -a - .02, 0, -c - .05, a + .02, sh, c + .05)); else for (const s of [-1, 1]) if (a - q > .1) o.push(boll(sk, s < 0 ? -a - .02 : q, 0, -c - .05, s < 0 ? -q : a + .02, sh, c + .05)); }
  } else if (p.t === 'hus') {
    o.push(boll(m, -a, 0, -c, a, h, c, { ...T0, fas: .03 })); if (sk) { o.push(boll(sk, -a - .06, 0, -c - .06, a + .06, Math.min(.85, h * .2), c + .06, { fas: .03 }), boll(sk, -a - .1, h - .55, -c - .1, a + .1, h - .4, c + .1), boll(sk, -a - .07, h, -c - .07, a + .07, h + .14, c + .07)); }
  } else if (p.t === 'trappa') { const n = steg(p); for (let i = 0; i < n; i++) o.push(boll(m, -a, 0, -c + d * i / n, a, h * (n - i) / n, -c + d * (i + 1) / n + .02, { ...T0, fas: .015 })); }
  else if (p.t === 'ramp') o.push(form(m, [[-c, 0], [c, 0], [c, .02], [-c, h]], l, { ...T0, fas: .01, sida: 1 }).applyMatrix4(new T.Matrix4().makeScale(-1, 1, -1)));
  else o.push(boll(m, -a, 0, -c, a, h, c, { ...T0, fas: p.t === 'matta' ? 0 : .02 })); return o;
}
// ---------- ljusrutnätet: för varje kubikmeter luft, hur mycket himmel, studsat solljus och lampsken som når dit
const vol = () => { const t = new T.Data3DTexture(new Float32Array([.8, .85, .95, 1]), 1, 1, 1); return t; };
function stralar(B) { // snabba strålar: lådorna ligger i rutor om 2 m
  const X = -52, G = 2, n = 52, C = Array.from({ length: n * n }, () => []); B.forEach((b, i) => { for (let x = Math.max(0, Math.floor((b[0] - X) / G)); x <= Math.min(n - 1, Math.floor((b[3] - X) / G)); x++) for (let z = Math.max(0, Math.floor((b[2] - X) / G)); z <= Math.min(n - 1, Math.floor((b[5] - X) / G)); z++) C[z * n + x].push(i); });
  const F = new Float32Array(B.flat()); let ax = 0; const f = (ox, oy, oz, dx, dy, dz, max) => {
    let cx = Math.floor((ox - X) / G), cz = Math.floor((oz - X) / G); const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = Math.abs(dx) > 1e-9 ? 1 / dx : 1e9, iy = Math.abs(dy) > 1e-9 ? 1 / dy : 1e9, iz = Math.abs(dz) > 1e-9 ? 1 / dz : 1e9; let tx = (X + (cx + (sx > 0 ? 1 : 0)) * G - ox) * ix, tz = (X + (cz + (sz > 0 ? 1 : 0)) * G - oz) * iz; if (Math.abs(ix) === 1e9) tx = 1e9; if (Math.abs(iz) === 1e9) tz = 1e9; const ux = Math.abs(G * ix), uz = Math.abs(G * iz); let best = max;
    while (cx >= 0 && cz >= 0 && cx < n && cz < n) {
      for (const i of C[cz * n + cx]) { const k = i * 6; let a = (F[k] - ox) * ix, b = (F[k + 3] - ox) * ix, e = 0; if (a > b) { const q = a; a = b; b = q; } let c = (F[k + 1] - oy) * iy, d = (F[k + 4] - oy) * iy; if (c > d) { const q = c; c = d; d = q; } if (c > a) { a = c; e = 1; } if (d < b) b = d; c = (F[k + 2] - oz) * iz; d = (F[k + 5] - oz) * iz; if (c > d) { const q = c; c = d; d = q; } if (c > a) { a = c; e = 2; } if (d < b) b = d; if (b >= a && b > 0 && a < best) { best = Math.max(0, a); ax = e; } }
      const t = Math.min(tx, tz); if (t > best) break; if (tx < tz) { cx += sx; tx += ux; } else { cz += sz; tz += uz; } if (oy + dy * t > 14 || t > max) break;
    } return best;
  }; f.ax = () => ax; return f;
}
const RIKT = Array.from({ length: 22 }, (_, i) => { const y = 1 - (i + .5) / 22 * 1.55, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; return [r * Math.cos(a), y, r * Math.sin(a)]; });
async function rakna(b, K, U, avbruten) {
  const NX = 2 * b.w + 2, NY = 9, NZ = 2 * b.d + 2, o = [-b.w - 1, -.35, -b.d - 1], D = new Uint16Array(NX * NY * NZ * 4), B = K.boxes.filter((q, i) => !(b.oppen && i > 0 && i < 5)).map((q, i) => !b.oppen && i > 0 && i < 5 ? [q[0], q[1], q[2], q[3], b.murh, q[5]] : q), S = stralar(B), s = V(...K.sol).normalize(), sol = K.solfarg.map(v => v * K.solstyrka / PI), him = b.tema === 'oken' ? [.62, .78, 1.02] : [.62, .66, .8], horis = b.tema === 'oken' ? [1.0, .92, .8] : [.95, .74, .58], L = [], H = T.DataUtils.toHalfFloat, LUM = b.tema === 'oken' ? .85 : .78; let t0 = performance.now();
  for (const p of b.p) for (const l of KIT[p.t]?.lj || []) { const [x, z] = vrid(l[0], l[2], p.r); L.push([p.x + x, p.y + l[1], p.z + z, l[3], l[4], l[5], l[6]]); }
  for (let z = 0; z < NZ; z++) {
    if (performance.now() - t0 > 9) { await new Promise(r => setTimeout(r)); if (avbruten()) return; t0 = performance.now(); }
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      const px = o[0] + x + .5, py = o[1] + y + .5, pz = o[2] + z + .5, k = ((z * NY + y) * NX + x) * 4; if (S(px, py, pz, 0, 1, 0, .02) < .01) { D[k + 3] = 0; continue; } let r = 0, g = 0, bl = 0;
      for (const [dx, dy, dz] of RIKT) { const t = S(px, py, pz, dx, dy, dz, 45); if (t >= 44.9) { const q = Math.max(0, dy) ** .5; for (let i = 0; i < 3; i++) { const v = (horis[i] + (him[i] - horis[i]) * q) * LUM; i ? i > 1 ? bl += v : g += v : r += v; } continue; }
        const e = S.ax(), n = e === 0 ? -Math.sign(dx) * s.x : e === 1 ? -Math.sign(dy) * s.y : -Math.sign(dz) * s.z; let q = .16; if (n > 0) { const u = t - .02; if (S(px + dx * u, py + dy * u, pz + dz * u, s.x, s.y, s.z, 45) >= 44.9) q += .4 * n * 1.25; } r += q * sol[0] * .82; g += q * sol[1] * .74; bl += q * sol[2] * .64; }
      const m = RIKT.length; r /= m; g /= m; bl /= m;
      for (const l of L) { const dx = l[0] - px, dy = l[1] - py, dz = l[2] - pz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 64) continue; const d = Math.sqrt(d2) || .01, t = d < .8 ? d : S(px, py, pz, dx / d, dy / d, dz / d, d); if (t < d - .35) continue; const q = l[6] * .42 / (d2 + 1.1) * (1 - d2 / 64); r += l[3] * q; g += l[4] * q; bl += l[5] * q; }
      D[k] = H(r); D[k + 1] = H(g); D[k + 2] = H(bl); D[k + 3] = H(1);
    }
  }
  // celler inne i väggar lånar svagt ljus av grannarna, så att ytor tätt intill inte blir svarta
  for (let v = 0; v < 2; v++) { const D0 = D.slice(), F = T.DataUtils.fromHalfFloat, st = [4, -4, NX * 4, -NX * 4, NX * NY * 4, -NX * NY * 4]; for (let k = 0; k < D.length; k += 4) { if (D0[k + 3]) continue; const q = [0, 0, 0]; let w = 0; for (const s of st) { const j = k + s; if (j < 0 || j >= D.length || !D0[j + 3]) continue; const a = F(D0[j + 3]); w++; for (let i = 0; i < 3; i++) q[i] += F(D0[j + i]) / a; } if (w) { const a = v ? .01 : .08; for (let i = 0; i < 3; i++) D[k + i] = H(q[i] / w * a); D[k + 3] = H(a); } } }
  const t = new T.Data3DTexture(D, NX, NY, NZ); t.format = T.RGBAFormat; t.type = T.HalfFloatType; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; const g = U.lv.value; U.lv.value = t; U.l0.value.set(...o); U.ls.value.set(NX, NY, NZ); U.lx.value.set(1, 0); g?.dispose();
}
// ---------- material: samma yta och ljusmodell som på de färdiga kartorna, men ljuset läses ur rutnätet
async function material(n, U) {
  const F = FLAT[n], m = new T.MeshStandardMaterial({ vertexColors: true }); if (F) { m.color.setHex(F[0]); m.roughness = F[1]; m.metalness = F[2]; if (n === 'ljus') { m.emissive.setHex(0xfff0d6); m.emissiveIntensity = 5; } } else { [m.map, m.normalMap, m.roughnessMap] = await trip(n); m.metalnessMap = m.roughnessMap; m.metalness = m.roughness = 1; if (n === 'asfalt') m.normalScale.set(.7, .7); } if (n === 'blad' || n === 'tyg' || n === 'lack') m.side = T.DoubleSide;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wq=vec4(position,1.); vec3 wn=normal;\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq; wn=mat3(instanceMatrix)*wn;\n#endif\nvWp=(modelMatrix*wq).xyz; vWn=mat3(modelMatrix)*wn;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform highp sampler3D lv; uniform vec3 l0; uniform vec3 ls; uniform vec2 lx;').replace('#include <lights_fragment_maps>', `vec3 wN=normalize(vWn)*(gl_FrontFacing?1.:-1.); vec4 lq=texture(lv,(vWp+wN*.42-l0)/ls); vec3 lmX=mix(lq.rgb/max(lq.a,.002),vec3(.7),lx.y)*(.86+.2*wN.y); ${n === 'tyg' ? 'lmX=max(lmX,vec3(.5,.46,.38)*smoothstep(1.9,2.2,vWp.y));' : ''} irradiance+=lmX*PI;\n` + T.ShaderChunk.lights_fragment_maps.replace(/iblIrradiance \+= getIBLIrradiance\( geometryNormal \);/, '') + `\n#ifdef USE_ENVMAP\n radiance*=clamp(dot(lmX,vec3(.333))*1.9,${n === 'guld' ? '.22' : '.04'},1.)${n === 'asfalt' ? '*mix(.42,1.,material.roughness)' : ''};\n#endif`);
  }; m.customProgramCacheKey = () => 'bana' + n; return m;
}
let KG; export const kit = () => KG ||= gltf.loadAsync(A + 'kit.glb').then(g => { const o = {}; g.scene.updateMatrixWorld(true); g.scene.traverse(x => { if (!x.isMesh) return; const [id, m] = x.name.replace(/_\d+$/, '').split('__'), G = x.geometry, n = new T.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const a = G.attributes[k]; if (!a) continue; const f = new Float32Array(a.count * s); for (let i = 0; i < a.count; i++) for (let j = 0; j < s; j++) f[i * s + j] = a.getComponent(i, j); n.setAttribute(k, new T.BufferAttribute(f, s)); } if (!n.attributes.color) n.setAttribute('color', new T.BufferAttribute(new Float32Array(n.attributes.position.count * 3).fill(1), 3)); n.setIndex(G.index); n.applyMatrix4(x.matrixWorld); (o[id] ||= []).push({ m, g: n }); }); return o; }).catch(e => { KG = null; throw e; });
const PLATT = new Set(['glas', 'ljus', 'asfalt', 'golv', 'sand', 'gata']); export const lage = p => new T.Matrix4().makeRotationY(p.r * PI / 2).setPosition(p.x, p.y, p.z);
// staden utanför muren: enkla hus så att horisonten inte är tom
function omgivning(b) { const o = []; let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, sten = b.tema === 'oken' ? ['sandputs'] : ['puts', 'tegel', 'betong']; for (const [ax, L, D] of [['x', b.w, b.d], ['z', b.d, b.w]]) for (const k of [-1, 1]) for (let u = -L - 14; u < L + 8;) { const l = 9 + r() * 7, h = 7 + r() * 6, d = 8 + r() * 5, q = k * (D + 5 + r() * 4 + d / 2), p = { t: 'hus', m: sten[r() * sten.length | 0], l: ax === 'x' ? l : d, d: ax === 'x' ? d : l, h, x: ax === 'x' ? u + l / 2 : q, y: 0, z: ax === 'x' ? q : u + l / 2, r: 0 }; o.push(p); for (let v = 1.7; v < l - 1; v += 3.1) if (h > b.murh + 2.6) o.push({ t: b.tema === 'oken' ? 'fonu' : 'fonster', x: ax === 'x' ? u + v : q - k * d / 2, z: ax === 'x' ? q - k * d / 2 : u + v, y: b.murh + .6, r: ax === 'x' ? (k > 0 ? 2 : 0) : (k > 0 ? 3 : 1) }); u += l + 1 + r() * 5; } return o; }
const GC = new Map(); export function geoAv(p) { const k = [p.t, p.l, p.h, p.d, p.m, p.c, p.k].join(); let g = GC.get(k); if (!g) { g = delGeo(p); GC.set(k, g); if (GC.size > 900) GC.delete(GC.keys().next().value); } return g; }
export class Bana3d {
  constructor(id, K) { this.id = id; this.K = K; this.U = { lv: { value: vol() }, l0: { value: V() }, ls: { value: V(1, 1, 1) }, lx: { value: new T.Vector2(1, 1) } }; this.U.lv.value.format = T.RGBAFormat; this.U.lv.value.type = T.FloatType; this.U.lv.value.needsUpdate = true; this.M = {}; this.g = new T.Group(); this.nr = 0; }
  mat(n) { return this.M[n] ||= material(n, this.U); }
  async rita(ljus = true) { // bygger om hela banan i 3D
    const nr = ++this.nr, b = this.K.bana, kg = await kit(), per = {}, inst = {}, W = b.w, D = b.d, H = b.murh, M4 = new T.Matrix4(), sk = SKRUD[b.mur] || 'betong';
    const lagg = (g, m) => { const n = g.userData.m; (per[n] ||= []).push(m ? g.clone().applyMatrix4(m) : g); };
    lagg(boll(b.mark, -W - 1, -.2, -D - 1, W + 1, 0, D + 1, { fas: 0 })); if (!this.utanStad) lagg(boll(b.oppen ? b.mark : b.tema === 'oken' ? 'sand' : 'asfalt', -160, -.4, -160, 160, b.oppen ? -.004 : -.12, 160, { fas: 0 })); if (!b.oppen) for (const [x0, z0, x1, z1] of [[-W - 1, -D - 1, -W, D + 1], [W, -D - 1, W + 1, D + 1], [-W, -D - 1, W, -D], [-W, D, W, D + 1]]) { lagg(boll(b.mur, x0, 0, z0, x1, H, z1)); lagg(boll(sk, x0 - .05, 0, z0 - .05, x1 + .05, .7, z1 + .05)); lagg(boll(sk, x0 - .07, H, z0 - .07, x1 + .07, H + .15, z1 + .07)); }
    const alla = [...b.p, ...(this.utanStad || b.oppen ? [] : omgivning(b))]; for (const p of alla) { if (KIT[p.t]) (inst[p.t] ||= []).push(p); else for (const g of geoAv(p)) lagg(g, lage(p)); }
    const names = new Set([...Object.keys(per), ...Object.keys(inst).flatMap(t => (kg[t] || []).map(q => q.m))]), MM = {}; await Promise.all([...names].map(async n => { MM[n] = await this.mat(n); })); if (nr !== this.nr) return false;
    const ny = []; for (const n in per) { const m = new T.Mesh(mergeGeometries(per[n].map(g => { if (!g.index) return g; return g.toNonIndexed(); })), MM[n]); m.castShadow = true; m.receiveShadow = true; m.userData.egen = true; ny.push(m); }
    for (const t in inst) for (const q of kg[t] || []) { const l = inst[t], m = new T.InstancedMesh(q.g, MM[q.m], l.length), farg = KIT[t].farg === q.m; l.forEach((p, i) => { m.setMatrixAt(i, M4.copy(lage(p))); if (farg) m.setColorAt(i, new T.Color(...(FARG[p.c]?.[1] || STD[t] || [1, 1, 1]))); }); m.castShadow = !PLATT.has(q.m); m.receiveShadow = true; m.computeBoundingSphere(); ny.push(m); }
    for (const m of this.g.children.splice(0)) { m.parent = null; if (m.userData.egen) m.geometry.dispose(); m.dispose?.(); } for (const m of ny) { m.updateMatrix(); m.matrixAutoUpdate = false; this.g.add(m); }
    if (ljus) return this.ljus(); return true;
  }
  ljus() { const n = this.ln = (this.ln || 0) + 1; return rakna(this.K.bana, this.K, this.U, () => n !== this.ln || this.dod).then(() => true); }
  dispose() { this.dod = true; this.nr++; for (const m of this.g.children) { if (m.userData.egen) m.geometry.dispose(); m.dispose?.(); } this.g.clear(); this.U.lv.value.dispose(); for (const n in this.M) this.M[n].then(m => m.dispose()); }
}
export const STD = { container: FARG[0][1], tunna: FARG[1][1], sop: FARG[2][1], kruka: [.55, .27, .15], fon: [.16, .36, .42], port2: [.2, .4, .42], dorr: [.28, .33, .38], rullport: [.62, .62, .6] };
const SKY = {}; const himmel = (u, ren) => SKY[u] ||= new RGBELoader().loadAsync(A + u).then(sky => { sky.mapping = T.EquirectangularReflectionMapping; const pm = new T.PMREMGenerator(ren), env = pm.fromEquirectangular(sky).texture; pm.dispose(); return { sky, env }; });
export function solljus(K) { const sun = new T.DirectionalLight(new T.Color(...K.solfarg), K.solstyrka), dir = V(...K.sol).normalize(); sun.position.copy(dir).multiplyScalar(70); sun.castShadow = true; const c = sun.shadow.camera; c.left = -K.skugga[0]; c.right = K.skugga[0]; c.top = K.skugga[1]; c.bottom = -K.skugga[1]; c.near = 5; c.far = 130; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; return { sun, dir }; }
export async function loadBana(id, ren, tick = p => p, utanLjus) {
  const K = KARTOR[id], B = new Bana3d(id, K), [h] = await Promise.all([himmel(K.himmel, ren), tick(B.rita(!utanLjus))]), { sun, dir } = solljus(K), grupp = new T.Group(); grupp.add(B.g, sun, sun.target); return { id, K, env: h.env, sky: h.sky, sun, dir, grupp, B, dispose() { B.dispose(); sun.shadow.map?.dispose(); sun.dispose(); } };
}
export const delForm = p => geoAv(p);
