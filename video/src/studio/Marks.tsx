import { evolvePath } from "@remotion/paths";
import { Box, Circle } from "@remotion/rough-notation";
import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CLAMP, EASE_OUT } from "../lib/motion";
import { rnd } from "../lib/rand";
import { resolveTarget, type AnchorMap, type Target } from "./anchors";

const FALLBACK = { x: 0, y: 0, width: 0, height: 0 };

/**
 * A hand-drawn circle or box around a control of the app, drawn on at frame `at`.
 * Lives in the app's coordinates (inside `<CameraRig>`), so it follows the camera.
 */
export const Mark: React.FC<{
  readonly kind: "circle" | "box";
  readonly target: Target;
  readonly anchors: AnchorMap;
  readonly at: number;
  /** Frame on which it is removed. Omit to keep it. */
  readonly until?: number;
  /** Frames the stroke takes to draw. Default 0.3 s. */
  readonly drawFrames?: number;
  readonly color?: string;
  readonly strokeWidth?: number;
  readonly pad?: number;
  readonly seed?: number;
}> = ({
  kind,
  target,
  anchors,
  at,
  until,
  drawFrames,
  color = "#ff5a4e",
  strokeWidth = 3.2,
  pad = 9,
  seed = 4,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rect = resolveTarget(target, anchors, FALLBACK);
  const draw = drawFrames ?? Math.round(0.3 * fps);
  if (
    frame < at ||
    (until !== undefined && frame >= until) ||
    rect.width === 0
  ) {
    return null;
  }
  const Shape = kind === "circle" ? Circle : Box;
  return (
    <div
      style={{
        position: "absolute",
        left: rect.x,
        top: rect.y,
        zIndex: 40,
        pointerEvents: "none",
      }}
    >
      <Shape
        color={color}
        strokeWidth={strokeWidth}
        seed={seed}
        iterations={kind === "circle" ? 2 : 1}
        padding={{ left: pad, right: pad, top: pad, bottom: pad }}
        progress={interpolate(frame, [at, at + draw], [0, 1], {
          ...CLAMP,
          easing: EASE_OUT,
        })}
      >
        <div style={{ width: rect.width, height: rect.height }} />
      </Shape>
    </div>
  );
};

type Point = { readonly x: number; readonly y: number };

/**
 * A hand-drawn arrow from a point to the edge of a target: a slightly bowed
 * shaft, then the two strokes of the head.
 */
export const MarkArrow: React.FC<{
  readonly from: Point;
  readonly to: Target | Point;
  readonly anchors: AnchorMap;
  readonly at: number;
  readonly until?: number;
  readonly drawFrames?: number;
  readonly color?: string;
  readonly strokeWidth?: number;
  /** Gap left between the arrow tip and the target's edge. */
  readonly gap?: number;
  readonly seed?: number;
}> = ({
  from,
  to,
  anchors,
  at,
  until,
  drawFrames,
  color = "#ff5a4e",
  strokeWidth = 3.4,
  gap = 12,
  seed = 2,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const draw = drawFrames ?? Math.round(0.34 * fps);
  if (frame < at || (until !== undefined && frame >= until)) {
    return null;
  }

  let tip: Point;
  if (typeof to === "object" && !("width" in to)) {
    tip = to;
  } else {
    const rect = resolveTarget(to, anchors, FALLBACK);
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height / 2;
    const dx = cx - from.x;
    const dy = cy - from.y;
    const len = Math.hypot(dx, dy) || 1;
    // Stop at the rectangle's edge along the line from the tail to its centre.
    const reach = Math.min(
      Math.abs(dx) > 0.001 ? rect.width / 2 / Math.abs(dx / len) : Infinity,
      Math.abs(dy) > 0.001 ? rect.height / 2 / Math.abs(dy / len) : Infinity,
    );
    tip = {
      x: cx - (dx / len) * (reach + gap),
      y: cy - (dy / len) * (reach + gap),
    };
  }

  const dx = tip.x - from.x;
  const dy = tip.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const bow = len * 0.14 * (rnd("bow", seed) > 0.5 ? 1 : -1);
  const wob = (k: number) => (rnd("wob", seed, k) - 0.5) * 5;
  const ctrl = {
    x: from.x + dx * 0.5 + nx * bow + wob(1),
    y: from.y + dy * 0.5 + ny * bow + wob(2),
  };
  const shaft = `M ${from.x + wob(3)} ${from.y + wob(4)} Q ${ctrl.x} ${ctrl.y} ${tip.x} ${tip.y}`;

  // Head: two strokes back from the tip, along the direction the shaft arrives.
  const ax = tip.x - ctrl.x;
  const ay = tip.y - ctrl.y;
  const al = Math.hypot(ax, ay) || 1;
  const ux = ax / al;
  const uy = ay / al;
  const headLen = Math.min(26, len * 0.3);
  const wing = (sign: number) => {
    const ang = sign * 0.5;
    const rx = ux * Math.cos(ang) - uy * Math.sin(ang);
    const ry = ux * Math.sin(ang) + uy * Math.cos(ang);
    return `M ${tip.x} ${tip.y} L ${tip.x - rx * headLen + wob(5 + sign)} ${tip.y - ry * headLen + wob(7 + sign)}`;
  };

  const shaftProgress = interpolate(frame, [at, at + draw], [0, 1], {
    ...CLAMP,
    easing: EASE_OUT,
  });
  const headProgress = interpolate(
    frame,
    [at + draw * 0.8, at + draw * 1.25],
    [0, 1],
    CLAMP,
  );

  const stroke = {
    fill: "none",
    stroke: color,
    strokeWidth,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  return (
    <svg
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: 1,
        height: 1,
        overflow: "visible",
        zIndex: 40,
        pointerEvents: "none",
      }}
    >
      <path d={shaft} {...stroke} {...evolvePath(shaftProgress, shaft)} />
      {headProgress > 0 ? (
        <>
          <path
            d={wing(1)}
            {...stroke}
            {...evolvePath(headProgress, wing(1))}
          />
          <path
            d={wing(-1)}
            {...stroke}
            {...evolvePath(headProgress, wing(-1))}
          />
        </>
      ) : null}
    </svg>
  );
};
