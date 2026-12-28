/**
 * Mede quanto a partida entre pessoas trava com a ligação oscilando, sem servidor: relógio e rede de mentira, os mesmos dados sempre.
 *   npx rolldown tools/rede.ts --platform node --format esm --file out/rede.mjs && node out/rede.mjs
 * Uma linha por região e por tipo de ligação: engasgos por minuto, tempo com a tela parada e quanto a tela anda atrás do servidor.
 */
import { NET } from '../src/config/net';
import { OnlineSession } from '../src/game/online';
import { Link, type Go, type Wire } from '../src/net/link';
import { seatFrom, Table, type Down } from '../src/net/table';

/** Ida, em ms, medida deste computador ao servidor de teste (metade da ida e volta). */
const REGIONS = { 'América do Sul': 72, 'América do Norte': 67, Europa: 108, Ásia: 162, Oceania: 228, África: 115 };
/** jit: oscilação comum; spike: chance de um recado prender os de trás, e por quanto tempo. */
const LINES = { 'Wi-Fi bom': { jit: 12, spike: 0.002, hold: 90 }, 'Wi-Fi cheio': { jit: 45, spike: 0.012, hold: 200 }, '4G': { jit: 70, spike: 0.015, hold: 320 } };
const FRAME = 1000 / 60;
const SEC = 80;

function play(lag: number, line: { jit: number; spike: number; hold: number }) {
  let dice = 7;
  const roll = () => (dice = (Math.imul(dice, 48271) >>> 0) % 2147483647) / 2147483647;
  let time = 0;
  let last = 0;
  const line0: { at: number; m: Down }[] = [];
  // Como na ligação de verdade (TCP): nada se perde nem passa na frente; um recado preso segura os seguintes.
  const table = new Table(77, () => time, () => 'k', (_id, m) => {
    last = Math.max(last, time + lag + roll() * line.jit + (roll() < line.spike ? line.hold * (0.5 + roll()) : 0));
    line0.push({ at: last, m });
  }, 0);
  const wire: Wire = { send: () => {}, onMsg: () => {}, onBack: () => {}, onLost: () => {}, close: () => {} };
  const link = new Link(wire);
  let go: Go | undefined;
  link.onGo = (g) => (go = g);
  table.join('a', seatFrom('novato', 0, 0));
  let s: OnlineSession | undefined;
  let start = 0;
  let before = 0;
  let still = 0;
  let worst = 0;
  let run = 0;
  let hitches = 0;
  let behind = 0;
  let uneven = 0;
  let n = 0;
  let beat = 0;
  while (time < (SEC + 5) * 1000) {
    time += FRAME;
    while (beat <= time) {
      const t = time;
      time = beat;
      table.hear('a', { k: 'live' });
      table.beat();
      time = t;
      beat += 25;
    }
    while (line0.length && line0[0].at <= time) wire.onMsg(line0.shift()!.m);
    if (go && !s) {
      s = new OnlineSession(go, link);
      start = time + go.in;
    }
    if (!s || time < start) continue;
    const part = s.advance(FRAME / 1000, () => {});
    const at = s.match.tick - 1 + part;
    if (time - start > 5000) {
      n++;
      const pace = ((at - before) * 1000) / 30 / FRAME;
      uneven += (pace - 1) * (pace - 1);
      if (pace < 0.4) {
        still += FRAME;
        run += FRAME;
        if (run > 30 && run - FRAME <= 30) hitches++;
        worst = Math.max(worst, run);
      } else run = 0;
      behind += time - (start - go!.in + NET.readyMs - lag) - (at * 1000) / 30;
    }
    before = at;
  }
  link.close();
  const min = (n * FRAME) / 60000;
  return { hitches: hitches / min, still: still / min, worst, behind: behind / n, uneven: Math.sqrt(uneven / n) };
}

const rows: Record<string, unknown>[] = [];
for (const [region, lag] of Object.entries(REGIONS)) {
  for (const [name, line] of Object.entries(LINES)) {
    const r = play(lag, line);
    rows.push({ região: region, ligação: name, 'engasgos/min': +r.hitches.toFixed(1), 'parada ms/min': Math.round(r.still), 'pior ms': Math.round(r.worst), 'atrás ms': Math.round(r.behind), 'ritmo irregular': +r.uneven.toFixed(3) });
  }
}
console.table(rows);
