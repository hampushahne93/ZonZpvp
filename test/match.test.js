import assert from 'assert'; import { Match } from '../server/match.js'; import { FREE, path } from '../server/bot.js'; import { blocked } from '../server/fysik.js';
console.log('gångbara rutor', FREE.length); assert(path(-23, 0, 23, 0).length > 60); assert(path(-23, 0, 0, 16).length > 20, 'bryggan går att nå'); assert(path(-23, 0, 0, -12).length > 20, 'hallen går att nå');
for (const lvl of ['easy', 'normal', 'hard']) {
  const m = new Match({ level: lvl, size: 5 }); const got = []; const me = m.join('Test', o => got.push(o), 0); let ends = {}, rounds = 0, inWall = 0, ph = '', dead = 0, dur = 0, t0 = 0; const c0 = process.hrtime.bigint();
  for (let i = 0; i < 40 * 60 * 14; i++) { m.tick(1 / 40); if (m.phase !== ph) { if (m.phase === 'live') t0 = m.time; if (ph === 'live') { rounds++; dur += m.time - t0; const k = m.winner + m.why; ends[k] = (ends[k] || 0) + 1; } ph = m.phase; } for (const p of m.players.values()) if (p.alive && p.bot && blocked(p.x, p.z, p.y, 1.7, .25)) inWall++; }
  console.log(lvl, 'rundor', rounds, ends, 'snitt', (dur / rounds).toFixed(0) + ' s', 'i vägg', inWall, 'ms/tick', (Number(process.hrtime.bigint() - c0) / 1e6 / (40 * 60 * 14)).toFixed(3)); assert(rounds > 4); assert(inWall < 50); assert(got.some(o => o.t === 'snap'));
}
