// Kartorna: lådor för kollision, startplatser, köpzon, var bottarna patrullerar och hur solen står
import { BOXES as GARD } from './karta.js'; import { BOXES as OKEN, TYG } from './karta-oken.js';
export const KARTOR = {
  oken: {
    namn: 'Ökenstaden', boxes: OKEN, tyg: TYG, kop: 23, nav: [-32, -24, 128, 84, -28.5, 0], tak: 1.75,
    start: [[[-29.2, -5], [-29.6, -1.8], [-29.2, 1.2], [-30.4, -3.4], [-30.4, 4]], [[29.2, 4.6], [29.6, 1.4], [29.2, -1.6], [30.4, 3], [30.4, -4]]],
    mal: [[-8, -18], [0, -18.6], [8, -18], [-10, -8], [0, -9], [9.8, -8], [-3, -1.4], [4, -1.6], [-11.6, 1.4], [12, .8], [-5, 8], [2, 8.6], [-18, 14], [-9, 12.4], [0, 12.4], [0, 16], [8, 15.4], [18, 13.4], [-19, -2], [19, 2], [-18, -16], [18, -14]],
    sol: [-.42, .8, .43], solstyrka: 4.6, solfarg: [1, .9, .74], skugga: [40, 34], expo: 1.24, lj: true, himmel: 'himmel2.hdr', fil: 'oken', ljus0: 'sandputs sandsten sand gata', tex: 'sandputs sandsten sand gata kakel lada tyg palmstam stal lack',
    inne: () => .5, ute: .95, kam: t => [[-11.5 + Math.sin(t) * 2.5, 2.3, 3.6 + Math.cos(t)], [3 + Math.sin(t * .7) * 3, 2.7, -9]]
  },
  gard: {
    namn: 'Lastgården', boxes: GARD, tyg: [], kop: 17, nav: [-26, -18, 104, 72, -23, 0], tak: 1.15,
    start: [[[-24, -2.5], [-24, 1], [-24.2, 4.4], [-22.4, -.8], [-22.4, 5.6]], [[24, -3], [24, .6], [24.2, 4.4], [22.6, 2.4], [22.4, 7.4]]],
    mal: [[-9, -12], [0, -14], [9, -12], [0, -7.5], [-11, 3], [-3.5, 5], [2.5, 1.5], [10.5, 5], [-8.5, 9.5], [8, 9.5], [-5, 12.6], [4.5, 13], [0, 16], [-16, -10], [16, -10], [12, -3.5], [-12.4, -3], [4, -4.6], [0, 9]],
    sol: [-.62, .62, .5], solstyrka: 4.2, solfarg: [1, .87, .7], skugga: [31, 24], expo: 1.5, himmel: 'himmel.hdr', fil: 'gard', ljus0: 'asfalt golv puts tegel betong', tex: 'asfalt betong golv puts plat lack stal lada tegel',
    inne: p => p.z < -6 ? (Math.abs(p.x) > 12 || p.z > -7.4 ? .45 : .34) : .5, ute: .85, kam: t => [[-13 + Math.sin(t) * 3, 2.1, 8.6 + Math.cos(t) * 1.2], [3 + Math.sin(t * .7) * 3, 1.9, 1]]
  }
};
export const FORSTA = 'oken', giltig = id => Object.hasOwn(KARTOR, id) ? id : FORSTA;
