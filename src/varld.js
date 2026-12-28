// Banan: förberäknat ljus + riktig sol med skuggor
import * as T from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'; import { RGBELoader } from 'three/addons/loaders/RGBELoader.js'; import { ray, karta } from '../server/fysik.js'; import { KARTOR } from '../server/kartor.js';
export const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), A = 'assets/', SUN = new T.Vector3(-.62, .62, .5).normalize();
const tl = new T.TextureLoader(), LMAX = 3;
export const tex = (u, srgb, rep = true) => tl.loadAsync(A + u).then(t => { if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.flipY = false; t.anisotropy = 8; return t; });
export const FLAT = { guld: [0xffd98a, .24, 1], ljus: [0xfff4e0, .5, 0], svart: [0x2f3133, .5, 0], kartong: [0xaf9374, .85, 0], glas: [0x3f4b55, .06, .25], vit: [0xe0e0de, .5, 0], blad: [0xffffff, .62, 0], frukt: [0xffffff, .55, 0], lera: [0xffffff, .85, 0] }, TC = {};
export const trip = n => TC[n] ||= Promise.all([tex(n + '_C.webp', true), tex(n + '_N.webp'), tex(n + '_MR.webp')]);
// en karta: laddas en gång, visas med main.js visaKarta
export async function loadWorld(id, ren, tick = p => p) {
  if (KARTOR[id].egen) return (await import('./bana3d.js')).loadBana(id, ren, tick); const K = KARTOR[id], ns = K.tex.split(' '), L0 = K.ljus0.split(' '); const [g, sky, l0, l1, ...tx] = await Promise.all([tick(gltf.loadAsync(A + K.fil + '.glb')), new RGBELoader().loadAsync(A + K.himmel), tex(K.fil + '_ljus0.webp', true, false), tex(K.fil + '_ljus1.webp', true, false), ...ns.map(trip)]);
  const TX = {}; ns.forEach((n, i) => TX[n] = tx[i]);
  sky.mapping = T.EquirectangularReflectionMapping; const pm = new T.PMREMGenerator(ren), env = pm.fromEquirectangular(sky).texture; pm.dispose();
  for (const l of [l0, l1]) { l.channel = 1; l.generateMipmaps = false; l.minFilter = T.LinearFilter; }
  g.scene.traverse(o => {
    if (!o.isMesh) return; const nm = o.name.replace(/_\d+$/, ''), v = nm[0] === 'V', n = nm.slice(2).replace(/_f$/, ''), F = FLAT[n], m = new T.MeshStandardMaterial({ vertexColors: !!o.geometry.attributes.color });
    if (F) { m.color.setHex(F[0]); m.roughness = F[1]; m.metalness = F[2]; if (n === 'ljus') { m.emissive.setHex(0xfff0d6); m.emissiveIntensity = 5; } } else { [m.map, m.normalMap, m.roughnessMap] = TX[n]; m.metalnessMap = m.roughnessMap; m.metalness = 1; m.roughness = 1; if (n === 'asfalt') m.normalScale.set(.7, .7); }
    if (n === 'blad' || n === 'tyg') m.side = T.DoubleSide;
    if (!v) { m.lightMap = L0.includes(n) ? l0 : l1; m.lightMapIntensity = LMAX * Math.PI; }
    m.onBeforeCompile = s => {
      if (v) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _ljus; varying vec3 vLj; varying float vHy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLj=' + (K.lj ? '_ljus*_ljus*6.' : '_ljus') + '; vHy=(modelMatrix*vec4(position,1.)).y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLj; varying float vHy;'); }
      let c = T.ShaderChunk.lights_fragment_maps; c = c.replace(/iblIrradiance \+= getIBLIrradiance\( geometryNormal \);/, '');
      c = (v ? (n === 'tyg' ? 'vec3 lmX=max(vLj,vec3(.62,.56,.46)*smoothstep(1.9,2.2,vHy));' : 'vec3 lmX=vLj;') + 'irradiance+=lmX*PI;' : 'vec3 lmX=texture2D(lightMap,vLightMapUv).rgb*' + LMAX.toFixed(1) + ';') + '\n' + c + '\n#ifdef USE_ENVMAP\n radiance*=clamp(dot(lmX,vec3(.333))*1.9,' + (n === 'guld' ? (K.lj ? '.22' : '.6') : '.04') + ',1.)' + (n === 'asfalt' ? '*mix(.42,1.,material.roughness)' : '') + ';\n#endif';
      s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', c);
    };
    m.customProgramCacheKey = () => id + (v ? 'V' : 'L') + n; o.material = m; o.castShadow = n !== 'glas' && n !== 'ljus' && n !== 'asfalt' && n !== 'golv' && n !== 'sand' && n !== 'gata'; o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix();
  });
  const sun = new T.DirectionalLight(new T.Color(...K.solfarg), K.solstyrka), dir = new T.Vector3(...K.sol).normalize(); sun.position.copy(dir).multiplyScalar(70); sun.castShadow = true; const c = sun.shadow.camera; c.left = -K.skugga[0]; c.right = K.skugga[0]; c.top = K.skugga[1]; c.bottom = -K.skugga[1]; c.near = 5; c.far = 130; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  const grupp = new T.Group(); grupp.add(g.scene, sun, sun.target); return { id, K, env, sky, sun, dir, grupp };
}
// hur mycket himmel och sol det är på en plats (för gubbar och vapen)
export function lightAt(p, y = 1.2) {
  const K = KARTOR[karta], Y = p.y + y, roof = ray(p.x, Y, p.z, 0, 1, 0, 30) < 12, t = (5 - Y) / SUN.y, x = p.x + SUN.x * t, z = p.z + SUN.z * t, tyg = t > 0 && K.tyg.some(b => x > b[0] && x < b[2] && z > b[1] && z < b[3]);
  return { amb: roof ? K.inne(p) : K.ute, sun: !tyg && ray(p.x, Y, p.z, SUN.x, SUN.y, SUN.z, 60) >= 59 ? 1 : 0 };
}
