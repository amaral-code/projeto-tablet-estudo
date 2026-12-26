/** Vantagem pequena de cada civilização. A fase 1 usa só o Egito; a fase 2 acrescenta as outras. */
export interface Civ {
  id: CivId;
  claimRadiusBonus: number;
  tameCostFactor: number;
  homeSpeedFactor: number;
  stonePerHit: number;
}
export type CivId = 'egito';

export const CIVS: Record<CivId, Civ> = {
  egito: { id: 'egito', claimRadiusBonus: 0.35, tameCostFactor: 1, homeSpeedFactor: 1, stonePerHit: 1 },
};
