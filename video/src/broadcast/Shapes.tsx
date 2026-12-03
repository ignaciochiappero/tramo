import React from "react";
import { BROADCAST } from "../theme";

/** Jagged seal, the kind printed behind "NEW!" on a 1950s box. */
export const Burst: React.FC<{
  readonly size: number;
  readonly points?: number;
  readonly depth?: number;
  readonly fill?: string;
  readonly stroke?: string;
  readonly strokeWidth?: number;
  readonly style?: React.CSSProperties;
  readonly children?: React.ReactNode;
}> = ({
  size,
  points = 18,
  depth = 0.2,
  fill = BROADCAST.red,
  stroke = "none",
  strokeWidth = 0,
  style,
  children,
}) => {
  const r = 50;
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * (1 - depth);
    pts.push(
      `${(50 + rr * Math.cos(a)).toFixed(2)},${(50 + rr * Math.sin(a)).toFixed(2)}`,
    );
  }
  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        ...style,
      }}
    >
      <svg
        viewBox="-2 -2 104 104"
        width={size}
        height={size}
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
      >
        <polygon
          points={pts.join(" ")}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      </svg>
      <div style={{ position: "relative" }}>{children}</div>
    </div>
  );
};

/** Atomic-age sparkle: a four-point star with concave sides. */
export const Sparkle: React.FC<{
  readonly size: number;
  readonly color?: string;
  /** 0 = needle thin, 0.4 = fat. */
  readonly waist?: number;
  readonly style?: React.CSSProperties;
}> = ({ size, color = BROADCAST.ink, waist = 0.12, style }) => {
  const w = 50 * waist;
  const d = `M50 0 Q${50 + w} ${50 - w} 100 50 Q${50 + w} ${50 + w} 50 100 Q${50 - w} ${50 + w} 0 50 Q${50 - w} ${50 - w} 50 0 Z`;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={style}>
      <path d={d} fill={color} />
    </svg>
  );
};

/** Orbit rings with a nucleus: the shorthand of the period for "science". */
export const Atom: React.FC<{
  readonly size: number;
  readonly color?: string;
  readonly accent?: string;
  /** Position of the electrons along their orbits, in turns. */
  readonly spin?: number;
  readonly strokeWidth?: number;
  readonly style?: React.CSSProperties;
}> = ({
  size,
  color = BROADCAST.ink,
  accent = BROADCAST.red,
  spin = 0,
  strokeWidth = 2.6,
  style,
}) => (
  <svg viewBox="-60 -60 120 120" width={size} height={size} style={style}>
    {[0, 60, 120].map((deg, i) => {
      const a =
        ((spin * (i % 2 === 0 ? 1 : -1.3) + i * 0.33) % 1) * Math.PI * 2;
      const ex = 52 * Math.cos(a);
      const ey = 19 * Math.sin(a);
      return (
        <g key={deg} transform={`rotate(${deg})`}>
          <ellipse
            rx="52"
            ry="19"
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <circle cx={ex} cy={ey} r="5" fill={accent} />
        </g>
      );
    })}
    <circle r="9" fill={color} />
  </svg>
);

/** A printed rule: one thick line and one hairline. `progress` wipes it in from the left. */
export const Rule: React.FC<{
  readonly width: number;
  readonly color?: string;
  readonly thick?: number;
  readonly progress?: number;
  readonly style?: React.CSSProperties;
}> = ({ width, color = BROADCAST.ink, thick = 8, progress = 1, style }) => (
  <div style={{ width, ...style }}>
    <div
      style={{
        height: thick,
        width: width * Math.max(0, Math.min(1, progress)),
        backgroundColor: color,
      }}
    />
    <div
      style={{
        height: 2,
        marginTop: thick * 0.6,
        width: width * Math.max(0, Math.min(1, progress * 1.25 - 0.25)),
        backgroundColor: color,
      }}
    />
  </div>
);
