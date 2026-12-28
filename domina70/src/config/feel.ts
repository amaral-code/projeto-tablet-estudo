import type { SpeciesId } from './species';

/**
 * O peso da luta e da conquista, só no desenho: nenhuma regra, dano ou alcance depende destes números.
 * Tempos em segundos, distâncias em casas do mapa. Nada aqui mexe a câmera para os lados nem pisca a tela.
 */
export const FEEL = {
  /** Cara de quem apanhou: quanto dura e o descanso até poder fazer outra. */
  pain: { sec: 0.3, restSec: 0.35, bossRestSec: 1.7 },
  /**
   * Corpo que amassa e recua. `back` é o recuo por tipo de quem apanha; quem é grande quase não sai do lugar.
   * Golpe entre bots e entre tropas pesa só `others` disso: a atenção fica no que é da pessoa.
   */
  blow: {
    sec: 0.24,
    squash: 0.17,
    back: { hero: 0.12, soldier: 0.15, beast: 0.17, giant: 0.09, boss: 0.04 },
    others: 0.4,
    /** Golpe que tira esta parte da vida, ou mais, é forte: tudo cresce. */
    heavyPart: 0.28,
    heavy: 1.5,
    /** O dano que a pessoa leva é somado e aparece no máximo a cada tanto. */
    sumSec: 0.36,
  },
  /** Estrela no lugar do golpe da pessoa. */
  star: { sec: 0.18, size: 0.9 },
  /** Arco da arma: a transparência no golpe da pessoa e no dos outros heróis, e o tamanho de cada arma. */
  arc: { mine: 0.92, others: 0.42, work: 0.5, axe: 0.74, sword: 1, relic: 1.12 },
  /**
   * Terra nova da pessoa: a festa em cima do posto, a porcentagem voando até o placar e a onda de cor no chão.
   * Uma por vez; o que chegar no meio soma na próxima. `lift` é a altura em cima do posto.
   */
  gain: { popSec: 0.24, holdSec: 0.62, flySec: 0.5, lift: 3.5, wave: 5.2, waveGapSec: 0.14 },
  /**
   * Casa que cai: prende o ar, racha em `cols` x `rows` pedaços e rola para fora. O tempo todo é o do som (`AUDIO.fallSec`).
   * `offerSec`: quanto as cartas de relíquia esperam para não tapar a queda.
   */
  fall: { prepSec: 0.22, cols: 3, rows: 3, out: 1.7, up: 2.6, gravity: 15, wave: 7, offerSec: 2.4 },
  /** Nome do desastre ou do chefe: até quantas vezes maior aparece, em que altura da tela (em pé e deitada), e quanto o aviso dura. */
  herald: { size: 2, at: [0.36, 0.27], sec: 5.2 },
  /** Bando aberto só no desenho, em casas: largura de cada um, do herói, quanto é achatado, força, volta para o lugar e teto. */
  crowd: { wide: 1.15, hero: 1.3, flat: 0.9, push: 7, home: 4, most: 0.8 },
  /** Terreno perto do herói: quem da tropa fica por cima clareia até `alpha`, a até `near` células, e o centro empurra para os lados.
   * Enquanto alguém passa por cima, e por mais `holdSec`, o ícone, o preço e a borda ficam na frente da tropa. */
  clear: { alpha: 0.32, near: 6, wide: 1.05, up: 0.35, down: 1.75, holdSec: 0.6 },
  /** Quanto tempo o "-3" fica no contador da tropa. */
  lossSec: 1.6,
  /** A câmera respira: sobe um pouco e volta, sem ir para lado nenhum. */
  breath: { sec: 1.3, zoom: 0.09 },
  /** O herói caído voa mais alto, quica e fica no chão. A câmera espera por ele antes de ir para casa. */
  hero: { sec: 0.85, far: 1.7, high: 1.15, turn: 92, lingerSec: 1 },
  /** Quem cai é jogado para trás, vira poeira e some. No máximo `most` de uma vez. */
  knock: { sec: 0.42, far: 1.15, high: 0.6, turn: 105, most: 14 },
} as const;

/** Do que cada criatura é feita: o que voa quando a pessoa acerta o golpe. */
export const BLOW_BITS: Record<SpeciesId | 'soldier' | 'hero', { piece: 'chipStone' | 'puff' | 'spark' | 'ember' | 'flake'; tint: number }> = {
  hero: { piece: 'spark', tint: 0xffe27a },
  soldier: { piece: 'chipStone', tint: 0xdfe6f5 },
  lobo: { piece: 'puff', tint: 0xc9a27a },
  escorpiao: { piece: 'chipStone', tint: 0xffb070 },
  urso: { piece: 'puff', tint: 0xffffff },
  aranha: { piece: 'chipStone', tint: 0x8a6fb0 },
  dragao: { piece: 'ember', tint: 0xffffff },
  tricera: { piece: 'chipStone', tint: 0xbfe8a8 },
  rex: { piece: 'chipStone', tint: 0xffb78f },
  mamute: { piece: 'puff', tint: 0xb98a63 },
  gorila: { piece: 'puff', tint: 0x7d86a8 },
  naja: { piece: 'chipStone', tint: 0xffd27a },
  colosso: { piece: 'chipStone', tint: 0xb9b6c9 },
  geleira: { piece: 'flake', tint: 0xffffff },
  brasa: { piece: 'ember', tint: 0xffffff },
  kraken: { piece: 'flake', tint: 0xbdf1f7 },
  verme: { piece: 'chipStone', tint: 0xebc27a },
};
