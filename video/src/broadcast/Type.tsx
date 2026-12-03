import { fitText } from "@remotion/layout-utils";
import React, { useEffect, useState } from "react";
import {
  continueRender,
  delayRender,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { FONT, waitForFonts } from "../fonts";
import { CLAMP, EASE_OUT, slam } from "../lib/motion";
import { rnd } from "../lib/rand";
import { BROADCAST } from "../theme";

// Once the fonts are in, every later mount starts ready and measures correctly
// on its first render.
let fontsLoaded = false;

/** True once every font of the film is loaded; holds the render until then. */
export const useFontsReady = (): boolean => {
  const [ready, setReady] = useState(fontsLoaded);
  const [handle] = useState(() =>
    fontsLoaded ? null : delayRender("Waiting for fonts"),
  );
  useEffect(() => {
    if (handle === null) {
      return;
    }
    let cancelled = false;
    waitForFonts().then(() => {
      fontsLoaded = true;
      if (!cancelled) {
        setReady(true);
      }
      continueRender(handle);
    });
    return () => {
      cancelled = true;
    };
  }, [handle]);
  return ready;
};

export type PrintTypeProps = {
  readonly children: string;
  readonly size: number;
  readonly fill?: string;
  /** Colour of the second, misregistered plate. `null` prints a single plate. */
  readonly ghost?: string | null;
  /** How far the second plate landed off, in pixels. */
  readonly offset?: readonly [number, number];
  readonly font?: keyof typeof FONT;
  readonly tracking?: string;
  readonly lineHeight?: number;
  readonly style?: React.CSSProperties;
};

/**
 * Offset-printed type: two plates that did not land exactly on top of each other.
 * The second plate multiplies with the paper, as overprinted ink does.
 */
export const PrintType: React.FC<PrintTypeProps> = ({
  children,
  size,
  fill = BROADCAST.ink,
  ghost = BROADCAST.red,
  offset = [3, 2],
  font = "display",
  tracking = "0.012em",
  lineHeight = 0.98,
  style,
}) => {
  const base: React.CSSProperties = {
    fontFamily: FONT[font],
    fontSize: size,
    lineHeight,
    letterSpacing: tracking,
    textTransform: font === "display" ? "uppercase" : undefined,
    whiteSpace: "pre",
    margin: 0,
  };
  return (
    <div style={{ position: "relative", display: "inline-block", ...style }}>
      {ghost ? (
        <div
          aria-hidden
          style={{
            ...base,
            position: "absolute",
            left: 0,
            top: 0,
            color: ghost,
            translate: `${offset[0]}px ${offset[1]}px`,
            mixBlendMode: "multiply",
            opacity: 0.92,
          }}
        >
          {children}
        </div>
      ) : null}
      <div style={{ ...base, position: "relative", color: fill }}>
        {children}
      </div>
    </div>
  );
};

export type KineticHeadlineProps = {
  /** One entry per line. Lines enter one after the other. */
  readonly lines: ReadonlyArray<string>;
  readonly size: number;
  /** Shrinks the type so the widest line fits this width. */
  readonly maxWidth?: number;
  readonly fill?: string;
  readonly ghost?: string | null;
  readonly enter?: "slam" | "wipe";
  /** Frame of the first line's entrance, relative to the current sequence. */
  readonly at?: number;
  /** Frames between lines. */
  readonly stagger?: number;
  readonly align?: "left" | "center" | "right";
  readonly lineGap?: number;
  readonly style?: React.CSSProperties;
};

const ALIGN = {
  left: "flex-start",
  center: "center",
  right: "flex-end",
} as const;

/**
 * Headline in Anton caps. "slam": each line drops in oversized and lands dry, the
 * plates jumping apart on impact. "wipe": an ink bar sweeps across and leaves the
 * line behind it.
 */
export const KineticHeadline: React.FC<KineticHeadlineProps> = ({
  lines,
  size,
  maxWidth,
  fill = BROADCAST.ink,
  ghost = BROADCAST.red,
  enter = "slam",
  at = 0,
  stagger = 5,
  align = "left",
  lineGap = 0.04,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fontsReady = useFontsReady();

  let fontSize = size;
  if (maxWidth && fontsReady) {
    for (const line of lines) {
      const fit = fitText({
        text: line.toUpperCase(),
        withinWidth: maxWidth,
        fontFamily: FONT.display,
        letterSpacing: "0.012em",
      }).fontSize;
      fontSize = Math.min(fontSize, fit);
    }
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: ALIGN[align],
        gap: fontSize * lineGap,
        ...style,
      }}
    >
      {lines.map((line, i) => {
        const start = at + i * stagger;
        const local = frame - start;
        if (enter === "wipe") {
          const p = interpolate(local, [0, 0.24 * fps], [0, 1], {
            ...CLAMP,
            easing: EASE_OUT,
          });
          const bar = interpolate(
            local,
            [0, 0.24 * fps, 0.3 * fps],
            [1, 1, 0],
            CLAMP,
          );
          return (
            <div key={i} style={{ position: "relative" }}>
              <div style={{ clipPath: `inset(-10% ${(1 - p) * 100}% -10% 0)` }}>
                <PrintType size={fontSize} fill={fill} ghost={ghost}>
                  {line}
                </PrintType>
              </div>
              <div
                style={{
                  position: "absolute",
                  top: "4%",
                  bottom: "6%",
                  left: `${p * 100}%`,
                  width: fontSize * 0.11,
                  backgroundColor: fill,
                  opacity: local < 0 ? 0 : bar,
                }}
              />
            </div>
          );
        }
        const s = slam(frame, fps, start);
        // For three frames after landing the plates sit further apart, then settle.
        const impact = interpolate(local, [1, 3, 9], [1, 1, 0], CLAMP);
        const kick = (rnd("kick", i, lines.length) - 0.5) * 2;
        return (
          <div
            key={i}
            style={{
              opacity:
                local < 0 ? 0 : interpolate(local, [0, 2], [0.4, 1], CLAMP),
              scale: interpolate(s, [0, 1], [1.55, 1], {
                output: "perceptual-scale",
              }),
              rotate: `${(1 - s) * kick * 2.2}deg`,
              transformOrigin:
                align === "left"
                  ? "0% 60%"
                  : align === "right"
                    ? "100% 60%"
                    : "50% 60%",
            }}
          >
            <PrintType
              size={fontSize}
              fill={fill}
              ghost={ghost}
              offset={[3 + impact * 9, 2 + impact * 5]}
            >
              {line}
            </PrintType>
          </div>
        );
      })}
    </div>
  );
};

/** One word in sign-painter script, drawn on from left to right. */
export const ScriptAccent: React.FC<{
  readonly children: string;
  readonly size: number;
  readonly color?: string;
  readonly at?: number;
  readonly rotate?: number;
  readonly style?: React.CSSProperties;
}> = ({
  children,
  size,
  color = BROADCAST.red,
  at = 0,
  rotate = -6,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div
      style={{
        fontFamily: FONT.script,
        fontSize: size,
        lineHeight: 1,
        color,
        rotate: `${rotate}deg`,
        whiteSpace: "pre",
        padding: `0 ${size * 0.12}px ${size * 0.12}px 0`,
        clipPath: `inset(-20% ${interpolate(frame - at, [0, 0.3 * fps], [100, -5], { ...CLAMP, easing: EASE_OUT })}% -30% -5%)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};
