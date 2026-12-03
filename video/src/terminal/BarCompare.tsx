import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CLAMP, EASE_IN_OUT, EASE_OUT } from "../lib/motion";
import { TERMINAL } from "../theme";
import { Odometer } from "./Odometer";
import { PhosphorText, phosphorGlow } from "./Terminal";

export type BarCompareProps = {
  readonly label: string;
  readonly unit: string;
  /** The old figure (full bar) and the new one (what is left after the shrink). */
  readonly from: number;
  readonly to: number;
  readonly decimals?: number;
  readonly decimalSeparator?: "." | ",";
  /** Tags printed at the two ends of the comparison. */
  readonly fromTag?: string;
  readonly toTag?: string;
  readonly width?: number;
  /** Frame the row appears (the old bar wipes in). */
  readonly at?: number;
  /** Frames after `at` before the bar starts to shrink. */
  readonly holdFrames?: number;
  readonly shrinkFrames?: number;
  readonly style?: React.CSSProperties;
};

/**
 * One measured figure, before and after: the old bar fills the row, then shrinks
 * to what the new build needs while the counter rolls down with it. The outline
 * of the old bar stays behind so the difference remains visible.
 */
export const BarCompare: React.FC<BarCompareProps> = ({
  label,
  unit,
  from,
  to,
  decimals = 0,
  decimalSeparator = ".",
  fromTag,
  toTag,
  width = 1500,
  at = 0,
  holdFrames,
  shrinkFrames,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const hold = holdFrames ?? Math.round(0.75 * fps);
  const shrink = shrinkFrames ?? Math.round(0.85 * fps);
  const local = frame - at;

  const grow = interpolate(local, [0, 0.3 * fps], [0, 1], {
    ...CLAMP,
    easing: EASE_OUT,
  });
  const t = interpolate(local, [hold, hold + shrink], [0, 1], {
    ...CLAMP,
    easing: EASE_IN_OUT,
  });
  const done = local >= hold + shrink;
  const value = from + (to - from) * t;
  const fraction = Math.max(to / from, 6 / width);
  const barWidth = width * grow * (1 - (1 - fraction) * t);
  const barHeight = 54;
  const integerDigits = Math.max(
    1,
    Math.floor(Math.log10(Math.max(1, from))) + 1,
  );
  // The sliver flares for a few frames when it lands.
  const flare = interpolate(
    local,
    [hold + shrink, hold + shrink + 3, hold + shrink + 18],
    [0, 1, 0],
    CLAMP,
  );

  return (
    <div style={{ width, opacity: local < 0 ? 0 : 1, ...style }}>
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          marginBottom: 10,
        }}
      >
        <PhosphorText size={54}>{label}</PhosphorText>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 14 }}>
          <Odometer
            value={value}
            integerDigits={integerDigits}
            decimals={decimals}
            decimalSeparator={decimalSeparator}
            size={104}
            color={done ? TERMINAL.hot : TERMINAL.phosphor}
          />
          <PhosphorText
            size={54}
            color={TERMINAL.dim}
            style={{ paddingBottom: 2 }}
          >
            {unit}
          </PhosphorText>
        </div>
      </div>

      <div style={{ position: "relative", height: barHeight }}>
        {/* What the old build needed: stays as an outline. */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            height: barHeight,
            width: width * grow,
            boxSizing: "border-box",
            border: `2px dashed ${TERMINAL.dim}`,
            opacity: t > 0 ? 0.75 : 0,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            height: barHeight,
            width: barWidth,
            backgroundColor: done ? TERMINAL.hot : TERMINAL.phosphor,
            boxShadow: `0 0 ${16 + flare * 40}px ${TERMINAL.phosphor}`,
            backgroundImage:
              "repeating-linear-gradient(90deg, transparent 0 22px, rgba(7,5,6,0.55) 22px 27px)",
          }}
        />
        {fromTag ? (
          <div
            style={{
              position: "absolute",
              right: 0,
              top: barHeight + 8,
              fontSize: 34,
              color: TERMINAL.dim,
              textShadow: phosphorGlow(TERMINAL.dim, 0.5),
              opacity: grow,
              whiteSpace: "pre",
            }}
          >
            {fromTag}
          </div>
        ) : null}
        {toTag ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              top: barHeight + 8,
              fontSize: 34,
              color: TERMINAL.hot,
              textShadow: phosphorGlow(TERMINAL.phosphor, 0.8),
              opacity: done ? 1 : 0,
              whiteSpace: "pre",
            }}
          >
            {toTag}
          </div>
        ) : null}
      </div>
    </div>
  );
};
