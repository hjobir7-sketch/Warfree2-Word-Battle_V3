const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const words = require('./words.json');

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/health') { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(JSON.stringify({ ok: true, service: 'War Word Battle V3' })); }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (!['/', '/index.html'].includes(url)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
});
const wss = new WebSocketServer({ server, maxPayload: 2048 });
const rooms = new Map();
const DIRECTIONS = ['en:uz', 'uz:en', 'ru:uz', 'uz:ru', 'en:ru', 'ru:en'];
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function send(p, m) { if (p.ws.readyState === 1) p.ws.send(JSON.stringify(m)); }
function broadcast(r, m) { r.players.forEach(p => send(p, m)); }
function battleState(r, hitPlayers = new Set()) {
  r.players.forEach(me => send(me, { type: 'battle_state', players: r.players.map(p => ({ name: p.name, hp: p.hp, maxHp: p.maxHp || 100, you: p === me, hit: hitPlayers.has(p) })) }));
}
function lobby(r) { r.players.forEach((p, i) => send(p, { type: 'lobby', names: r.players.map(x => x.name), host: i === 0 })); }
function finish(r) {
  if (r.finished) return;
  r.finished = true;
  clearTimeout(r.timer);
  const ranking = [...r.players].map(p => ({ name: p.name, score: p.score, hp: p.hp })).sort((a, b) => b.hp - a.hp || b.score - a.score);
  const champion = ranking[0]?.name;
  r.players.forEach(p => { send(p, { type: 'end', ranking, winner: p.name === champion }); p.room = null; });
  rooms.delete(r.code);
}
function round(r) {
  if (r.finished) return;
  if (++r.step >= r.questions.length) return finish(r);
  r.players.forEach(p => { p.answered = p.hp <= 0; });
  const q = r.questions[r.step];
  r.deadline = Date.now() + r.seconds * 1000;
  battleState(r);
  broadcast(r, { type: 'question', step: r.step, total: r.questions.length, q: q.q, opts: q.opts, seconds: r.seconds });
  r.timer = setTimeout(() => advance(r), r.seconds * 1000);
}
function advance(r) {
  if (r.finished) return;
  clearTimeout(r.timer);
  const q = r.questions[r.step];
  broadcast(r, { type: 'feedback', correct: q.correct });
  const alive = r.players.filter(p => p.hp > 0);
  if (alive.length <= 1) return finish(r);
  r.timer = setTimeout(() => round(r), 1400);
}
function start(r) {
  r.started = true; r.step = -1; r.finished = false;
  const [a, b] = r.dir.split(':');
  const pool = words.filter(w => w[a] && w[b]);
  r.questions = shuffle(pool).slice(0, 20).map(w => ({
    q: w[a], correct: w[b],
    opts: shuffle([w[b], ...shuffle([...new Set(pool.filter(x => x[a] !== w[a] && x[b] !== w[b]).map(x => x[b]))]).slice(0, 3)])
  }));
  r.players.forEach(p => { p.hp = 100; p.maxHp = 100; p.score = 0; p.answered = false; });
  round(r);
}
function leave(p) {
  const r = p.room; if (!r) return;
  p.room = null; r.players = r.players.filter(x => x !== p);
  if (!r.players.length) { clearTimeout(r.timer); rooms.delete(r.code); }
  else if (!r.started) lobby(r);
  else if (r.players.filter(x => x.hp > 0).length <= 1) finish(r);
  else battleState(r);
}
wss.on('connection', ws => {
  const p = { ws, room: null, score: 0, hp: 100 }, rate = { last: 0, count: 0 };
  ws.on('error', () => {});
  ws.on('close', () => leave(p));
  ws.on('message', raw => {
    const now = Date.now();
    if (now - rate.last > 1000) { rate.last = now; rate.count = 0; }
    if (++rate.count > 30) return ws.close(1008);
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.type === 'join' && !p.room) {
      const code = String(m.code || '').trim().toLowerCase();
      if (!/^[a-z0-9_-]{4,20}$/.test(code)) return send(p, { type: 'error', text: 'Xona kodi 4–20 belgi bo‘lsin' });
      let r = rooms.get(code);
      if (!r) {
        if (rooms.size >= 100) return send(p, { type: 'error', text: 'Xonalar band' });
        r = { code, players: [], seconds: [15, 20, 30].includes(m.seconds) ? m.seconds : 20, dir: DIRECTIONS.includes(m.dir) ? m.dir : 'en:uz', started: false, step: -1 };
        rooms.set(code, r);
      }
      if (r.started || r.players.length >= 8) return send(p, { type: 'error', text: 'Xona band' });
      p.name = String(m.name || 'O‘yinchi').trim().slice(0, 24) || 'O‘yinchi';
      if (r.players.some(x => x.name.toLowerCase() === p.name.toLowerCase())) p.name += '-' + (r.players.length + 1);
      p.score = 0; p.hp = 100; p.room = r; r.players.push(p); lobby(r);
    }
    const r = p.room; if (!r) return;
    if (m.type === 'leave') return leave(p);
    if (m.type === 'start' && !r.started && r.players[0] === p && r.players.length >= 2) return start(r);
    if (m.type === 'use_totem' && r.started && p.hp > 0 && (p.maxHp || 100) === 100) {
      p.maxHp = 105; p.hp = Math.min(105, p.hp + 5); battleState(r); send(p, { type: 'totem_used', hp: p.hp });
    }
    if (m.type === 'use_life' && r.started && p.hp > 0 && p.hp < (p.maxHp || 100)) {
      p.maxHp = 150; p.hp = 150; battleState(r); send(p, { type: 'life_used', hp: p.hp });
    }
    if (m.type === 'answer' && r.started && !r.finished && !p.answered && p.hp > 0 && m.step === r.step && Date.now() < r.deadline) {
      const q = r.questions[r.step]; if (!q.opts.includes(m.choice)) return;
      p.answered = true;
      if (m.choice === q.correct) {
        p.score += 10;
        const hit = new Set();
        r.players.forEach(enemy => { if (enemy !== p && enemy.hp > 0) { enemy.hp = Math.max(0, enemy.hp - 10); hit.add(enemy); } });
        send(p, { type: 'accepted', score: p.score, damage: 10 });
        battleState(r, hit);
      } else send(p, { type: 'accepted', score: p.score, damage: 0 });
      if (r.players.every(x => x.answered || x.hp <= 0)) advance(r);
    }
  });
});
server.listen(process.env.PORT || 3000, () => console.log(`War Word Battle server running on ${process.env.PORT || 3000}`));
