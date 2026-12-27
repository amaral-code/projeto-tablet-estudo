/**
 * Os momentos das capturas da loja. É sempre o jogo de verdade: o piloto de teste joga uma partida inteira da mesma
 * semente até o minuto pedido, a cena é arrumada (quem está perto de quê) e as regras correm dali em diante.
 * `stop`: quantos segundos de jogo depois da arrumação a foto é tirada; com `after`, depois que a casa cai ou o bicho
 * entra para o bando.
 */
export const SCENES = [
  { id: 'terra', pt: 'Tome 80% do mapa', en: 'Take 80% of the map', ink: 0, seed: 3, hero: 'gladiador', at: 641, stop: 2.4 },
  { id: 'chefe', pt: 'Um chefe secreto acorda no meio da partida', en: 'A secret boss wakes up mid-match', ink: 3, seed: 3, hero: 'gladiador', at: 452, play: 'boss', stop: 5.5 },
  { id: 'onda', pt: 'O tsunami vem aí. Corra!', en: 'Tsunami incoming. Run!', ink: 5, seed: 8, hero: 'cavaleira', at: 505, play: 'flee', stop: 0.7 },
  { id: 'casa', pt: 'Derrube a casa dos rivais', en: 'Bring down rival houses', ink: 4, seed: 3, hero: 'gladiador', at: 603, play: 'pilot', after: 'casa', stop: 0.45 },
  { id: 'bicho', pt: 'Dome até um dragão gigante', en: 'Tame even a giant dragon', ink: 1, seed: 8, hero: 'cavaleira', at: 251, play: 'pilot', after: 'bicho', stop: 0.8 },
  { id: 'herois', pt: '17 personagens, cada um com seus poderes', en: '17 characters, each with their own powers', ink: 0, shop: 'maga' },
  { id: 'cartas', pt: 'Junte relíquias que se combinam', en: 'Stack relics that work together', ink: 2, seed: 3, hero: 'gladiador', at: 385, play: 'pilot', cards: true },
  { id: 'inicio', pt: 'Partida completa ou rápida, de 5 minutos', en: 'Full match, or a quick 5-minute one', ink: 1, title: true },
];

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
  Object.assign(a.save, { matches: 20, wins: 4, gold: 620, hero: c.hero ?? 'novato', outfit: 0, owned: outfits, quality: 'high', seen });
  a.useSettings();
  d.stage.adapt = false;
  if (c.title) return a.writeTitle();
  if (c.shop) {
    a.shop.open('heroes', c.shop);
    return;
  }
  sharp(1);
  a.start(c.seed);
  d.stage.running = false;
  const m = a.current.match;
  const me = m.empires[0];
  const pilot = new d.Bot(0, d.BOT_PROFILES.equilibrado, 'normal', 5);
  while (!m.over && me.alive && m.tick < c.at * 30) {
    a.current.input = { ...pilot.command(m) };
    a.current.advance(1 / 30 + 1e-9, () => {});
  }
  lap('regras');
  // Só as regras correram até aqui, que é dez vezes mais rápido. O desenho começa agora, como numa partida continuada.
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
    const b = summon(m, 'colosso', { x: h.x, y: h.y - 2.6 });
    b.from = m.tick + 6;
    foe = b;
  }
  if (c.play === 'flee') {
    const { frontOf } = await import('/src/sim/disasters.ts');
    const { LAND } = await import('/src/sim/types.ts');
    const f = frontOf(m, m.disaster);
    const { w } = m.map;
    const dry = (i) => m.map.terrain[i] === LAND;
    // Um lugar no meio do caminho da onda, com bastante chão em volta.
    let best = -1;
    let at = 0;
    for (let i = 0; i < f.length; i++) {
      if (f[i] < 0.35 || f[i] > 0.6 || !dry(i) || !dry(i - w) || !dry(i - 2 * w)) continue;
      let land = 0;
      for (let y = -7; y <= 7; y++) for (let x = -4; x <= 4; x++) land += dry(i + y * w + x) ? 1 : 0;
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
    document.querySelector('.combo-banner').classList.remove('on');
  };
  clear();
  const count = () => (c.after === 'casa' ? -m.empires.filter((e) => e.alive).length : m.units.filter((u) => u.alive && u.owner === 0 && u.kind === 'beast').length);
  let was = count();
  if (c.after) stop = Infinity;
  d.stage.camX = h.x;
  d.stage.camY = h.y;
  d.stage.running = true;
  for (;;) {
    await wait(15);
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
