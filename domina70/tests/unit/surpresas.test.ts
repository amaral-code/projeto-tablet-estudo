import { describe, expect, it } from 'vitest';
import { MODES } from '../../src/config/modes';
import { Bot } from '../../src/ai/bot';
import { BOT_PROFILES } from '../../src/config/bots';
import { hurt, damageSite, knockOut } from '../../src/sim/combat';
import { aloft } from '../../src/sim/fly';
import { CALL, fallenOf } from '../../src/sim/ghost';
import { createMatch, step } from '../../src/sim/match';
import { climb } from '../../src/sim/move';
import { sail } from '../../src/sim/ship';
import { DUOS } from '../../src/sim/team';
import { NEUTRAL, WATER, type Command, type Match, type SimEvent } from '../../src/sim/types';
import { heroOf, spawnUnit } from '../../src/sim/units';
import { dig, open } from '../../src/sim/wonders';

const make = (mode: 'normal' | 'duplas' = 'normal', seed = 3, bots = false): Match =>
  createMatch(
    { mapSeed: MODES[mode].maps[0], seed, empires: Array.from({ length: 6 }, (_, i) => ({ civ: 'egito' as const, bot: bots, team: mode === 'duplas' ? DUOS[i] : undefined })), hoard: false, boss: false, wheel: false, tatu: false, portals: false, ship: false },
    { ...MODES[mode].cfg, disasters: { ...MODES[mode].cfg.disasters, on: false } },
  );
function go(m: Match, n: number, cmd: Command | ((m: Match) => Command) = { dx: 0, dy: 0 }, who = 0): SimEvent[] {
  const seen: SimEvent[] = [];
  for (let i = 0; i < n && !m.over; i++) {
    const list: Command[] = [];
    list[who] = typeof cmd === 'function' ? cmd(m) : cmd;
    step(m, list);
    seen.push(...m.events);
  }
  return seen;
}
const toward = (x: number, y: number) => (m: Match): Command => {
  const h = heroOf(m, 0);
  const d = Math.sqrt((x - h.x) ** 2 + (y - h.y) ** 2);
  return d < 0.2 ? { dx: 0, dy: 0 } : { dx: (x - h.x) / d, dy: (y - h.y) / d };
};
function rider(m: Match) {
  const h = heroOf(m, 0);
  const d = spawnUnit(m, 'beast', 0, h.x, h.y, 'dragao', true);
  m.empires[0].pets++;
  climb(m, h, d);
  return { h, d };
}

describe('fantasma', () => {
  it('cai, passeia por cima de tudo e levanta na chama', () => {
    const m = make();
    const h = heroOf(m, 0);
    knockOut(m, h, 1);
    const f = fallenOf(m, 0)!;
    const seen = go(m, 230, (k) => (k.tick < 5 ? { dx: 0, dy: 0 } : toward(f.x, f.y)(k)));
    expect(seen.some((e) => e.type === 'flame')).toBe(true);
    const up = seen.find((e) => e.type === 'rise');
    expect(up).toMatchObject({ empire: 0, how: 'flame' });
    expect(h.alive).toBe(true);
    expect(h.hp).toBeLessThan(h.maxHp);
    expect(m.empires[0].stats.flames).toBe(1);
    expect(m.fallen).toHaveLength(0);
  });
  it('parado, volta em casa pelo relógio', () => {
    const m = make();
    const h = heroOf(m, 0);
    knockOut(m, h, 1);
    go(m, m.cfg.hero.respawnSec * 30 + 2);
    expect(h.alive).toBe(true);
    expect(h.hp).toBe(h.maxHp);
    expect(m.fallen).toHaveLength(0);
  });
});

describe('dupla', () => {
  it('o parceiro ao lado levanta o caído', () => {
    const m = make('duplas');
    const h = heroOf(m, 0);
    const mate = heroOf(m, 3);
    h.x = h.px = mate.x + 0.6;
    h.y = h.py = mate.y;
    knockOut(m, h, 1);
    const seen = go(m, 100);
    expect(seen.find((e) => e.type === 'rise')).toMatchObject({ empire: 0, by: 3, how: 'mate' });
  });
  it('perto um do outro batem mais forte, e o chamado tem espera', () => {
    const m = make('duplas');
    const h = heroOf(m, 0);
    go(m, 16);
    expect(m.empires[0].close).toBe(false);
    h.x = heroOf(m, 3).x + 1;
    h.y = heroOf(m, 3).y;
    go(m, 16);
    expect(m.empires[0].close && m.empires[3].close).toBe(true);
    expect(go(m, 1, { dx: 0, dy: 0, use: CALL }).some((e) => e.type === 'call')).toBe(true);
    expect(go(m, 1, { dx: 0, dy: 0, use: CALL }).some((e) => e.type === 'call')).toBe(false);
  });
  it('casa que caiu volta uma vez pela chama grande', () => {
    const m = make('duplas');
    const fall = () => {
      const s = m.sites[m.empires[0].throneSite];
      for (let k = 0; k < 400 && m.empires[0].alive; k++) {
        damageSite(m, s, 1, 9999);
        m.tick += 30;
      }
    };
    fall();
    expect(m.empires[0].alive).toBe(false);
    const f = fallenOf(m, 0)!;
    expect(f.lost).toBe(true);
    const seen = go(m, 900, (k) => (k.tick < f.at ? { dx: 0, dy: 0 } : toward(f.x, f.y)(k)));
    expect(seen.find((e) => e.type === 'rise')).toMatchObject({ empire: 0, how: 'house' });
    expect(m.empires[0].alive).toBe(true);
    const s = m.sites[m.empires[0].throneSite];
    expect([s.owner, s.throne, s.level]).toEqual([0, true, 2]);
    fall();
    expect(fallenOf(m, 0)).toBeUndefined();
  });
  it('sozinho, quem perde a casa saiu da partida', () => {
    const m = make();
    const s = m.sites[m.empires[0].throneSite];
    for (let k = 0; k < 400 && m.empires[0].alive; k++) {
      damageSite(m, s, 1, 9999);
      m.tick += 30;
    }
    expect(m.fallen).toHaveLength(0);
  });
});

describe('voo no dragão', () => {
  it('levanta voo correndo, passa por cima da água e pousa em chão firme quando o fôlego acaba', () => {
    const m = make();
    const { h } = rider(m);
    const x = h.x < m.map.w / 2 ? -1 : 1;
    let wet = false;
    const seen: SimEvent[] = [];
    for (let k = 0; k < 420; k++) {
      seen.push(...go(m, 1, { dx: x, dy: 0 }));
      if (aloft(h) && m.map.terrain[Math.floor(h.y) * m.map.w + Math.floor(h.x)] === WATER) wet = true;
    }
    go(m, 400);
    expect(seen.some((e) => e.type === 'fly' && e.on)).toBe(true);
    expect(wet).toBe(true);
    expect(aloft(h)).toBe(false);
    expect(m.paths.landAt(h.x, h.y)).toBeGreaterThan(0);
  });
  it('parou sobre chão livre, pousa; e o fogo queima quem está embaixo', () => {
    const m = make();
    const { h } = rider(m);
    go(m, 25, { dx: 0, dy: 1 });
    expect(aloft(h)).toBe(true);
    const foe = heroOf(m, 1);
    foe.x = foe.px = h.x + 0.8;
    foe.y = foe.py = h.y;
    const seen = go(m, 20);
    expect(aloft(h)).toBe(true);
    expect(seen.some((e) => e.type === 'breath')).toBe(true);
    expect(foe.hp).toBeLessThan(foe.maxHp);
    // Quem está no chão com machado não o alcança.
    expect(seen.some((e) => e.type === 'hit' && e.unit === h.id)).toBe(false);
    foe.x = foe.px = m.sites[m.empires[1].throneSite].x;
    foe.y = foe.py = m.sites[m.empires[1].throneSite].y + 3;
    go(m, 60);
    expect(aloft(h)).toBe(false);
    expect(h.mount).toBeGreaterThan(-1);
  });
  it('derrubado sobre a água, cai em terra', () => {
    const m = make();
    const { h } = rider(m);
    go(m, 20, { dx: 1, dy: 0 });
    h.x = h.px = 3;
    h.y = h.py = 3;
    h.hp = h.maxHp = 9999;
    for (let k = 0; k < 20 && h.mount >= 0; k++) hurt(m, h, 1, 1, -1, 0, 0);
    expect(h.mount).toBe(-1);
    expect(m.paths.landAt(h.x, h.y)).toBeGreaterThan(0);
  });
});

describe('navio pirata', () => {
  it('sai em todos os mapas, sem encostar em terra, e quem sobe leva o tesouro', () => {
    for (const mode of ['normal', 'rapida', 'duplas'] as const) {
      for (const mapSeed of MODES[mode].maps) {
        const m = createMatch({ mapSeed, seed: 5, empires: Array.from({ length: MODES[mode].empires }, () => ({ civ: 'egito' as const, bot: false })) }, MODES[mode].cfg);
        expect(sail(m), `${mode} ${mapSeed}`).toBe(true);
        expect(m.ship!.path.every((c) => m.map.land[c] === 0)).toBe(true);
      }
    }
    const m = make();
    delete m.setup.ship;
    sail(m);
    const h = heroOf(m, 0);
    const seen: SimEvent[] = [];
    for (let k = 0; k < 120; k++) {
      h.x = h.px = m.ship!.x;
      h.y = h.py = m.ship!.y;
      h.raft = 2;
      seen.push(...go(m, 1));
    }
    const got = seen.find((e) => e.type === 'shipTaken');
    expect(got).toMatchObject({ empire: 0, coin: m.cfg.ship.coin });
    expect(m.ship!.owner).toBe(0);
    go(m, m.cfg.ship.ownSec * 30 + 5);
    expect(m.ship).toBeNull();
  });
  it('atira em posto que esteja ao alcance e nunca em casa', () => {
    const m = make();
    delete m.setup.ship;
    sail(m);
    const s = m.ship!;
    s.restUntil = 1e9;
    const post = m.sites.filter((k) => !k.throne && k.kind === 'post').sort((a, b) => (a.x - s.x) ** 2 + (a.y - s.y) ** 2 - (b.x - s.x) ** 2 - (b.y - s.y) ** 2)[0];
    s.x = s.px = post.x + 6;
    s.y = s.py = post.y;
    post.owner = 1;
    post.level = 1;
    post.hp = post.maxHp = m.cfg.post.hp;
    const seen = go(m, 700);
    expect(seen.some((e) => e.type === 'shipAim' && e.spots.length > 0)).toBe(true);
    expect(seen.some((e) => e.type === 'swept' && e.site === post.id)).toBe(true);
    expect(m.empires.every((e) => m.sites[e.throneSite].hp === m.sites[e.throneSite].maxHp)).toBe(true);
  });
});

describe('portais e Tatu de Ouro', () => {
  it('parar num portal leva ao outro, uma vez', () => {
    const m = make();
    delete m.setup.portals;
    expect(open(m)).toBe(true);
    const [a, b] = m.portals!.ends;
    const h = heroOf(m, 0);
    h.x = h.px = a.x;
    h.y = h.py = a.y;
    const pal = spawnUnit(m, 'soldier', 0, a.x + 1, a.y);
    m.empires[0].soldiers++;
    const seen = go(m, 90);
    expect(seen.filter((e) => e.type === 'gate')).toHaveLength(1);
    expect(Math.abs(h.x - b.x) + Math.abs(h.y - b.y)).toBeLessThan(0.5);
    expect(Math.abs(pal.x - b.x) + Math.abs(pal.y - b.y)).toBeLessThan(4);
    go(m, m.cfg.portal.staySec * 30);
    expect(m.portals).toBeNull();
  });
  it('o tatu foge, cansa e quem encosta leva as moedas', () => {
    const m = make();
    delete m.setup.tatu;
    const h = heroOf(m, 0);
    dig(m, { x: h.x + 3, y: h.y + 1 });
    const before = m.empires[0].coin;
    const seen = go(m, 1200, (k) => (k.tatu ? toward(k.tatu.x, k.tatu.y)(k) : { dx: 0, dy: 0 }));
    const got = seen.find((e) => e.type === 'tatuGone');
    expect(got).toMatchObject({ empire: 0, coin: m.cfg.tatu.coin });
    expect(m.empires[0].coin).toBeGreaterThanOrEqual(before + m.cfg.tatu.coin);
  });
  it('ninguém fica com a posição quebrada numa partida inteira de rivais', () => {
    const m = make('duplas', 11);
    for (const k of ['ship', 'portals', 'tatu', 'boss', 'hoard'] as const) delete m.setup[k];
    m.setup.dragons = true;
    const bots = m.empires.map((e) => new Bot(e.id, BOT_PROFILES.equilibrado, 'dificil', 11));
    while (!m.over) {
      step(m, bots.map((b) => b.command(m)));
      if (m.tick % 30 === 0) for (const u of m.units) expect(Number.isFinite(u.x + u.y + u.hp)).toBe(true);
    }
    expect(m.fallen.every((f) => f.empire !== NEUTRAL)).toBe(true);
  });
});
