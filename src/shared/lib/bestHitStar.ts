import type { Modality } from "../types";
import { formatHitsCount } from "./resultLabels";

/** UI-COS-001: purely descriptive marker for the wallet's best game. Not a ranking, not a prediction. */
export type StarMetal = "bronze" | "silver" | "gold";

export interface BestHitStarLevel {
  metal: StarMetal;
  /** Small rays around the star (Lotofácil 12 and 14 only). Shape, so the level never depends on color alone. */
  rays: boolean;
}

const LOTOFACIL_LEVELS: Record<number, BestHitStarLevel> = {
  11: { metal: "bronze", rays: false },
  12: { metal: "bronze", rays: true },
  13: { metal: "silver", rays: false },
  14: { metal: "silver", rays: true },
  15: { metal: "gold", rays: false },
};

const MEGASENA_LEVELS: Record<number, BestHitStarLevel> = {
  4: { metal: "bronze", rays: false },
  5: { metal: "silver", rays: false },
  6: { metal: "gold", rays: false },
};

/** Star level for the wallet's best hit count, or null below prize level (Lotofácil < 11, Mega-Sena < 4). */
export function getBestHitStarLevel(modality: Modality, bestHits: number): BestHitStarLevel | null {
  const table = modality === "megasena" ? MEGASENA_LEVELS : LOTOFACIL_LEVELS;
  return table[bestHits] ?? null;
}

export function bestHitStarLabel(bestHits: number): string {
  return `Melhor jogo: ${formatHitsCount(bestHits)}`;
}

export function bestHitStarDescription(bestHits: number): string {
  return `Melhor jogo da carteira: ${formatHitsCount(bestHits)}`;
}
