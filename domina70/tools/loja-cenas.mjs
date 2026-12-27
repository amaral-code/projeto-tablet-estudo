/**
 * Os momentos das capturas da loja. É sempre o jogo de verdade: o piloto de teste joga partidas inteiras (`tries`: herói
 * e semente) até achar o momento pedido em `find`, a cena é arrumada (quem está perto de quê) e as regras correm dali em
 * diante. Mudaram as regras e a cena não aparece mais? O programa passa para a próxima partida da lista.
 * `stop`: quantos segundos de jogo depois da arrumação a foto é tirada; com `after`, depois que a casa cai ou o bicho
 * entra para o bando.
 */
const TRIES = ['gladiador 5', 'cavaleira 3', 'gladiador 3', 'cavaleira 11', 'cavaleira 5', 'arqueira 3', 'cavaleira 17', 'arqueira 11', 'arqueira 2', 'gladiador 20', 'cavaleira 8', 'arqueira 17'];
export const SCENES = [
  { id: 'terra', pt: 'Tome 80% do mapa', en: 'Take 80% of the map', ink: 0, find: { share: 0.34, troops: 16 }, stop: 2.4, tries: ['cavaleira 3', 'gladiador 3', ...TRIES] },
  { id: 'chefe', pt: 'Um chefe secreto acorda no meio da partida', en: 'A secret boss wakes up mid-match', ink: 3, find: { share: 0.28, troops: 16, giants: 1 }, play: 'boss', stop: 5.5, tries: ['gladiador 3', 'cavaleira 5', ...TRIES] },
  { id: 'onda', pt: 'O tsunami vem aí. Corra!', en: 'Tsunami incoming. Run!', ink: 5, find: { share: 0.2, troops: 16 }, play: 'flee', stop: 0.7 },
  { id: 'casa', pt: 'Derrube a casa dos rivais', en: 'Bring down rival houses', ink: 4, find: { event: 'casa', troops: 14 }, stop: 0.45, tries: ['gladiador 3', ...TRIES] },
  { id: 'bicho', pt: 'Dome feras gigantes', en: 'Tame giant beasts', ink: 1, find: { event: 'bicho', troops: 9 }, stop: 0.8, tries: ['arqueira 3', 'arqueira 11', ...TRIES] },
  { id: 'herois', pt: '17 personagens, cada um com seus poderes', en: '17 characters, each with their own powers', ink: 0, shop: 'maga' },
  { id: 'cartas', pt: 'Junte relíquias que se combinam', en: 'Stack relics that work together', ink: 2, find: { offer: 3 }, cards: true },
  { id: 'inicio', pt: 'Partida completa ou rápida, de uns 5 minutos', en: 'Full match, or a quick one of about 5 min', ink: 1, title: true },
].map((c) => ({ tries: TRIES, after: c.find?.event, ...c }));

/** Arruma e congela uma cena. Roda dentro da página do jogo. */
export async function stageScene(c) {
  const d = window.domina;
  const a = d.app;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // Enquanto a cena anda, a imagem é leve; ela só fica nítida para a foto.
  const sharp = (k) => {
    Object.defineProperty(window, 'devicePixelRatio', { value: k, configurable: true });
    window.dispatchEvent(new Event('resize'));
  };
  const full = window.devicePixelRatio;
  const t0 = performance.now();
  const lap = (what) => console.log(`${c.id} ${what} ${Math.round((performance.now() - t0) / 1000)} s`);
  const outfits = ['novato-0', 'padeiro-0', 'lenhadora-0', 'gladiador-0', 'arqueira-0', 'cavaleira-0', 'maga-0', 'maga-1'];
  const seen = ['hintDash', 'hintRide', 'hintPower', 'hintOrb', 'hintWeapon', 'hintBed', 'merchant', 'gift', 'raft', 'nap', 'road', 'bridge', 'ram', 'feast', 'evolve'];
  Object.assign(a.save, { matches: 20, wins: 4, gold: 620, hero: 'novato', outfit: 0, owned: outfits, quality: 'high', seen });
  a.useSettings();
  d.stage.adapt = false;
  if (c.title) return a.writeTitle();
  if (c.shop) {
    a.shop.open('heroes', c.shop);
    return;
  }
  sharp(1);
  // Só as regras, sem desenho: uma partida de 12 minutos passa em segundos.
  const run = (hero, seed, until) => {
    // A terceira partida da vida: rivais ainda mansos, e o piloto chega longe com bastante gente.
    a.save.matches = 2;
    a.save.hero = hero;
    a.start(seed);
    d.stage.running = false;
    const m = a.current.match;
    const me = m.empires[0];
    const pilot = new d.Bot(0, d.BOT_PROFILES.equilibrado, 'normal', 5);
    const seenNow = { casa: false, bicho: false };
    while (!m.over && me.alive) {
      a.current.input = { ...pilot.command(m) };
      a.current.advance(1 / 30 + 1e-9, (ev) => {
        for (const e of ev) {
          if (e.type === 'eliminated' && e.by === 0) seenNow.casa = true;
          if (e.type === 'tame' && e.empire === 0 && m.byId.get(e.unit)?.giant) seenNow.bicho = true;
        }
      });
      if (m.over || !me.alive) break;
      if (until(m, me, seenNow)) return { m, me, pilot };
      if (m.tick > 30 * 60 * 14) break;
      seenNow.casa = seenNow.bicho = false;
    }
    return null;
  };
  const f = c.find;
  const good = (m, me, now) =>
    (!f.event || now[f.event]) &&
    // Com dois impérios só, a câmera já se afasta para o fim da partida.
    m.empires.filter((e) => e.alive).length >= 3 &&
    (!f.offer || (me.offer && me.relics.length >= f.offer)) &&
    me.soldiers >= (f.troops ?? 0) &&
    me.cells / m.map.conquerable >= (f.share ?? 0) &&
    m.units.filter((u) => u.alive && u.owner === 0 && u.giant).length >= (f.giants ?? 0) &&
    (f.offer || !me.offer) &&
    (f.event || f.offer || (!m.disaster && !m.boss && !m.wave && m.byId.get(me.heroId).alive && !m.byId.get(me.heroId).raft));
  let found = null;
  for (const one of c.tries.slice(c.skip ?? 0)) {
    const [hero, seed] = one.split(' ');
    found = run(hero, Number(seed), good);
    if (!found) continue;
    // Para ver acontecer, volta um segundo e meio antes. O resto da partida é igual, passo a passo.
    if (f.event || f.offer) found = run(hero, Number(seed), ((at) => (m) => m.tick >= at)(found.m.tick - 45));
    lap(`${one}, aos ${Math.round(found.m.tick / 30)} s`);
    break;
  }
  if (!found) throw new Error(`nenhuma partida da lista tem a cena ${c.id}`);
  const { m, me, pilot } = found;
  lap('regras');
  // O desenho começa agora, como numa partida continuada.
  d.stage.open(a.current, 0);
  const h = m.byId.get(me.heroId);
  const pack = m.units.filter((u) => u.alive && u.owner === 0 && u.id !== h.id);
  const put = (u, x, y) => Object.assign(u, { x, y, px: x, py: y });
  const gather = (x, y) => {
    put(h, x, y);
    pack.forEach((u, i) => put(u, x + Math.cos(i * 2.4) * (1.1 + i * 0.1), y + Math.sin(i * 2.4) * (0.9 + i * 0.09)));
  };
  let foe = null;
  // Sem rival atrás do chefe: o jogo o deixa transparente quando ele tapa um.
  const shoo = () => {
    for (const u of m.units) if (foe && u.owner > 0 && Math.hypot(u.x - h.x, u.y - h.y + 3) < 8) put(u, u.x < h.x ? h.x - 13 : h.x + 13, u.y);
  };
  let stop = m.tick + c.stop * 30;
  if (c.play === 'boss') {
    const { summon } = await import('/src/sim/boss.ts');
    m.disaster = null;
    m.boss = null;
    // Chefe só vem da quarta partida da vida em diante, e esta é a terceira.
    m.setup.boss = true;
    const b = summon(m, 'colosso', { x: h.x, y: h.y - 2.6 });
    b.from = m.tick + 6;
    foe = b;
  }
  if (c.play === 'flee') {
    const { frontOf, start } = await import('/src/sim/disasters.ts');
    const { LAND } = await import('/src/sim/types.ts');
    // A onda que vem de baixo: é a que corre atrás de quem sobe a tela.
    m.boss = null;
    for (let i = 0; i < 60 && !(m.disaster?.kind === 'tsunami' && m.disaster.side === 1); i++) start(m, 'tsunami');
    m.events.length = 0;
    const f = frontOf(m, m.disaster);
    const { w } = m.map;
    const dry = (i) => m.map.terrain[i] === LAND;
    // Um lugar no meio do caminho da onda, com bastante chão em volta.
    let best = -Infinity;
    let at = 0;
    for (let i = 0; i < f.length; i++) {
      if (f[i] < 0.35 || f[i] > 0.6 || !dry(i) || !dry(i - w) || !dry(i - 2 * w)) continue;
      let land = 0;
      for (let y = -7; y <= 7; y++) for (let x = -4; x <= 4; x++) land += dry(i + y * w + x) && f[i + y * w + x] < 1 ? 1 : -3;
      // A frente da onda vem ondulada: quanto mais reta neste pedaço, mais ela aparece na foto.
      for (let x = -4; x <= 4; x++) land -= f[i + x] < 1 ? Math.abs(f[i + x] - f[i]) * 400 : 60;
      if (land > best) [best, at] = [land, i];
    }
    gather((at % w) + 0.5, Math.floor(at / w) - 3.5);
    stop = m.disaster.from + (f[at] * m.cfg.disasters.tsunami.riseSec + c.stop) * 30;
    while (m.tick < stop - 14) {
      a.current.input = { dx: 0, dy: 0, tool: 'sword' };
      a.current.advance(1 / 30 + 1e-9, (ev) => d.stage.react(ev));
    }
  }
  a.controls.read = () => {
    if (c.play === 'boss') {
      const u = m.byId.get(foe.unit);
      const dx = u ? u.x - h.x : 0;
      const dy = u ? u.y + 1.5 - h.y : 0;
      const far = Math.hypot(dx, dy);
      return { dx: far > 0.7 ? dx / far : 0, dy: far > 0.7 ? dy / far : 0, tool: 'sword', power: m.tick >= me.powerAt };
    }
    if (c.play === 'flee') return { dx: 0, dy: -1, tool: 'sword' };
    return { ...pilot.command(m) };
  };
  // Recado velho, de coisa que aconteceu durante o avanço, não entra na foto.
  const clear = () => {
    document.querySelector('.toasts').replaceChildren();
    a.hud.now = null;
    a.hud.queue = [];
    document.querySelector('.combo-banner').classList.remove('on');
  };
  clear();
  // A escolha de relíquia pararia a partida bem na hora da foto: ela espera.
  if (!c.cards) a.offer = () => {};
  const count = () => (c.after === 'casa' ? -m.empires.filter((e) => e.alive).length : m.units.filter((u) => u.alive && u.owner === 0 && u.kind === 'beast').length);
  let was = count();
  if (c.after) stop = Infinity;
  d.stage.camX = h.x;
  d.stage.camY = h.y;
  d.stage.running = true;
  const late = m.tick + 30 * 15;
  const limit = performance.now() + 60_000;
  for (;;) {
    await wait(15);
    if (m.tick > late || m.over || performance.now() > limit) throw new Error(`a cena ${c.id} não aconteceu`);
    shoo();
    if (c.cards ? document.querySelector('.relics.on') : m.tick >= stop) break;
    if (stop === Infinity) {
      if (count() > was) stop = m.tick + c.stop * 30;
      else clear();
      was = Math.min(was, count());
    } else if (!c.cards && !c.after && m.tick < stop - 20) clear();
  }
  if (c.cards) await wait(900);
  lap('cena');
  d.stage.running = false;
  sharp(full);
  await wait(600);
  lap('pronta');
}
