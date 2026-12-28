// Vapnens värden. rpm = skott per minut, spread i radianer, rec = rekyl
export const WEAPONS = {
  ar15: { name: 'NV-15', cal: '5,56', mag: 30, res: 90, rpm: 780, auto: true, dmg: { h: 104, b: 30, l: 22 }, fall: .0045, spread: .0035, move: .03, ads: .0012, rec: [.0105, .0042], reload: 2.3, zoom: 1.55, speed: 1 },
  akm: { name: 'Uralsk 47', cal: '7,62x39', mag: 30, res: 90, rpm: 610, auto: true, dmg: { h: 130, b: 36, l: 27 }, fall: .004, spread: .0045, move: .036, ads: .0018, rec: [.0145, .0062], reload: 2.6, zoom: 1.35, speed: .97 },
  pistol: { name: 'Modul 9', cal: '9 mm', mag: 17, res: 68, rpm: 420, auto: false, dmg: { h: 90, b: 25, l: 18 }, fall: .009, spread: .005, move: .02, ads: .0022, rec: [.013, .004], reload: 1.7, zoom: 1.25, speed: 1.08 },
};
export const PRIMARY = ['ar15', 'akm'];
