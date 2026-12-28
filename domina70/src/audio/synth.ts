import { AUDIO } from '../config/audio';
import type { HeroId } from '../config/heroes';
import type { SpeciesId } from '../config/species';
import { bell, flute, hiss, horn, hz, ring, tone, voice, wood, type Out, type Voice, type Vowel } from './tones';

/** Pedacinhos caindo depois de uma pancada, cada vez mais fracos. */
function crumbs(o: Out, notes: readonly number[], vol: number): void {
  if (o.lite) return;
  notes.forEach((f, i) => hiss(o, { f, dur: 0.03, vol: vol * (1 - i * 0.2), q: 2.2, delay: 0.07 + i * 0.045 + Math.random() * 0.02 }));
}
/** Estalos rápidos, como madeira seca ou pedra abrindo. */
function crackle(o: Out, vol: number, n: number, dur: number): void {
  for (let i = 0; i < n; i++) hiss(o, { f: 2400 - (i / n) * 1200, dur: 0.035, vol: vol * (i === 0 ? 1 : 0.55 + Math.random() * 0.3), q: 1.5, delay: (i / n) * dur });
  tone(o, { f: 520, to: 280, dur: dur + 0.05, vol: vol * 0.45 });
  crumbs(o, [1700, 1400, 1900, 1300], vol * 0.3);
}

/** A mesma saída, mais baixa: acerta de uma vez o volume de um som feito de muitas peças. */
function low(o: Out, vol: number): Out {
  const g = o.ctx.createGain();
  g.gain.value = vol;
  g.connect(o.to);
  return { ...o, to: g };
}
/** Notas em fila: semitom a partir do lá de 220 Hz, instante, duração e volume. */
type Line = readonly (readonly [note: number, at: number, len: number, vol: number])[];
function sing(o: Out, by: Voice, line: Line, up = 0): void {
  const { at } = o;
  for (const [note, start, len, vol] of line) {
    o.at = at + start;
    by(o, hz(note + up), len, vol);
  }
  o.at = at;
}
/** O BOOM da marca: couro, terra que voa e o prato. É o mesmo na abertura, na vitória e na casa nova. */
function boom(o: Out, delay: number, vol: number): void {
  tone(o, { f: 210, to: 44, dur: 0.75, vol: 0.55 * vol, type: 'sine', glide: 0.22, delay });
  tone(o, { f: 760, to: 190, dur: 0.14, vol: 0.42 * vol, delay });
  hiss(o, { type: 'lowpass', f: 3200, to: 220, dur: 0.7, vol: 0.4 * vol, q: 0.6, delay });
  if (o.lite) return;
  hiss(o, { type: 'highpass', f: 3600, dur: 1.1, vol: 0.09 * vol, delay });
  for (let i = 0; i < 5; i++) hiss(o, { f: 1900 - i * 170, dur: 0.05, vol: 0.14 * vol, q: 1.6, delay: delay + 0.22 + i * 0.085 });
}
/** Gente comemorando: vozes que sobem juntas e palmas. */
function crowd(o: Out, delay: number, vol: number, claps: number): void {
  const all: [Vowel, number, number][] = [['e', 210, 0], ['a', 265, 0.05], ['e', 330, 0.03], ['a', 178, 0.09], ['e', 395, 0.12], ['o', 236, 0.07]];
  for (const [v, f, late] of o.lite ? all.slice(0, 3) : all) {
    voice(o, v, f, f * 1.34, 0.42, 0.15 * vol, delay + late);
    voice(o, 'a', f * 1.3, f * 1.12, 0.62, 0.14 * vol, delay + late + 0.4);
  }
  for (let i = 0; i < claps; i++) hiss(o, { f: 1700 + (i % 3) * 260, dur: 0.035, vol: 0.16 * vol, q: 1.4, delay: delay + 0.42 + i * 0.105 });
}
const [G4, A4, B4, C5, D5, E5, F5, G5, A5, B5, C6, E6, G6] = [10, 12, 14, 15, 17, 19, 20, 22, 24, 26, 27, 31, 34];
/** Escada de cinco notas que o terreno tomado sobe. */
const STAIRS = [G4, A4, C5, E5, G5, A5, C6, E6];

export type SoundId = keyof typeof SOUNDS;

/** Cada som curto do jogo. Volume de 0 a 1 antes do volume geral. */
export const SOUNDS = {
  // Botões: o comum é um toque de madeira; o grande chama; voltar desce; trocar de aba só estala.
  tap: (o: Out) => ring(o, { f: 700, ratio: 1.5, index: 0.8, fade: 0.03, dur: 0.09, vol: 0.26 }),
  go: (o: Out) => {
    sing(o, wood, [[G4, 0, 0.1, 0.24], [C5, 0.07, 0.2, 0.3]]);
    hiss(o, { f: 900, to: 2600, dur: 0.14, vol: 0.08, attack: 0.05 });
  },
  back: (o: Out) => sing(o, wood, [[C5, 0, 0.08, 0.24], [G4, 0.06, 0.12, 0.22]]),
  flip: (o: Out) => {
    hiss(o, { f: 2100, dur: 0.025, vol: 0.24, q: 1.6 });
    tone(o, { f: 950, to: 760, dur: 0.04, vol: 0.22 });
  },
  // Passos, na ordem das regiões: campo, deserto, neve, mata, vulcão. Depois estrada e água.
  step0: (o: Out) => hiss(o, { f: 850, dur: 0.07, vol: 0.13, q: 0.8 }),
  step1: (o: Out) => hiss(o, { type: 'highpass', f: 2600, dur: 0.09, vol: 0.06, attack: 0.015 }),
  step2: (o: Out) => {
    hiss(o, { f: 1900, dur: 0.05, vol: 0.12, q: 2 });
    hiss(o, { f: 2600, dur: 0.06, vol: 0.09, q: 2, delay: 0.045 });
  },
  step3: (o: Out) => hiss(o, { f: 520, dur: 0.09, vol: 0.17, q: 0.9 }),
  step5: (o: Out) => hiss(o, { f: 700, dur: 0.08, vol: 0.16, q: 0.9 }),
  step4: (o: Out) => {
    tone(o, { f: 130, to: 80, dur: 0.07, vol: 0.16 });
    hiss(o, { f: 1500, dur: 0.03, vol: 0.09, q: 3 });
  },
  stepRoad: (o: Out) => tone(o, { f: 240, to: 170, dur: 0.05, vol: 0.13 }),
  stepRaft: (o: Out) => hiss(o, { f: 700, to: 380, dur: 0.22, vol: 0.13, q: 1.6, attack: 0.05 }),

  chop: (o: Out) => {
    hiss(o, { f: 1500, dur: 0.05, vol: 0.34, q: 1.2 });
    tone(o, { f: 210, to: 120, dur: 0.1, vol: 0.36 });
  },
  pick: (o: Out) => {
    tone(o, { f: 1850, dur: 0.12, vol: 0.12, type: 'sine' });
    tone(o, { f: 2770, dur: 0.07, vol: 0.07, type: 'sine' });
    hiss(o, { f: 2600, dur: 0.04, vol: 0.24, q: 1.5 });
  },
  rustle: (o: Out) => hiss(o, { type: 'highpass', f: 1600, dur: 0.13, vol: 0.26, attack: 0.02 }),
  gain: (o: Out) => {
    tone(o, { f: 523, dur: 0.13, vol: 0.2, type: 'sine' });
    tone(o, { f: 1046, dur: 0.08, vol: 0.07, type: 'sine' });
  },
  swing: (o: Out) => hiss(o, { f: 2600, to: 900, dur: 0.11, vol: 0.24, q: 1.4, attack: 0.02 }),
  // Alto-falante de celular quase não toca abaixo de 400 Hz: todo som importante leva um pedaço acima disso.
  thud: (o: Out) => {
    tone(o, { f: 190, to: 80, dur: 0.11, vol: 0.36 });
    tone(o, { f: 620, to: 380, dur: 0.06, vol: 0.2 });
    hiss(o, { f: 1150, dur: 0.045, vol: 0.27, q: 0.9 });
  },
  hurt: (o: Out) => {
    tone(o, { f: 240, to: 90, dur: 0.15, vol: 0.42, type: 'square', dull: 900 });
    hiss(o, { f: 600, dur: 0.06, vol: 0.26 });
  },
  bow: (o: Out) => {
    tone(o, { f: 330, to: 170, dur: 0.1, vol: 0.18, type: 'sawtooth', dull: 1600 });
    hiss(o, { f: 3200, to: 1500, dur: 0.12, vol: 0.15, q: 2 });
  },
  // Bater em construção: batida (250 a 450 Hz), estalo (1.200 a 2.500 Hz) e pedaços caindo, um jeito por material.
  hitWood: (o: Out) => {
    tone(o, { f: 330, to: 250, dur: 0.1, vol: 0.34 });
    tone(o, { f: 660, to: 470, dur: 0.05, vol: 0.18 });
    hiss(o, { f: 1500, dur: 0.055, vol: 0.46, q: 1.1 });
    crumbs(o, [1900, 1300, 1600], 0.15);
  },
  hitStone: (o: Out) => {
    tone(o, { f: 440, to: 330, dur: 0.09, vol: 0.32 });
    tone(o, { f: 2150, dur: 0.07, vol: 0.09, type: 'sine' });
    hiss(o, { f: 2300, dur: 0.05, vol: 0.5, q: 1.4 });
    crumbs(o, [2500, 2000, 1500, 1800], 0.14);
  },
  hitTower: (o: Out) => {
    tone(o, { f: 380, to: 280, dur: 0.15, vol: 0.26, type: 'square', dull: 1300 });
    hiss(o, { f: 1850, dur: 0.06, vol: 0.48, q: 1.2 });
    crumbs(o, [1700, 1300, 2000, 1200], 0.16);
  },
  hitWall: (o: Out) => {
    tone(o, { f: 290, to: 250, dur: 0.12, vol: 0.34 });
    tone(o, { f: 520, to: 410, dur: 0.07, vol: 0.2 });
    hiss(o, { f: 1300, dur: 0.085, vol: 0.46, q: 0.9 });
    crumbs(o, [1500, 1200, 1700], 0.18);
  },
  // Rachou: em três quartos, metade e um quarto da vida, cada vez mais forte e mais comprido.
  crack1: (o: Out) => crackle(o, 0.42, 4, 0.12),
  crack2: (o: Out) => crackle(o, 0.56, 6, 0.2),
  crack3: (o: Out) => {
    crackle(o, 0.72, 9, 0.3);
    tone(o, { f: 300, to: 120, dur: 0.34, vol: 0.34, type: 'sawtooth', dull: 1500, shake: [17, 26] });
  },
  crash: (o: Out) => {
    hiss(o, { type: 'lowpass', f: 1400, to: 180, dur: 0.55, vol: 0.55, q: 0.6 });
    tone(o, { f: 110, to: 42, dur: 0.4, vol: 0.45 });
  },
  // Obra pronta: duas marteladas e a peça que assenta. A nota boa fica para a terra, que vem logo atrás.
  built: (o: Out) => {
    for (const delay of [0, 0.1]) {
      tone(o, { f: 360, to: 210, dur: 0.07, vol: 0.38, delay });
      hiss(o, { f: 1500, dur: 0.035, vol: 0.4, q: 1.4, delay });
    }
    sing(o, wood, [[G4, 0.2, 0.2, 0.24], [C5, 0.2, 0.3, 0.2]]);
  },
  // Terra tomada, o som mais importante do jogo: a bandeira crava, a cor corre e uma escada sobe. Área maior, escada mais alta.
  claim: (o: Out, cells = 40) => {
    const n = cells < 12 ? 2 : cells < 26 ? 3 : cells < 42 ? 4 : cells < 60 ? 5 : cells < 120 ? 6 : 8;
    const end = 0.06 + n * 0.055;
    tone(o, { f: 300, to: 110, dur: 0.18, vol: 0.4 });
    tone(o, { f: 760, to: 420, dur: 0.05, vol: 0.24 });
    hiss(o, { f: 700, to: 1500 + n * 380, dur: end + 0.16, vol: 0.1 + n * 0.008, q: 0.8, attack: end });
    for (let i = 0; i < n; i++) wood({ ...o, at: o.at + 0.06 + i * 0.055 }, hz(STAIRS[i]), 0.1, 0.2 + i * 0.012);
    // Chegou: o acorde abre em cima da última nota.
    const top = STAIRS[n - 1];
    sing(o, bell, [[top, end, 0.1 + n * 0.06, 0.13], [top === G5 || top === C6 ? E5 : C5, end, 0.1 + n * 0.05, 0.12]]);
    if (n >= 6) sing(o, horn, [[C5, end, 0.35, 0.12], [G5, end, 0.35, 0.1]]);
    if (n === 8) boom(o, end, 0.8);
  },
  lost: (o: Out) => [440, 370, 294].forEach((f, i) => tone(o, { f, dur: 0.22, vol: 0.22, delay: i * 0.1 })),
  coin: (o: Out) => {
    tone(o, { f: 1319, dur: 0.07, vol: 0.13, type: 'square', dull: 4200 });
    tone(o, { f: 1760, dur: 0.18, vol: 0.13, type: 'square', dull: 4200, delay: 0.06 });
  },
  // Soldado novo: tambor, um "hup" e uma nota. Um atrás do outro sobem a escala.
  recruit: (o: Out, k = 0) => {
    tone(o, { f: 420, to: 190, dur: 0.09, vol: 0.34 });
    voice(o, 'o', 230, 300, 0.15, 0.4, 0.02);
    sing(o, wood, [[STAIRS[k % 5] + 12, 0.05, 0.1, 0.16]]);
  },
  upgrade: (o: Out) => [523, 659, 784, 1046].forEach((f, i) => tone(o, { f, dur: 0.3, vol: 0.2, delay: i * 0.08 })),
  // Casa subiu de nível: marteladas, a casa cresce nota a nota e o BOOM assenta. `k` é o nível, de 2 a 5.
  house: (o: Out, k = 2) => {
    o = low(o, 0.85);
    for (const delay of [0, 0.12, 0.24]) {
      tone(o, { f: 400, to: 240, dur: 0.07, vol: 0.3, delay });
      hiss(o, { f: 1400, dur: 0.035, vol: 0.3, q: 1.4, delay });
    }
    const at = 0.36;
    const n = 2 + k;
    for (let i = 0; i < n; i++) sing(o, wood, [[STAIRS[i], at + i * 0.075, 0.15, 0.22]]);
    const end = at + n * 0.075;
    sing(o, horn, [[C5, end, 0.35 + k * 0.08, 0.16], [G5, end, 0.35 + k * 0.08, 0.14], [E5, end, 0.35 + k * 0.08, 0.12]]);
    sing(o, bell, [[STAIRS[n], end, 0.3, 0.13]]);
    boom(o, end, 0.35 + k * 0.1);
  },
  // Muralha: três pedras pousam, cada uma mais alta, e o conjunto trava.
  wallUp: (o: Out) => {
    [0, 0.13, 0.26].forEach((delay, i) => {
      tone(o, { f: 300 + i * 60, to: 170, dur: 0.12, vol: 0.36, delay });
      hiss(o, { f: 1100 + i * 300, dur: 0.07, vol: 0.34, q: 0.9, delay });
    });
    sing(o, wood, [[G4, 0.4, 0.2, 0.24], [C5, 0.4, 0.3, 0.24], [E5, 0.48, 0.3, 0.2]]);
  },
  // Loja: gaveta, moedas no balcão e o sino.
  buy: (o: Out) => {
    hiss(o, { f: 1500, dur: 0.05, vol: 0.32, q: 1.2 });
    hiss(o, { f: 2300, dur: 0.09, vol: 0.28, q: 0.9, delay: 0.08 });
    for (let i = 0; i < 5; i++) ring(o, { f: 2300 + ((i * 7) % 5) * 260, ratio: 1.4, index: 0.4, fade: 0.05, dur: 0.12, vol: 0.09, delay: 0.14 + i * 0.045 });
    sing(o, bell, [[C6, 0.2, 0.4, 0.16], [E6, 0.28, 0.5, 0.14]]);
  },
  /**
   * Personagem ou roupa nova, por raridade: 0 comum a 4 lendário. A espera, os metais e a festa crescem com ela, e o lendário
   * fecha com o nome do jogo: TER, ra, BOOM.
   */
  reveal: (o: Out, k = 0) => {
    const wait = 0.14 + k * 0.13;
    // Rufo que aperta.
    const n = 3 + k * 3;
    for (let i = 0; i < n; i++) hiss(o, { f: 1300 + i * 60, dur: 0.035, vol: 0.12 + (i / n) * 0.18, q: 1.2, delay: wait * Math.sqrt(i / n) });
    const line: [number, number, number, number][] = [];
    for (let i = 0; i < 2 + k; i++) line.push([STAIRS[2 + i], wait + i * 0.07, 0.2, 0.22]);
    sing(o, wood, line);
    const end = wait + (2 + k) * 0.07;
    sing(o, bell, [[C5, end, 0.3 + k * 0.15, 0.14], [E5, end, 0.3 + k * 0.15, 0.13], [G5, end, 0.3 + k * 0.15, 0.12]]);
    if (k >= 2) sing(o, horn, [[C5, end, 0.4 + k * 0.08, 0.14], [G5, end, 0.4 + k * 0.08, 0.12]]);
    if (k >= 3) for (let i = 0; i < 6; i++) ring(o, { f: hz([C6, E6, G6][i % 3] + 12), ratio: 1.4, index: 0.4, fade: 0.08, dur: 0.3, vol: 0.05, delay: end + 0.15 + i * 0.09 });
    if (k < 4) return;
    const last = end + 0.62;
    sing(o, horn, [[G4, last, 0.16, 0.2], [A4, last + 0.2, 0.16, 0.2], [C5, last + 0.44, 0.7, 0.2], [G5, last + 0.44, 0.7, 0.16], [C6, last + 0.44, 0.7, 0.12]]);
    boom(o, last + 0.44, 0.9);
  },
  // A tropa festejando o herói.
  hooray: (o: Out) => crowd(o, 0, 0.8, o.lite ? 3 : 8),
  // Missão cumprida: um carimbo e três notas, longa, curta, longa. Diferente do prêmio da roda, que é uma subida só.
  mission: (o: Out) => {
    tone(o, { f: 420, to: 160, dur: 0.1, vol: 0.4 });
    hiss(o, { f: 1200, dur: 0.05, vol: 0.32, q: 0.8 });
    sing(o, wood, [[E5, 0.12, 0.2, 0.26], [D5, 0.32, 0.08, 0.2], [G5, 0.42, 0.4, 0.28]]);
    sing(o, bell, [[G5, 0.42, 0.5, 0.12], [B5, 0.42, 0.5, 0.09], [E6, 0.5, 0.5, 0.08]]);
  },
  // Achados: cristal que tilinta, baú que abre, frasco que borbulha.
  crystal: (o: Out) => sing(o, bell, [[C6, 0, 0.2, 0.13], [G6, 0.07, 0.2, 0.11], [E6, 0.14, 0.4, 0.13], [C6 + 12, 0.22, 0.5, 0.08]]),
  treasure: (o: Out) => {
    tone(o, { f: 300, to: 520, dur: 0.22, vol: 0.2, type: 'sawtooth', dull: 1500, shake: [24, 30] });
    sing(o, horn, [[C5, 0.24, 0.12, 0.2], [E5, 0.36, 0.12, 0.2], [G5, 0.48, 0.5, 0.2], [C5, 0.48, 0.5, 0.14]]);
    sing(o, bell, [[C6, 0.48, 0.4, 0.13], [E6, 0.56, 0.5, 0.1]]);
  },
  potion: (o: Out) => {
    for (let i = 0; i < 4; i++) tone(o, { f: 380 + i * 90, to: 700 + i * 130, dur: 0.07, vol: 0.24, type: 'sine', delay: i * 0.075 });
    sing(o, wood, [[E5, 0.32, 0.2, 0.2], [A5, 0.4, 0.4, 0.2]]);
  },
  /** Bicho grande ou chefe que virou amigo: o coral responde ao bicho, sem tambor nem pressa. */
  friend: (o: Out) => {
    o = low(o, 0.6);
    sing(o, flute, [[E5, 0.1, 0.24, 0.2], [G5, 0.36, 0.24, 0.2], [C6, 0.62, 0.8, 0.22]]);
    sing(o, horn, [[C5, 0.62, 0.8, 0.13], [G4, 0.62, 0.8, 0.13]]);
    for (const n of o.lite ? [C5] : [C5, E5, G5]) voice(o, 'a', hz(n - 12), hz(n - 12), 1.1, 0.1, 0.62, 0.5);
    sing(o, bell, [[E6, 0.8, 0.5, 0.08], [G6, 0.95, 0.5, 0.07]]);
  },
  // Chefe a caminho: passos de gigante, cada um mais perto, e uma trompa que sobe meio tom.
  bossWarn: (o: Out) => {
    o = low(o, 0.95);
    [0, 0.55, 1.05, 1.45].forEach((delay, i) => {
      tone(o, { f: 230, to: 46, dur: 0.5, vol: 0.34 + i * 0.07, delay });
      tone(o, { f: 640, to: 240, dur: 0.1, vol: 0.2 + i * 0.05, delay });
      crumbs({ ...o, at: o.at + delay }, [1500, 1200, 1700], 0.12 + i * 0.03);
    });
    sing(o, horn, [[0, 0.1, 0.8, 0.26], [A4, 0.1, 0.8, 0.12], [1, 1.05, 1.1, 0.3], [A4 + 1, 1.05, 1.1, 0.15]]);
  },
  // Levantou: o chão racha por baixo do rugido.
  bossRise: (o: Out) => {
    hiss(o, { type: 'lowpass', f: 1800, to: 150, dur: 1.5, vol: 0.5, q: 0.6, attack: 0.04 });
    crackle(o, 0.5, o.lite ? 5 : 9, 0.5);
    boom(o, 0, 0.9);
  },
  // Tombou: um instante no ar, e o corpo inteiro no chão.
  bossFall: (o: Out) => {
    tone(o, { f: 520, to: 180, dur: 0.42, vol: 0.2, type: 'sawtooth', dull: 1500, attack: 0.05 });
    boom(o, 0.42, 1.1);
    hiss(o, { f: 1300, to: 500, dur: 0.5, vol: 0.3, q: 0.7, delay: 0.42 });
    tone(o, { f: 300, to: 70, dur: 0.4, vol: 0.3, delay: 0.78 });
    if (!o.lite) crumbs({ ...o, at: o.at + 0.8 }, [1800, 1400, 1600, 1100], 0.22);
  },
  dash: (o: Out) => {
    hiss(o, { f: 500, to: 2800, dur: 0.2, vol: 0.32, q: 1.1, attack: 0.03 });
    tone(o, { f: 180, to: 360, dur: 0.12, vol: 0.12, type: 'sine' });
  },
  // Três cartas na mesa: harpa curta que sobe e para no ar.
  offer: (o: Out) => [392, 587, 784, 1175].forEach((f, i) => tone(o, { f, dur: 0.7, vol: 0.17, type: 'sine', delay: i * 0.075 })),
  relic: (o: Out) => {
    tone(o, { f: 294, to: 588, dur: 0.16, vol: 0.26 });
    [784, 988, 1175, 1568].forEach((f, i) => tone(o, { f, dur: 0.35, vol: 0.14, type: 'sine', delay: 0.12 + i * 0.05 }));
  },
  combo: (o: Out) => {
    hiss(o, { f: 600, to: 4200, dur: 0.4, vol: 0.2, attack: 0.2 });
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(o, { f, dur: 0.6 - i * 0.05, vol: 0.2, type: 'square', dull: 2600, delay: 0.1 + i * 0.09 }));
    [523, 784, 1046].forEach((f) => tone(o, { f, dur: 0.7, vol: 0.12, delay: 0.62 }));
  },
  zap: (o: Out) => {
    tone(o, { f: 1900, to: 180, dur: 0.14, vol: 0.22, type: 'sawtooth', dull: 3800 });
    hiss(o, { type: 'highpass', f: 2600, dur: 0.12, vol: 0.17 });
    tone(o, { f: 1400, to: 240, dur: 0.1, vol: 0.13, type: 'square', dull: 3000, delay: 0.06 });
  },
  pop: (o: Out) => {
    tone(o, { f: 220, to: 55, dur: 0.2, vol: 0.42 });
    hiss(o, { type: 'lowpass', f: 2600, to: 300, dur: 0.24, vol: 0.34 });
  },
  fire: (o: Out) => hiss(o, { f: 480, to: 1500, dur: 0.42, vol: 0.24, q: 0.7, attack: 0.05 }),
  revive: (o: Out) => {
    tone(o, { f: 196, to: 784, dur: 0.45, vol: 0.22, attack: 0.03 });
    [784, 988, 1318].forEach((f, i) => tone(o, { f, dur: 0.6, vol: 0.15, type: 'sine', delay: 0.3 + i * 0.07 }));
  },
  // Sininho do mercador.
  bell: (o: Out) => {
    for (const delay of [0, 0.19, 0.38]) {
      tone(o, { f: 2093, dur: 0.4, vol: 0.17, type: 'sine', delay });
      tone(o, { f: 3520, dur: 0.22, vol: 0.09, type: 'sine', delay });
    }
  },
  // Onda final: quatro segundos subindo junto com a cor.
  wave: (o: Out) => {
    hiss(o, { f: 300, to: 3400, dur: 3.9, vol: 0.2, q: 0.7, attack: 2.4 });
    [196, 294, 392, 494, 587, 784, 988, 1175].forEach((f, i) => tone(o, { f, dur: 1.1, vol: 0.13 + i * 0.008, delay: i * 0.44, attack: 0.05 }));
  },
  mount: (o: Out) =>
    [0, 0.09, 0.2].forEach((delay) => {
      tone(o, { f: 420, to: 240, dur: 0.06, vol: 0.32, delay });
      hiss(o, { f: 1200, dur: 0.03, vol: 0.2, q: 1.2, delay });
    }),
  // Deitou na cama: três notas de ninar, bem macias.
  nap: (o: Out) => {
    [784, 659, 523].forEach((f, i) => tone(o, { f, dur: 0.42, vol: 0.13, type: 'sine', delay: i * 0.2, attack: 0.03 }));
    hiss(o, { f: 900, to: 600, dur: 0.3, vol: 0.07, q: 0.9, attack: 0.06 });
  },
  splash: (o: Out) => {
    hiss(o, { f: 1400, to: 500, dur: 0.35, vol: 0.34, q: 0.8, attack: 0.01 });
    tone(o, { f: 300, to: 620, dur: 0.12, vol: 0.12, type: 'sine', delay: 0.06 });
  },
  feast: (o: Out) => {
    [392, 494, 587, 784].forEach((f, i) => tone(o, { f, dur: 0.24, vol: 0.18, delay: i * 0.09, type: 'square', dull: 1800 }));
    voice(o, 'e', 220, 330, 0.3, 0.22, 0.34);
  },
  evolve: (o: Out) => {
    tone(o, { f: 220, to: 880, dur: 0.5, vol: 0.2, type: 'sawtooth', dull: 1800 });
    [880, 1108, 1318].forEach((f, i) => tone(o, { f, dur: 0.3, vol: 0.18, type: 'sine', delay: 0.4 + i * 0.06 }));
  },
  // Área marcada perto de você: sobe até a hora do golpe.
  warn: (o: Out) => {
    tone(o, { f: 330, to: 880, dur: 0.48, vol: 0.17, type: 'square', dull: 1700, attack: 0.05 });
    tone(o, { f: 82, to: 120, dur: 0.48, vol: 0.2, attack: 0.05 });
  },
  // Desastre a caminho: duas subidas de sirene, claras no alto-falante do celular.
  // Desastre a caminho: a mesma sirene curta, para dizer "perigo", e depois a voz de cada um, para saber qual sem olhar.
  tsunamiWarn: (o: Out) => {
    o = low(o, 0.75);
    siren(o);
    // Buzina de navio e água que sobe.
    for (const [delay, dur] of [[0.5, 0.5], [1.1, 0.8]]) for (const n of [-2, 5]) tone(o, { f: hz(n), dur: dur + 0.15, hold: dur - 0.1, attack: 0.08, vol: 0.2, type: 'sawtooth', dull: 1500, delay });
    hiss(o, { f: 500, to: 1300, dur: 1.4, vol: 0.2, q: 0.5, attack: 1, delay: 0.5 });
  },
  meteorosWarn: (o: Out) => {
    siren(o);
    // Três assobios que caem, cada um com a sua pancada.
    [0.48, 0.86, 1.24].forEach((delay, i) => {
      tone(o, { f: 2700 - i * 250, to: 620, dur: 0.36, hold: 0.24, attack: 0.03, vol: 0.13, type: 'sine', delay });
      tone(o, { f: 520, to: 130, dur: 0.16, vol: 0.3, delay: delay + 0.36 });
      hiss(o, { f: 900, dur: 0.1, vol: 0.24, q: 0.7, delay: delay + 0.36 });
    });
  },
  tornadoWarn: (o: Out) => {
    siren(o);
    // Vento que gira: sobe e desce cada vez mais depressa.
    let delay = 0.46;
    for (let i = 0; i < 7; i++) {
      const dur = 0.36 - i * 0.03;
      hiss(o, { f: i % 2 ? 1700 : 520, to: i % 2 ? 520 : 1700, dur: dur + 0.12, vol: 0.32, q: 2.6, attack: 0.06, delay });
      tone(o, { f: i % 2 ? 760 : 420, to: i % 2 ? 420 : 760, dur: dur + 0.08, vol: 0.09, type: 'sine', attack: 0.05, delay });
      delay += dur;
    }
  },
  nevascaWarn: (o: Out) => {
    siren(o);
    // Gelo: sinos desafinados que descem e um sopro fino que treme.
    [E6, E6 - 1, B5, B5 - 1, G5, F5].forEach((n, i) => ring(o, { f: hz(n + 12), ratio: 3.5, index: 0.5, fade: 0.3, dur: 0.7, vol: 0.13, delay: 0.48 + i * 0.16 }));
    for (let i = 0; i < 6; i++) hiss(o, { type: 'highpass', f: 4200, dur: 0.24, vol: 0.09, attack: 0.08, delay: 0.5 + i * 0.2 });
  },
  manadaWarn: (o: Out) => {
    siren(o);
    // Berrante e cascos que vêm chegando.
    for (const n of [0, 7]) tone(o, { f: hz(n), dur: 0.8, hold: 0.55, attack: 0.1, vol: 0.18, type: 'sawtooth', dull: 1500, delay: 0.48 });
    for (let i = 0; i < 10; i++) hoof(o, 0.7 + i * 0.085, 0.12 + i * 0.028);
  },
  stampede: (o: Out) => {
    for (let i = 0; i < (o.lite ? 8 : 14); i++) hoof(o, i * 0.083 + (i % 3) * 0.013, 0.34);
    hiss(o, { f: 480, to: 760, dur: 1.1, vol: 0.2, q: 0.7, attack: 0.15 });
  },
  // A onda que chega: água grossa que cresce e estoura.
  surge: (o: Out) => {
    hiss(o, { f: 420, to: 1500, dur: 2.2, vol: 0.4, q: 0.5, attack: 0.9 });
    hiss(o, { type: 'highpass', f: 2600, dur: 1.5, vol: 0.12, attack: 0.7, delay: 0.7 });
    tone(o, { f: 90, to: 48, dur: 1.8, vol: 0.3, attack: 0.5 });
  },
  gale: (o: Out) => {
    hiss(o, { f: 520, to: 1250, dur: 1.2, vol: 0.32, q: 1.5, attack: 0.5 });
    hiss(o, { f: 1250, to: 600, dur: 1.2, vol: 0.28, q: 1.5, attack: 0.4, delay: 1 });
  },
  // Os outros três chegam: o céu rasga, o vento arranca, o gelo trinca.
  skyfall: (o: Out) => {
    o = low(o, 0.8);
    hiss(o, { f: 3400, to: 420, dur: 1, vol: 0.34, q: 0.7, attack: 0.06 });
    tone(o, { f: 2400, to: 300, dur: 0.9, vol: 0.12, type: 'sawtooth', dull: 3000 });
    tone(o, { f: 150, to: 50, dur: 0.9, vol: 0.3, attack: 0.1 });
  },
  twist: (o: Out) => {
    [0, 0.34, 0.62, 0.86].forEach((delay, i) => hiss(o, { f: i % 2 ? 1600 : 560, to: i % 2 ? 560 : 1600, dur: 0.44, vol: 0.4, q: 1.8, attack: 0.08, delay }));
    tone(o, { f: 180, to: 90, dur: 1.2, vol: 0.28, type: 'sawtooth', dull: 900, attack: 0.2, shake: [9, 24] });
  },
  freeze: (o: Out) => {
    hiss(o, { type: 'highpass', f: 2600, dur: 1, vol: 0.14, attack: 0.2 });
    for (let i = 0; i < (o.lite ? 5 : 9); i++) ring(o, { f: 2900 - i * 210, ratio: 2.8, index: 0.9, fade: 0.05, dur: 0.16, vol: 0.14, delay: 0.1 + i * 0.07 });
    tone(o, { f: 440, to: 220, dur: 0.6, vol: 0.12, attack: 0.1 });
  },
  // Pedra marcada perto de você: o assobio dura até ela cair.
  whistle: (o: Out) => tone(o, { f: 2500, to: 560, dur: 1.25, hold: 1, attack: 0.15, vol: 0.09, type: 'sine' }),
  // Pedra do céu: assobio curto e pancada seca.
  impact: (o: Out) => {
    hiss(o, { f: 1300, to: 420, dur: 0.42, vol: 0.5, q: 0.7 });
    tone(o, { f: 160, to: 45, dur: 0.38, vol: 0.45 });
    tone(o, { f: 620, to: 260, dur: 0.12, vol: 0.28 });
    crumbs(o, [1800, 1400, 1600, 1200], 0.2);
  },
  // Posto arrancado do chão: madeira estala e o vento leva.
  lift: (o: Out) => {
    crackle(o, 0.42, 5, 0.18);
    tone(o, { f: 260, to: 1040, dur: 0.6, vol: 0.2, type: 'sine', attack: 0.05, delay: 0.12 });
    hiss(o, { f: 600, to: 2400, dur: 0.7, vol: 0.2, attack: 0.25, delay: 0.1 });
  },
  // Lingueta da roda e o prêmio.
  tick: (o: Out) => {
    hiss(o, { f: 2300, dur: 0.022, vol: 0.34, q: 1.6 });
    tone(o, { f: 900, to: 620, dur: 0.03, vol: 0.2 });
  },
  prize: (o: Out) => {
    [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(o, { f, dur: 0.32, vol: 0.2, type: 'square', dull: 2600, delay: i * 0.07 }));
    [1046, 1318, 1568].forEach((f) => tone(o, { f, dur: 0.9, vol: 0.11, type: 'sine', delay: 0.46 }));
    for (let i = 0; i < 8; i++) hiss(o, { f: 1700 + (i % 3) * 260, dur: 0.035, vol: 0.15, q: 1.4, delay: 0.5 + i * 0.1 });
  },
  denied: (o: Out) => [0, 0.09].forEach((delay) => tone(o, { f: 440, to: 370, dur: 0.08, vol: 0.24, type: 'square', dull: 1700, delay })),
  alarm: (o: Out) => [0, 0.17].forEach((delay) => tone(o, { f: 660, to: 560, dur: 0.14, vol: 0.2, type: 'square', dull: 2000, delay })),
  heroDown: (o: Out) => {
    tone(o, { f: 420, to: 90, dur: 0.6, vol: 0.32, type: 'sawtooth', dull: 1100 });
    hiss(o, { type: 'lowpass', f: 600, dur: 0.3, vol: 0.3, delay: 0.35 });
  },
  // O estrondo cabe em `AUDIO.fallSec` segundos: depois vêm o silêncio e a comemoração.
  // Casa caindo: a madeira cede, três andares desabam um em cima do outro e a poeira baixa. Cabe em `AUDIO.fallSec` segundos:
  // depois vêm o silêncio e a comemoração.
  houseDown: (o: Out) => {
    crackle(o, 0.5, o.lite ? 4 : 7, 0.16);
    hiss(o, { type: 'lowpass', f: 1700, to: 140, dur: AUDIO.fallSec, vol: 0.62, q: 0.6 });
    hiss(o, { f: 1500, to: 600, dur: 0.5, vol: 0.34, q: 0.7 });
    [0.02, 0.17, 0.34, 0.54].forEach((delay, i) => {
      tone(o, { f: 190 - i * 18, to: 46, dur: 0.3, vol: 0.34 + (i === 3 ? 0.14 : 0), delay });
      tone(o, { f: 560 - i * 60, to: 240, dur: 0.12, vol: 0.24, delay });
      hiss(o, { f: 1900 - i * 250, dur: 0.08, vol: 0.32, q: 1.1, delay });
    });
  },
  // O bando que derrubou grita junto, bate palma e um clarim responde.
  // O bando que derrubou grita junto, bate palma e um clarim responde com o nome do jogo.
  cheer: (o: Out) => {
    crowd(o, 0, 1, 7);
    sing(o, horn, [[G4, 0.1, 0.14, 0.2], [A4, 0.28, 0.14, 0.2], [E5, 0.46, 0.6, 0.2], [C5, 0.46, 0.6, 0.14]]);
    boom(o, 0.46, 0.45);
  },
  // Vitória: o tema do início em duas subidas, o BOOM no dó mais alto e o povo inteiro.
  win: (o: Out) => {
    o = low(o, 0.72);
    const tune: Line = [[G4, 0, 0.24, 0.24], [A4, 0.3, 0.24, 0.24], [E5, 0.6, 0.46, 0.27], [D5, 1.1, 0.1, 0.22], [D5, 1.24, 0.24, 0.24], [E5, 1.54, 0.24, 0.24], [G5, 1.84, 0.46, 0.27], [A5, 2.34, 0.1, 0.24], [B5, 2.47, 0.1, 0.25]];
    sing(o, horn, tune);
    sing(o, wood, tune, 12);
    sing(o, horn, [[3, 0.6, 0.46, 0.12], [G4, 0.6, 0.46, 0.12], [-2, 1.84, 0.46, 0.12], [B4, 1.84, 0.46, 0.12]]);
    boom(o, 0.6, 0.4);
    boom(o, 1.84, 0.5);
    const end = 2.62;
    sing(o, horn, [[C6, end, 1.3, 0.22], [G5, end, 1.3, 0.16], [E5, end, 1.3, 0.16], [C5, end, 1.3, 0.16]]);
    sing(o, bell, [[C6, end, 1.2, 0.14], [E6, end + 0.12, 1.1, 0.1], [G6, end + 0.24, 1, 0.09]]);
    boom(o, end, 1);
    crowd(o, end + 0.1, 0.8, o.lite ? 4 : 9);
  },
  // Derrota: o mesmo tema em menor, devagar. Os dois últimos acordes abrem em maior: acabou esta, tem outra.
  lose: (o: Out) => {
    o = low(o, 0.7);
    const tune: Line = [[7, 0, 0.36, 0.2], [8, 0.42, 0.36, 0.2], [C5, 0.84, 0.72, 0.24], [B4, 1.62, 0.3, 0.2], [A4, 1.96, 0.7, 0.22], [G4, 2.9, 0.36, 0.2], [A4, 3.3, 0.3, 0.2], [C5, 3.66, 1, 0.24]];
    sing(o, flute, tune);
    sing(o, wood, tune);
    // Cama: lá menor, fá, dó.
    const pads: [number[], number, number][] = [[[0, 3, 7], 0, 1.4], [[-4, 0, 3], 1.5, 1.2], [[-2, 3, 7], 2.85, 1.7]];
    for (const [chord, delay, len] of pads) for (const n of chord) tone(o, { f: hz(n + 12), dur: len + 0.35, hold: len - 0.3, attack: 0.25, vol: 0.05, type: 'sawtooth', dull: 1100, delay });
    for (const delay of [0.84, 2.9]) tone(o, { f: 260, to: 70, dur: 0.4, vol: 0.26, delay });
    sing(o, bell, [[G5, 3.8, 0.8, 0.07], [E6, 3.95, 0.8, 0.06]]);
  },
  // "Terra... BOOM!": toca uma vez, no primeiro toque na tela de início.
  brand: (o: Out) => {
    o = low(o, 0.75);
    for (const by of [horn, wood]) sing(o, by, [[G4, 0, 0.15, 0.26], [A4, 0.22, 0.15, 0.28]]);
    sing(o, wood, [[G4, 0, 0.15, 0.12], [A4, 0.22, 0.15, 0.12]], 12);
    const end = 0.74;
    sing(o, horn, [[C5, end, 0.85, 0.2], [G5, end, 0.85, 0.16], [E5, end, 0.85, 0.16], [3, end, 0.85, 0.16]]);
    sing(o, bell, [[C6, end, 0.8, 0.12], [G6, end + 0.1, 0.8, 0.07]]);
    boom(o, end, 1.1);
  },
};

/** Uma subida de sirene: "perigo", clara no alto-falante do celular. */
/** Um casco no chão: estalo curto que ainda se ouve no alto-falante do celular. */
function hoof(o: Out, delay: number, vol: number): void {
  tone(o, { f: 620, to: 170, dur: 0.07, vol, type: 'triangle', delay });
  hiss(o, { f: 900, dur: 0.05, vol: vol * 0.6, q: 1, delay });
}
function siren(o: Out): void {
  tone(o, { f: 440, to: 988, dur: 0.42, vol: 0.26, type: 'square', dull: 2200, attack: 0.04 });
  tone(o, { f: 220, to: 494, dur: 0.42, vol: 0.14, attack: 0.04 });
}

/** Uma voz por animal. `giant` fica mais grave e longa. */
export function beastVoice(o: Out, id: SpeciesId, giant: boolean): void {
  const b = { ...o, pitch: o.pitch * (giant ? 0.62 : 1) };
  const k = giant ? 1.5 : 1;
  switch (id) {
    case 'lobo':
      tone(b, { f: 330, to: 620, dur: 0.22 * k, vol: 0.2, type: 'triangle', attack: 0.05 });
      tone(b, { f: 620, to: 430, dur: 0.4 * k, vol: 0.2, type: 'triangle', delay: 0.18 * k, attack: 0.03, shake: [6, 14] });
      break;
    case 'escorpiao':
      for (let i = 0; i < 5; i++) hiss(b, { f: 3200 - i * 180, dur: 0.03, vol: 0.28, q: 6, delay: i * 0.055 });
      hiss(b, { type: 'highpass', f: 4000, dur: 0.25 * k, vol: 0.1, delay: 0.26, attack: 0.04 });
      break;
    case 'urso':
      tone(b, { f: 105, to: 78, dur: 0.55 * k, vol: 0.4, type: 'sawtooth', dull: 620, attack: 0.06, shake: [23, 16] });
      hiss(b, { f: 420, to: 250, dur: 0.5 * k, vol: 0.28, q: 1.4, attack: 0.08 });
      break;
    case 'aranha':
      for (let i = 0; i < 8; i++) tone(b, { f: 900 + (i % 3) * 260, to: 700, dur: 0.035, vol: 0.13, type: 'square', dull: 3000, delay: i * 0.038 });
      break;
    case 'dragao':
      tone(b, { f: 190, to: 70, dur: 0.75 * k, vol: 0.34, type: 'sawtooth', dull: 900, attack: 0.05, shake: [31, 24] });
      hiss(b, { f: 900, to: 240, dur: 0.85 * k, vol: 0.4, q: 0.8, attack: 0.08 });
      break;
    case 'tricera':
      // Bufa duas vezes, grave e curto.
      tone(b, { f: 240, to: 165, dur: 0.24 * k, vol: 0.34, type: 'sawtooth', dull: 1100, attack: 0.03, shake: [27, 18] });
      hiss(b, { f: 760, to: 520, dur: 0.2 * k, vol: 0.3, q: 1.1, delay: 0.26 * k, attack: 0.02 });
      tone(b, { f: 200, to: 140, dur: 0.3 * k, vol: 0.32, type: 'sawtooth', dull: 1000, delay: 0.26 * k, attack: 0.03, shake: [24, 16] });
      break;
    case 'rex':
      // Rugido que sobe rasgado e desaba.
      tone(b, { f: 260, to: 560, dur: 0.28 * k, vol: 0.3, type: 'sawtooth', dull: 1700, attack: 0.03, shake: [38, 40] });
      tone(b, { f: 560, to: 120, dur: 0.75 * k, vol: 0.4, type: 'sawtooth', dull: 1500, delay: 0.24 * k, attack: 0.03, shake: [33, 46] });
      hiss(b, { f: 1500, to: 380, dur: 0.95 * k, vol: 0.42, q: 0.8, delay: 0.1, attack: 0.05 });
      break;
    case 'mamute':
      // Trombeta: sobe, treme e cai.
      tone(b, { f: 300, to: 720, dur: 0.26 * k, vol: 0.28, type: 'sawtooth', dull: 2000, attack: 0.03, shake: [22, 22] });
      tone(b, { f: 720, to: 380, dur: 0.55 * k, vol: 0.32, type: 'sawtooth', dull: 1800, delay: 0.22 * k, attack: 0.02, shake: [28, 34] });
      hiss(b, { f: 1100, to: 600, dur: 0.6 * k, vol: 0.2, q: 1.2, delay: 0.1, attack: 0.05 });
      break;
    case 'gorila':
      // Bate no peito e ronca.
      for (let i = 0; i < 6; i++) tone(b, { f: 330, to: 150, dur: 0.09, vol: 0.4, type: 'triangle', delay: i * 0.085 });
      tone(b, { f: 210, to: 330, dur: 0.4 * k, vol: 0.3, type: 'sawtooth', dull: 1200, delay: 0.5, attack: 0.04, shake: [26, 24] });
      break;
    case 'naja':
      hiss(b, { type: 'highpass', f: 2600, dur: 0.6 * k, vol: 0.3, attack: 0.12 });
      hiss(b, { f: 2200, to: 3400, dur: 0.5 * k, vol: 0.34, q: 2.4, delay: 0.1, attack: 0.1 });
      break;
    // Chefes: pedra arrastando, gelo estalando e o dragão com dois fôlegos.
    case 'colosso':
      for (let i = 0; i < 4; i++) hiss(b, { f: 900 - i * 90, to: 420, dur: 0.24, vol: 0.5, q: 1.2, delay: i * 0.17, attack: 0.02 });
      tone(b, { f: 250, to: 95, dur: 1.1, vol: 0.42, type: 'sawtooth', dull: 1300, delay: 0.12, attack: 0.05, shake: [19, 26] });
      break;
    case 'kraken':
      // Um chamado fundo que sobe do mar, e a água correndo por cima.
      tone(b, { f: 170, to: 420, dur: 0.8, vol: 0.36, type: 'sawtooth', dull: 1200, attack: 0.12, shake: [12, 26] });
      tone(b, { f: 420, to: 140, dur: 1.1, vol: 0.42, type: 'sawtooth', dull: 1500, delay: 0.7, attack: 0.05, shake: [17, 38] });
      hiss(b, { f: 700, to: 1900, dur: 1.5, vol: 0.4, q: 0.7, attack: 0.3 });
      for (let i = 0; i < 5; i++) tone(b, { f: 480 + i * 90, to: 900 + i * 120, dur: 0.07, vol: 0.16, type: 'sine', delay: 0.9 + i * 0.13 });
      break;
    case 'verme':
      // Areia escorrendo, estalos de couraça e um guincho grosso.
      hiss(b, { f: 1500, to: 700, dur: 1.2, vol: 0.44, q: 0.8, attack: 0.1 });
      for (let i = 0; i < 6; i++) hiss(b, { f: 2100 - i * 150, dur: 0.04, vol: 0.4, q: 4, delay: 0.1 + i * 0.09 });
      tone(b, { f: 520, to: 180, dur: 0.95, vol: 0.4, type: 'sawtooth', dull: 1700, delay: 0.4, attack: 0.04, shake: [44, 60] });
      break;
    case 'geleira':
      for (let i = 0; i < 6; i++) tone(b, { f: 2600 - i * 260, to: 1700 - i * 160, dur: 0.12, vol: 0.2, type: 'triangle', delay: i * 0.06 });
      tone(b, { f: 330, to: 130, dur: 1.05, vol: 0.4, type: 'sawtooth', dull: 1500, delay: 0.2, attack: 0.05, shake: [25, 30] });
      hiss(b, { f: 2400, to: 900, dur: 0.9, vol: 0.26, q: 0.9, delay: 0.2, attack: 0.08 });
      break;
    case 'brasa':
      tone(b, { f: 300, to: 90, dur: 0.7, vol: 0.4, type: 'sawtooth', dull: 1400, attack: 0.04, shake: [31, 34] });
      tone(b, { f: 420, to: 110, dur: 0.95, vol: 0.42, type: 'sawtooth', dull: 1600, delay: 0.6, attack: 0.05, shake: [34, 46] });
      hiss(b, { f: 1500, to: 300, dur: 1.5, vol: 0.42, q: 0.8, delay: 0.1, attack: 0.08 });
      break;
  }
}

/** Uma voz por herói, sem palavras: altura, vogais e ritmo próprios. */
export function heroVoice(o: Out, id: HeroId): void {
  switch (id) {
    case 'novato':
      return voice(o, 'e', 260, 350, 0.18, 0.34);
    case 'lenhadora':
      voice(o, 'a', 300, 250, 0.14, 0.32);
      return voice(o, 'o', 250, 380, 0.2, 0.32, 0.15);
    case 'gladiador':
      return voice(o, 'a', 150, 105, 0.34, 0.42);
    case 'arqueira':
      voice(o, 'e', 390, 440, 0.09, 0.28);
      return voice(o, 'a', 470, 390, 0.13, 0.28, 0.1);
    case 'maga':
      return voice(o, 'u', 330, 520, 0.42, 0.32);
    case 'domador':
      voice(o, 'o', 200, 290, 0.12, 0.34);
      return voice(o, 'e', 290, 210, 0.16, 0.34, 0.13);
    case 'demolidor':
      voice(o, 'o', 118, 96, 0.16, 0.42);
      return voice(o, 'o', 128, 88, 0.3, 0.44, 0.17);
    case 'ventania':
      return voice(o, 'a', 360, 560, 0.26, 0.28);
    case 'padeiro':
      voice(o, 'o', 210, 260, 0.12, 0.34);
      return voice(o, 'a', 240, 190, 0.2, 0.34, 0.13);
    case 'pescadora':
      voice(o, 'e', 330, 280, 0.12, 0.3);
      return voice(o, 'a', 300, 420, 0.2, 0.3, 0.13);
    case 'carteiro':
      voice(o, 'e', 270, 340, 0.08, 0.3);
      return voice(o, 'e', 300, 400, 0.11, 0.3, 0.1);
    case 'ferreira':
      return voice(o, 'a', 230, 170, 0.3, 0.36);
    case 'pirata':
      return voice(o, 'a', 170, 240, 0.4, 0.4);
    case 'alquimista':
      voice(o, 'e', 340, 470, 0.09, 0.3);
      voice(o, 'e', 380, 510, 0.09, 0.3, 0.1);
      return voice(o, 'a', 520, 330, 0.16, 0.3, 0.2);
    case 'cavaleira':
      return voice(o, 'a', 290, 400, 0.34, 0.34);
    case 'cogumelo':
      voice(o, 'u', 420, 300, 0.14, 0.3);
      return voice(o, 'o', 310, 460, 0.2, 0.3, 0.15);
    case 'robo':
      voice(o, 'u', 220, 220, 0.09, 0.3);
      voice(o, 'e', 330, 330, 0.09, 0.3, 0.11);
      return voice(o, 'u', 260, 260, 0.14, 0.3, 0.22);
  }
}
