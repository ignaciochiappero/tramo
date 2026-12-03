import React from "react";
import { TRAMO } from "../theme";

/**
 * Tramo's mark, from the app (lib/brand-icon.ts): Lucide's hourglass inside a
 * rounded hexagon. `assemble` 0 to 1: the hexagon pops in, then the hourglass
 * draws itself, sand last.
 */
const HEXAGON =
  "M35.30 2.14A16 16 0 0 1 51.30 2.14L78.60 17.91A16 16 0 0 1 86.60 31.76L86.60 63.29A16 16 0 0 1 78.60 77.14L51.30 92.91A16 16 0 0 1 35.30 92.91L8.00 77.14A16 16 0 0 1 -0.00 63.29L0.00 31.76A16 16 0 0 1 8.00 17.91Z";
const HOURGLASS = [
  "M5 22h14",
  "M5 2h14",
  "M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22",
  "M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2",
];
const VIEW = { width: 86.6, height: 95.05 };
const GLASS_BOX = 0.55;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (t: number) => 1 - (1 - t) ** 3;

export const TramoMark: React.FC<{
  /** Height in pixels. */
  readonly size: number;
  readonly fill?: string;
  readonly ink?: string;
  readonly assemble?: number;
  readonly style?: React.CSSProperties;
}> = ({ size, fill = TRAMO.lime, ink = TRAMO.onLime, assemble = 1, style }) => {
  const hex = easeOut(clamp01(assemble / 0.45));
  const draw = easeOut(clamp01((assemble - 0.35) / 0.65));
  const box = VIEW.height * GLASS_BOX;
  const scale = box / 24;
  return (
    <svg
      width={(size * VIEW.width) / VIEW.height}
      height={size}
      viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      style={{ display: "block", overflow: "visible", ...style }}
    >
      <path d={HEXAGON} fill={fill} style={{ transformOrigin: "50% 50%", scale: `${hex}` }} />
      <g
        transform={`translate(${(VIEW.width - box) / 2} ${(VIEW.height - box) / 2}) scale(${scale})`}
        fill="none"
        stroke={ink}
        strokeWidth={2.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {HOURGLASS.map((d, i) => (
          <path key={d} d={d} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - clamp01(draw * 1.6 - i * 0.2)} />
        ))}
      </g>
    </svg>
  );
};
