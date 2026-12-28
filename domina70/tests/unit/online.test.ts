import { describe, expect, it } from 'vitest';
import { NET } from '../../src/config/net';
import { OnlineSession } from '../../src/game/online';
import { Link, type Go, type Wire } from '../../src/net/link';
import { seatFrom, Table, type Down, type Up } from '../../src/net/table';
import { heroOf } from '../../src/sim/units';

/** Rede de mentira: o recado chega atrasado e, se `loss`, às vezes não chega. */
class Fake implements Wire {
  onMsg: (m: Down) => void = () => {};
  onBack = () => {};
  onLost = () => {};
  cut = false;
  constructor(private readonly net: Net, readonly id: string, public lag: number) {}
  send(m: Up): void {
    if (!this.cut) this.net.post(this.lag, () => !this.cut && this.net.table.hear(this.id, JSON.parse(JSON.stringify(m))));
  }
  close(): void {
    this.cut = true;
  }
}
class Net {
  time = 0;
  private queue: { at: number; run: () => void }[] = [];
  readonly wires = new Map<string, Fake>();
  readonly table: Table;
  private dice = 1;
  loss = 0;
  constructor(seed = 77) {
    let k = 0;
    this.table = new Table(seed, () => this.time, () => `chave${k++}`, (id, m) => {
      const w = this.wires.get(id);
      const text = JSON.stringify(m);
      if (w && !(m.k === 't' && this.roll() < this.loss)) this.post(w.lag, () => !w.cut && w.onMsg(JSON.parse(text)));
    });
  }
  roll(): number {
    this.dice = (Math.imul(this.dice, 48271) >>> 0) % 2147483647;
    return this.dice / 2147483647;
  }
  post(lag: number, run: () => void): void {
    this.queue.push({ at: this.time + lag, run });
  }
  pass(ms: number): void {
    for (let i = 0; i < ms; i += 20) {
      this.time += 20;
      this.table.beat();
      const due = this.queue.filter((q) => q.at <= this.time);
      this.queue = this.queue.filter((q) => q.at > this.time);
      for (const q of due) q.run();
    }
  }
}
interface Player {
  link: Link;
  wire: Fake;
  s?: OnlineSession;
  go?: Go;
  late?: boolean;
}
function sit(net: Net, id: string, lag: number, hero = 'maga', nick = 3): Player {
  const wire = new Fake(net, id, lag);
  net.wires.set(id, wire);
  const link = new Link(wire);
  const p: Player = { link, wire };
  link.onGo = (go) => {
    p.go = go;
    p.s = new OnlineSession(go, link);
  };
  link.onLate = () => (p.late = true);
  net.table.join(id, seatFrom(hero, 1, nick));
  return p;
}
/** Anda o relógio e a partida de cada um, com um passeio diferente por pessoa. */
function run(net: Net, players: Player[], sec: number, drive = true): void {
  for (let f = 0; f < sec * 50; f++) {
    net.pass(20);
    players.forEach((p, i) => {
      if (!p.s) return;
      if (drive) {
        const k = Math.floor(net.time / 900 + i * 3) % 8;
        const [dx, dy] = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]][k];
        Object.assign(p.s.input, { dx, dy, tool: 'axe', power: f % 400 === 0, dash: f % 230 === 0, pick: p.s.match.empires[p.s.seat].offer ? 1 : undefined });
      }
      p.s.advance(0.02, () => {});
    });
  }
}
/** Todos param no mesmo passo e a conta tem de ser a mesma. */
function same(players: Player[]): void {
  const top = Math.max(...players.map((p) => p.s!.match.tick));
  for (const p of players) while (p.s!.match.tick < top) p.s!.advance(1 / 30, () => {});
  const marks = players.map((p) => [p.s!.match.tick, p.s!.print()]);
  for (const m of marks) expect(m).toEqual(marks[0]);
}

describe('nome entre pessoas', () => {
  it('chega a todos, igual para todos; o recusado e o repetido são resolvidos na mesa', () => {
    const net = new Net();
    const people = (['Bia', 'bia', 'caralho', undefined] as const).map((name, i) => {
      const id = `p${i}`;
      const wire = new Fake(net, id, 5);
      net.wires.set(id, wire);
      const link = new Link(wire);
      const p: Player = { link, wire };
      link.onGo = (go) => {
        p.go = go;
        p.s = new OnlineSession(go, link);
      };
      net.table.join(id, seatFrom('maga', 0, i, name));
      return p;
    });
    run(net, people, 1, false);
    const names = people.map((p) => p.s!.names.join());
    expect(new Set(names).size).toBe(1);
    const all = people[0].s!.names;
    expect(all).toContain('Bia');
    expect(all).toContain('bia2');
    expect(all).not.toContain('caralho');
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('partida entre pessoas', () => {
  it('duas pessoas, atrasos diferentes e recados perdidos: a mesma partida nos dois aparelhos', () => {
    const net = new Net();
    const a = sit(net, 'a', 40, 'maga', 3);
    const b = sit(net, 'b', 160, 'novato', 3);
    net.pass(NET.waitMs + 400);
    expect(a.go!.seats.filter(Boolean)).toHaveLength(2);
    expect(a.go!.you).not.toBe(b.go!.you);
    // O mesmo apelido escolhido pelos dois: um recebe o seguinte.
    expect(new Set(a.s!.names).size).toBe(NET.seats);
    expect(a.s!.names).toEqual(b.s!.names);
    net.loss = 0.1;
    run(net, [a, b], 90);
    net.loss = 0;
    run(net, [a, b], 4, false);
    expect(a.s!.match.tick).toBeGreaterThan(80 * 30);
    same([a, b]);
    expect(net.table.drift).toBe(0);
    // O comando de um chega ao outro.
    const h = heroOf(b.s!.match, a.s!.seat);
    expect(Math.abs(h.x - heroOf(a.s!.match, a.s!.seat).x)).toBeLessThan(0.001);
    expect(a.s!.match.empires[a.s!.seat].stats.dashes + b.s!.match.empires[a.s!.seat].stats.dashes).toBeGreaterThan(0);
  });

  it('partida inteira até o fim: o mesmo vencedor nos dois, e quem joga não muda a regra do outro', () => {
    const net = new Net(21);
    const [a, b] = [sit(net, 'a', 40), sit(net, 'b', 90, 'novato', 9)];
    net.pass(NET.waitMs + 400);
    for (let i = 0; i < 50 && !(a.s!.match.over && b.s!.match.over); i++) run(net, [a, b], 10);
    expect(a.s!.match.over).toBeTruthy();
    expect(b.s!.match.over).toEqual(a.s!.match.over);
    expect(a.s!.match.empires.map((e) => [e.place, e.cells])).toEqual(b.s!.match.empires.map((e) => [e.place, e.cells]));
    expect(net.table.drift).toBe(0);
  }, 60_000);

  it('mesa cheia começa na hora; quem chega depois é mandado para outra', () => {
    const net = new Net();
    const four = ['a', 'b', 'c', 'd'].map((id, i) => sit(net, id, 20, 'novato', i));
    net.pass(200);
    expect(four.every((p) => p.go)).toBe(true);
    const e = sit(net, 'e', 20);
    net.pass(100);
    expect(e.late).toBe(true);
  });

  it('quem cai é trocado pelo computador, volta para o mesmo lugar e alcança a partida', () => {
    const net = new Net(5);
    const a = sit(net, 'a', 30);
    const b = sit(net, 'b', 30, 'novato', 9);
    net.pass(NET.waitMs + 400);
    run(net, [a, b], 20);
    b.wire.cut = true;
    net.table.drop('b');
    run(net, [a], 20);
    const seat = b.s!.seat;
    expect((a.s as unknown as { person: boolean[] }).person[seat]).toBe(false);
    b.wire.cut = false;
    net.wires.delete('b');
    net.wires.set('b2', b.wire);
    (b.wire as { id: string }).id = 'b2';
    expect(net.table.back('b2', b.go!.key)).toBe(true);
    b.wire.onBack();
    run(net, [a, b], 10);
    expect((a.s as unknown as { person: boolean[] }).person[seat]).toBe(true);
    run(net, [a, b], 3, false);
    same([a, b]);
    expect(net.table.back('x', 'errada')).toBe(false);
  });

  it('conta que não bate manda refazer, e a refeita é igual', () => {
    const net = new Net(8);
    const a = sit(net, 'a', 30);
    const b = sit(net, 'b', 30, 'novato', 9);
    net.pass(NET.waitMs + 400);
    let bad: Player | null = null;
    for (const p of [a, b]) p.link.onRedo = () => (bad = p);
    run(net, [a, b], 6);
    b.s!.match.empires[0].coin += 7;
    run(net, [a, b], 14);
    expect(bad).not.toBeNull();
    // Com dois, o servidor não sabe quem errou: refazer pela lista dá a partida certa em qualquer um deles.
    a.s = a.s!.redo();
    b.s = b.s!.redo();
    run(net, [a, b], 3, false);
    same([a, b]);
  });

  it('sem ligação nenhuma a partida segue contra o computador', () => {
    const net = new Net(3);
    const a = sit(net, 'a', 30);
    net.pass(NET.waitMs + 400);
    run(net, [a], 5);
    a.s!.alone = true;
    const { tick } = a.s!.match;
    for (let i = 0; i < 300; i++) a.s!.advance(1 / 30, () => {});
    expect(a.s!.match.tick).toBeGreaterThan(tick + 280);
  });

  it('recado torto ou exagerado não passa', () => {
    const net = new Net(4);
    const a = sit(net, 'a', 0);
    net.pass(NET.waitMs + NET.readyMs + 200);
    for (const m of [null, 7, 'x', {}, { k: 'do' }, { k: 'do', c: [1e9, 'a', 99, -5, 1.5, 88] }, { k: 'need', from: -4 }, { k: 'hash', n: 'a', h: 1 }]) net.table.hear('a', m);
    net.table.hear('a', { k: 'do', c: [64, 64, 1, 1, -1, -1] });
    net.pass(300);
    const [, dx, dy] = [...a.link.turns.values()].flatMap((t) => t.c ?? []).at(-1)!;
    expect(dx * dx + dy * dy).toBeLessThanOrEqual(64 * 64);
    net.table.hear('intruso', { k: 'bye' });
    expect(net.table.over).toBe(false);
  });
});
