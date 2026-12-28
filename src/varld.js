// Banan: förberäknat ljus + riktig sol med skuggor
import * as T from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'; import { RGBELoader } from 'three/addons/loaders/RGBELoader.js'; import { ray } from '../server/fysik.js';
export const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), A = 'assets/', SUN = new T.Vector3(-.62, .62, .5).normalize();
const tl = new T.TextureLoader(), LMAX = 3;
export const tex = (u, srgb, rep = true) => tl.loadAsync(A + u).then(t => { if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.flipY = false; t.anisotropy = 8; return t; });
const FLAT = { guld: [0xffd98a, .24, 1], ljus: [0xfff4e0, .5, 0], svart: [0x2f3133, .5, 0], kartong: [0xaf9374, .85, 0], glas: [0x3f4b55, .06, .25], vit: [0xe0e0de, .5, 0] };
export async function loadWorld(scene, ren) {
  const [g, sky, l0, l1, ...tx] = await Promise.all([gltf.loadAsync(A + 'karta.glb'), new RGBELoader().loadAsync(A + 'himmel.hdr'), tex('ljus0.webp', true, false), tex('ljus1.webp', true, false), ...['asfalt', 'betong', 'golv', 'puts', 'plat', 'lack', 'stal', 'lada', 'tegel'].flatMap(n => [tex(n + '_C.webp', true), tex(n + '_N.webp'), tex(n + '_MR.webp')])]);
  const TX = {}; ['asfalt', 'betong', 'golv', 'puts', 'plat', 'lack', 'stal', 'lada', 'tegel'].forEach((n, i) => TX[n] = tx.slice(i * 3, i * 3 + 3));
  sky.mapping = T.EquirectangularReflectionMapping; const pm = new T.PMREMGenerator(ren), env = pm.fromEquirectangular(sky).texture; scene.background = sky; scene.environment = env;
  for (const l of [l0, l1]) { l.channel = 1; l.generateMipmaps = false; l.minFilter = T.LinearFilter; }
  g.scene.traverse(o => {
    if (!o.isMesh) return; const nm = o.name.replace(/_\d+$/, ''), v = nm[0] === 'V', n = nm.slice(2).replace(/_f$/, ''), F = FLAT[n], m = new T.MeshStandardMaterial({ vertexColors: !!o.geometry.attributes.color });
    if (F) { m.color.setHex(F[0]); m.roughness = F[1]; m.metalness = F[2]; if (n === 'ljus') { m.emissive.setHex(0xfff0d6); m.emissiveIntensity = 5; } } else { [m.map, m.normalMap, m.roughnessMap] = TX[n]; m.metalnessMap = m.roughnessMap; m.metalness = 1; m.roughness = 1; if (n === 'asfalt') m.normalScale.set(.7, .7); }
    if (!v) { m.lightMap = 'asfalt golv puts tegel betong'.split(' ').includes(n) ? l0 : l1; m.lightMapIntensity = LMAX * Math.PI; }
    m.onBeforeCompile = s => {
      if (v) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _ljus; varying vec3 vLj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLj=_ljus;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLj;'); }
      let c = T.ShaderChunk.lights_fragment_maps; c = c.replace(/iblIrradiance \+= getIBLIrradiance\( geometryNormal \);/, '');
      c = (v ? 'irradiance+=vLj*PI; vec3 lmX=vLj;' : 'vec3 lmX=texture2D(lightMap,vLightMapUv).rgb*' + LMAX.toFixed(1) + ';') + '\n' + c + '\n#ifdef USE_ENVMAP\n radiance*=clamp(dot(lmX,vec3(.333))*1.9,' + (n === 'guld' ? '.6' : '.04') + ',1.)' + (n === 'asfalt' ? '*mix(.42,1.,material.roughness)' : '') + ';\n#endif';
      s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', c);
    };
    m.customProgramCacheKey = () => (v ? 'V' : 'L') + n; o.material = m; o.castShadow = n !== 'glas' && n !== 'ljus' && n !== 'asfalt' && n !== 'golv'; o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix();
  });
  scene.add(g.scene);
  const sun = new T.DirectionalLight(new T.Color(1, .87, .7), 4.2); sun.position.copy(SUN).multiplyScalar(60); sun.castShadow = true; const c = sun.shadow.camera; c.left = -31; c.right = 31; c.top = 24; c.bottom = -24; c.near = 5; c.far = 120; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; scene.add(sun, sun.target);
  return { env, sun, map: g.scene };
}
// hur mycket himmel och sol det är på en plats (för gubbar och vapen)
export function lightAt(p, y = 1.2) { const up = ray(p.x, p.y + y, p.z, 0, 1, 0, 30), roof = up < 12; let a = roof ? (p.z < -6 ? .34 : .5) : .85; if (roof && p.z < -6 && (Math.abs(p.x) > 12 || p.z > -7.4)) a = .45; return { amb: a, sun: ray(p.x, p.y + y, p.z, SUN.x, SUN.y, SUN.z, 60) >= 59 ? 1 : 0 }; }
