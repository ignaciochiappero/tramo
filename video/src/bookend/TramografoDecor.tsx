import React from "react";
import { useCurrentFrame } from "remotion";
import { FONT } from "../fonts";
import { clamp01 } from "../lib/motion";
import { noise1 } from "../lib/rand";
import { TRAMO } from "../theme";
import { DIAL_ANGLES, PARTS } from "./tramografo";

/**
 * What moves on the Tramógrafo, in plate pixels times `base`: the split-flap
 * counter, the pilot lamp, the dial's pointer and the name plate's letters.
 */
export const TramografoDecor: React.FC<{
  readonly base: number;
  /** 0 to 1: the lamp follows the tube's power. */
  readonly power: number;
  /** What the counter shows, "HH:MM". */
  readonly counter: string;
  /** Dial position, 0 to 5, fractional while it turns. */
  readonly dial: number;
}> = ({ base, power, counter, dial }) => {
  const frame = useCurrentFrame();
  const px = (v: number) => v * base;
  const { counter: box, lamp, dial: d, nameplate } = PARTS;

  // The dial between two positions turns between their angles.
  const i = Math.max(0, Math.min(DIAL_ANGLES.length - 1, dial));
  const lo = Math.floor(i);
  const hi = Math.min(DIAL_ANGLES.length - 1, lo + 1);
  const angle = DIAL_ANGLES[lo] + (DIAL_ANGLES[hi] - DIAL_ANGLES[lo]) * (i - lo);

  const glow = clamp01(power) * (0.92 + 0.08 * noise1(frame / 6, "lamp"));
  const chars = counter.split("");
  const cellW = (box.width - 60) / 4.6;

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {/* Split-flap counter. */}
      <div
        style={{
          position: "absolute",
          left: px(box.x + 20),
          top: px(box.y + 20),
          width: px(box.width - 40),
          height: px(box.height - 40),
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: px(10),
        }}
      >
        {chars.map((c, k) =>
          c === ":" ? (
            <div key={k} style={{ fontFamily: FONT.poster, fontWeight: 800, fontSize: px(150), color: "#e9dcc0", lineHeight: 1, width: px(30), textAlign: "center" }}>
              :
            </div>
          ) : (
            <div
              key={k}
              style={{
                position: "relative",
                width: px(cellW),
                height: px(box.height - 70),
                borderRadius: px(12),
                background: "linear-gradient(#2c2820 0 49%, #0c0a07 49% 51%, #221f18 51%)",
                display: "grid",
                placeItems: "center",
                fontFamily: FONT.poster,
                fontWeight: 800,
                fontSize: px(150),
                lineHeight: 1,
                color: "#f1e6c9",
              }}
            >
              {c}
            </div>
          ),
        )}
      </div>

      {/* Pilot lamp: Tramo's lime, glowing with the power. */}
      <div
        style={{
          position: "absolute",
          left: px(lamp.cx - lamp.r),
          top: px(lamp.cy - lamp.r),
          width: px(lamp.r * 2),
          height: px(lamp.r * 2),
          borderRadius: "50%",
          background: `radial-gradient(circle at 40% 35%, #f6ffd8, ${TRAMO.lime} 45%, #5f7a1c)`,
          opacity: glow,
          boxShadow: `0 0 ${px(60)}px ${px(26)}px rgba(197,239,90,${0.55 * glow})`,
        }}
      />

      {/* The dial's pointer. */}
      <div
        style={{
          position: "absolute",
          left: px(d.cx - 8),
          top: px(d.cy - d.r + 14),
          width: px(16),
          height: px(d.r - 20),
          borderRadius: px(8),
          background: "#f6ead0",
          transformOrigin: `50% ${px(d.r - 14)}px`,
          rotate: `${angle}deg`,
          boxShadow: `0 0 ${px(6)}px rgba(0,0,0,0.6)`,
        }}
      />

      {/* Name plate: engraved letters. */}
      <div
        style={{
          position: "absolute",
          left: px(nameplate.x),
          top: px(nameplate.y),
          width: px(nameplate.width),
          height: px(nameplate.height),
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          color: "#3d2d10",
          textShadow: `0 ${px(2)}px 0 rgba(255,238,190,0.55)`,
        }}
      >
        <div style={{ fontFamily: FONT.poster, fontWeight: 900, fontSize: px(96), letterSpacing: "0.06em", lineHeight: 0.9 }}>TRAMO</div>
        <div style={{ fontFamily: FONT.ui, fontWeight: 700, fontSize: px(22), letterSpacing: "0.32em", marginTop: px(6) }}>
          TRAMÓGRAFO · MOD. 57
        </div>
      </div>
    </div>
  );
};
