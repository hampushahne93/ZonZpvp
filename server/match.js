// Matchen: SWAT (0) mot Thieves (1). Körs på servern, eller direkt i webbläsaren när man provar mot bottar.
import { kastSteg, valj, see, ray, hitBody, EYE, EYEC } from './fysik.js'; import { WEAPONS, START, VEST, MONEY, KAST, fackAv } from './vapen.js'; import { think } from './bot.js'; import { KARTOR, giltig } from './kartor.js';
export const WIN = 7, ROUND = 115, FREEZE = 9, BUY = 15, MAXTEAM = 5;
const BN = [['Falk', 'Berg', 'Lind', 'Ek', 'Holm', 'Stål'], ['Rånar-Roffe', 'Snoken', 'Lillen', 'Kofoten', 'Silver', 'Baronen']]; const mk = id => ({ id, mag: WEAPONS[id].mag, res: WEAPONS[id].res }), r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
export class Match {
  constructor({ level = 'normal', size = 3, free = false, karta, lobby } = {}) { this.lobby = !!lobby; this.host = 0; this.karta = giltig(karta); this.K = KARTOR[this.karta]; this.free = !!free; this.streak = [0, 0]; this.nades = []; this.kast = []; this.rokar = []; this.level = level; this.size = Math.max(1, Math.min(MAXTEAM, size | 0)); this.players = new Map(); this.nid = 1; this.time = 0; this.score = [0, 0]; this.round = 0; this.phase = lobby ? 'lobby' : 'wait'; this.until = 0; this.ev = []; this.st = 0; this.sn = .015; }
  humans() { return [...this.players.values()].filter(p => !p.bot); }
  count(t, bot) { let n = 0; for (const p of this.players.values()) if (p.team === t && (bot == null || !!p.bot === bot)) n++; return n; }
  mk(name, team, bot) { const p = { id: this.nid++, name, team, bot, x: 0, y: 0, z: 0, vy: 0, vx: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, alive: false, w: 0, k: 0, d: 0, next: 0, reload: 0, flags: 0, guns: [], money: MONEY.start, vast: 0, hj: false }; this.players.set(p.id, p); return p; }
  join(name, send, team) {
    valj(this.karta);    const h = [this.count(0, false), this.count(1, false)]; if (team !== 0 && team !== 1) team = h[0] <= h[1] ? 0 : 1; if (h[team] >= MAXTEAM) team = 1 - team; if (h[team] >= MAXTEAM) return null;
    const p = this.mk(name, team, false); p.send = send; p.name = name; this.host ||= p.id; if (this.phase === 'lobby') { send({ t: 'hej', id: p.id, team, win: WIN }); this.lob(); return p; } const b = [...this.players.values()].find(q => q.bot && q.team === team); if (b && this.count(team) > this.size) { this.players.delete(b.id); }
    this.fill(); send({ t: 'hej', id: p.id, team, win: WIN, karta: this.karta }); this.push({ k: 'in', n: name, team }); if (this.phase === 'wait') this.newRound(); else { if (this.phase === 'freeze') this.spawn(p, this.count(team) - 1); this.state(); } return p;
  }
  leave(p) { valj(this.karta); if (!this.players.delete(p.id)) return; if (this.host === p.id) this.host = this.humans()[0]?.id || 0; if (this.phase === 'lobby') return this.lob(); this.push({ k: 'ut', n: p.name }); if (this.humans().length) { this.fill(true); this.state(); this.check(); } }
  switch(p, team) { if (p.team === team || (team !== 0 && team !== 1) || this.count(team, false) >= MAXTEAM) return; p.team = team; if (this.phase === 'lobby') { p.send?.({ t: 'hej', id: p.id, team, win: WIN }); return this.lob(); } p.alive = false; p.guns = []; p.money = Math.max(p.money, MONEY.start); const b = [...this.players.values()].find(q => q.bot && q.team === team); if (b && this.count(team) > this.size) this.players.delete(b.id); this.fill(true); if (this.phase === 'freeze') this.spawn(p, 0); p.send?.({ t: 'hej', id: p.id, team, win: WIN, karta: this.karta }); this.state(); this.check(); }
  // lobbyn: alla väljer sida, den som skapade matchen väljer karta och startar
  lob() { this.all({ t: 'lobby', host: this.host, karta: this.karta, size: this.size, level: this.level, free: this.free, ps: this.humans().map(p => ({ id: p.id, n: p.name, team: p.team })) }); }
  still(m) { if (m.karta && Object.hasOwn(KARTOR, m.karta)) { this.karta = m.karta; this.K = KARTOR[m.karta]; } if (Number.isInteger(m.size)) this.size = Math.max(1, Math.min(MAXTEAM, m.size)); if (['easy', 'normal', 'hard'].includes(m.level)) this.level = m.level; if (typeof m.free === 'boolean') this.free = m.free; this.lob(); }
  nolla() { this.score = [0, 0]; this.round = 0; this.streak = [0, 0]; for (const p of this.players.values()) { p.k = p.d = 0; p.money = MONEY.start; p.guns = []; p.vast = 0; p.hj = false; p.alive = false; } }
  starta() { this.size = Math.max(this.size, this.count(0, false), this.count(1, false)); this.phase = 'wait'; this.nolla(); this.fill(); for (const p of this.humans()) p.send({ t: 'hej', id: p.id, team: p.team, win: WIN, karta: this.karta }); this.newRound(); }
  tillLobby() { for (const p of [...this.players.values()]) if (p.bot) this.players.delete(p.id); this.nolla(); this.ev = []; this.nades = []; this.kast = []; this.rokar = []; this.phase = 'lobby'; this.lob(); }
  fill() { for (const t of [0, 1]) while (this.count(t) < this.size) { const used = new Set([...this.players.values()].map(p => p.name)), n = BN[t].find(x => !used.has(x)) || 'Bot'; const b = this.mk(n, t, true); if (this.phase === 'freeze') this.spawn(b, this.count(t) - 1); } }
  spawn(p, i) { const s = this.K.start[p.team][i % 5]; Object.assign(p, { x: s[0], y: 0, z: s[1], vy: 0, air: false, vx: 0, vz: 0, lvx: 0, lvz: 0, yaw: p.team ? Math.PI / 2 : -Math.PI / 2, pitch: 0, hp: 100, crouch: false, flags: 0, reload: 0, next: 0, ai: null, hurtBy: null, hist: [] });
    if (!p.alive || !p.guns.length) { p.guns = [null, mk(START[p.team])]; p.vast = 0; p.hj = false; } else p.guns = p.guns.map(g => g && mk(g.id)); p.alive = true; p.w = p.guns[0] ? 0 : 1; if (this.free) p.money = MONEY.max; if (p.bot) this.botBuy(p); p.send?.({ t: 'spawn', x: p.x, y: 0, z: p.z, yaw: p.yaw, guns: p.guns, w: p.w }); this.wallet(p); }
  wallet(p) { p.send?.({ t: 'pengar', m: p.money, vast: Math.ceil(p.vast), hj: p.hj, free: this.free }); }
  pay(p, n) { p.money = this.free ? MONEY.max : Math.max(0, Math.min(MONEY.max, p.money + n)); this.wallet(p); }
  canBuy(p) { return p.alive && (this.phase === 'freeze' || (this.phase === 'live' && this.until - this.time > ROUND - BUY && (p.team ? p.x > this.K.kop : p.x < -this.K.kop))); }
  buy(p, id) {
    if (!this.canBuy(p)) return; if (id === 'vast' || id === 'hjalm') { const c = id === 'hjalm' ? (p.vast >= 100 && !p.hj ? VEST.hjalm - VEST.vast : VEST.hjalm) : VEST.vast; if (p.money < c || (id === 'vast' ? p.vast >= 100 : p.vast >= 100 && p.hj)) return; p.vast = 100; if (id === 'hjalm') p.hj = true; return this.pay(p, -c); }
    const W = Object.hasOwn(WEAPONS, id) && WEAPONS[id]; if (!W || p.money < W.price) return; const s = fackAv(id); if (p.guns[s]?.id === id) return; p.guns[s] = mk(id); if (s < 2) p.w = s; p.reload = 0; p.next = this.time + .4; this.pay(p, -W.price); p.send?.({ t: 'vapen', guns: p.guns, w: p.w });
  }
  botBuy(p) { const L = Object.keys(WEAPONS).filter(i => !['pistol', 'tung', 'granat'].includes(WEAPONS[i].cls)), pick = l => l[Math.random() * l.length | 0]; const c0 = this.phase; this.phase = 'freeze'; if (!p.guns[0]) { const m = p.money - (Math.random() < .6 ? 650 : 0), ok = L.filter(i => WEAPONS[i].price <= m), dyr = ok.filter(i => WEAPONS[i].price > m * .45); if (ok.length && (m > 2500 || Math.random() < .35)) this.buy(p, pick(dyr.length ? dyr : ok)); } if (p.money >= 1000) this.buy(p, 'hjalm'); else if (p.money >= 650) this.buy(p, 'vast'); if (!p.guns[0] && p.money > 700 && Math.random() < .3) this.buy(p, 'lupo92'); if (p.money >= 500 && Math.random() < .5) this.buy(p, 'he'); if (p.money >= 500 && Math.random() < .35) this.buy(p, 'rok'); this.phase = c0; }
  newRound() {
    if (Math.max(...this.score) >= WIN) { if (this.lobby) return this.tillLobby(); this.nolla(); } this.round++; this.phase = 'freeze'; this.until = this.time + FREEZE; this.nades = []; this.kast = []; this.rokar = []; const n = [0, 0];
    for (const p of this.players.values()) this.spawn(p, n[p.team]++); this.state();
  }
  state() { this.all({ t: 'state', phase: this.phase, left: r2(this.until - this.time), score: this.score, round: this.round, win: this.winner, why: this.why, rk: this.rokar.map(r => [r.id, ...r.p.map(r2), r2(r.slut - this.time)]), ps: [...this.players.values()].map(p => ({ id: p.id, n: p.name, team: p.team, bot: !!p.bot, k: p.k, d: p.d, alive: p.alive, m: p.money, v: (p.guns[0] || p.guns[1])?.id })) }); }
  push(e) { this.ev.push(e); }
  all(m) { const s = JSON.stringify(m); for (const p of this.players.values()) p.send?.(m, s); }
  end(team, why) { if (this.phase !== 'live') return; this.winner = team; this.why = why; if (team >= 0) { this.score[team]++; this.streak[team] = 0; this.streak[1 - team]++; } for (const p of this.players.values()) this.pay(p, p.team === team ? MONEY.win : MONEY.loss[Math.min(4, Math.max(0, this.streak[p.team] - 1))]); this.phase = Math.max(...this.score) >= WIN ? 'slut' : 'end'; this.until = this.time + (this.phase === 'slut' ? 10 : 5); this.state(); }
  check() { if (this.phase !== 'live') return; const a = [0, 0]; for (const p of this.players.values()) if (p.alive) a[p.team]++; if (!a[0] || !a[1]) this.end(a[0] ? 0 : a[1] ? 1 : -1, 'kill'); }
  tick(dt) {
    valj(this.karta);    this.time += dt; if (this.phase === 'wait' || this.phase === 'lobby') return;
    if (this.time >= this.until) { if (this.phase === 'freeze') { this.phase = 'live'; this.until = this.time + ROUND; this.state(); } else if (this.phase === 'live') { const h = [0, 0], a = [0, 0]; for (const p of this.players.values()) if (p.alive) { a[p.team]++; h[p.team] += p.hp; } this.end(a[0] !== a[1] ? (a[0] > a[1] ? 0 : 1) : h[0] === h[1] ? -1 : h[0] > h[1] ? 0 : 1, 'tid'); } else this.newRound(); }
    for (const p of this.players.values()) { if (p.reload > 0 && (p.reload -= dt) <= 0) { const g = p.guns[p.w], W = WEAPONS[g.id], n = Math.min(W.mag - g.mag, g.res); g.mag += n; g.res -= n; p.send?.({ t: 'ammo', w: p.w, mag: g.mag, res: g.res }); } if (p.bot) think(p, this, dt); }
    this.fly(dt); this.kastTick(dt); this.st += dt; for (const p of this.players.values()) if (p.alive) { const h = p.hist ||= []; h.push([this.time, p.x, p.z]); while (h[0][0] < this.time - .45) h.shift(); } if (this.st >= this.sn) { this.sn = this.humans().length > 6 ? .03 : .015; this.st = 0; const ps = []; for (const p of this.players.values()) if (p.alive) ps.push([p.id, r2(p.x), r2(p.y), r2(p.z), r3(p.yaw), r3(p.pitch), r2(p.vx), r2(p.vz), (p.crouch ? 1 : 0) | (p.air ? 2 : 0) | (p.reload > 0 ? 8 : 0) | (p.flags & 4), p.guns[p.w].id]); this.all({ t: 'snap', T: r3(this.time), l: r2(this.until - this.time), p: ps, e: this.ev }); this.ev = []; }
  }
  boom(n, q) {
    const H = n.typ === 'he', W = WEAPONS[H ? 'he' : 'dunder40'], R = H ? KAST.radie : 6.2, S = H ? KAST.skada : 130; this.push({ k: 'x', id: n.id, p: q.map(r2), y: n.typ }); this.noise = { x: q[0], z: q[2], t: this.time, team: n.by.team };
    for (const v of this.players.values()) if (v.alive && (v.team !== n.by.team || v === n.by)) { const c = [v.x, v.y + .9, v.z], d = Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]); if (d < R - .2 && (d < 1.2 || see([q[0], q[1] + .15, q[2]], c))) this.damage(n.by, v, 'b', 0, W, S * (1 - d / R) * (v === n.by ? .7 : 1)); }
  }
  fly(dt) { this.nades = this.nades.filter(n => { n.v[1] -= 9.8 * dt; const l = Math.hypot(...n.v), d = n.v.map(x => x / l), L = l * dt, t = ray(...n.p, ...d, L + .05); let h = t < L + .04 ? t : null; for (const v of this.players.values()) if (v.alive && v.team !== n.by.team) { const b = hitBody(v, v.crouch, ...n.p, ...d); if (b && b.t < L && (h == null || b.t < h)) h = b.t; } if (h != null || (n.t += dt) > 6) { this.boom(n, n.p.map((x, i) => x + d[i] * Math.max(0, (h || 0) - .06))); return false; } n.p = n.p.map((x, i) => x + d[i] * L); return true; }); }
  // handgranater: kastas från ögat, studsar, och smäller eller ryker
  kasta(p, typ, o, v) { p.guns[fackAv(typ)] = null; const n = { id: this.nid++, typ, by: p, p: [...o], v: [...v], t: 0, ack: 0 }; this.kast.push(n); this.push({ k: 'k', id: p.id, n: n.id, w: typ, o: o.map(r3), v: v.map(r3) }); return n; }
  kastTick(dt) {
    this.rokar = this.rokar.filter(r => this.time < r.slut);
    this.kast = this.kast.filter(n => { n.ack += dt; while (n.ack >= 1 / 60) { n.ack -= 1 / 60; n.t += 1 / 60; kastSteg(n); if (n.typ === 'he' ? n.t >= KAST.he : (n.t > 1.1 && (n.vila || Math.hypot(...n.v) < .9)) || n.t > 4) { if (n.typ === 'he') this.boom(n, n.p); else { this.rokar.push({ id: n.id, p: n.p, t: this.time, slut: this.time + KAST.rokTid }); this.push({ k: 'm', id: n.id, p: n.p.map(r2) }); } return false; } } return true; });
  }
  reload(p) { const g = p.guns[p.w]; if (!p.alive || p.reload > 0 || !g.res || g.mag >= WEAPONS[g.id].mag) return; p.reload = WEAPONS[g.id].reload; this.push({ k: 'r', id: p.id }); }
  fx(p, end, n, hit) { this.noise = { x: p.x, z: p.z, t: this.time, team: p.team }; this.push({ k: 's', id: p.id, w: p.guns[p.w].id, e: end.map(r2), n: hit ? 9 : n, h: hit || 0 }); }
  damage(a, v, part, dist, W, fast) {
    if (!v.alive || (a.team === v.team && a !== v) || this.phase !== 'live') return; let q = fast ?? W.dmg[part] * Math.max(.55, 1 - W.fall * dist); const pen = { pistol: .55, smg: .6, ar: .78, dmr: .88, sniper: .96, tung: .7, granat: .72 }[W.cls]; if (part === 'h' ? v.hj : part === 'b' && v.vast > 0) { if (part === 'b') { v.vast = Math.max(0, v.vast - q * .5); this.wallet(v); } q *= pen; } const D = Math.max(1, Math.round(q)); v.hp -= D; v.hurtBy = a.id; v.send?.({ t: 'aj', hp: Math.max(0, v.hp), x: r2(a.x), z: r2(a.z) }); a.send?.({ t: 'hit', part, kill: v.hp <= 0, id: v.id });
    if (v.hp <= 0) { v.hp = 0; v.alive = false; v.reload = 0; v.d++; if (a !== v) { a.k++; this.pay(a, MONEY.kill[W.cls]); } const dx = v.x - a.x, dz = v.z - a.z, l = Math.hypot(dx, dz) || 1; this.push({ k: 'd', id: v.id, by: a.id, w: Object.keys(WEAPONS).find(k => WEAPONS[k] === W), h: part === 'h', dir: [r2(dx / l), r2(dz / l)] }); this.state(); this.check(); }
  }
  botShot(b, W, s) {
    const g = b.guns[b.w]; g.mag--; b.next = this.time + 60 / W.rpm; const G = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-9)) * Math.cos(6.283 * Math.random()), y = b.yaw + G() * s, p = b.pitch + G() * s * .8, c = Math.cos(p), d = [-Math.sin(y) * c, Math.sin(p), -Math.cos(y) * c], o = [b.x, b.y + (b.crouch ? EYEC : EYE), b.z], nr = [0, 1, 0]; const wall = ray(...o, ...d, 120, nr); let best = null, who;
    for (const v of this.players.values()) if (v.alive && v.team !== b.team) { const h = hitBody(v, v.crouch, ...o, ...d); if (h && h.t < wall && (!best || h.t < best.t)) { best = h; who = v; } }
    const t = best ? best.t : wall; this.fx(b, o.map((q, i) => q + d[i] * t), nr[0] ? (nr[0] > 0 ? 0 : 1) : nr[1] ? (nr[1] > 0 ? 2 : 3) : nr[2] > 0 ? 4 : 5, best ? who.id : 0); if (best) this.damage(b, who, best.part, best.t, W);
  }
  handle(p, m) {
    valj(this.karta);    const N = v => typeof v === 'number' && Number.isFinite(v);
    if (m.t === 's' && p.alive && Array.isArray(m.p) && m.p.every(N) && m.p.length === 3 && N(m.y) && N(m.i)) {
      const [x, y, z] = m.p, d = Math.hypot(x - p.x, z - p.z), dt = Math.max(.02, this.time - (p.lt ?? this.time)); if (d > 9 * dt + 2.5 || (this.phase === 'freeze' && Math.hypot(x - p.x, z - p.z) > 4)) return p.send({ t: 'back', x: p.x, y: p.y, z: p.z });
      p.lt = this.time; p.x = x; p.y = y; p.z = z; p.yaw = m.y; p.pitch = Math.max(-1.55, Math.min(1.55, m.i)); p.vx = N(m.v?.[0]) ? m.v[0] : 0; p.vz = N(m.v?.[1]) ? m.v[1] : 0; p.flags = m.f | 0; p.crouch = !!(p.flags & 1); p.air = !!(p.flags & 2);
    } else if (m.t === 'w' && p.alive && [0, 1, 2, 3].includes(m.w) && p.guns[m.w]) { p.w = m.w; p.reload = 0; p.next = this.time + .35; }
    else if (m.t === 'r') this.reload(p);
    else if (m.t === 'f' && p.alive && this.phase === 'live') {
      const g = p.guns[p.w], W = WEAPONS[g.id]; if (W.gr) return; if (W.gl && g.mag && p.reload <= 0 && this.time >= p.next - .07 && Array.isArray(m.o) && Array.isArray(m.d) && m.o.length === 3 && m.d.length === 3 && [...m.o, ...m.d].every(N) && Math.abs(Math.hypot(...m.d) - 1) < .02 && Math.hypot(m.o[0] - p.x, m.o[2] - p.z) < 1.6 && Math.abs(m.o[1] - p.y - 1.4) < 1.5) { g.mag--; p.next = this.time + 1; const n = { id: this.nid++, by: p, p: [...m.o], v: m.d.map((x, i) => x * 40 + (i === 1 ? 2.2 : 0)), t: 0 }; this.nades.push(n); return this.push({ k: 'g', id: p.id, n: n.id, o: n.p.map(r2), v: n.v.map(r2) }); }
      if (W.gl || !g.mag || p.reload > 0 || this.time < p.next - .1 || !Array.isArray(m.o) || !Array.isArray(m.d) || ![...m.o, ...m.d].every(N) || m.o.length !== 3 || m.d.length !== 3) return p.send({ t: 'ammo', w: p.w, mag: g.mag, res: g.res });
      const l = Math.hypot(...m.d); if (Math.abs(l - 1) > .02 || Math.hypot(m.o[0] - p.x, m.o[2] - p.z) > 1.6 || Math.abs(m.o[1] - p.y - 1.4) > 1.5) return; p.next = Math.max(p.next, this.time - .1) + 60 / W.rpm; g.mag--; const nr = [0, 1, 0], wall = ray(...m.o, ...m.d, 120, nr), v = this.players.get(m.h); let t = wall, hit = null;
      if (v && v.alive && v.team !== p.team && N(m.ht) && m.ht < wall + .3) { const q = m.o.map((o, i) => o + m.d[i] * m.ht); if ((Math.hypot(q[0] - v.x, q[2] - v.z) < 1.5 || (v.hist || []).some(h => Math.hypot(q[0] - h[1], q[2] - h[2]) < 1)) && q[1] > v.y - .3 && q[1] < v.y + 2.2) { hit = v; t = m.ht; } }
      this.fx(p, m.o.map((o, i) => o + m.d[i] * t), nr[0] ? (nr[0] > 0 ? 0 : 1) : nr[1] ? (nr[1] > 0 ? 2 : 3) : nr[2] > 0 ? 4 : 5, hit ? hit.id : 0); if (hit) this.damage(p, hit, ['h', 'b', 'l'].includes(m.part) ? m.part : 'b', t, W);
    } else if (m.t === 'kast') {
      const id = p.guns[m.w]?.id, V3 = a => Array.isArray(a) && a.length === 3 && a.every(N); if (!p.alive || !WEAPONS[id]?.gr) return; if (this.phase !== 'live' || !V3(m.o) || !V3(m.d) || Math.abs(Math.hypot(...m.d) - 1) > .02 || Math.hypot(m.o[0] - p.x, m.o[2] - p.z) > 1.6 || Math.abs(m.o[1] - p.y - 1.4) > 1.5) return p.send({ t: 'vapen', guns: p.guns, w: p.w });
      const f = m.l ? KAST.lobb : KAST.fart, c = x => Math.max(-6, Math.min(6, x)); this.kasta(p, id, m.o, [m.d[0] * f + c(p.vx) * .6, m.d[1] * f + KAST.upp, m.d[2] * f + c(p.vz) * .6]); if (!p.guns[p.w]) p.w = p.guns[0] ? 0 : 1; p.next = this.time + .3;
    } else if (m.t === 'kop' && typeof m.id === 'string') this.buy(p, m.id);
    else if (m.t === 'team') this.switch(p, m.team);
    else if (p.id === this.host && this.lobby && m.t === 'still' && this.phase === 'lobby') this.still(m);
    else if (p.id === this.host && this.lobby && m.t === 'start' && this.phase === 'lobby') this.starta();
    else if (p.id === this.host && this.lobby && m.t === 'lobby' && this.phase !== 'lobby') this.tillLobby();
    else if (m.t === 'c' && typeof m.c === 'string') { const c = m.c.replace(/\s+/g, ' ').trim().slice(0, 100); if (c) this.push({ k: 'c', n: p.name, team: p.team, c }); }
  }
}
