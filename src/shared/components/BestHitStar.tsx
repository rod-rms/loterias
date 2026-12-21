import type { Modality } from "../types";
import { bestHitStarDescription, bestHitStarLabel, getBestHitStarLevel, type StarMetal } from "../lib/bestHitStar";
import { InfoHelp } from "./InfoHelp";

// Fill colors read on both the dark and the light surface; the darker outline carries the shape on light surfaces
// and the fill carries it on dark ones. Level is also given by shape (rays) and by text, never by color alone.
const FILL: Record<StarMetal, string> = { bronze: "#CD7F32", silver: "#C9D1E0", gold: "#F2C230" };
const OUTLINE = "#4A5068";
const STAR_PATH = "M12 4.2l2.35 4.76 5.25.76-3.8 3.7.9 5.23L12 16.18 7.3 18.65l.9-5.23-3.8-3.7 5.25-.76z";

function Rays({ color }: { color: string }) {
  // Static (no animation): safe for prefers-reduced-motion.
  const rays: Array<[number, number, number, number]> = [
    [12, 0.6, 12, 2.4],
    [3.2, 4, 4.5, 5.3],
    [20.8, 4, 19.5, 5.3],
    [0.8, 11, 2.6, 11],
    [23.2, 11, 21.4, 11],
  ];
  return (
    <g strokeLinecap="round" data-testid="best-hit-star-rays">
      {/* dark under-stroke keeps the rays visible on light surfaces; the metal color keeps them visible on dark ones */}
      {rays.map(([x1, y1, x2, y2]) => (
        <line key={`o-${x1}-${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={OUTLINE} strokeWidth="3.2" />
      ))}
      {rays.map(([x1, y1, x2, y2]) => (
        <line key={`i-${x1}-${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="1.6" />
      ))}
    </g>
  );
}

export interface BestHitStarProps {
  modality: Modality;
  /** Highest hit count among the wallet's games in the contest the "Conferido" text refers to. */
  bestHits: number;
}

/** Small star beside "Conferido ...". Renders nothing below prize level. */
export function BestHitStar({ modality, bestHits }: BestHitStarProps) {
  const level = getBestHitStarLevel(modality, bestHits);
  if (!level) return null;
  const label = bestHitStarLabel(bestHits);
  return (
    <InfoHelp
      title={label}
      body={bestHitStarDescription(bestHits)}
      className="align-middle"
      triggerContent={
        <>
          <svg
            viewBox="0 0 24 24"
            className="h-7 w-7"
            aria-hidden="true"
            focusable="false"
            data-testid="best-hit-star"
            data-metal={level.metal}
            data-rays={level.rays ? "true" : "false"}
          >
            {level.rays && <Rays color={FILL[level.metal]} />}
            <path d={STAR_PATH} fill={FILL[level.metal]} stroke={OUTLINE} strokeWidth="1.1" strokeLinejoin="round" />
          </svg>
          <span className="sr-only">{label}</span>
        </>
      }
    />
  );
}
