import http from 'http'; import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import { fileURLToPath } from 'url'; import { WebSocketServer } from 'ws'; import { Match } from './match.js'; import { valj } from './fysik.js'; import { nearest, slappNav } from './bot.js'; import { oppna, stada } from './bana.js'; import { KARTOR } from './kartor.js';
for (const id in KARTOR) { valj(id); nearest(0, 0); } // räkna ut bottarnas gångkartor innan någon spelar
const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), cache = new Map();
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.hdr': 'application/octet-stream' };
function load(f) { const st = fs.statSync(f), c0 = cache.get(f); if (c0 && c0.m === st.mtimeMs) return c0; const raw = fs.readFileSync(f), ext = path.extname(f), c = { m: st.mtimeMs, raw, type: TYPE[ext] || 'application/octet-stream', tag: `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"` }; if (['.html', '.js', '.json', '.hdr'].includes(ext)) c.gz = zlib.gzipSync(raw); cache.set(f, c); return c; }
const server = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname; if (u === '/health') return r.end('ok'); let f; try { f = path.normalize(path.join(PUB, decodeURIComponent(u === '/' ? '/index.html' : u))); } catch { r.writeHead(400); return r.end(); }
  if (!f.startsWith(PUB + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return r.end('Sidan finns inte'); }
  const c = load(f), h = { 'content-type': c.type, etag: c.tag, 'cache-control': u.startsWith('/assets/') ? 'public, max-age=86400' : 'no-cache', 'x-content-type-options': 'nosniff', vary: 'accept-encoding' }; if (q.headers['if-none-match'] === c.tag) { r.writeHead(304, h); return r.end(); }
  const gz = c.gz && /gzip/.test(q.headers['accept-encoding'] || ''); if (gz) h['content-encoding'] = 'gzip'; const b = gz ? c.gz : c.raw; h['content-length'] = b.length; r.writeHead(200, h); r.end(q.method === 'HEAD' ? undefined : b);
});
const rooms = new Map(), AB = 'ABCDEFGHJKLMNPRSTUVXYZ23456789', code = () => { let c; do c = Array.from({ length: 5 }, () => AB[Math.random() * AB.length | 0]).join(''); while (rooms.has(c)); return c; };
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 70000 });
wss.on('connection', ws => {
  ws.alive = true; ws.on('pong', () => ws.alive = true); let n = 0, t0 = Date.now(), room, me; ws._socket?.setNoDelay(true);
  ws.on('message', d => {
    if (d.length > 2048 && (me ? room?.phase !== 'lobby' || room.host !== me.id : false)) return;
    if (Date.now() - t0 > 5000) { t0 = Date.now(); n = 0; } if (++n > 700) return ws.close(); let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') return ws.send(JSON.stringify({ t: 'pong', c: m.c }));
    if (!me && (m.t === 'skapa' || m.t === 'in')) {
      const name = String(m.name || '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Spelare';
      if (m.t === 'skapa') { if (rooms.size > 60) return ws.send('{"t":"fel","msg":"Servern är full just nu. Försök igen om en stund."}'); if (m.bana) { try { m.karta = oppna(m.bana); } catch (e) { return ws.send(JSON.stringify({ t: 'fel', msg: e.message })); } } room = new Match({ level: m.level, size: m.size, free: m.free === true, karta: m.karta, lobby: true }); room.code = code(); rooms.set(room.code, room); }
      else { room = rooms.get(String(m.code || '').toUpperCase().trim()); if (!room) return ws.send('{"t":"fel","msg":"Matchen finns inte längre. Be om en ny länk eller starta en egen."}'); }
      ws.send(JSON.stringify({ t: 'rum', code: room.code, karta: room.karta })); me = room.join(name, (o, s) => { if (ws.readyState === 1 && !(o.t === 'snap' && !o.e.length && ws.bufferedAmount > 12000)) ws.send(s || JSON.stringify(o)); }, m.team); if (!me) { ws.send('{"t":"fel","msg":"Matchen är full."}'); room = null; } return;
    }
    if (me) room.handle(me, m);
  });
  ws.on('close', () => { if (me) { room.leave(me); room.empty = Date.now(); } }); ws.on('error', () => { });
});
let last = performance.now(); setInterval(() => { const t = performance.now(), dt = Math.min(.1, (t - last) / 1000); last = t; for (const [c, r] of rooms) { if (!r.humans().length) { if (Date.now() - (r.empty || 0) > 60000) rooms.delete(c); continue; } try { r.tick(dt); } catch (e) { console.error(e); } } }, 1000 / 60);
// egna banor som ingen match använder längre slängs
setInterval(() => stada(id => { for (const r of rooms.values()) if (r.karta === id) return true; slappNav(id); return false; }), 30000);
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 25000);
const port = process.env.PORT || 3000; server.listen(port, '0.0.0.0', () => console.log('Spelet körs på port ' + port));
