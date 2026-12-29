// Roda dentro da página: relógio próprio, som em arquivo, cenas do jogo de verdade.
window.preparar = async (nome, secs, trilha) => {
  const d = window.domina, a = d.app, st = d.stage, g = st.game;
  const boss = await import('/src/sim/boss.ts'), dis = await import('/src/sim/disasters.ts'), T = await import('/src/sim/types.ts');
  g.loop.stop();
  // tempo de mentira: recados e animações andam com os quadros, não com o relógio da máquina
  let now = 1000, id = 1e6; const q = new Map();
  window.setTimeout = (f, ms = 0, ...r) => { q.set(++id, { f: () => f(...r), at: now + ms }); return id; };
  const ct = window.clearTimeout.bind(window); window.clearTimeout = (i) => { if (!q.delete(i)) ct(i); };
  window.requestAnimationFrame = (f) => window.setTimeout(() => f(now), 16);
  performance.now = () => now;
  const relogio = (ms) => { now += ms; for (const [i, t] of [...q]) if (t.at <= now) { q.delete(i); t.f(); }
    for (const n of document.getAnimations()) { if (n.playState === 'finished') continue; try { n.pause(); n._t = (n._t ?? 0) + ms; const e = n.effect.getComputedTiming().endTime; if (n._t >= e) n.finish(); else n.currentTime = n._t; } catch {} } };
  a.save.level = 'facil'; a.save.difficulty = 'facil'; a.save.matches = 2; a.save.wins = 4; a.save.quality = 'high'; a.save.music = !!trilha; a.save.sound = !trilha;
  a.save.seen = ['hintDash','hintRide','hintPower','hintOrb','hintWeapon','hintBed','merchant','gift','raft','nap','road','bridge','ram','feast','evolve'];
  a.useSettings(); st.adapt = false; a.offer = () => {}; Object.defineProperty(a, 'armNo', { get: () => true, set() {} });
  st.shakeOn = false; Object.defineProperty(st, 'guide', { get: () => null, set() {} }); Object.defineProperty(st, 'teach', { get: () => false, set() {} }); for (const k of ['drawMarkers','moveMarkers','drawArrows']) if (st[k]) st[k] = () => {};
  const css = document.createElement('style');
  css.textContent = `.hint,.toasts,.left,.tool,.spare,.picks,.pause,.to-map,.clock,.my-relics,.combo-banner,.rise,.stick,.joy,.herald,.below,.buffs,.to-bag,.to-wheel,.pins,.fallen,.goal-text,.boss-bar,[class*=herald],[class*=pin]{display:none!important}
  ${nome.startsWith('k') || nome.startsWith('b-') || nome.startsWith('d-') || nome.startsWith('z-') ? '.hud{display:none!important}' : ''}
  #marca{position:fixed;left:0;right:0;top:575px;z-index:99998;text-align:center;font:34px Lalezar;color:#ffc21a;-webkit-text-stroke:8px #1b1a2e;paint-order:stroke fill}
  #tx{position:fixed;inset:0;z-index:99999;pointer-events:none;font-family:Lalezar,sans-serif;color:#fff;text-align:center}
  #tx div{position:absolute;left:22px;right:22px;font-size:47px;line-height:.98;letter-spacing:.2px;-webkit-text-stroke:10px #1b1a2e;paint-order:stroke fill;text-shadow:0 5px 0 #1b1a2e}
  #tx div b{font-weight:400;color:#ffc21a} #tx .n{font-size:30px;-webkit-text-stroke-width:8px}`;
  css.textContent += `body > *:not(:has(canvas)):not(#tx):not(#marca), .overlay{} body *:not(canvas):not(#tx):not(#tx *):not(#marca):not(:has(canvas)):not(:has(#tx)){visibility:hidden}`; if (/^(m|f)-/.test(nome)) css.textContent += `.race,.race *,.pct,.pct *{visibility:visible!important} .pct{position:fixed!important;left:0;right:0;top:34px;justify-content:center;text-align:center;transform:none!important}`; document.head.append(css);
  const tx = document.createElement('div'); tx.id = 'tx'; document.body.append(tx);
  const mk = document.createElement('div'); mk.id = 'marca'; mk.textContent = 'TERRABOOM'; tx.after(mk); const env = window.env = { mv: await import('/src/sim/move.ts'), d, a, st, g, boss, dis, T, zoom: 1, dx: 0, dy: 0, mapa: 0, nomes: null };
  env.cobre = () => { const c = cam(); env.fit = Math.min(c.width / (env.m.map.w * 64), c.height * .74 / (env.m.map.h * 64)) * 1.16; };
  if (/^z-|^m-2/.test(nome)) mk.remove();
  const cam = () => st.cameras.main;
  env.inicio = (hero, seed) => {
    a.save.hero = hero; a.save.owned = [...new Set([...(a.save.owned ?? []), hero + '-0'])];
    a.save.matches = 2; a.start(seed); st.running = false; g.loop.stop();
    env.s = a.current; env.m = env.s.match; env.me = env.m.empires[0]; env.h = env.m.byId.get(env.me.heroId);
    env.pilot = new d.Bot(0, d.BOT_PROFILES.equilibrado, 'normal', 5);
    env.pensa = () => { const c = { ...env.pilot.command(env.m) }; if (env.me.offer) c.pick = 0; return c; };
    a.moved = true;
    const c = cam(); if (!c._z) { c._z = c.setZoom.bind(c); c.setZoom = (z) => { env.perto = z * env.zoom; c._z(env.perto); }; const o = c.centerOn.bind(c);
      c.centerOn = (x, y) => { if (env.mapa) { const m = env.m, k = env.mapa, n = env.perto, z = Math.pow(n, 1 - k) * Math.pow(env.fit, k), w = k === 1 ? 1 : (1 / z - 1 / n) / (1 / env.fit - 1 / n); c._z(z); return o(x + (m.map.w * 32 - x) * w, y + (m.map.h * 32 + env.dy * env.cell - y) * w); } return o(x + env.dx * env.cell, y + env.dy * env.cell); }; }
  };
  const pinta = (ev) => { for (const e of ev) if (e.cells) st.ground.spread(e.cells, e.type === 'claim' ? e.empire : -1, e.x, e.y, true); };
  env.corre = (ate) => { while (!ate() && !env.m.over) { env.s.input = env.pensa(); env.s.advance(1 / 30 + 1e-9, pinta); } };
  env.passos = (n, cmd) => { for (let i = 0; i < n && !env.m.over; i++) { env.s.input = cmd ? cmd() : env.pensa(); env.s.advance(1 / 30 + 1e-9, pinta); } };
  env.abre = (pre = 12) => { st.open(env.s, 0); st.ground.update(20); let seen = -1, cmd; const read = () => { if (env.m.tick !== seen) { seen = env.m.tick; cmd = env.age ? env.age() : env.pensa(); } return cmd; }; a.controls.read = read; env.s.input = read(); st.camX = env.h.x; st.camY = env.h.y; for (let i = 0; i < pre; i++) env.quadro(33.34); };
  env.bando = () => env.m.units.filter((u) => u.alive && u.owner === 0 && u.id !== env.h.id);
  const put = (u, x, y) => Object.assign(u, { x, y, px: x, py: y }); env.put = put;
  env.junta = (x, y) => { put(env.h, x, y); env.bando().forEach((u, i) => put(u, x + Math.cos(i * 2.4) * (1 + i * .1), y + Math.sin(i * 2.4) * (.9 + i * .09))); };
  env.chao = (i) => env.m.map.terrain[i] === T.LAND;
  let time = 1e5;
  env.quadro = (ms) => { if (a.relics.isOpen) a.relics.close(); st.running = a.playing !== false; time += ms; relogio(ms); g.step(time, ms); const pc = document.querySelector('.pct strong'); if (pc) pc.textContent = Math.floor(100 * env.me.cells / env.m.map.conquerable); };
  env.texto = (html, top, t) => { // entra com um pulo, sem piscar
    let e = tx.firstChild; if (!html) { tx.replaceChildren(); return; }
    if (!e || e._h !== html) { tx.innerHTML = `<div>${html}</div>`; e = tx.firstChild; e._h = html; e.style.top = top + 'px'; }
    const k = Math.min(1, t / .22), s = k < 1 ? .6 + .4 * (1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2)) : 1; e.style.transform = `scale(${s})`; e.style.opacity = Math.min(1, t / .08);
  };
  // som para arquivo
  const R = 48000, off = new OfflineAudioContext(2, Math.ceil((secs + .5) * R), R);
  env.liga = () => { const C = window.AudioContext; window.AudioContext = function () { return off; }; Object.defineProperty(off, 'state', { get: () => 'running', configurable: true }); a.sound.greeted = true; a.sound.unlock(a.save); window.AudioContext = C; if (env.s) a.sound.reset(env.s.plan.seed); };
  env.proximo = (t) => off.suspend(t);
  env.anda = () => OfflineAudioContext.prototype.resume.call(off);
  env.render = () => { env.fim = off.startRendering(); };
  env.wav = async () => { const b = await env.fim, L = b.getChannelData(0), Rr = b.getChannelData(1), n = Math.round(secs * R), o = new Int16Array(n * 2); for (let i = 0; i < n; i++) { o[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; o[2 * i + 1] = Math.max(-1, Math.min(1, Rr[i])) * 32767; } const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
};
