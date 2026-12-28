// Exemplet man börjar från: ett litet torg med två sidogator
const p = [], a = (t, x, z, r = 0, o = {}) => p.push({ t, x, z, r, y: 0, ...o });
// kvarteren mellan mitten och sidogatorna
a('hus', -10, -9.5, 0, { l: 7, d: 5, h: 5.5 }); a('hus', 10, 9.5, 0, { l: 7, d: 5, h: 5.5 }); a('hus', -10, 9, 0, { l: 6, d: 4, h: 4.6, m: 'puts', c: 10 }); a('hus', 10, -9, 0, { l: 6, d: 4, h: 4.6, m: 'puts', c: 10 });
a('valv', -4.2, -9.5, 0, { l: 4.6, h: 4.4 }); a('valv', 4.2, 9.5, 0, { l: 4.6, h: 4.4 }); a('vagg', 4.5, -9, 0, { l: 5, h: 3.2 }); a('vagg', -4.5, 9, 0, { l: 5, h: 3.2 });
a('glugg', -13.5, 0, 1, { l: 5, h: 3.4 }); a('glugg', 13.5, 0, 1, { l: 5, h: 3.4 });
// upphöjning med trappor
a('block', 0, -15.4, 0, { l: 9, d: 5, h: 1.32, m: 'sandsten' }); a('trappa', -5.6, -15.4, 1, { l: 3, d: 2.2, h: 1.32 }); a('trappa', 5.6, -15.4, 3, { l: 3, d: 2.2, h: 1.32 });
for (const x of [-3.6, 0, 3.6]) a('kolonn', x, -13.3, 0, { y: 1.32 }); a('golv', 0, -15, 0, { l: 9.4, d: 4.8, h: .2, y: 4.37 }); a('taklykta', 0, -15.4, 0, { y: 4.37 });
// torget
a('matta', 0, 0, 0, { l: 26, d: 16, m: 'gata' }); a('fontan', 0, 0); a('stand1', -6, 3.4); a('stand2', 6.2, -3.6, 2); a('stand3', 5.4, 4.2, 1); a('karra', -6.6, -4.2);
a('palm', -9.8, 5.2); a('plant', 9.8, 4.6); a('plant', -9.6, -4.8, 1); a('palmh', 10.4, -5.2); a('ladhog', 2.6, -5.8, 1); a('lada', -2.8, 5.6); a('ladal', -1.6, 5.8); a('kruka', -8.2, 3, 0, { c: 7 }); a('kruka', 8.1, -5.4); a('sack', -4.2, 2.6); a('sack', 7.8, 3.4);
// sidogatorna
a('container', -3, 14.4, 0, { c: 9 }); a('lada', 4.6, 15.8); a('lada', 5.9, 15.6); a('tunna', -8.6, 13, 0, { c: 7 }); a('tunna', 8.4, -13.2); a('barriar', 10.5, 14); a('barriar', -11.5, -14.4); a('tygr', 8, 14.4, 0, { y: 4.4 }); a('tyga', -10, 14.4, 0, { y: 4.7 }); a('tygb', 3, 14.4, 0, { y: 4.9 });
// startplatserna
a('barriar', -19, -3.6, 1); a('barriar', 19, 3.6, 1); a('container', -17.6, 5.6, 1, { c: 1 }); a('container', 17.6, -5.6, 1, { c: 0 }); a('lada', -20.4, -9); a('lada', 20.4, 9);
// fasader
for (const [x, z, r] of [[-12, -7, 0], [-8, -7, 0], [8, 7, 2], [12, 7, 2]]) a('fon', x, z, r, { y: 1.1 }); for (const [x, z, r] of [[-10, -7, 0], [10, 7, 2]]) { a('port2', x, z, r); a('fonu', x, z, r, { y: 3.3 }); } a('bod1', -10, 7, 2); a('bod2', 10, -7, 0); a('matta1', -11.2, -12, 2, { y: 1.4 }); a('balkar', -10, -7, 0, { y: 5 }); a('balkar', 10, 7, 2, { y: 5 }); a('lyktstolpe', -12.4, 6.2); a('lyktstolpe', 12.4, -6.2, 2);
for (const z of [-14, -9, 9, 14]) { a('fon', -24, z, 1, { y: 1.3 }); a('fon', 24, z, 3, { y: 1.3 }); } for (const x of [-18, -12, 12, 18]) { a('fonu', x, -18, 0, { y: 1.3 }); a('fonu', x, 18, 2, { y: 1.3 }); } a('port2', -24, 0, 1); a('port2', 24, 0, 3);
export const MALL = { v: 1, namn: 'Lilla torget', tema: 'oken', w: 24, d: 18, mark: 'sand', mur: 'sandputs', murh: 5.5, start: [{ x: -21, y: 0, z: 0, r: 3 }, { x: 21, y: 0, z: 0, r: 1 }], p };
