/** Volumes e limites do som. Tudo é gerado na hora por código: não há arquivo de áudio. */
export const AUDIO = {
  master: 0.85,
  music: 0.34,
  effects: 0.8,
  ambience: 0.16,
  /** Sons ao mesmo tempo. Passou disto, o novo só toca se for importante. */
  voices: 18,
  /** Variação sorteada de tom, para o mesmo golpe não cansar. */
  drift: 0.07,
  /** Distância em células em que um som some. */
  hearing: 15,
  /** Música: batidas por minuto e segundos para cada camada entrar ou sair. */
  tempo: 96,
  fadeSec: 1.6,
  /** Quanto tempo os tambores seguem depois do último golpe. */
  fightSec: 5,
  /**
   * Golpes em construção: o seu sempre soa; os da tropa saem espaçados, mais baixos e em tons diferentes,
   * senão vinte soldados viram um chiado só.
   */
  strikes: { bandEverySec: 0.13, bandVol: 0.42, pitches: [1, 0.88, 1.12, 0.94, 1.06, 0.82, 1.18] },
  /** Casa caindo perto ou por sua causa: segundos de estrondo, de silêncio, e só então a comemoração. */
  fallSec: 0.95,
  hushSec: 0.5,
  /** Coletar em sequência sobe de tom; parar este tempo volta ao começo. */
  comboSec: 1.3,
};
