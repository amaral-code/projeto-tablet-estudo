import { describe, expect, it } from 'vitest';
import { BALANCE, TICK_RATE } from '../../src/config/balance';
import { BIOMES } from '../../src/config/biomes';
import { backOpen, basePads, hitWall, houseOf, raiseHouse, raiseWall, ring } from '../../src/sim/base';
import { ramSpots } from '../../src/sim/works';
import { SPECIES, SPECIES_IDS } from '../../src/config/species';
import { HERO_IDS, HEROES, RARITY } from '../../src/config/heroes';
import { POWER_IDS, powerOf, powersOf, type PowerKind } from '../../src/config/powers';
import { hasteOf } from '../../src/sim/mods';
import { attackUnit, damageSite, siege } from '../../src/sim/combat';
import { createMatch, fingerprint, step } from '../../src/sim/match';
import { soldierCost } from '../../src/sim/mods';
import { postCost, tameCost } from '../../src/sim/pads';
import { share } from '../../src/sim/territory';
import { LAND, NEUTRAL, WATER, type Match } from '../../src/sim/types';
import { heroOf, padOf, spawnUnit } from '../../src/sim/units';
import { botsFor, newMatch, run, teleport } from './helpers';

function count(m: Match, owner: number): number {
  return m.owner.reduce((n, o) => n + (o === owner ? 1 : 0), 0);
}
function freeSite(m: Match) {
  const t = m.sites[m.empires[0].throneSite];
  return m.sites
    .filter((s) => s.owner === NEUTRAL && s.kind === 'post')
    .sort((a, b) => (a.x - t.x) ** 2 + (a.y - t.y) ** 2 - ((b.x - t.x) ** 2 + (b.y - t.y) ** 2))[0];
}
/** Um lobo selvagem sozinho, em chão aberto e longe de qualquer terreno marcado. */
function wolfInTheOpen(m: Match) {
  const { w, h } = m.map;
  for (let y = 5; y < h - 5; y++) {
    for (let x = 5; x < w - 5; x++) {
      let ok = m.siteNear[y * w + x] < 0;
      for (let dy = -2; dy <= 2 && ok; dy++) {
        for (let dx = -2; dx <= 2 && ok; dx++) {
          const c = (y + dy) * w + x + dx;
          ok = m.map.terrain[c] === LAND && m.nodeAt[c] < 0;
        }
      }
      if (ok && m.units.every((u) => (u.x - x) ** 2 + (u.y - y) ** 2 > 12)) return spawnUnit(m, 'beast', NEUTRAL, x, y);
    }
  }
  throw new Error('sem espaço aberto');
}

describe('território', () => {
  it('cada trono já nasce com a terra em volta', () => {
    const m = newMatch();
    for (const e of m.empires) {
      expect(e.cells).toBeGreaterThan(30);
      expect(e.cells).toBe(count(m, e.id));
    }
  });

  it('água e montanha nunca têm dono', () => {
    const m = newMatch(3);
    const bots = botsFor(m, 3);
    for (let i = 0; i < 3000 && !m.over; i++) step(m, bots.map((b) => b.command(m)));
    for (let i = 0; i < m.owner.length; i++) if (m.map.terrain[i] !== LAND) expect(m.owner[i]).toBe(NEUTRAL);
  });

  it('ficar no terreno gasta a madeira aos poucos e ergue o posto em cerca de 1 segundo', () => {
    const m = newMatch();
    const e = m.empires[0];
    const s = freeSite(m);
    e.wood = 50;
    const cost = postCost(m, 0);
    const before = e.cells;
    teleport(m, 0, s.x, s.y);
    run(m, 15);
    expect(s.owner).toBe(NEUTRAL);
    expect(e.wood).toBeLessThan(50);
    expect(e.wood).toBeGreaterThan(50 - cost);
    run(m, 25);
    expect(s.owner).toBe(0);
    expect(e.wood).toBe(50 - cost);
    expect(e.cells).toBeGreaterThan(before + 20);
  });

  it('sem madeira suficiente a obra para onde estava e continua depois', () => {
    const m = newMatch();
    const e = m.empires[0];
    const s = freeSite(m);
    const cost = postCost(m, 0);
    e.wood = 5;
    teleport(m, 0, s.x, s.y);
    run(m, 60);
    expect(e.wood).toBe(0);
    expect(s.owner).toBe(NEUTRAL);
    e.wood = cost - 5;
    run(m, 40);
    expect(s.owner).toBe(0);
    // O posto pronto já pode render a primeira madeira.
    expect(e.wood).toBeLessThanOrEqual(1);
  });

  it('posto sem torre cai, a terra dele fica livre e quem derrubou paga metade para erguer o seu', () => {
    const m = newMatch();
    const s = freeSite(m);
    const home = m.empires[0].cells;
    m.empires[0].wood = 50;
    teleport(m, 0, s.x, s.y);
    run(m, 40);
    const held = m.empires[0].cells;
    expect(held).toBeGreaterThan(home);
    damageSite(m, s, 1, BALANCE.post.hp - 1);
    expect(s.owner).toBe(0);
    damageSite(m, s, 1, 1);
    expect(s.owner).toBe(NEUTRAL);
    expect(m.empires[0].cells).toBe(home);
    expect(m.empires[0].cells).toBe(count(m, 0));
    expect(m.empires[1].stats.postsTaken).toBe(1);
    expect(postCost(m, 1, s)).toBe(Math.round(postCost(m, 1) / 2));
    expect(postCost(m, 2, s)).toBe(postCost(m, 2));
    // Quem derrubou toma a terra de verdade.
    teleport(m, 0, m.sites[m.empires[0].throneSite].x, m.sites[m.empires[0].throneSite].y + 3);
    m.empires[1].wood = 50;
    const cost = postCost(m, 1, s);
    teleport(m, 1, s.x, s.y);
    run(m, 40);
    expect(s.owner).toBe(1);
    expect(m.empires[1].wood).toBeLessThanOrEqual(50 - cost + 1);
    // O prazo acaba.
    damageSite(m, s, 2, BALANCE.post.hp);
    m.tick += BALANCE.post.spoilSec * TICK_RATE + 1;
    expect(postCost(m, 2, s)).toBe(postCost(m, 2));
  });

  it('torre derrubada vira posto exposto por 10 segundos e dá dinheiro a quem derrubou', () => {
    const m = newMatch();
    const s = freeSite(m);
    m.empires[0].wood = 50;
    m.empires[0].stone = 50;
    teleport(m, 0, s.x, s.y);
    run(m, 40);
    teleport(m, 0, s.x, s.y + BALANCE.pad.offset);
    run(m, 45);
    expect(s.level).toBe(2);
    damageSite(m, s, 1, 99999);
    expect(s.level).toBe(1);
    expect(s.owner).toBe(0);
    expect(m.empires[1].coin).toBe(BALANCE.tower.lootCoin);
    // Exposto apanha em dobro e não se conserta; depois volta ao normal. Sem pedra, ninguém refaz a torre.
    m.empires[0].stone = 0;
    damageSite(m, s, 1, 10);
    expect(s.hp).toBe(BALANCE.post.hp - 10 * BALANCE.post.exposedFactor);
    run(m, 9 * TICK_RATE);
    expect(s.hp).toBe(BALANCE.post.hp - 10 * BALANCE.post.exposedFactor);
    run(m, 4 * TICK_RATE);
    const hp = s.hp;
    expect(hp).toBeGreaterThan(BALANCE.post.hp - 10 * BALANCE.post.exposedFactor);
    damageSite(m, s, 1, 10);
    expect(s.hp).toBe(hp - 10);
  });

  it('quebrar a casa elimina o império, entrega metade da terra e o cofre, e o resto fica livre', () => {
    const m = newMatch(5);
    const bots = botsFor(m, 5);
    for (let i = 0; i < 70 * TICK_RATE; i++) step(m, bots.map((b) => b.command(m)));
    const loser = m.empires[2];
    const winner = m.empires[1];
    const lost = loser.cells;
    const had = winner.cells;
    const neutral = count(m, NEUTRAL);
    loser.coin = 40;
    winner.coin = 5;
    m.sites[loser.throneSite].hp = 1;
    damageSite(m, m.sites[loser.throneSite], 1, 999999);
    expect(loser.alive).toBe(false);
    expect(loser.cells).toBe(0);
    const half = Math.round(lost * BALANCE.throne.landToWinner);
    expect(winner.cells).toBe(had + half);
    expect(winner.cells).toBe(count(m, 1));
    expect(count(m, NEUTRAL)).toBe(neutral + lost - half);
    // Nenhuma célula fica presa a um posto que não existe mais.
    for (let i = 0; i < m.owner.length; i++) {
      if (m.claim[i] >= 0) expect(m.sites[m.claim[i]].owner).toBe(m.owner[i]);
      else expect(m.owner[i]).toBe(NEUTRAL);
    }
    expect(winner.coin).toBe(45);
    expect(m.walls.some((w) => w.empire === 2)).toBe(false);
    expect(m.sites.some((s) => s.owner === 2)).toBe(false);
    expect(m.units.some((u) => u.owner === 2 && u.alive)).toBe(false);
    // O herói caído continua consultável: a câmera da pessoa eliminada ainda olha para ele.
    run(m, 10 * TICK_RATE);
    expect(heroOf(m, 2).alive).toBe(false);
  });
});

describe('fim de partida', () => {
  it('80% das células encerra com vitória', () => {
    const m = newMatch();
    for (let i = 0; i < m.owner.length && share(m, 0) < 0.81; i++) {
      if (m.map.terrain[i] !== LAND || m.owner[i] !== NEUTRAL) continue;
      m.owner[i] = 0;
      m.empires[0].cells++;
    }
    // Completa com terra dos outros, se faltar.
    for (let i = 0; i < m.owner.length && share(m, 0) < 0.81; i++) {
      if (m.owner[i] <= 0) continue;
      m.empires[m.owner[i]].cells--;
      m.owner[i] = 0;
      m.empires[0].cells++;
    }
    run(m, 1);
    expect(m.over).toEqual({ winner: 0, cause: 'share' });
  });

  it('no fim do tempo vence o maior território', () => {
    const m = newMatch();
    const s = freeSite(m);
    m.empires[0].wood = 50;
    teleport(m, 0, s.x, s.y);
    run(m, 40);
    m.tick = BALANCE.match.durationSec * TICK_RATE - 1;
    run(m, 2);
    expect(m.over).toEqual({ winner: 0, cause: 'time' });
    expect(m.empires[0].place).toBe(1);
  });
});

describe('herói', () => {
  it('com o machado na mão, corta a árvore só de encostar', () => {
    const m = newMatch();
    const n = m.nodes.find((k) => k.kind === 'wood')!;
    teleport(m, 0, n.x, n.y + 0.85);
    const ev = run(m, 5 * TICK_RATE);
    expect(ev.filter((e) => e.type === 'gather' && e.empire === 0 && e.kind === 'wood').length).toBeGreaterThanOrEqual(BALANCE.nodes.wood.amount);
  });

  it.each(['sword', 'bow'] as const)('com %s na mão não corta árvore, avisa e ainda colhe comida', (tool) => {
    const m = newMatch();
    Object.assign(m.empires[0], { wood: 0, food: 0 });
    const n = m.nodes.find((k) => k.kind === 'wood')!;
    teleport(m, 0, n.x, n.y + 0.85);
    const ev = run(m, 3 * TICK_RATE, () => ({ dx: 0, dy: 0, tool }));
    expect(m.empires[0].wood).toBe(0);
    expect(ev.some((e) => e.type === 'wrongTool' && e.empire === 0)).toBe(true);
    const f = m.nodes.find((k) => k.kind === 'food')!;
    teleport(m, 0, f.x, f.y + 0.85);
    run(m, 3 * TICK_RATE, () => ({ dx: 0, dy: 0, tool }));
    expect(m.empires[0].food).toBeGreaterThan(0);
  });

  it('o arco acerta de longe; a espada só de perto e com mais força', () => {
    const shoot = (tool: 'sword' | 'bow', gap: number) => {
      const m = newMatch();
      const w = wolfInTheOpen(m);
      // Só este animal na conta: herói rival ou animal bravo por perto tem prioridade sobre ele.
      for (const u of m.units) if (u.owner !== 0 && u !== w) u.alive = false;
      teleport(m, 0, w.x, w.y + gap);
      const ev = run(m, 2, () => ({ dx: 0, dy: 0, tool }));
      const hp = w.maxHp - w.hp;
      run(m, 8, () => ({ dx: 0, dy: 0, tool }));
      return { early: hp, dealt: w.maxHp - w.hp, arrows: ev.length };
    };
    expect(shoot('bow', 4).dealt).toBeGreaterThan(0);
    expect(shoot('sword', 4).dealt).toBe(0);
    expect(shoot('sword', 1).dealt).toBeGreaterThan(shoot('bow', 1).dealt);
  });

  it('caído, volta ao trono em 5 segundos', () => {
    const m = newMatch();
    const h = heroOf(m, 0);
    const foe = heroOf(m, 1);
    attackUnit(m, foe, h, 999);
    expect(h.alive).toBe(false);
    run(m, 5 * TICK_RATE - 5);
    expect(h.alive).toBe(false);
    run(m, 6);
    expect(h.alive).toBe(true);
    const t = m.sites[m.empires[0].throneSite];
    expect(Math.abs(h.x - t.x) + Math.abs(h.y - t.y)).toBeLessThan(4);
  });

  it('não atravessa montanha, e água só de jangada', () => {
    const m = newMatch(9);
    const bots = botsFor(m, 9);
    for (let i = 0; i < 90 * TICK_RATE && !m.over; i++) {
      step(m, bots.map((b) => b.command(m)));
      if (i % 30) continue;
      for (const u of m.units) {
        if (!u.alive) continue;
        const ground = m.map.terrain[Math.floor(u.y) * m.map.w + Math.floor(u.x)];
        // Embarcando ou acabando de encostar, a jangada ainda está sobre a areia: só o contrário é erro.
        if (u.raft) expect([LAND, WATER]).toContain(ground);
        else expect(ground).toBe(LAND);
      }
    }
  });
});

describe('base: casa, muralha e porta', () => {
  it.each([0, 1, 2])('porta %i: a muralha fecha tudo menos a porta escolhida e a dos fundos', (door) => {
    const m = newMatch();
    const e = m.empires[0];
    const c = BALANCE.wall;
    const s = houseOf(m, 0);
    const pad = basePads(m, 0).find((p) => p.kind === 'door' && p.door === door)!;
    e.coin = 200;
    teleport(m, 0, pad.x, pad.y);
    run(m, 3 * TICK_RATE);
    expect(e.wall).toBe(1);
    expect(e.door).toBe(door);
    const full = ring(c, s.cx, s.cy).length;
    expect(m.walls.filter((w) => w.empire === 0)).toHaveLength(full - (c.doorHalf * 2 + 1) - (c.backHalf * 2 + 1));
    // Pela porta passa; pelos outros lados não.
    const open = s.cx + c.doors[door];
    expect(m.paths.clear(open + 0.5, s.cy + c.down + 1.5, open + 0.5, s.cy + c.down - 0.5)).toBe(true);
    expect(m.paths.walkable(s.cx - c.side + 0.5, s.y)).toBe(false);
    expect(m.paths.walkable(s.cx + c.side + 0.5, s.y)).toBe(false);
    // Os fundos também: do meio da base para o lado de cima é reto.
    expect(m.paths.clear(s.cx + 0.5, s.cy - c.up + 1.5, s.cx + 0.5, s.cy - c.up - 0.5)).toBe(true);
    expect(backOpen(m, 0)).toBe(true);
    // Inteira, não oferece conserto do vão das portas.
    e.wall = c.hp.length;
    expect(basePads(m, 0).some((p) => p.kind === 'wall')).toBe(false);
  });

  it('as duas portas dão para fora em todos os mapas e em sementes novas', () => {
    const c = BALANCE.wall;
    for (let seed = 1; seed <= 24; seed++) {
      const m = newMatch(1, 6, seed);
      for (const e of m.empires) {
        raiseWall(m, e.id, 1, 1);
        const s = houseOf(m, e.id);
        for (const y of [s.cy + c.down + 1.5, s.cy - c.up - 0.5]) expect(m.paths.walkable(s.cx + 0.5, y), `semente ${seed}, base ${e.id}`).toBe(true);
        // Por fora, com o quintal fechado, dá para ir de uma porta à outra: nenhuma das duas é beco sem saída.
        for (let y = s.cy - c.up; y <= s.cy + c.down; y++) for (let x = s.cx - c.side; x <= s.cx + c.side; x++) m.paths.blocked[y * m.map.w + x] = 1;
        expect(m.paths.find(s.cx + 0.5, s.cy - c.up - 0.5, s.cx + 0.5, s.cy + c.down + 1.5), `semente ${seed}, volta da base ${e.id}`).not.toBeNull();
      }
    }
  });

  it('muralha guardada de antes da porta dos fundos continua fechada em cima', () => {
    const m = newMatch();
    m.cfg = { ...m.cfg, wall: { ...m.cfg.wall, backHalf: -1 } };
    raiseWall(m, 1, 1, 1);
    m.cfg = { ...m.cfg, wall: { ...m.cfg.wall, backHalf: BALANCE.wall.backHalf } };
    expect(backOpen(m, 1)).toBe(false);
    expect(ramSpots(m, 1)).toHaveLength(3);
  });

  it('a muralha segura o herói e cede depois de apanhar', () => {
    const m = newMatch();
    raiseWall(m, 1, 1, 1);
    const s = houseOf(m, 1);
    const x = s.cx + BALANCE.wall.side + 1.4;
    m.siteNear.fill(-1);
    for (const u of m.units) if (u.kind === 'beast') u.alive = false;
    const w = m.walls.find((k) => k.cell === s.cy * m.map.w + s.cx + BALANCE.wall.side)!;
    teleport(m, 0, x + 0.3, s.y);
    run(m, 20, () => ({ dx: -1, dy: 0, tool: 'axe' }));
    expect(heroOf(m, 0).x).toBeGreaterThan(s.cx + BALANCE.wall.side + 1);
    expect(w.hp).toBeLessThan(w.maxHp);
    hitWall(m, w, 0, 9999);
    expect(m.wallAt[w.cell]).toBe(-1);
    expect(m.paths.walkable(w.x, w.y)).toBe(true);
  });

  it('terreno da base só cobra de quem pode pagar tudo, ou já começou', () => {
    const m = newMatch();
    const e = m.empires[0];
    const pad = basePads(m, 0).find((p) => p.kind === 'house')!;
    e.coin = pad.cost - 1;
    teleport(m, 0, pad.x, pad.y);
    expect(run(m, 2 * TICK_RATE).some((k) => k.type === 'pay')).toBe(false);
    expect(e.coin).toBe(pad.cost - 1);
    // Começou com o dinheiro todo e gastou o resto no caminho: a obra continua valendo de onde parou.
    e.coin = pad.cost;
    run(m, 20);
    e.coin = 1;
    expect(e.work.house).toBeGreaterThan(0);
    run(m, 10);
    expect(e.coin).toBe(0);
    // Recrutar em casa segue a mesma regra.
    const p = padOf(m, houseOf(m, 0));
    e.food = soldierCost(m, 0) - 1;
    teleport(m, 0, p.x, p.y);
    run(m, TICK_RATE);
    expect(e.food).toBe(soldierCost(m, 0) - 1);
  });

  it.each([0, 1, 2])('dono parado dentro da base com a porta %i: a tropa vai para a guarda, deixa a porta livre e volta quando ele sai', (door) => {
    const m = newMatch();
    const e = m.empires[0];
    const s = houseOf(m, 0);
    for (const u of m.units) if (u.kind === 'beast') u.alive = false;
    raiseWall(m, 0, 1, door);
    for (let i = 0; i < 9; i++) spawnUnit(m, 'soldier', 0, s.x + (i % 3) - 1, s.y + 3);
    e.soldiers = 9;
    teleport(m, 0, s.x, s.y + 3);
    run(m, 6 * TICK_RATE);
    const band = m.units.filter((u) => u.alive && u.kind === 'soldier' && u.owner === 0);
    expect(band).toHaveLength(9);
    const gate = s.x + BALANCE.wall.doors[door];
    for (const u of band) {
      expect((u.x - s.x) ** 2 + (u.y - s.y - 3) ** 2, 'longe do dono').toBeGreaterThan(4);
      expect(Math.abs(u.x - gate) < BALANCE.wall.doorHalf && u.y > s.y + BALANCE.wall.down - 2, 'no vão da porta').toBe(false);
      for (const p of basePads(m, 0)) expect((u.x - p.x) ** 2 + (u.y - p.y) ** 2, 'em cima de um terreno').toBeGreaterThan(1);
    }
    // Andar dentro da base não desfaz a guarda; sair, sim.
    run(m, 20, () => ({ dx: 1, dy: 0 }));
    expect(e.guard).toBeGreaterThan(0);
    teleport(m, 0, gate, s.y + BALANCE.wall.down + 5);
    run(m, 5 * TICK_RATE);
    expect(e.guard).toBe(0);
    const near = band.filter((u) => (u.x - heroOf(m, 0).x) ** 2 + (u.y - heroOf(m, 0).y) ** 2 < 25);
    expect(near.length).toBeGreaterThan(6);
  });

  it('subir a casa custa moedas e aumenta a vida', () => {
    const m = newMatch();
    const e = m.empires[0];
    const s = houseOf(m, 0);
    const before = s.maxHp;
    const pad = basePads(m, 0).find((p) => p.kind === 'house')!;
    e.coin = pad.cost;
    teleport(m, 0, pad.x, pad.y);
    run(m, 3 * TICK_RATE);
    expect(e.house).toBe(2);
    expect(e.coin).toBeLessThan(5);
    expect(s.maxHp).toBeGreaterThan(before);
    for (let i = 0; i < 3; i++) raiseHouse(m, 0);
    expect(basePads(m, 0).some((p) => p.kind === 'house')).toBe(false);
  });

  it('bater na casa inimiga já rouba parte do cofre', () => {
    const m = newMatch();
    const s = houseOf(m, 1);
    m.empires[1].coin = 100;
    teleport(m, 0, s.x, s.y - 1.6);
    heroOf(m, 0).hp = heroOf(m, 0).maxHp = 9999;
    teleport(m, 1, 5, 5);
    run(m, 2 * TICK_RATE);
    expect(m.empires[0].coin).toBeGreaterThan(0);
    expect(m.empires[0].stats.looted).toBeGreaterThan(0);
  });

  it('na hora do cerco as construções apanham mais', () => {
    const m = newMatch();
    expect(siege(m)).toBe(BALANCE.match.siegeStart);
    m.tick = BALANCE.match.siegeFromSec * TICK_RATE;
    expect(siege(m)).toBe(1);
    m.tick = BALANCE.match.siegeFullSec * TICK_RATE;
    expect(siege(m)).toBe(BALANCE.match.siegeMax);
  });
});

describe('lobo: caçar ou domar', () => {
  function weaken(m: Match) {
    const w = wolfInTheOpen(m);
    teleport(m, 0, w.x, w.y + 1);
    for (let i = 0; i < 10 * TICK_RATE && w.mood !== 'weak'; i++) run(m, 1);
    expect(w.mood).toBe('weak');
    return w;
  }

  it('enfraquecido, espera a escolha sem decidir pela pessoa', () => {
    const m = newMatch();
    const w = weaken(m);
    m.empires[0].food = 50;
    run(m, 3 * TICK_RATE);
    expect(w.mood).toBe('weak');
    expect(w.owner).toBe(NEUTRAL);
    expect(m.empires[0].food).toBe(50);
  });

  it('domar gasta comida e o lobo passa a seguir o herói', () => {
    const m = newMatch();
    const w = weaken(m);
    const e = m.empires[0];
    e.food = 50;
    const cost = tameCost(m, 0);
    teleport(m, 0, w.tameX, w.tameY);
    run(m, 1.5 * TICK_RATE);
    expect(w.owner).toBe(0);
    expect(e.pets).toBe(1);
    expect(e.food).toBe(50 - cost);
    expect(tameCost(m, 0)).toBeGreaterThan(cost);
  });

  it('caçar rende comida na hora e o lobo some', () => {
    const m = newMatch();
    m.empires[0].food = 0;
    const w = weaken(m);
    teleport(m, 0, w.huntX, w.huntY);
    run(m, 1.5 * TICK_RATE);
    expect(w.alive).toBe(false);
    expect(m.empires[0].food).toBe(SPECIES.lobo.huntFood);
    expect(m.empires[0].coin).toBeGreaterThanOrEqual(SPECIES.lobo.huntCoin);
  });

  it('sem decisão, o lobo se recupera e segue livre', () => {
    const m = newMatch();
    const w = weaken(m);
    teleport(m, 0, m.sites[m.empires[0].throneSite].x, m.sites[m.empires[0].throneSite].y + 3);
    m.units = m.units.filter((u) => u.kind !== 'beast' || u === w);
    run(m, (BALANCE.beast.weakSec + 1) * TICK_RATE);
    expect(w.mood).toBe('calm');
    expect(w.owner).toBe(NEUTRAL);
  });

  it('lobo domado desmaia e volta; soldado some de vez', () => {
    const m = newMatch();
    const t = m.sites[m.empires[0].throneSite];
    const w = spawnUnit(m, 'beast', 0, t.x + 1.5, t.y + 2);
    const s = spawnUnit(m, 'soldier', 0, t.x - 1.5, t.y + 2);
    m.empires[0].pets = 1;
    m.empires[0].soldiers = 1;
    attackUnit(m, heroOf(m, 1), w, 999);
    attackUnit(m, heroOf(m, 1), s, 999);
    expect(m.empires[0].soldiers).toBe(0);
    run(m, (BALANCE.beast.reviveSec + 1) * TICK_RATE);
    expect(w.alive).toBe(true);
    expect(m.units.includes(s)).toBe(false);
  });
});

describe('animais e gigantes', () => {
  it.each(SPECIES_IDS.flatMap((s) => [[s, false], [s, true]] as const))('%s (gigante: %s) se rende e pode ser domado', (species, giant) => {
    const m = newMatch();
    const at = wolfInTheOpen(m);
    at.alive = false;
    const w = spawnUnit(m, 'beast', NEUTRAL, at.x, at.y, species, giant);
    const e = m.empires[0];
    teleport(m, 0, w.x, w.y + 1);
    attackUnit(m, heroOf(m, 0), w, w.maxHp * 0.7);
    expect(w.mood).toBe('weak');
    e.food = 500;
    const cost = tameCost(m, 0, w);
    teleport(m, 0, w.tameX, w.tameY);
    run(m, 3 * TICK_RATE);
    expect(w.owner).toBe(0);
    expect(e.food).toBe(500 - cost);
    if (giant) expect(cost).toBeGreaterThan(tameCost(newMatch(), 0, { species, giant: false }) * 2);
  });

  it('cada animal nasce na sua região e toda região tem um gigante', () => {
    const m = newMatch();
    for (const d of m.map.dens) expect(BIOMES[m.map.biome[Math.floor(d.y) * m.map.w + Math.floor(d.x)]]).toBe(SPECIES[d.species].biome);
    expect(new Set(m.map.dens.filter((d) => d.giant).map((d) => d.species)).size).toBe(6);
  });
});

describe('poder do herói', () => {
  const armed = (hero: (typeof HERO_IDS)[number]) => {
    const m = createMatch({ mapSeed: 7, seed: 1, empires: Array.from({ length: 6 }, (_, i) => ({ civ: 'egito' as const, bot: i > 0, hero: i ? undefined : hero })) });
    m.empires[0].powerAt = 0;
    return m;
  };
  const use = (m: Match) => run(m, 1, () => ({ dx: 0, dy: 0, power: true }));

  it('cinco poderes por lendário e pelo novato, quatro por épico, três pelos outros; o primeiro já vem com ele', () => {
    for (const h of HERO_IDS) {
      const { rarity } = HEROES[h];
      const many = h === 'novato' || rarity === 'lendario' ? 5 : rarity === 'epico' ? 4 : 3;
      expect(powersOf(h)).toHaveLength(many);
      expect(armed(h).empires[0].powers).toEqual([powersOf(h)[0]]);
      // Dentro do mesmo herói, nenhum desenho de botão se repete.
      expect(new Set(powersOf(h).map((p) => powerOf(p).icon)).size).toBe(many);
    }
    expect(POWER_IDS).toHaveLength(73);
  });

  it.each(['lanche', 'machadada', 'remendo', 'turma'] as const)('%s: sem nada para fazer, não é gasto', (id) => {
    const m = armed(powerOf(id).hero);
    const e = m.empires[0];
    e.powers = [id];
    e.power = id;
    for (const n of m.nodes) n.left = 0;
    for (const u of m.units) if (u.owner === 0) u.hp = u.maxHp;
    e.soldiers = 99;
    const events = use(m);
    expect(events.some((k) => k.type === 'noTarget')).toBe(true);
    expect(events.some((k) => k.type === 'power')).toBe(false);
    expect(m.tick).toBeGreaterThanOrEqual(e.powerAt);
  });

  it.each(POWER_IDS)('%s: tem efeito e recarrega', (id) => {
    const c = powerOf(id);
    const m = armed(c.hero);
    const e = m.empires[0];
    e.powers = [id];
    e.power = id;
    e.house = 3;
    const h = heroOf(m, 0);
    const foe = wolfInTheOpen(m);
    teleport(m, 0, foe.x, foe.y + 1.6);
    h.hp = 40;
    const n = m.nodes[0];
    n.x = h.x + 2;
    n.y = h.y;
    raiseWall(m, 1, 1, 1);
    const w = m.walls[0];
    w.x = h.x - 2;
    w.y = h.y;
    // Uma muralha própria rachada, para quem conserta.
    const own = c.kind === 'mend' ? { ...w, id: 999, empire: 0, hp: 10, x: h.x + 1 } : null;
    if (own) m.walls.push(own);
    const left = n.left;
    const far = foe.y;
    const life = [foe.hp, foe.frozenUntil, w.hp];
    const events = use(m);
    const start = m.tick;
    expect(events.some((k) => k.type === 'aim')).toBe(c.warns);
    if (c.warns) {
      // Quem vai apanhar tem meio segundo para sair: até lá nada acontece.
      expect(events.some((k) => k.type === 'power')).toBe(false);
      expect([foe.hp, foe.frozenUntil, w.hp]).toEqual(life);
      events.push(...run(m, m.cfg.aim.sec * TICK_RATE));
    }
    expect(events.some((k) => k.type === 'power' && k.power === id && k.hero === c.hero)).toBe(true);
    const hurt = h.hp;
    const effect: Record<PowerKind, () => boolean> = {
      heal: () => h.hp > 70,
      chop: () => n.left < left,
      blow: () => foe.hp < foe.maxHp && (!c.durationSec || foe.frozenUntil > m.tick + 20) && (!c.wreck || w.hp < w.maxHp),
      rain: () => foe.hp < foe.maxHp,
      befriend: () => foe.mood === 'weak' && foe.captor === 0,
      haste: () => e.hasteUntil > m.tick && hasteOf(m, 0) === c.amount,
      shield: () => h.wardUntil > m.tick && h.ward === c.amount,
      call: () => e.soldiers === c.amount && hurt > 40,
      rally: () => e.feastUntil > m.tick,
      fire: () => m.fires.length > 0 && m.fires.every((f) => m.paths.walkable(f.x, f.y)),
      mend: () => own!.hp > 10 && hurt > 40,
    };
    expect(effect[c.kind]()).toBe(true);
    if (c.push) {
      run(m, 6);
      if (foe.alive && foe.mood !== 'weak') expect(Math.sign(foe.y - far)).toBe(-Math.sign(c.push));
    }
    // Em recarga não solta de novo.
    expect(use(m).some((k) => k.type === 'power' || k.type === 'aim')).toBe(false);
    // A raridade encurta a espera, e só ela.
    const wait = c.cooldownSec * (1 - RARITY[HEROES[c.hero].rarity].bonus) * TICK_RATE;
    expect(Math.abs(e.powerAt - start - wait)).toBeLessThanOrEqual(1);
  });

  it('o escudo segura parte do dano e acaba na hora', () => {
    const m = armed('gladiador');
    m.setup.ranks = false;
    const [a, b] = [heroOf(m, 0), heroOf(m, 1)];
    const hit = () => {
      a.hp = a.maxHp;
      attackUnit(m, b, a, 20);
      return a.maxHp - a.hp;
    };
    expect(hit()).toBeCloseTo(20);
    a.wardUntil = m.tick + 5;
    a.ward = 0.6;
    expect(hit()).toBeCloseTo(8);
    run(m, 6);
    expect(hit()).toBeCloseTo(20);
  });

  it('congelado não anda nem bate', () => {
    const m = armed('maga');
    const foe = heroOf(m, 1);
    teleport(m, 1, heroOf(m, 0).x + 2, heroOf(m, 0).y);
    use(m);
    run(m, m.cfg.aim.sec * TICK_RATE);
    const x = foe.x;
    for (let i = 0; i < 30; i++) step(m, [undefined, { dx: 1, dy: 0 }]);
    expect(foe.x).toBeCloseTo(x, 1);
  });
});

describe('repetição exata', () => {
  function play(seed: number, ticks: number) {
    const m = newMatch(1, 6, seed);
    const bots = botsFor(m, seed);
    for (let i = 0; i < ticks && !m.over; i++) step(m, bots.map((b) => b.command(m)));
    return fingerprint(m);
  }
  it('mesma semente e mesmas ações dão o mesmo resultado', () => {
    expect(play(42, 4000)).toBe(play(42, 4000));
  });
  it('sementes diferentes dão partidas diferentes', () => {
    expect(play(1, 900)).not.toBe(play(2, 900));
  });
});

describe('tamanho da partida', () => {
  it('aceita 30 impérios', { timeout: 15_000 }, () => {
    const m = newMatch(1, 30, 9);
    const bots = botsFor(m);
    for (let i = 0; i < 300; i++) step(m, bots.map((b) => b.command(m)));
    expect(m.empires.every((e) => e.cells > 0)).toBe(true);
  });
  it('recusa mais de 30', () => {
    expect(() => createMatch({ mapSeed: 1, seed: 1, empires: Array.from({ length: 31 }, () => ({ civ: 'egito' as const, bot: true })) })).toThrow();
  });
});

it('quem para de navegar já em terra guarda a jangada', () => {
  const m = newMatch();
  m.empires[0].food = 100;
  const home = m.sites[m.empires[0].throneSite];
  teleport(m, 0, home.x, home.y + 2);
  run(m, 2 * TICK_RATE);
  const men = m.units.filter((u) => u.kind === 'soldier' && u.owner === 0);
  expect(men.length).toBeGreaterThan(0);
  // Como fica quem veio do mar com o herói e já pisou na base.
  for (const u of men) Object.assign(u, { raft: 2, sail: true });
  run(m, 2 * TICK_RATE);
  for (const u of men) if (u.alive) expect(u.raft).toBe(0);
});
