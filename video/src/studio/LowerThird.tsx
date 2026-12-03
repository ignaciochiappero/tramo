import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT } from "../fonts";
import { CLAMP, EASE_OUT, slam } from "../lib/motion";
import { BROADCAST, TRAMO } from "../theme";

/**
 * Caption of the STUDIO look: Anton caps on a strip of red label tape, with one
 * sub line in Inter. The tape is pulled across from the left and lands dry; on
 * `until` it is pulled back out.
 */
export const LowerThird: React.FC<{
  readonly title: string;
  readonly sub?: string;
  /** Short index printed on the ink tab, such as "03". */
  readonly index?: string;
  readonly at?: number;
  readonly until?: number;
  readonly size?: number;
  readonly style?: React.CSSProperties;
}> = ({ title, sub, index, at = 0, until, size = 78, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - at;
  if (local < 0) {
    return null;
  }
  const inP = interpolate(local, [0, 0.2 * fps], [0, 1], {
    ...CLAMP,
    easing: EASE_OUT,
  });
  const outP =
    until === undefined
      ? 0
      : interpolate(frame, [until - 0.1 * fps, until], [0, 1], CLAMP);
  if (outP >= 1) {
    return null;
  }
  const land = slam(frame, fps, at);
  const subIn = interpolate(local, [0.14 * fps, 0.32 * fps], [0, 1], {
    ...CLAMP,
    easing: EASE_OUT,
  });
  const reveal = inP * (1 - outP);

  return (
    <div
      style={{
        position: "absolute",
        left: 124,
        bottom: 84,
        ...style,
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "stretch",
          rotate: `${-1.4 + (1 - land) * -2}deg`,
          transformOrigin: "0% 100%",
          clipPath: `inset(-30% ${(1 - reveal) * 100}% -30% -5%)`,
          filter: "drop-shadow(7px 8px 0 rgba(0,0,0,0.55))",
        }}
      >
        {index ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: `0 ${size * 0.26}px`,
              backgroundColor: BROADCAST.ink,
              color: BROADCAST.paper,
              fontFamily: FONT.display,
              fontSize: size * 0.56,
              letterSpacing: "0.04em",
            }}
          >
            {index}
          </div>
        ) : null}
        <div
          style={{
            backgroundColor: TRAMO.lime,
            // The embossed edges of label tape.
            backgroundImage:
              "linear-gradient(to bottom, rgba(255,255,255,0.22) 0 3px, transparent 3px calc(100% - 4px), rgba(0,0,0,0.22) calc(100% - 4px))",
            color: TRAMO.onLime,
            fontFamily: FONT.display,
            fontSize: size,
            lineHeight: 1,
            letterSpacing: "0.02em",
            textTransform: "uppercase",
            whiteSpace: "nowrap",
            padding: `${size * 0.2}px ${size * 0.42}px ${size * 0.1}px ${size * 0.34}px`,
          }}
        >
          {title}
        </div>
      </div>
      {sub ? (
        <div
          style={{
            marginTop: 16,
            marginLeft: 6,
            display: "table",
            backgroundColor: "rgba(11,12,15,0.9)",
            borderLeft: `5px solid ${TRAMO.lime}`,
            color: "#ECECEF",
            fontFamily: FONT.ui,
            fontWeight: 600,
            fontSize: size * 0.37,
            lineHeight: 1.25,
            padding: `${size * 0.11}px ${size * 0.26}px ${size * 0.13}px`,
            whiteSpace: "nowrap",
            opacity: subIn * (1 - outP),
            translate: `0 ${(1 - subIn) * 14}px`,
          }}
        >
          {sub}
        </div>
      ) : null}
    </div>
  );
};
