/** Da mais leve para a mais bonita. A ordem importa: o ajuste automático anda por ela. */
export const QUALITY_IDS = ['low', 'mid', 'high'] as const;
export type QualityId = (typeof QUALITY_IDS)[number];

export interface Quality {
  /** Quadros por segundo. */
  fps: number;
  /** Fração da nitidez cheia da tela. */
  sharp: number;
  /** Fração das partículas. */
  bits: number;
  /** Sombras e efeitos do chão: 0 nenhum, 1 simples, 2 completos. */
  shadows: 0 | 1 | 2;
  ground: 0 | 1 | 2;
}

/** Só o desenho muda. Nenhuma regra, alcance ou aviso de perigo depende disto. */
export const QUALITY: Record<QualityId, Quality> = {
  low: { fps: 30, sharp: 0.6, bits: 0.3, shadows: 0, ground: 0 },
  mid: { fps: 60, sharp: 0.8, bits: 0.7, shadows: 1, ground: 1 },
  high: { fps: 60, sharp: 1, bits: 1, shadows: 2, ground: 2 },
};

export const DRAWING = {
  /** Acima desta nitidez o celular trabalha mais e o olho não percebe. */
  maxDpr: 2,
  /** Quadros por segundo no menu, na pausa e no resultado: ali nada pede pressa. */
  menuFps: 30,
  /** Parado há alguns segundos na pausa, na carta ou no resultado: nada muda atrás da tela, então quase não desenha. É bateria. */
  restFps: 2,
  restAfterMs: 4000,
  /** Quanto tempo de partida um quadro só pode recuperar, em segundos. Até 5 quadros por segundo o relógio não atrasa; travada maior que isto não vira salto. */
  catchUpSec: 0.2,
  /** Folga ao contar o tempo entre quadros, para casar com telas de 60, 90 e 120 Hz sem pular quadro. */
  slackMs: 6,
  /** Médias que fazem o automático descer: abaixo de 42 quadros sai da alta, abaixo de 33 sai da média. */
  slowMs: { high: 24, mid: 30 },
  /** Aparelho com até isto de memória (GB) já começa na baixa; com até isto de núcleos, na média. */
  weak: { memory: 2, cores: 4 },
} as const;
