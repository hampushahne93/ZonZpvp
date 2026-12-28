// Matchen: SWAT (0) mot Thieves (1). Körs på servern, eller direkt i webbläsaren när man provar mot bottar.
import { see, ray, hitBody, EYE, EYEC } from './fysik.js'; import { WEAPONS } from './vapen.js'; import { think } from './bot.js';
export const WIN = 7, ROUND = 105, FREEZE = 4, MAXTEAM = 5;
const SPAWN = [[[-24, -2.5], [-24, 1], [-24.2, 4.4], [-22.4, -.8], [-22.4, 5.6]], [[24, -3], [24, .6], [24.2, 4.4], [22.6, 2.4], [22.4, 7.4]]];
const BN = [['Falk', 'Berg', 'Lind', 'Ek', 'Holm', 'Stål'], ['Rånar-Roffe', 'Snoken', 'Lillen', 'Kofoten', 'Silver', 'Baronen']]; const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
export class Match {
  constructor({ level = 'normal', size = 3 } = {}) { this.level = level; this.size = Math.max(1, Math.min(MAXTEAM, size | 0)); this.players = new Map(); this.nid = 1; this.time = 0; this.score = [0, 0]; this.round = 0; this.phase = 'wait'; this.until = 0; this.ev = []; this.st = 0; }
  humans() { return [...this.players.values()].filter(p => !p.bot); }
  count(t, bot) { let n = 0; for (const p of this.players.values()) if (p.team === t && (bot == null || !!p.bot === bot)) n++; return n; }
  mk(name, team, bot) { const p = { id: this.nid++, name, team, bot, x: 0, y: 0, z: 0, vy: 0, vx: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, alive: false, w: 0, k: 0, d: 0, next: 0, reload: 0, flags: 0, guns: [] }; this.players.set(p.id, p); return p; }
  join(name, send, team) {
    const h = [this.count(0, false), this.count(1, false)]; if (team !== 0 && team !== 1) team = h[0] <= h[1] ? 0 : 1; if (h[team] >= MAXTEAM) team = 1 - team; if (h[team] >= MAXTEAM) return null;
    const p = this.mk(name, team, false); p.send = send; p.name = name; const b = [...this.players.values()].find(q => q.bot && q.team === team); if (b && this.count(team) > this.size) { this.players.delete(b.id); }
    this.fill(); send({ t: 'hej', id: p.id, team, win: WIN }); this.push({ k: 'in', n: name, team }); if (this.phase === 'wait') this.newRound(); else { if (this.phase === 'freeze') this.spawn(p, this.count(team) - 1); this.state(); } return p;
  }
  leave(p) { if (!this.players.delete(p.id)) return; this.push({ k: 'ut', n: p.name }); if (this.humans().length) { this.fill(true); this.state(); this.check(); } }
  switch(p, team) { if (p.team === team || (team !== 0 && team !== 1) || this.count(team, false) >= MAXTEAM) return; p.team = team; p.alive = false; const b = [...this.players.values()].find(q => q.bot && q.team === team); if (b && this.count(team) > this.size) this.players.delete(b.id); this.fill(true); if (this.phase === 'freeze') this.spawn(p, 0); p.send?.({ t: 'hej', id: p.id, team, win: WIN }); this.state(); this.check(); }
  fill() { for (const t of [0, 1]) while (this.count(t) < this.size) { const used = new Set([...this.players.values()].map(p => p.name)), n = BN[t].find(x => !used.has(x)) || 'Bot'; const b = this.mk(n, t, true); if (this.phase === 'freeze') this.spawn(b, this.count(t) - 1); } }
  spawn(p, i) { const s = SPAWN[p.team][i % 5]; Object.assign(p, { x: s[0], y: 0, z: s[1], vy: 0, air: false, vx: 0, vz: 0, lvx: 0, lvz: 0, yaw: p.team ? Math.PI / 2 : -Math.PI / 2, pitch: 0, hp: 100, alive: true, crouch: false, flags: 0, reload: 0, next: 0, w: 0, ai: null, hurtBy: null, guns: [p.team ? 'akm' : 'ar15', 'pistol'].map(id => ({ id, mag: WEAPONS[id].mag, res: WEAPONS[id].res })) }); p.send?.({ t: 'spawn', x: p.x, y: 0, z: p.z, yaw: p.yaw, guns: p.guns }); }
  newRound() {
    if (Math.max(...this.score) >= WIN) { this.score = [0, 0]; this.round = 0; for (const p of this.players.values()) p.k = p.d = 0; } this.round++; this.phase = 'freeze'; this.until = this.time + FREEZE; const n = [0, 0];
    for (const p of this.players.values()) this.spawn(p, n[p.team]++); this.state();
  }
  state() { this.all({ t: 'state', phase: this.phase, left: r2(this.until - this.time), score: this.score, round: this.round, win: this.winner, why: this.why, ps: [...this.players.values()].map(p => ({ id: p.id, n: p.name, team: p.team, bot: !!p.bot, k: p.k, d: p.d, alive: p.alive })) }); }
  push(e) { this.ev.push(e); }
  all(m) { const s = JSON.stringify(m); for (const p of this.players.values()) p.send?.(m, s); }
  end(team, why) { if (this.phase !== 'live') return; this.winner = team; this.why = why; if (team >= 0) this.score[team]++; this.phase = Math.max(...this.score) >= WIN ? 'slut' : 'end'; this.until = this.time + (this.phase === 'slut' ? 10 : 5); this.state(); }
  check() { if (this.phase !== 'live') return; const a = [0, 0]; for (const p of this.players.values()) if (p.alive) a[p.team]++; if (!a[0] || !a[1]) this.end(a[0] ? 0 : a[1] ? 1 : -1, 'kill'); }
  tick(dt) {
    this.time += dt; if (this.phase === 'wait') return;
    if (this.time >= this.until) { if (this.phase === 'freeze') { this.phase = 'live'; this.until = this.time + ROUND; this.state(); } else if (this.phase === 'live') { const h = [0, 0], a = [0, 0]; for (const p of this.players.values()) if (p.alive) { a[p.team]++; h[p.team] += p.hp; } this.end(a[0] !== a[1] ? (a[0] > a[1] ? 0 : 1) : h[0] === h[1] ? -1 : h[0] > h[1] ? 0 : 1, 'tid'); } else this.newRound(); }
    for (const p of this.players.values()) { if (p.reload > 0 && (p.reload -= dt) <= 0) { const g = p.guns[p.w], W = WEAPONS[g.id], n = Math.min(W.mag - g.mag, g.res); g.mag += n; g.res -= n; p.send?.({ t: 'ammo', w: p.w, mag: g.mag, res: g.res }); } if (p.bot) think(p, this, dt); }
    this.st += dt; if (this.st >= .049) { this.st = 0; const ps = []; for (const p of this.players.values()) if (p.alive) ps.push([p.id, r2(p.x), r2(p.y), r2(p.z), r3(p.yaw), r3(p.pitch), r2(p.vx), r2(p.vz), (p.crouch ? 1 : 0) | (p.air ? 2 : 0) | (p.reload > 0 ? 8 : 0) | (p.flags & 4), p.w, p.hp]); this.all({ t: 'snap', T: r3(this.time), l: r2(this.until - this.time), p: ps, e: this.ev }); this.ev = []; }
  }
  reload(p) { const g = p.guns[p.w]; if (!p.alive || p.reload > 0 || !g.res || g.mag >= WEAPONS[g.id].mag) return; p.reload = WEAPONS[g.id].reload; this.push({ k: 'r', id: p.id }); }
  fx(p, end, n, hit) { this.noise = { x: p.x, z: p.z, t: this.time, team: p.team }; this.push({ k: 's', id: p.id, w: p.guns[p.w].id, e: end.map(r2), n: hit ? 9 : n, h: hit || 0 }); }
  damage(a, v, part, dist, W) {
    if (!v.alive || a.team === v.team || this.phase !== 'live') return; const D = Math.max(1, Math.round(W.dmg[part] * Math.max(.55, 1 - W.fall * dist))); v.hp -= D; v.hurtBy = a.id; v.send?.({ t: 'aj', hp: Math.max(0, v.hp), x: r2(a.x), z: r2(a.z) }); a.send?.({ t: 'hit', part, kill: v.hp <= 0, id: v.id });
    if (v.hp <= 0) { v.hp = 0; v.alive = false; v.reload = 0; v.d++; a.k++; const dx = v.x - a.x, dz = v.z - a.z, l = Math.hypot(dx, dz) || 1; this.push({ k: 'd', id: v.id, by: a.id, w: a.guns[a.w].id, h: part === 'h', dir: [r2(dx / l), r2(dz / l)] }); this.state(); this.check(); }
  }
  botShot(b, W, s) {
    const g = b.guns[b.w]; g.mag--; b.next = this.time + 60 / W.rpm; const G = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-9)) * Math.cos(6.283 * Math.random()), y = b.yaw + G() * s, p = b.pitch + G() * s * .8, c = Math.cos(p), d = [-Math.sin(y) * c, Math.sin(p), -Math.cos(y) * c], o = [b.x, b.y + (b.crouch ? EYEC : EYE), b.z], nr = [0, 1, 0]; const wall = ray(...o, ...d, 120, nr); let best = null, who;
    for (const v of this.players.values()) if (v.alive && v.team !== b.team) { const h = hitBody(v, v.crouch, ...o, ...d); if (h && h.t < wall && (!best || h.t < best.t)) { best = h; who = v; } }
    const t = best ? best.t : wall; this.fx(b, o.map((q, i) => q + d[i] * t), nr[0] ? (nr[0] > 0 ? 0 : 1) : nr[1] ? (nr[1] > 0 ? 2 : 3) : nr[2] > 0 ? 4 : 5, best ? who.id : 0); if (best) this.damage(b, who, best.part, best.t, W);
  }
  handle(p, m) {
    const N = v => typeof v === 'number' && Number.isFinite(v);
    if (m.t === 's' && p.alive && Array.isArray(m.p) && m.p.every(N) && m.p.length === 3 && N(m.y) && N(m.i)) {
      const [x, y, z] = m.p, d = Math.hypot(x - p.x, z - p.z), dt = Math.max(.02, this.time - (p.lt ?? this.time)); if (d > 9 * dt + 2.5 || (this.phase === 'freeze' && Math.hypot(x - p.x, z - p.z) > 4)) return p.send({ t: 'back', x: p.x, y: p.y, z: p.z });
      p.lt = this.time; p.x = x; p.y = y; p.z = z; p.yaw = m.y; p.pitch = Math.max(-1.55, Math.min(1.55, m.i)); p.vx = N(m.v?.[0]) ? m.v[0] : 0; p.vz = N(m.v?.[1]) ? m.v[1] : 0; p.flags = m.f | 0; p.crouch = !!(p.flags & 1); p.air = !!(p.flags & 2);
    } else if (m.t === 'w' && p.alive && (m.w === 0 || m.w === 1)) { p.w = m.w; p.reload = 0; p.next = this.time + .35; }
    else if (m.t === 'r') this.reload(p);
    else if (m.t === 'f' && p.alive && this.phase === 'live') {
      const g = p.guns[p.w], W = WEAPONS[g.id]; if (!g.mag || p.reload > 0 || this.time < p.next - .07 || !Array.isArray(m.o) || !Array.isArray(m.d) || ![...m.o, ...m.d].every(N) || m.o.length !== 3 || m.d.length !== 3) return p.send({ t: 'ammo', w: p.w, mag: g.mag, res: g.res });
      const l = Math.hypot(...m.d); if (Math.abs(l - 1) > .02 || Math.hypot(m.o[0] - p.x, m.o[2] - p.z) > 1.6 || Math.abs(m.o[1] - p.y - 1.4) > 1.5) return; p.next = Math.max(p.next, this.time - .1) + 60 / W.rpm; g.mag--; const nr = [0, 1, 0], wall = ray(...m.o, ...m.d, 120, nr), v = this.players.get(m.h); let t = wall, hit = null;
      if (v && v.alive && v.team !== p.team && N(m.ht) && m.ht < wall + .3) { const q = m.o.map((o, i) => o + m.d[i] * m.ht); if (Math.hypot(q[0] - v.x, q[2] - v.z) < 1.7 && q[1] > v.y - .3 && q[1] < v.y + 2.2) { hit = v; t = m.ht; } }
      this.fx(p, m.o.map((o, i) => o + m.d[i] * t), nr[0] ? (nr[0] > 0 ? 0 : 1) : nr[1] ? (nr[1] > 0 ? 2 : 3) : nr[2] > 0 ? 4 : 5, hit ? hit.id : 0); if (hit) this.damage(p, hit, ['h', 'b', 'l'].includes(m.part) ? m.part : 'b', t, W);
    } else if (m.t === 'team') this.switch(p, m.team);
    else if (m.t === 'c' && typeof m.c === 'string') { const c = m.c.replace(/\s+/g, ' ').trim().slice(0, 100); if (c) this.push({ k: 'c', n: p.name, team: p.team, c }); }
  }
}
