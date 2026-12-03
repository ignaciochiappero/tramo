import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT } from "../fonts";
import { CLAMP, pop, slam } from "../lib/motion";
import { BROADCAST } from "../theme";

/**
 * Printed label: a filled plate with a hard, offset ink shadow.
 * Enters with a small overshoot at frame `at`.
 */
export const Badge: React.FC<{
  readonly children: React.ReactNode;
  readonly size?: number;
  readonly fill?: string;
  readonly color?: string;
  readonly ink?: string;
  readonly rotate?: number;
  readonly at?: number;
  readonly shape?: "pill" | "plate";
  readonly style?: React.CSSProperties;
}> = ({
  children,
  size = 44,
  fill = BROADCAST.red,
  color = BROADCAST.paper,
  ink = BROADCAST.ink,
  rotate = 0,
  at = 0,
  shape = "plate",
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = pop(frame, fps, at);
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: size * 0.3,
        fontFamily: FONT.display,
        fontSize: size,
        lineHeight: 1,
        letterSpacing: "0.03em",
        textTransform: "uppercase",
        color,
        backgroundColor: fill,
        border: `${Math.max(3, size * 0.09)}px solid ${ink}`,
        borderRadius: shape === "pill" ? size * 2 : size * 0.22,
        padding: `${size * 0.3}px ${size * 0.55}px ${size * 0.24}px`,
        boxShadow: `${size * 0.14}px ${size * 0.14}px 0 ${ink}`,
        rotate: `${rotate}deg`,
        scale: interpolate(p, [0, 1], [0.4, 1], { output: "perceptual-scale" }),
        opacity: frame < at ? 0 : 1,
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/**
 * Rubber stamp. Lands hard at frame `at`: oversized for one frame, then dry on
 * the paper, with the uneven ink of a real stamp pad.
 */
export const Stamp: React.FC<{
  readonly text: string;
  readonly sub?: string;
  readonly size?: number;
  readonly color?: string;
  readonly rotate?: number;
  readonly at?: number;
  /** Changes the ink pattern. */
  readonly seed?: number;
  readonly style?: React.CSSProperties;
}> = ({
  text,
  sub,
  size = 96,
  color = BROADCAST.red,
  rotate = -8,
  at = 0,
  seed = 3,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const id = React.useId().replace(/:/g, "");
  const s = slam(frame, fps, at);
  const local = frame - at;
  // The stamp presses in (slightly darker and larger) and lifts.
  const press = interpolate(local, [0, 2, 8], [1, 1, 0], CLAMP);

  return (
    <div
      style={{
        display: "inline-block",
        rotate: `${rotate + (1 - s) * 5}deg`,
        scale: interpolate(s, [0, 1], [2.3, 1], { output: "perceptual-scale" }),
        opacity: local < 0 ? 0 : interpolate(local, [0, 1], [0.6, 1], CLAMP),
        ...style,
      }}
    >
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <filter id={`ink${id}`} x="-5%" y="-5%" width="110%" height="110%">
          {/* Wobble the edges, then knock specks out of the ink. */}
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.035"
            numOctaves="2"
            seed={seed}
            result="wobble"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="wobble"
            scale={size * 0.05}
            result="rough"
          />
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="2"
            seed={seed + 11}
            result="specks"
          />
          <feColorMatrix
            in="specks"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -8 5.3"
            result="holes"
          />
          <feComposite in="rough" in2="holes" operator="in" />
        </filter>
      </svg>
      <div
        style={{
          filter: `url(#ink${id})`,
          color,
          border: `${size * 0.085}px solid ${color}`,
          outline: `${size * 0.03}px solid ${color}`,
          outlineOffset: size * 0.06,
          borderRadius: size * 0.16,
          padding: `${size * 0.2}px ${size * 0.42}px ${size * 0.12}px`,
          margin: size * 0.14,
          textAlign: "center",
          opacity: 0.9 + press * 0.1,
          mixBlendMode: "multiply",
        }}
      >
        <div
          style={{
            fontFamily: FONT.display,
            fontSize: size,
            lineHeight: 1,
            letterSpacing: "0.04em",
            textTransform: "uppercase",
            whiteSpace: "nowrap",
          }}
        >
          {text}
        </div>
        {sub ? (
          <div
            style={{
              fontFamily: FONT.display,
              fontSize: size * 0.38,
              lineHeight: 1.1,
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              marginTop: size * 0.06,
              paddingBottom: size * 0.06,
              whiteSpace: "nowrap",
            }}
          >
            {sub}
          </div>
        ) : null}
      </div>
    </div>
  );
};
