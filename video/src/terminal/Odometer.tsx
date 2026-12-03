import React from "react";
import { FONT } from "../fonts";
import { TERMINAL } from "../theme";

/** Height of a digit window, in font sizes. */
const CELL = 0.76;

export type OdometerProps = {
  /** The number shown. Animate it; the wheels follow like a mechanical counter. */
  readonly value: number;
  /** Digits before the decimal separator; leading wheels show as dim zeros or blanks. */
  readonly integerDigits: number;
  readonly decimals?: number;
  readonly decimalSeparator?: "." | ",";
  readonly size?: number;
  readonly color?: string;
  readonly font?: keyof typeof FONT;
  /** "blank" hides leading zeros, "dim" shows them faintly. */
  readonly leading?: "blank" | "dim";
  readonly glow?: boolean;
  readonly style?: React.CSSProperties;
};

/**
 * Position of one wheel for a value. The lowest wheel turns continuously; each
 * higher wheel only turns while the wheel below it passes from 9 to 0, exactly
 * as the carry works on a mechanical counter.
 */
const wheelPosition = (scaled: number, place: number): number => {
  const unit = 10 ** place;
  const digit = Math.floor(scaled / unit) % 10;
  if (place === 0) {
    return scaled % 10;
  }
  const below = (scaled % unit) / unit; // 0..1 progress of everything below
  const carryWindow = 1 / unit; // the lowest wheel's last step
  const carry = Math.max(0, (below - (1 - carryWindow)) / carryWindow);
  return digit + carry;
};

const Wheel: React.FC<{
  readonly position: number;
  readonly size: number;
  readonly color: string;
  readonly opacity: number;
  readonly width: number;
  readonly font: string;
}> = ({ position, size, color, opacity, width, font }) => {
  // The window is only as tall as a digit, so while a wheel turns the leaving and
  // the arriving digit touch, as on a mechanical counter.
  const cell = size * CELL;
  const p = ((position % 10) + 10) % 10;
  return (
    <div
      style={{
        position: "relative",
        width,
        height: cell,
        // Digits fade as they pass the edges of the window.
        maskImage:
          "linear-gradient(to bottom, transparent 0%, #000 20%, #000 80%, transparent 100%)",
        overflow: "hidden",
        opacity,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          translate: `0 ${-p * cell}px`,
        }}
      >
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d, i) => (
          <div
            key={i}
            style={{
              height: cell,
              lineHeight: `${cell}px`,
              textAlign: "center",
              fontFamily: font,
              fontSize: size,
              color,
            }}
          >
            {d}
          </div>
        ))}
      </div>
    </div>
  );
};

/** A counter whose digits roll instead of switching. */
export const Odometer: React.FC<OdometerProps> = ({
  value,
  integerDigits,
  decimals = 0,
  decimalSeparator = ".",
  size = 120,
  color = TERMINAL.phosphor,
  font = "terminal",
  leading = "blank",
  glow = true,
  style,
}) => {
  const scaled = Math.max(0, value) * 10 ** decimals;
  const totalPlaces = integerDigits + decimals;
  const fontFamily = FONT[font];
  const width = size * (font === "terminal" ? 0.5 : 0.56);
  const wheels: React.ReactNode[] = [];

  for (let place = totalPlaces - 1; place >= 0; place--) {
    const isLeadingZero =
      place > decimals && Math.floor(scaled / 10 ** place) === 0;
    wheels.push(
      <Wheel
        key={place}
        position={wheelPosition(scaled, place)}
        size={size}
        color={color}
        width={width}
        font={fontFamily}
        opacity={isLeadingZero ? (leading === "blank" ? 0 : 0.22) : 1}
      />,
    );
    if (place === decimals && decimals > 0) {
      wheels.push(
        <div
          key="sep"
          style={{
            width: width * 0.5,
            textAlign: "center",
            fontFamily,
            fontSize: size,
            lineHeight: `${size * CELL}px`,
            color,
          }}
        >
          {decimalSeparator}
        </div>,
      );
    }
  }

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "flex-start",
        // The glow sits on the whole counter: on each digit it would be cut off
        // by the window the wheel turns behind.
        filter: glow
          ? `drop-shadow(0 0 ${size / 40}px ${color}) drop-shadow(0 0 ${size / 7}px ${color}88)`
          : undefined,
        ...style,
      }}
    >
      {wheels}
    </div>
  );
};
