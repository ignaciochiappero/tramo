import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CLAMP, EASE_IN_OUT } from "../lib/motion";
import { resolveTarget, type AnchorMap, type Target } from "./anchors";

export type PointerStep = {
  /** Frame on which the pointer arrives (and clicks, if `click`). */
  readonly at: number;
  readonly to: Target | { readonly x: number; readonly y: number };
  readonly click?: boolean;
  /** Frames the move takes. Default 0.45 s. */
  readonly travel?: number;
  /** Where inside the target to land, as fractions. Default (0.5, 0.6). */
  readonly spot?: readonly [number, number];
  /** Travel in a straight line (a drag) instead of the usual shallow arc. */
  readonly straight?: boolean;
};

type Point = { x: number; y: number };

const isTarget = (t: PointerStep["to"]): t is Target =>
  typeof t === "string" || "width" in t;

/**
 * The mouse pointer of the demo, in the app's own coordinates. It travels on a
 * shallow arc with an ease in and out, dips when it clicks and leaves a ring.
 */
export const Pointer: React.FC<{
  readonly steps: ReadonlyArray<PointerStep>;
  readonly anchors: AnchorMap;
  /** Where the pointer rests before its first move. */
  readonly start?: Point;
  readonly color?: string;
  readonly size?: number;
}> = ({
  steps,
  anchors,
  start = { x: 1180, y: 860 },
  color = "#ff5a4e",
  size = 30,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const defaultTravel = Math.round(0.45 * fps);

  const pointOf = (step: PointerStep): Point => {
    if (!isTarget(step.to)) {
      return step.to;
    }
    const rect = resolveTarget(step.to, anchors, {
      x: start.x,
      y: start.y,
      width: 0,
      height: 0,
    });
    const [sx, sy] = step.spot ?? [0.5, 0.6];
    return { x: rect.x + rect.width * sx, y: rect.y + rect.height * sy };
  };

  let pos = start;
  let lastClick = -1000;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const travel = step.travel ?? defaultTravel;
    const target = pointOf(step);
    const t = interpolate(frame, [step.at - travel, step.at], [0, 1], {
      ...CLAMP,
      easing: EASE_IN_OUT,
    });
    if (t <= 0) {
      break;
    }
    const dx = target.x - pos.x;
    const dy = target.y - pos.y;
    const dist = Math.hypot(dx, dy);
    // A shallow arc, bowing to the side the hand would swing.
    const bow = step.straight
      ? 0
      : Math.sin(Math.PI * t) * dist * 0.07 * (i % 2 === 0 ? 1 : -1);
    const nx = dist > 0 ? -dy / dist : 0;
    const ny = dist > 0 ? dx / dist : 0;
    pos = { x: pos.x + dx * t + nx * bow, y: pos.y + dy * t + ny * bow };
    if (step.click && frame >= step.at) {
      lastClick = step.at;
    }
  }

  const sinceClick = frame - lastClick;
  const press = interpolate(sinceClick, [0, 3, 9], [1, 0.84, 1], CLAMP);
  const ring = interpolate(sinceClick, [0, 0.32 * fps], [0, 1], CLAMP);

  return (
    <div
      style={{
        position: "absolute",
        left: pos.x,
        top: pos.y,
        width: 0,
        height: 0,
        zIndex: 50,
      }}
    >
      {sinceClick >= 0 && ring < 1 ? (
        <div
          style={{
            position: "absolute",
            left: -4,
            top: -4,
            width: 8,
            height: 8,
            borderRadius: "50%",
            border: `2.5px solid ${color}`,
            scale: 1 + ring * 6.5,
            opacity: 1 - ring,
          }}
        />
      ) : null}
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        style={{
          position: "absolute",
          left: -3,
          top: -2,
          scale: press,
          transformOrigin: "3px 2px",
          filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.55))",
        }}
      >
        <path
          d="M3 2 3 19.2 7.6 15 10.6 21.8 13.4 20.6 10.4 13.9 16.8 13.6Z"
          fill="#fff"
          stroke="#0b0c0f"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
