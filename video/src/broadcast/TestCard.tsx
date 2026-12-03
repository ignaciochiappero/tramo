import React from "react";
import { AbsoluteFill } from "remotion";
import { FONT } from "../fonts";
import { BROADCAST } from "../theme";
import { TramoMark } from "./TramoMark";
import { Paper } from "./Paper";

const INK = BROADCAST.ink;
const PAPER = BROADCAST.paper;

/** Converging lines used to judge resolution on a real test pattern. */
const Wedge: React.FC<{ readonly rotate: number }> = ({ rotate }) => {
  const lines: React.ReactNode[] = [];
  const count = 9;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1) - 0.5;
    lines.push(
      <polygon
        key={i}
        points={`${t * 150 - 7},-395 ${t * 150 + 7},-395 ${t * 42 + 1.6},-205 ${t * 42 - 1.6},-205`}
        fill={INK}
      />,
    );
  }
  return <g transform={`rotate(${rotate})`}>{lines}</g>;
};

const CornerTarget: React.FC<{ readonly x: number; readonly y: number }> = ({
  x,
  y,
}) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r="92" fill={PAPER} stroke={INK} strokeWidth="5" />
    <circle r="58" fill="none" stroke={INK} strokeWidth="3" />
    <circle r="22" fill={INK} />
    <path d="M-92 0H92M0 -92V92" stroke={INK} strokeWidth="2.5" />
    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
      <path
        key={i}
        d="M0 -58V-92"
        stroke={INK}
        strokeWidth="7"
        transform={`rotate(${i * 45 + 22.5})`}
      />
    ))}
  </g>
);

/**
 * "Please stand by": our own test pattern, with the Cronista mark where the
 * station emblem would sit.
 */
export const TestCard: React.FC<{
  readonly title: string;
  readonly footer?: string;
  /** Second line under the title band, set in small caps. */
  readonly sub?: string;
  /** Vertical scale of the title band, for flipping it to a new title. */
  readonly titleScaleY?: number;
}> = ({
  title,
  footer = "TRAMÓGRAFO · MOD. 57",
  sub,
  titleScaleY = 1,
}) => {
  const steps = [0.06, 0.16, 0.28, 0.42, 0.56, 0.7, 0.84, 1];
  return (
    <Paper halftoneFrom="none" grain={0.8}>
      <AbsoluteFill>
        <svg viewBox="0 0 1920 1080" width="1920" height="1080">
          {/* Registration grid. */}
          <g stroke={INK} strokeWidth="1.5" opacity="0.28">
            {Array.from({ length: 15 }, (_, i) => (
              <path key={`v${i}`} d={`M${120 + i * 120} 0V1080`} />
            ))}
            {Array.from({ length: 8 }, (_, i) => (
              <path key={`h${i}`} d={`M0 ${60 + i * 120}H1920`} />
            ))}
          </g>

          <CornerTarget x={190} y={170} />
          <CornerTarget x={1730} y={170} />
          <CornerTarget x={190} y={910} />
          <CornerTarget x={1730} y={910} />

          {/* Grey scale, left and right. */}
          {steps.map((s, i) => (
            <React.Fragment key={s}>
              <rect
                x={352}
                y={300 + i * 60}
                width="92"
                height="60"
                fill={INK}
                opacity={s}
              />
              <rect
                x={1476}
                y={300 + (steps.length - 1 - i) * 60}
                width="92"
                height="60"
                fill={INK}
                opacity={s}
              />
            </React.Fragment>
          ))}
          <rect
            x="352"
            y="300"
            width="92"
            height="480"
            fill="none"
            stroke={INK}
            strokeWidth="4"
          />
          <rect
            x="1476"
            y="300"
            width="92"
            height="480"
            fill="none"
            stroke={INK}
            strokeWidth="4"
          />

          {/* Main dial. */}
          <g transform="translate(960 470)">
            <circle r="410" fill={PAPER} stroke={INK} strokeWidth="9" />
            <circle r="395" fill="none" stroke={INK} strokeWidth="2.5" />
            <Wedge rotate={0} />
            <Wedge rotate={90} />
            <Wedge rotate={180} />
            <Wedge rotate={270} />
            {Array.from({ length: 72 }, (_, i) => (
              <path
                key={i}
                d={i % 6 === 0 ? "M0 -410V-372" : "M0 -410V-392"}
                stroke={INK}
                strokeWidth={i % 6 === 0 ? 5 : 2.5}
                transform={`rotate(${i * 5})`}
              />
            ))}
            <circle r="205" fill={INK} />
            <circle r="188" fill={PAPER} />
            <circle
              r="176"
              fill="none"
              stroke={BROADCAST.red}
              strokeWidth="5"
            />
          </g>

          {/* Colour chips. */}
          <rect x="820" y="930" width="70" height="38" fill={BROADCAST.red} />
          <rect
            x="890"
            y="930"
            width="70"
            height="38"
            fill={BROADCAST.mustard}
          />
          <rect x="960" y="930" width="70" height="38" fill={INK} />
          <rect
            x="1030"
            y="930"
            width="70"
            height="38"
            fill={PAPER}
            stroke={INK}
            strokeWidth="3"
          />
        </svg>
      </AbsoluteFill>

      <AbsoluteFill style={{ alignItems: "center" }}>
        <div style={{ marginTop: 470 - 150 }}>
          <TramoMark size={300} fill={INK} ink={PAPER} />
        </div>
      </AbsoluteFill>

      {/* Title band across the dial. */}
      <AbsoluteFill style={{ alignItems: "center" }}>
        <div
          style={{
            marginTop: 668,
            scale: `1 ${titleScaleY}`,
            backgroundColor: INK,
            color: PAPER,
            fontFamily: FONT.display,
            fontSize: 132,
            lineHeight: 1,
            letterSpacing: "0.035em",
            textTransform: "uppercase",
            padding: "30px 70px 20px",
            boxShadow: `14px 14px 0 ${BROADCAST.red}`,
            whiteSpace: "nowrap",
          }}
        >
          {title}
        </div>
        {sub ? (
          <div
            style={{
              marginTop: 34,
              fontFamily: FONT.ui,
              fontWeight: 700,
              fontSize: 26,
              letterSpacing: "0.32em",
              textTransform: "uppercase",
              color: INK,
              backgroundColor: PAPER,
              padding: "6px 18px",
            }}
          >
            {sub}
          </div>
        ) : null}
      </AbsoluteFill>

      <AbsoluteFill
        style={{
          justifyContent: "flex-end",
          alignItems: "center",
          paddingBottom: 52,
        }}
      >
        <div
          style={{
            fontFamily: FONT.ui,
            fontWeight: 700,
            fontSize: 22,
            letterSpacing: "0.34em",
            textTransform: "uppercase",
            color: INK,
            backgroundColor: PAPER,
            padding: "4px 16px",
          }}
        >
          {footer}
        </div>
      </AbsoluteFill>
    </Paper>
  );
};
