// cada cena: secs, arma(env) prepara, quadro(env,t) opcional; texto: [de, ate, html, top]
const perto = (e, x, y, r) => { const { m } = e, w = m.map.w; let n = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) n += e.chao(Math.floor(y + j) * w + Math.floor(x + i)) ? 1 : 0; return n / ((2 * r + 1) ** 2); };
var desastre = (kind, o = {}) => ({ secs: o.secs ?? 2.8, arma(e) {
  e.inicio(o.hero ?? 'cavaleira', o.seed ?? 3); e.corre(() => e.m.tick > (o.at ?? 230) * 30 && !e.m.disaster && !e.m.boss && e.h.alive && !e.h.raft && perto(e, e.h.x, e.h.y, 5) > .8);
  e.m.setup.boss = false; e.m.boss = null; e.m.disaster = null;
  const D = e.dis.start(e.m, kind, { x: e.h.x + (o.x ?? 0), y: e.h.y + (o.y ?? -2), by: -1 });
  e.D = D; if (o.path) D.path = [{ x: e.h.x + o.path[0], y: e.h.y + o.path[1] }, ...D.path];
  const hold = () => ({ dx: 0, dy: 0, tool: 'sword' }); if (kind === 'tsunami') return onda(e, o, hold);
  e.passos(Math.max(0, D.from - e.m.tick + Math.round((o.skip ?? 0) * 30)), hold);
  if (o.hold) e.age = hold; if (o.age) e.age = () => o.age(e); e.zoom = o.zoom ?? 1.15; e.abre(); } });
const onda = (e, o, hold) => { const { m } = e, { w } = m.map;
  for (let i = 0; i < 80 && !(m.disaster?.kind === 'tsunami' && m.disaster.side === 1); i++) e.dis.start(m, 'tsunami'); m.events.length = 0;
  const f = e.dis.frontOf(m, m.disaster); let best = -Infinity, at = 0;
  for (let i = 0; i < f.length; i++) { if (f[i] < .3 || f[i] > .6 || !e.chao(i) || !e.chao(i - w) || !e.chao(i - 2 * w)) continue; let L = 0;
    for (let y = -8; y <= 6; y++) for (let x = -4; x <= 4; x++) L += e.chao(i + y * w + x) && f[i + y * w + x] < 1 ? 1 : -3;
    for (let x = -4; x <= 4; x++) L -= f[i + x] < 1 ? Math.abs(f[i + x] - f[i]) * 400 : 60; if (L > best) [best, at] = [L, i]; }
  e.junta(at % w + .5, Math.floor(at / w) - 2.5); const quando = m.disaster.from + (f[at] * m.cfg.disasters.tsunami.riseSec + (o.skip ?? 0)) * 30;
  while (m.tick < quando) e.passos(1, hold); e.age = () => o.age(e); e.zoom = o.zoom ?? 1.1; e.abre(); };
var chefe = (kind, o = {}) => ({ secs: o.secs ?? 2.6, arma(e) {
  e.inicio(o.hero ?? 'gladiador', o.seed ?? 3); e.corre(() => e.m.tick > (o.at ?? 300) * 30 && !e.m.disaster && e.h.alive && !e.h.raft && e.me.alive && e.bando().length > 12 && perto(e, e.h.x, e.h.y, 5) > .9);
  e.m.disaster = null; e.m.boss = null; e.m.setup.boss = true; e.m.setup.disasters = false;
  let at; if (kind !== 'kraken') at = { x: e.h.x, y: e.h.y - 3 };
  const b = e.boss.summon(e.m, kind, at); e.b = b;
  if (kind === 'kraken') { const { w } = e.m.map; let best = 1e9, c; for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const X = Math.floor(b.x + x), Y = Math.floor(b.y + y); if (perto(e, X, Y, 1) === 1) { const k = Math.hypot(x, y) - (y > 0 ? 3 : 0); if (k < best) { best = k; c = [X + .5, Y + .5]; } } } e.junta(...c); }
  b.from = e.m.tick + Math.round((o.born ?? .25) * 30); b.nextAt = b.from + Math.round((o.hit ?? .8) * 30);
  e.passos(Math.max(0, Math.round((o.skip ?? 0) * 30)), () => e.luta());
  e.age = () => e.luta(); e.zoom = o.zoom ?? 1.25; e.abre(); } });
window.CENAS = {
  'd-tsunami': desastre('tsunami', { skip: -.9, age: () => ({ dx: 0, dy: -1, tool: 'sword' }) }),
  'd-meteoros': desastre('meteoros', { skip: .3, seed: 11, y: -1, hold: 1 }),
  'd-tornado': desastre('tornado', { skip: .4, seed: 5, y: -3, hold: 1 }),
  'd-nevasca': desastre('nevasca', { skip: 2, seed: 8, y: 0, hold: 1 }),
  'd-manada': desastre('manada', { skip: .3, seed: 17, y: 0, hold: 1 }),
  'b-colosso': chefe('colosso'), 'b-geleira': chefe('geleira', { seed: 5 }), 'b-brasa': chefe('brasa', { seed: 11 }), 'b-verme': chefe('verme', { seed: 17 }), 'b-kraken': chefe('kraken', { seed: 3, secs: 3.4 }),
  'k-1': { ...chefe('kraken', { seed: 3, secs: 4.6, zoom: 1.15 }) },
  'k-2': (() => { const c = chefe('kraken', { seed: 3, secs: 6.8, zoom: 1.15, skip: 6 }); const arma = c.arma; c.arma = (e) => { arma(e); const u = e.m.byId.get(e.b.unit); u.hp = u.maxHp * (e.m.cfg.boss.weakAt + .02); e.me.food = 400; e.kr = u; e.gasta = 0;
      e.age = () => { const { h, m } = e, ox = m.byId.get(e.b.unit) ?? u; if (h.mount >= 0) { if (m.tick < e.sobe + 50) return { dx: 0.15, dy: 1, tool: 'sword' }; const c = e.pensa(); c.dash = false; return Math.hypot(c.dx, c.dy) > .2 ? c : { ...c, dx: .3, dy: 1 }; } if (ox.owner === 0) { e.calmo ??= m.tick; if (m.tick > e.calmo + 10) { e.mv.climb(m, h, ox); e.sobe = m.tick; } return { dx: 0, dy: 0, tool: 'sword' }; } if (ox.mood === 'weak' && m.boss && !e.gasta) { e.gasta = 1; m.boss.tame[0] = .4; } const fr = ox.mood === 'weak' && ox.owner !== 0; const dx = (fr ? ox.tameX : ox.x) - h.x, dy = (fr ? ox.tameY : ox.y + (ox.owner === 0 ? 0 : 1.4)) - h.y, r = Math.hypot(dx, dy); return { dx: r > .25 ? dx / r : 0, dy: r > .25 ? dy / r : 0, tool: 'sword', dash: ox.owner === 0 && r < 2.4 && m.tick % 6 === 0 }; }; };
      c.quadro = (e, t, i) => { if (i % 15 === 0) console.log('>', t.toFixed(1), e.kr.mood, e.kr.owner, Math.round(e.kr.hp), 'mount', e.h.mount, 'food', e.me.food); }; return c; })(),
  'f-1': { secs: 6.5, arma(e, antes = 2.6) { let ok = 0, at = 0; for (const [h, s] of [['gladiador', 3], ['cavaleira', 3], ['cavaleira', 11], ['gladiador', 5]]) { e.inicio(h, s); let n = e.m.empires.filter((x) => x.alive).length;
      while (!e.m.over && e.m.tick < 30 * 700) { const antes = e.m.empires.map((x) => x.alive); e.passos(1); const caiu = e.m.empires.findIndex((x, i) => i && antes[i] && !x.alive); if (caiu > 0) { const c = e.m.sites[e.m.empires[caiu].throneSite]; if (Math.hypot(c.x - e.h.x, c.y - e.h.y) < 6) { at = e.m.tick; ok = 1; break; } } }
      if (ok) { e.inicio(h, s); console.log('> casa', h, s, at / 30); e.corre(() => e.m.tick >= at - 30 * antes); break; } } e.zoom = 1.1; e.abre(); } },
  'm-1': { secs: 13, arma(e) { let fim = 0; for (const [h, s] of [['gladiador', 37], ['cavaleira', 41], ['cavaleira', 30]]) { e.inicio(h, s); e.corre(() => e.m.tick > 30 * 1000); console.log('>', h, s, e.m.tick / 30, e.m.outcome?.winner ?? e.m.winner, e.me.cells / e.m.map.conquerable); if (e.me.alive && e.me.cells / e.m.map.conquerable > .6) { fim = e.m.tick; e.inicio(h, s); break; } }
      e.fimT = fim - 20; e.mapa = 1; const c = e.st.cameras.main, W = e.m.map.w * 64, H = e.m.map.h * 64; e.fit = Math.min(c.width / W, c.height * .74 / H) * 1.16; e.dy = -6; e.abre(); },
      quadro(e, t) { const alvo = Math.floor(e.fimT * Math.min(1, t / 11.6)); const n = alvo - e.m.tick; if (n > 0) e.passos(n); } },
};

const T = (n, x) => { CENAS[n].texto = x; };
const fila = (p, l, gancho, fim) => l.forEach(([id, nome], i) => { const s = CENAS[p + id].secs, r = `<span class="n">${i + 1}/5</span><br><b>${nome}</b>`;
  T(p + id, i === 0 ? [[0, 1.5, gancho, 96, 1], [1.5, 9, r, 96]] : i === 4 ? [[0, s - 1.9, r, 96], [s - 1.9, 9, fim, 96]] : [[0, 9, r, 96]]); });
CENAS['b-colosso'].secs = 3.4; CENAS['d-tsunami'].secs = 3.4; CENAS['b-kraken'].secs = 4.2; CENAS['d-manada'].secs = 4.2;
fila('b-', [['colosso', 'Stone Colossus'], ['geleira', 'Ice Titan'], ['brasa', 'Dragon King'], ['verme', 'Dune Worm'], ['kraken', 'The Kraken']], '5 bosses hide<br>in my game', 'Which one would<br>you <b>NOT</b> fight?');
fila('d-', [['tsunami', 'Tsunami'], ['meteoros', 'Meteors'], ['tornado', 'Tornado'], ['nevasca', 'Blizzard'], ['manada', 'Stampede']], 'My game wants<br>you <b>dead</b>', 'Which one gets<br>you <b>first</b>?');
T('k-1', [[0, 2.3, 'I found a <b>KRAKEN</b><br>in the sea', 96, 1], [2.3, 9, 'so I picked<br>a fight', 96]]);
T('k-2', [[0, .9, 'so I picked<br>a fight', 96, 1], [.9, 3.3, 'It gave up.<br>So I <b>fed</b> it', 96], [3.3, 9, 'Now I <b>RIDE</b> it', 96]]);
T('f-1', [[0, 1.7, 'Never leave your<br>house <b>alone</b>', 110, 1], [1.7, 2.7, 'Wait for it...', 110], [2.7, 9, 'Their house falls,<br>their land is <b>MINE</b>', 110]]);
T('m-1', [[0, 3, 'A 7-minute war<br>in <b>12 seconds</b>', 110, 1], [3, 6.5, 'I am the <b style="color:#7aa2ff">blue</b> one', 110], [6.5, 11.4, 'Watch the bottom', 110], [11.4, 19, 'Every rival is <b>GONE</b>', 110]]);
for (const [i, [h, sd, k]] of [['gladiador', 3, 'kraken'], ['cavaleira', 3, 'colosso'], ['arqueira', 11, 'brasa'], ['gladiador', 5, 'verme'], ['cavaleira', 17, 'geleira']].entries()) CENAS['t-' + i] = { ...chefe(k, { hero: h, seed: sd, secs: 17 }), trilha: 1 };
