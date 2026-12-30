import { describe, expect, it } from 'vitest';
import { Bot } from '../../src/ai/bot';
import { TICK_RATE } from '../../src/config/balance';
import { BOT_PROFILES } from '../../src/config/bots';
import { MAPS } from '../../src/config/empires';
import { HERO_IDS } from '../../src/config/heroes';
import { ITEM_IDS } from '../../src/config/items';
import { DISASTER_IDS } from '../../src/config/disasters';
import { isBoss } from '../../src/config/species';
import { aloft } from '../../src/sim/fly';
import { createMatch, step } from '../../src/sim/match';
import { Rng } from '../../src/sim/rng';
import { NEUTRAL, type Command, type Match } from '../../src/sim/types';
import { heroOf } from '../../src/sim/units';

/** O que tem de ser verdade em qualquer instante de qualquer partida. */
function broken(m: Match): string[] {
  const out: string[] = [];
  const no = (ok: boolean, what: string) => ok || out.push(`passo ${m.tick}: ${what}`);
  const { w, h } = m.map;
  const cells = m.empires.map(() => 0);
  for (let i = 0; i < m.owner.length; i++) {
    const o = m.owner[i];
    if (o === NEUTRAL) continue;
    cells[o]++;
    no(m.claim[i] >= 0 && m.sites[m.claim[i]].owner === o, `célula ${i} de ${o} sem posto dele`);
  }
  for (const e of m.empires) {
    for (const k of ['wood', 'stone', 'food', 'coin'] as const) no(Number.isInteger(e[k]) && e[k] >= 0, `${k} de ${e.id} é ${e[k]}`);
    no(e.cells === cells[e.id], `terra de ${e.id}: ${e.cells} na conta, ${cells[e.id]} no mapa`);
    const mine = m.units.filter((u) => u.owner === e.id);
    no(e.soldiers === mine.filter((u) => u.kind === 'soldier' && u.alive).length, `soldados de ${e.id}`);
    no(e.pets === mine.filter((u) => u.kind === 'beast').length, `animais de ${e.id}: ${e.pets} na conta`);
    const hero = heroOf(m, e.id);
    if (hero.mount >= 0) {
      const b = m.byId.get(hero.mount);
      no(!!b && b.alive && b.rider === hero.id && b.owner === e.id, `montaria de ${e.id}`);
      no(hero.alive && hero.raft === 0, `${e.id} montado e caído ou na água`);
    }
  }
  for (const u of m.units) {
    no(Number.isFinite(u.x + u.y + u.vx + u.vy + u.hp), `unidade ${u.id} com número quebrado`);
    no(u.x >= 0 && u.y >= 0 && u.x <= w && u.y <= h, `unidade ${u.id} fora do mapa`);
    no(u.hp <= u.maxHp + 1e-6, `unidade ${u.id} com vida demais`);
    if (!u.alive) continue;
    no(u.hp > 0, `unidade ${u.id} viva sem vida`);
    const c = Math.floor(u.y) * w + Math.floor(u.x);
    // O chefe secreto anda por cima de tudo; rendido ou domado, tem de estar onde dá para chegar.
    const roams = isBoss(u) && u.owner === NEUTRAL && u.mood !== 'weak';
    // Quem é recrutado com a enchente em cima da porta só sobe na jangada no passo seguinte.
    // Quem voa, e o dragão embaixo dele, passa por cima de tudo. No chão a regra volta a valer.
    const flies = aloft(u) || (u.rider >= 0 && aloft(m.byId.get(u.rider)!));
    no(roams || flies || m.paths.blocked[c] === 0 || (m.paths.float[c] === 1 && (u.raft > 0 || m.tide[c] === 1)), `unidade ${u.id} (${u.kind}, dono ${u.owner}) dentro de água, pedra ou muro`);
    if (u.rider >= 0) no(m.byId.get(u.rider)?.mount === u.id, `animal ${u.id} com cavaleiro que não monta nele`);
  }
  for (const s of m.sites) no(s.hp <= s.maxHp && (s.owner === NEUTRAL) === (s.level === 0), `lugar ${s.id}: dono ${s.owner}, nível ${s.level}`);
  return out;
}

describe('partidas ao acaso não quebram as regras', () => {
  let turns = 0;
  let arms = 0;
  it.each([0, 1, 2, 3, 4, 5, 6, 7])('mapa oficial %i, com dedo nervoso', { timeout: 120_000 }, (k) => {
    const rng = new Rng(900 + k);
    // O primeiro é uma pessoa, com roda da sorte, arma de herói e cartas na mão dela: os rivais não têm nada disso.
    const m = createMatch({ mapSeed: MAPS[k % MAPS.length], seed: 50 + k, weapons: true, wheel: true, empires: HERO_IDS.slice(0, 6).map((_, i) => ({ civ: 'egito', bot: i > 0, hero: HERO_IDS[(i + k * 2) % HERO_IDS.length], storms: i < 2 ? 1 : 0 })) });
    const bots = m.empires.map((e) => new Bot(e.id, BOT_PROFILES.equilibrado, 'normal', 50 + k));
    // Dois impérios apertam tudo sem pensar: direção que muda, arrancada, poder e ferramenta a qualquer hora.
    const mad: Command[] = [{ dx: 0, dy: 0 }, { dx: 0, dy: 0 }];
    // Metade dos mapas com chefe garantido, para as três espécies passarem por aqui.
    if (k % 2) m.bossAt = 200 * TICK_RATE;
    const bad: string[] = [];
    for (let t = 0; t < 14 * 60 * TICK_RATE && !m.over && bad.length < 5; t++) {
      mad.forEach((c) => {
        if (rng.chance(0.05)) Object.assign(c, rng.chance(0.25) ? { dx: 0, dy: 0 } : { dx: rng.range(-1, 1), dy: rng.range(-1, 1) });
        c.dash = rng.chance(0.08);
        c.power = rng.chance(0.05);
        c.tool = (['axe', 'sword', 'bow'] as const)[rng.int(3)];
        c.use = rng.chance(0.02) ? rng.int(8) : undefined;
        c.pick = rng.chance(0.03) ? rng.int(4) : undefined;
        c.swap = rng.chance(0.004);
        c.arm = rng.chance(0.2);
        c.spin = rng.chance(0.02);
        // Consumível e desastre também, em qualquer lugar, até fora do mapa.
        c.item = rng.chance(0.01) ? ITEM_IDS[rng.int(ITEM_IDS.length)] : undefined;
        c.storm = rng.chance(0.003) ? { kind: DISASTER_IDS[rng.int(DISASTER_IDS.length)], x: rng.range(-9, m.map.w + 9), y: rng.range(-9, m.map.h + 9) } : undefined;
      });
      // Metade do tempo o apertador segue o bot, para também chegar longe na partida.
      step(m, bots.map((b, i) => {
        const cmd = b.command(m);
        if (i < 2 && (t >> 8) % 2 === i) return mad[i];
        // A pessoa também gira, escolhe carta e pega a arma enquanto joga direito.
        return i === 0 ? { ...cmd, spin: mad[0].spin, arm: mad[0].arm, pick: cmd.pick ?? mad[0].pick } : cmd;
      }));
      if (t % 15 === 0) bad.push(...broken(m));
    }
    expect(bad).toEqual([]);
    turns += m.empires[0].spin.used;
    arms += Number(m.empires[0].armed);
  });

  it('a roda e a arma de herói passaram mesmo por aqui', () => {
    expect(turns).toBeGreaterThan(0);
    expect(arms).toBeGreaterThan(0);
  });
});
