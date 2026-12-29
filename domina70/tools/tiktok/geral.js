// O vídeo de 30 segundos: cenas sem texto. Os textos de cada língua entram depois, em letras.cjs.
{
  const corta = (n, c, secs, mais = {}) => (CENAS[n] = { ...c, secs, texto: null, ...mais });
  const suave = (k) => k * k * (3 - 2 * k);
  corta('z-01', chefe('kraken', { seed: 3, zoom: 1.2, skip: .35 }), 2.2);
  CENAS['z-02'] = { secs: 3.6, arma(e) { e.inicio('gladiador', 37); e.passos(30 * 14); e.mapa = 1; e.cobre(); e.dy = -4; e.zoom = 1.15; e.abre(30); },
    quadro(e, t) { e.mapa = t < 1.5 ? 1 : t > 3 ? 0 : 1 - suave((t - 1.5) / 1.5); } };
  // procura o melhor pedaço de uma partida e volta até ele
  const acha = (e, h, s, de, ate, nota, antes) => { e.inicio(h, s); let best = -1, em = 0; const marcas = [];
    while (e.m.tick < ate * 30 && !e.m.over) { e.s.input = e.pensa(); const t = e.m.tick; e.s.advance(1 / 30 + 1e-9, (ev) => { for (const x of ev) { if (x.cells) e.st.ground.spread(x.cells, x.type === 'claim' ? x.empire : -1, x.x, x.y, true); const v = nota(x, e); if (v) marcas.push([t, v]); } }); }
    for (const [t, nt] of marcas) { if (nt < 6 || t < de * 30) continue; const n = marcas.filter(([u]) => u > t - antes * 30 && u <= t + 24).reduce((a, [, v]) => a + v, 0); if (n > best) [best, em] = [n, t]; }
    console.log('>', h, s, 'aos', em / 30, 'nota', best); e.inicio(h, s); e.corre(() => e.m.tick >= em - antes * 30); };
  CENAS['z-03'] = { secs: 2.6, arma(e) { acha(e, 'gladiador', 37, 6, 90, (x) => x.empire !== 0 ? 0 : x.type === 'claim' ? 6 : x.type === 'gather' ? 1 : 0, 1.7); e.zoom = 1.3; e.abre(); } };
  CENAS['z-04'] = { secs: 2.2, arma(e) { e.inicio('cavaleira', 3); const anda = () => Math.hypot(e.h.vx, e.h.vy) > 2; let n = 0; e.corre(() => { n = e.m.tick > 200 * 30 && e.bando().length >= 24 && anda() && !e.h.raft && !e.m.disaster ? n + 1 : 0; return n > 24; }); console.log('> bando', e.bando().length, e.m.tick / 30); e.zoom = 1.1; e.abre(); } };
  const FILAS = [['lobo', 'aranha', 'escorpiao'], ['dragao', 'urso', 'gorila'], ['naja', 'mamute'], ['tricera', 'rex']];
  CENAS['z-05'] = { secs: 4.2, async arma(e) { const { spawnUnit } = await import('/src/sim/units.ts'); e.inicio('cavaleira', 41); e.passos(60); const { m } = e, { w, h } = m.map; let best = -1e9, at = [0, 0];
      const nos = m.nodes.filter((n) => n.left > 0); for (let y = 16; y < h - 16; y++) for (let x = 6; x < w - 6; x++) { let n = 0; for (let j = -13; j <= 12; j++) for (let i = -5; i <= 5; i++) n += e.chao((y + j) * w + x + i) ? 1 : -4; for (const o of nos) if (Math.abs(o.x - x) < 5 && o.y > y - 10 && o.y < y + 12) n -= Math.abs(o.x - x) < 4 ? 6 : 1; if (n > best) [best, at] = [n, [x + .5, y + .5]]; }
      console.log('> campo', best, at); for (const u of m.units) if (u.kind !== 'hero' && Math.hypot(u.x - at[0], u.y - at[1]) < 16) u.alive = false;
      for (const o of m.nodes) if (Math.abs(o.x - at[0]) < 6 && Math.abs(o.y - at[1]) < 13) { o.left = 0; o.regrowAt = 1e9; o.x = -60; } for (const s of m.sites) if (Math.abs(s.x - at[0]) < 11 && Math.abs(s.y - at[1]) < 17) { s.x = -60; s.y = -60; } for (const b of e.s.bots) if (b) b.command = () => ({ dx: 0, dy: 0, tool: 'sword' }); for (const u of m.units) if (u.kind === 'hero' && u !== e.h && Math.hypot(u.x - at[0], u.y - at[1]) < 14) e.put(u, u.x < at[0] ? at[0] - 13 : at[0] + 13, u.y); m.setup.disasters = false; e.put(e.h, at[0], at[1] + 2);
      e.fila = []; let y = 2.2; for (const f of FILAS) { f.forEach((sp, i) => { const g = sp === 'rex', u = spawnUnit(m, 'beast', 0, at[0], at[1] + 4, sp, g); u.mood = 'calm'; u.hp = u.maxHp; e.fila.push([u, (i - (f.length - 1) / 2) * (f.length === 3 ? 2.6 : 4), y]); }); y += f.length === 3 ? 2.35 : 2.7; }
      const anda = () => { for (const [u, dx, dy] of e.fila) { const px = u.x, py = u.y; u.x = e.h.x + dx; u.y = e.h.y + dy; u.px = px; u.py = py; u.vx = e.h.vx; u.vy = e.h.vy; u.target = -1; u.path = null; } return { dx: 0, dy: -.32, tool: 'sword' }; };
      e.age = anda; e.zoom = 1.12; e.dy = 3.7; e.abre(20);
      e.nomes = () => e.fila.map(([u]) => { const p = e.st.toScreen(u.x, u.y); return [u.species, Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10]; }); } };
  corta('z-06', desastre('tsunami', { skip: .1, age: () => ({ dx: 0, dy: -1, tool: 'sword' }) }), 1.3); corta('z-07', CENAS['d-tornado'], 1.2, { arma(e) { desastre('tornado', { skip: .9, seed: 5, y: -2.4, hold: 1 }).arma(e); } }); corta('z-08', desastre('manada', { skip: 1.5, seed: 17, y: 0, hold: 1 }), 1.1);
  corta('z-09', chefe('colosso', { skip: .2 }), .9); corta('z-10', chefe('geleira', { seed: 5, skip: .5 }), .9); corta('z-11', chefe('brasa', { seed: 11, skip: .4 }), .9); corta('z-12', chefe('verme', { seed: 17, skip: 1.7 }), .9);
  CENAS['z-13'] = { secs: 2.4, arma(e) { CENAS['f-1'].arma(e, 1.75); } };
  CENAS['m-2'] = { secs: 5.6, arma(e) { CENAS['m-1'].arma(e); const de = Math.floor(e.fimT * .45); e.de = de; e.corre(() => e.m.tick >= de); e.cobre(); e.dy = -4; e.quadro(1); },
    quadro(e, t) { const n = Math.floor(e.de + (e.fimT - e.de) * Math.min(1, t / 3.1)) - e.m.tick; if (n > 0) e.passos(n); } };
  CENAS['t-9'] = { ...CENAS['t-0'], secs: 30.2 };
}
