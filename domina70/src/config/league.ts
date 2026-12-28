/** Liga da partida ranqueada. Os pontos ficam no aparelho: ranking do mundo só com o servidor de contas ligado. */
export const LEAGUE = {
  /** Do primeiro ao quarto lugar. */
  places: [30, 10, -10, -20],
  /** Quem sai no meio perde isto. É descontado na entrada e devolvido no fim. */
  leave: 20,
  /** Mesa sem outra pessoa vale a metade: vencer só o computador não leva ninguém ao topo. */
  alone: 0.5,
  steps: [
    { id: 'leagueBronze', at: 0, color: '#d08a4e' },
    { id: 'leagueSilver', at: 120, color: '#c3cede' },
    { id: 'leagueGold', at: 300, color: '#ffc21a' },
    { id: 'leagueDiamond', at: 600, color: '#63d6f5' },
    { id: 'leagueLegend', at: 1000, color: '#c77bff' },
  ],
} as const;
