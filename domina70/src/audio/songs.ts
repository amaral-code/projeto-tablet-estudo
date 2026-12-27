/**
 * As músicas do jogo, em notas. Tudo foi escrito para o Terraboom.
 *
 * Um compasso tem 16 passos. `chords`: um acorde por compasso, ou dois separados por barra. `tune`: nota, oitava, ponto e
 * quantos passos dura; `r` é pausa. O refrão nasce do nome do jogo, no ritmo de baião (3 + 3 + 2): TER, ra, BOOM.
 */
interface Page {
  chords: string;
  tune: string;
}

/** Tela de início: o tema em dó maior, claro e dançante. */
const HOME: readonly Page[] = [
  {
    chords: 'C Dm/Am C Dm/G F/C C/G F/G C',
    tune: `g4.3 a4.3 e5.6 d5.2 c5.2  d5.3 e5.3 a4.6 r.4  g4.3 a4.3 e5.6 d5.2 c5.2  d5.3 c5.3 g5.6 r.4
           a5.3 g5.3 e5.4 c5.2 d5.4  e5.3 d5.3 g4.6 r.4  a4.3 c5.3 f5.4 e5.2 d5.4  c5.3 c5.3 c5.10`,
  },
  {
    chords: 'Am/Em F/C Dm/G C Am/Em F/C Dm G',
    tune: `e5.6 d5.2 b4.6 r.2  c5.6 a4.2 g4.6 r.2  f4.3 a4.3 d5.2 d5.2 c5.2 b4.4  c5.8 r.8
           e5.6 d5.2 g5.6 r.2  f5.6 a5.2 g5.6 e5.2  d5.3 f5.3 a5.2 a5.3 g5.3 f5.2  g5.12 r.4`,
  },
];

/** Estrofes da partida, em lá menor e dó maior: as mesmas sete notas, e a escala em que os efeitos também soam. */
const VERSES: readonly Page[] = [
  {
    // Estrada.
    chords: 'Am G F G Am C G Em',
    tune: `a4.4 c5.4 a4.4 g4.2 e4.2  g4.6 e4.2 d4.4 e4.4  c4.4 e4.4 a4.4 g4.4  e4.4 d4.4 b4.8
           a4.4 c5.2 d5.2 e5.4 c5.4  c5.4 a4.4 g4.4 e4.2 g4.2  b4.4 g4.4 e4.4 d4.4  e4.6 g4.2 e4.8`,
  },
  {
    // Manhã de sol.
    chords: 'C G Am F C G F G',
    tune: `g5.3 e5.3 c5.2 d5.3 e5.5  d5.3 b4.3 g4.2 a4.3 b4.5  c5.3 a4.3 e4.2 g4.3 a4.5  a4.3 c5.3 f5.2 e5.3 c5.5
           g5.3 e5.3 c5.2 d5.3 e5.5  g5.3 d5.3 b4.2 c5.3 d5.5  a5.3 f5.3 c5.2 d5.3 f5.5  g5.6 d5.6 r.4`,
  },
  {
    // Vigia: uma voz chama embaixo e outra responde em cima.
    chords: 'Am Em F C Dm Am G Em',
    tune: `a4.2 b4.2 c5.4 r.8  r.8 g5.2 e5.2 b4.4  a4.2 c5.2 f5.4 r.8  r.8 g5.2 e5.2 c5.4
           d5.2 e5.2 f5.4 r.4 d5.4  c5.4 a4.4 e5.8  d5.2 b4.2 g4.4 d5.2 b4.2 g4.4  e4.4 g4.4 b4.8`,
  },
  {
    // Marcha.
    chords: 'Am G Am C F G Am Em',
    tune: `a4.3 a4.3 e5.2 d5.3 c5.5  b4.3 b4.3 d5.2 c5.3 b4.5  a4.3 a4.3 e5.2 g5.3 e5.5  d5.3 c5.3 e5.2 g5.8
           f5.3 f5.3 a5.2 g5.3 f5.5  e5.3 d5.3 b4.2 d5.8  c5.3 b4.3 a4.2 e5.8  b4.3 a4.3 g4.2 e4.8`,
  },
];

/** O refrão da partida: o tema da tela de início que começa em menor e se abre no meio. */
const CHORUS: Page = {
  chords: 'Am F C G Am F G Am',
  tune: `e4.3 f4.3 c5.6 b4.2 a4.2  a4.3 c5.3 f4.6 r.4  g4.3 a4.3 e5.6 d5.2 c5.2  d5.3 c5.3 g5.6 r.4
         c5.3 d5.3 a5.6 g5.2 e5.2  f5.3 e5.3 c5.6 a4.4  b4.3 c5.3 d5.4 b4.2 g4.4  a4.3 a4.3 a4.10`,
};

/** Pontes: notas compridas, e uma quase vazia para o ouvido descansar. */
const BRIDGES: readonly Page[] = [
  {
    chords: 'Dm G C F Dm Am G Em',
    tune: `d5.6 f5.6 e5.4  d5.8 b4.8  c5.6 e5.6 d5.4  c5.8 a4.8
           a4.6 d5.6 f5.4  e5.10 c5.6  b4.6 d5.6 b4.4  e5.12 r.4`,
  },
  {
    chords: 'Am Am F F Dm Dm Em Em',
    tune: `r.8 e5.8  r.16  r.8 c5.8  r.16  r.8 f5.4 d5.4  r.16  r.8 b4.8  r.16`,
  },
];

/** Chefe: metal grave que sobe meio tom, como quem levanta do chão. */
const BOSS: Page = {
  chords: 'Am Am Bb Am Am F Bb E',
  tune: `a3.6 e4.6 d4.2 c4.2  a3.12 r.4  a#3.6 f4.6 e4.2 d4.2  a3.12 r.4
         a4.6 g4.6 e4.4  f4.6 e4.6 c4.4  d4.4 c4.4 a#3.4 d4.4  e4.12 r.4`,
};

/** Acordes em semitons a partir do lá de 220 Hz: fundamental, terça e quinta. */
const CHORDS: Record<string, readonly [number, number, number]> = {
  Am: [0, 3, 7],
  Bb: [1, 5, 8],
  C: [3, 7, 10],
  Dm: [-7, -4, 0],
  Em: [-5, -2, 2],
  E: [-5, -1, 2],
  F: [-4, 0, 3],
  G: [-2, 2, 5],
};
const STEPS_OF: Record<string, number> = { c: -9, d: -7, e: -5, f: -4, g: -2, a: 0, b: 2 };

export interface Section {
  /** Um acorde por meio compasso. */
  chords: (readonly [number, number, number])[];
  /** Em cada passo, a nota que começa ali, ou `NONE`, e quantos passos ela dura. */
  tune: Int8Array;
  long: Uint8Array;
}
export const NONE = -99;
export const BARS = 8;
export const STEPS = BARS * 16;

function read(p: Page): Section {
  const chords = p.chords.split(' ').flatMap((bar) => {
    const [a, b = a] = bar.split('/');
    return [CHORDS[a], CHORDS[b]];
  });
  const tune = new Int8Array(STEPS).fill(NONE);
  const long = new Uint8Array(STEPS);
  let at = 0;
  for (const word of p.tune.trim().split(/\s+/)) {
    const [name, dur] = word.split('.');
    if (name !== 'r') {
      tune[at] = STEPS_OF[name[0]] + (name[1] === '#' ? 1 : 0) + (Number(name.at(-1)) - 3) * 12;
      long[at] = Number(dur);
    }
    at += Number(dur);
  }
  if (at !== STEPS || chords.length !== BARS * 2) throw new Error(`Música fora do compasso: ${at} passos, ${chords.length} acordes`);
  return { chords, tune, long };
}

export const SONGS = {
  home: HOME.map(read),
  verses: VERSES.map(read),
  chorus: read(CHORUS),
  bridges: BRIDGES.map(read),
  boss: read(BOSS),
};
