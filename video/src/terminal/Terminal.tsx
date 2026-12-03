import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT } from "../fonts";
import { noise1 } from "../lib/rand";
import { TERMINAL } from "../theme";

/** Text shadow that makes type read as glowing phosphor rather than flat red. */
export const phosphorGlow = (color: string, strength = 1): string =>
  [
    `0 0 ${2 * strength}px ${color}`,
    `0 0 ${10 * strength}px ${color}aa`,
    `0 0 ${26 * strength}px ${color}55`,
  ].join(", ");

/** The dark glass of a monochrome terminal: black, with the faint red wash of a lit tube. */
export const TerminalScreen: React.FC<{
  readonly children?: React.ReactNode;
  readonly padding?: number | string;
}> = ({ children, padding = "78px 124px" }) => {
  const frame = useCurrentFrame();
  // The whole tube breathes a little, as an unregulated supply would make it.
  const breathe = 0.9 + 0.1 * noise1(frame / 11, "term");
  return (
    <AbsoluteFill style={{ backgroundColor: TERMINAL.bg }}>
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(75% 70% at 50% 46%, ${TERMINAL.phosphor}1f, transparent 78%)`,
          opacity: breathe,
        }}
      />
      <AbsoluteFill
        style={{
          padding,
          fontFamily: FONT.terminal,
          color: TERMINAL.phosphor,
          fontSize: 44,
          lineHeight: 1.12,
        }}
      >
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const PhosphorText: React.FC<{
  readonly children: React.ReactNode;
  readonly size?: number;
  readonly color?: string;
  readonly glow?: number;
  readonly style?: React.CSSProperties;
}> = ({ children, size, color = TERMINAL.phosphor, glow = 1, style }) => (
  <div
    style={{
      fontFamily: FONT.terminal,
      fontSize: size,
      lineHeight: 1.05,
      color,
      textShadow: phosphorGlow(color, glow),
      whiteSpace: "pre",
      ...style,
    }}
  >
    {children}
  </div>
);

/**
 * A terminal window frame: a double line with the title set into its top edge.
 * Drawn with borders rather than box-drawing glyphs so it stays crisp at any size.
 */
export const BoxFrame: React.FC<{
  readonly title?: string;
  readonly right?: string;
  readonly color?: string;
  readonly padding?: number | string;
  readonly style?: React.CSSProperties;
  readonly children?: React.ReactNode;
}> = ({
  title,
  right,
  color = TERMINAL.phosphor,
  padding = "38px 44px 34px",
  style,
  children,
}) => {
  const label: React.CSSProperties = {
    position: "absolute",
    top: -22,
    backgroundColor: TERMINAL.bg,
    padding: "0 16px",
    fontFamily: FONT.terminal,
    fontSize: 38,
    lineHeight: "40px",
    color,
    textShadow: phosphorGlow(color, 0.8),
    whiteSpace: "pre",
  };
  return (
    <div
      style={{
        position: "relative",
        border: `3px solid ${color}`,
        boxShadow: `0 0 12px ${color}77, inset 0 0 12px ${color}44`,
        padding: 7,
        ...style,
      }}
    >
      <div
        style={{
          border: `2px solid ${color}`,
          boxShadow: `0 0 8px ${color}55`,
          padding,
          height: "100%",
          boxSizing: "border-box",
        }}
      >
        {children}
      </div>
      {title ? <div style={{ ...label, left: 34 }}>{title}</div> : null}
      {right ? <div style={{ ...label, right: 34 }}>{right}</div> : null}
    </div>
  );
};

/**
 * A line typed at a steady rate, with a block cursor.
 * `at` is the frame the first character appears; `cps` is characters per second.
 */
export const TypedLine: React.FC<{
  readonly text: string;
  readonly at?: number;
  readonly cps?: number;
  readonly prompt?: string;
  readonly size?: number;
  readonly color?: string;
  /** Keep the cursor after the line is complete. */
  readonly holdCursor?: boolean;
  readonly style?: React.CSSProperties;
}> = ({
  text,
  at = 0,
  cps = 28,
  prompt = "",
  size = 44,
  color = TERMINAL.phosphor,
  holdCursor = false,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - at;
  if (local < 0) {
    return <div style={{ height: size * 1.12, ...style }} />;
  }
  const shown = Math.min(text.length, Math.floor((local / fps) * cps));
  const done = shown >= text.length;
  // While typing the cursor is solid; at rest it blinks about twice a second.
  const blinkOn = Math.floor((local / fps) * 2.2) % 2 === 0;
  const showCursor = !done || (holdCursor && blinkOn);
  return (
    <div
      style={{
        fontFamily: FONT.terminal,
        fontSize: size,
        lineHeight: 1.12,
        color,
        textShadow: phosphorGlow(color, 0.9),
        whiteSpace: "pre",
        height: size * 1.12,
        ...style,
      }}
    >
      <span style={{ color: TERMINAL.dim }}>{prompt}</span>
      {text.slice(0, shown)}
      <span
        style={{
          display: "inline-block",
          width: size * 0.5,
          height: size * 0.82,
          marginLeft: 2,
          translate: `0 ${size * 0.1}px`,
          backgroundColor: color,
          boxShadow: `0 0 12px ${color}`,
          opacity: showCursor ? 1 : 0,
        }}
      />
    </div>
  );
};

/**
 * A bar built from block cells, as a character terminal would draw it.
 * `value` is 0 to 1; partial cells are filled proportionally.
 */
export const BlockBar: React.FC<{
  readonly value: number;
  readonly cells?: number;
  readonly cellWidth?: number;
  readonly height?: number;
  readonly gap?: number;
  readonly color?: string;
  readonly trackColor?: string;
  readonly style?: React.CSSProperties;
}> = ({
  value,
  cells = 40,
  cellWidth = 22,
  height = 38,
  gap = 5,
  color = TERMINAL.phosphor,
  trackColor = TERMINAL.faint,
  style,
}) => {
  const filled = Math.max(0, Math.min(1, value)) * cells;
  return (
    <div style={{ display: "flex", gap, ...style }}>
      {Array.from({ length: cells }, (_, i) => {
        const amount = Math.max(0, Math.min(1, filled - i));
        return (
          <div
            key={i}
            style={{
              position: "relative",
              width: cellWidth,
              height,
              backgroundColor: trackColor,
              opacity: amount > 0 ? 1 : 0.55,
            }}
          >
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: `${amount * 100}%`,
                backgroundColor: color,
                boxShadow: amount > 0 ? `0 0 10px ${color}aa` : "none",
              }}
            />
          </div>
        );
      })}
    </div>
  );
};
