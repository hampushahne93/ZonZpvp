// Lättare att rita: skuggan från det som står still räknas en gång, banan delas i rutor som kan hoppas över, och det som är långt bort får färre trianglar
import * as T from 'three'; import { MeshoptSimplifier as MS } from 'meshoptimizer';
const LG = new Map(); // geometri -> förenklad geometri med samma hörn
function forenkla(g, idx, P, kvar, fel, las) { const [i] = MS.simplify(idx, P, 3, Math.max(3, Math.floor(idx.length * kvar / 3) * 3), fel, las ? ['LockBorder', 'ErrorAbsolute'] : ['ErrorAbsolute']); return i; }
const punkter = (g, m, o) => { const a = g.attributes.position, P = new Float32Array(a.count * 3), v = new T.Vector3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (m) v.applyMatrix4(m); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; } return P; };
const medIndex = (g, i, max) => { const n = new T.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(new T.BufferAttribute(max > 65535 ? Uint32Array.from(i) : Uint16Array.from(i), 1)); return n; };
export const lattGeo = async (g, kvar = .3, fel = .02) => { await MS.ready; if (!g.index || tri(g) < 300) return g; const n = medIndex(g, forenkla(g, Uint32Array.from(g.index.array), punkter(g), kvar, fel), g.attributes.position.count); return tri(n) < tri(g) * .9 ? n : g; };
const vila = () => new Promise(r => setTimeout(r)); const tri = g => g.index.count / 3;
// gubbar och deras vapen: en lätt variant av varje, delas av alla
export async function lattModell(rot, kvar = .3, fel = .006) { await MS.ready; const L = []; rot.traverse(o => { if (o.isMesh && o.geometry.index) L.push(o); }); for (const o of L) { const g = o.geometry; if (LG.has(g) || tri(g) < 400) continue; const P = punkter(g), b = new T.Box3().setFromArray(P), s = b.getSize(new T.Vector3()).length(); const n = medIndex(g, forenkla(g, Uint32Array.from(g.index.array), P, kvar, fel * s), g.attributes.position.count); n.boundingBox = g.boundingBox; n.boundingSphere = g.boundingSphere; LG.set(g, n); await vila(); } }
export function valjDetalj(rot, latt) { if (!rot || rot.userData.latt === latt) return; rot.userData.latt = latt; rot.traverse(o => { if (!o.isMesh) return; const f = o.userData.full ||= o.geometry; o.geometry = latt ? LG.get(f) || f : f; if (latt && !LG.has(f) && f.index && tri(f) >= 400) rot.userData.latt = null; }); }
// ---------- banan: varje stort nät delas i rutor om 16 m
const RUTA = 16, MINST = 1800;
export async function delaBana(w, slut) {
  await MS.ready; const L = []; w.grupp.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.geometry.index && tri(o.geometry) > 1500) L.push(o); }); w.rutor = []; w.lat = []; let t0 = performance.now(); const paus = async () => { if (performance.now() - t0 > 7) { await vila(); t0 = performance.now(); } return slut(); };
  for (const o of L) {
    const g = o.geometry, I = g.index.array, P = punkter(g, o.matrixWorld), R = new Map(); for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, k = Math.floor((P[a] + P[b] + P[c]) / 3 / RUTA) * 1000 + Math.floor((P[a + 2] + P[b + 2] + P[c + 2]) / 3 / RUTA); let r = R.get(k); if (!r) R.set(k, r = []); r.push(I[i], I[i + 1], I[i + 2]); } if (await paus()) return;
    let rest = []; const ny = []; for (const r of [...R.values()]) { if (r.length / 3 < MINST && R.size > 1) { rest = rest.concat(r); continue; } ny.push(r); } if (rest.length) ny.push(rest); const M = [];
    for (const r of ny) {
      const idx = Uint32Array.from(r), full = medIndex(g, idx, P.length / 3), box = new T.Box3(), v = new T.Vector3(); for (const i of r) box.expandByPoint(v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); const inv = o.matrixWorld.clone().invert(); full.boundingBox = box.clone().applyMatrix4(inv); full.boundingSphere = full.boundingBox.getBoundingSphere(new T.Sphere());
      // bara det som behövs för hörnen i rutan skickas till förenklaren
      const map = new Map(), li = new Uint32Array(r.length), lp = []; for (let i = 0; i < r.length; i++) { let q = map.get(r[i]); if (q === undefined) { q = map.size; map.set(r[i], q); lp.push(P[r[i] * 3], P[r[i] * 3 + 1], P[r[i] * 3 + 2]); } li[i] = q; } const bak = [...map.keys()], LP = Float32Array.from(lp), niva = [full]; for (const [k, f] of [[.45, .012], [.2, .035]]) { const s = forenkla(null, li, LP, k, f, true); if (s.length < li.length * .85) { const n = medIndex(g, s.map(i => bak[i]), P.length / 3); n.boundingBox = full.boundingBox; n.boundingSphere = full.boundingSphere; niva.push(n); } else niva.push(niva[niva.length - 1]); }
      const m = new T.Mesh(full, o.material); m.name = o.name; m.matrixAutoUpdate = false; m.matrix.copy(o.matrix); m.receiveShadow = o.receiveShadow; m.userData.kast = o.userData.kast ?? o.castShadow; m.castShadow = false; M.push([m, box, niva]); if (await paus()) return;
    }
    for (const [m, box, niva] of M) { o.parent.add(m); m.updateMatrixWorld(true); w.rutor.push({ m, box, niva, n: 0 }); } o.visible = false; o.userData.delad = true; w.lat.push(o);
  }
}
const C = new T.Vector3(); export function valjRutor(w, cam) { w.B?.valj(cam); if (!w.rutor) return; const z = Math.tan(cam.fov * Math.PI / 360) / Math.tan(37 * Math.PI / 180); C.copy(cam.position); for (const r of w.rutor) { const d = r.box.distanceToPoint(C) * z, n = d < (r.n > 0 ? 8 : 9.5) ? 0 : d < (r.n > 1 ? 21 : 23) ? 1 : 2; if (n !== r.n) { r.n = n; r.m.geometry = r.niva[n]; } } }
// ---------- skuggan: huset och marken räknas en gång och kopieras sedan in före gubbarna, varje bild
export class StillSkugga {
  constructor(ren, scene) { this.ren = ren; this.s = scene; this.w = null; this.rt = null; this.liten = new T.WebGLRenderTarget(1, 1); this.c = new T.OrthographicCamera(-.01, .01, .01, -.01, .1, .2); this.c.position.set(0, 900, 0); this.c.updateMatrixWorld(true); const rensa = ren.clear.bind(ren); ren.clear = (...a) => { const w = this.w; if (w && this.klar && ren.getRenderTarget() === w.sun.shadow.map && w.sun.shadow.map) this.kopiera(this.rt, w.sun.shadow.map); else rensa(...a); }; }
  kopiera(fr, till) { const { ren } = this, g = ren.getContext(), p = ren.properties, s = fr.width; ren.setRenderTarget(till); g.bindFramebuffer(g.READ_FRAMEBUFFER, p.get(fr).__webglFramebuffer); g.disable(g.SCISSOR_TEST); g.colorMask(true, true, true, true); g.depthMask(true); g.blitFramebuffer(0, 0, s, s, 0, 0, s, s, g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT, g.NEAREST); g.bindFramebuffer(g.READ_FRAMEBUFFER, p.get(till).__webglFramebuffer); ren.state.buffers.color.setMask(true); ren.state.buffers.depth.setMask(true); }
  slapp() { this.w = null; this.klar = false; }
  // körs före varje bild i spelet
  se(w) {
    const sh = w.sun.shadow; if (this.w === w && this.klar && this.rt.width === sh.mapSize.x && sh.map) return; const { ren, s } = this, n = Math.min(sh.mapSize.x, ren.capabilities.maxTextureSize); this.klar = false; this.w = w; w.B?.alla(); const M = []; w.grupp.traverse(o => { if (o.isMesh && !(w.rutor || []).some(r => r.m === o)) M.push(o); });
    const dolda = []; for (const o of s.children) if (o.visible && o !== w.grupp) { o.visible = false; dolda.push(o); } for (const o of M) { o.userData.kast ??= o.castShadow; o.castShadow = o.userData.kast; if (o.userData.delad) o.visible = true; } for (const r of w.rutor || []) r.m.visible = false;
    const bg = s.background, a = ren.shadowMap.autoUpdate; s.background = null; ren.shadowMap.autoUpdate = true; ren.setRenderTarget(this.liten); ren.render(s, this.c); s.background = bg; ren.shadowMap.autoUpdate = a;
    if (!this.rt || this.rt.width !== n) { this.rt?.dispose(); this.rt = new T.WebGLRenderTarget(n, n, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }); } ren.initRenderTarget(this.rt); this.kopiera(sh.map, this.rt); ren.setRenderTarget(null);
    for (const o of dolda) o.visible = true; for (const o of M) { o.castShadow = false; if (o.userData.delad) o.visible = false; } for (const r of w.rutor || []) r.m.visible = true; this.klar = true;
  }
}
