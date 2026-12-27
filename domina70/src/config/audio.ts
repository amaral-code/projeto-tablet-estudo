/** Volumes e limites do som. Tudo é gerado na hora por código: não há arquivo de áudio. */
export const AUDIO = {
  master: 0.85,
  music: 0.34,
  effects: 0.8,
  ambience: 0.16,
  /** Teto da saída: nada passa disto, por mais coisa junta que aconteça. */
  roof: 0.92,
  /** Compressor: a partir de que volume (dB), com que força e com que suavidade. */
  press: { from: -14, ratio: 5, knee: 30 },
  /** Sala: segundos de eco e quanto entra nela dos efeitos e da música. */
  room: { sec: 0.9, effects: 0.1, music: 0.3 },
  /** Golpe da mão da pessoa, e o volume do resto do mapa no instante em que ele cai. */
  mine: 1.7,
  behind: 0.45,
  /** Quanto a música abaixa: um instante num golpe, e some antes do momento grande. */
  duck: { hit: 0.4, breath: 0.02 },
  /** Segundos de respiro antes de o chefe levantar e de o desastre chegar. */
  breathSec: { boss: 1.2, storm: 0.6 },
  /** Sons ao mesmo tempo. Passou disto, o novo só toca se for importante. O segundo é do aparelho fraco. */
  voices: [18, 10],
  /** Variação sorteada de tom, para o mesmo golpe não cansar. Som com nota não varia: sairia da escala da música. */
  drift: 0.07,
  /** Distância em células em que um som some. */
  hearing: 15,
  /** Batidas por minuto de cada momento. */
  tempo: { home: 108, match: 96, boss: 104, fast: 112 },
  /** Com quanta folga cada nota é marcada: um engasgo menor que isto não se ouve. */
  aheadSec: 0.3,
  aheadMaxSec: 1,
  /** Segundos para cada camada entrar e sair. */
  layerIn: 0.5,
  layerOut: 2.4,
  /** Quanto tempo os tambores seguem depois do último golpe, e quanta luta seguida chama os metais. */
  fightSec: 5,
  furySec: 9,
  /** Quanto dura o susto de apanharem na sua casa ou nos seus terrenos. */
  warSec: 9,
  /** Parte do mapa que é sua em cada degrau do arranjo. */
  grow: [0.05, 0.14, 0.3],
  /** Até que distância o chefe toma conta da música. */
  bossNear: 17,
  /**
   * Golpes em construção: o seu sempre soa; os da tropa saem espaçados, mais baixos e em tons diferentes,
   * senão vinte soldados viram um chiado só.
   */
  strikes: { bandEverySec: 0.13, bandVol: 0.42, pitches: [1, 0.88, 1.12, 0.94, 1.06, 0.82, 1.18] },
  /** Casa caindo perto ou por sua causa: segundos de estrondo, de silêncio, e só então a comemoração. */
  fallSec: 0.95,
  hushSec: 0.5,
  /** Marca, vitória e derrota: quanto a música espera até voltar, e o silêncio antes da frase do fim. */
  brandSec: 2.2,
  endSec: 5.4,
  endBreath: 0.35,
  /** Coletar em sequência sobe de tom; parar este tempo volta ao começo. */
  comboSec: 1.3,
};
