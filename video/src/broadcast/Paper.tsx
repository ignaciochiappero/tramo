import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { useNoiseTile } from "../lib/noiseTile";
import { rnd } from "../lib/rand";
import { BROADCAST } from "../theme";

export type PaperProps = {
  readonly color?: string;
  /** Halftone dot colour and strength (0 to 1). */
  readonly dot?: string;
  readonly halftone?: number;
  /** The side the halftone screen grows from. */
  readonly halftoneFrom?: "bottom-right" | "top-left" | "bottom" | "none";
  readonly grain?: number;
  readonly children?: React.ReactNode;
};

const HALFTONE_MASK: Record<NonNullable<PaperProps["halftoneFrom"]>, string> = {
  "bottom-right":
    "radial-gradient(120% 120% at 100% 100%, #000 0%, rgba(0,0,0,0.55) 32%, transparent 62%)",
  "top-left":
    "radial-gradient(120% 120% at 0% 0%, #000 0%, rgba(0,0,0,0.55) 32%, transparent 62%)",
  bottom:
    "linear-gradient(to top, #000 0%, rgba(0,0,0,0.5) 30%, transparent 58%)",
  none: "none",
};

/**
 * Printed card stock: ivory paper, a halftone screen that thickens toward one
 * side, uneven ink absorption, and grain that changes on twos like film.
 */
export const Paper: React.FC<PaperProps> = ({
  color = BROADCAST.paper,
  dot = BROADCAST.ink,
  halftone = 0.2,
  halftoneFrom = "bottom-right",
  grain = 1,
  children,
}) => {
  const frame = useCurrentFrame();
  const grainTile = useNoiseTile({ size: 256, seed: 7, alpha: 46 });
  // Grain holds for two frames and then jumps to a new offset.
  const step = Math.floor(frame / 2);
  const gx = Math.round(rnd("grain-x", step) * 256);
  const gy = Math.round(rnd("grain-y", step) * 256);

  return (
    <AbsoluteFill style={{ backgroundColor: color, overflow: "hidden" }}>
      {/* Uneven stock: large, soft blotches. */}
      <AbsoluteFill
        style={{
          backgroundImage: [
            "radial-gradient(60% 50% at 18% 22%, rgba(255,255,255,0.35), transparent 70%)",
            "radial-gradient(50% 60% at 82% 78%, rgba(120,90,40,0.10), transparent 70%)",
            "radial-gradient(40% 40% at 70% 12%, rgba(120,90,40,0.06), transparent 70%)",
          ].join(","),
        }}
      />
      {/* Halftone screen at 15 degrees. */}
      {halftoneFrom !== "none" && halftone > 0 ? (
        <div
          style={{
            position: "absolute",
            left: "-20%",
            top: "-20%",
            width: "140%",
            height: "140%",
            opacity: halftone,
            maskImage: HALFTONE_MASK[halftoneFrom],
            WebkitMaskImage: HALFTONE_MASK[halftoneFrom],
          }}
        >
          <div
            style={{
              position: "absolute",
              left: "-25%",
              top: "-25%",
              width: "150%",
              height: "150%",
              rotate: "15deg",
              backgroundImage: `radial-gradient(${dot} 34%, transparent 36%)`,
              backgroundSize: "14px 14px",
            }}
          />
        </div>
      ) : null}
      {children}
      {/* Print edge: the card darkens toward its border. */}
      <AbsoluteFill
        style={{
          boxShadow: "inset 0 0 220px rgba(70,48,18,0.22)",
          pointerEvents: "none",
        }}
      />
      <AbsoluteFill
        style={{
          // A tiled background is the right tool for grain; `useNoiseTile` holds the
          // render until the tile is decoded, which is what the rule protects.
          // eslint-disable-next-line @remotion/no-background-image
          backgroundImage: `url(${grainTile})`,
          backgroundPosition: `${gx}px ${gy}px`,
          opacity: 0.55 * grain,
          mixBlendMode: "multiply",
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};
