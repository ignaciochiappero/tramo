import { Easing, interpolate, spring } from "remotion";

export const CLAMP = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

const criticalDamping = (stiffness: number, mass = 1) =>
  2 * Math.sqrt(stiffness * mass);

/**
 * Type slam: damping ratio 1.0, lands dry with no overshoot.
 * Returns 0 before `delay`, settles at 1 in roughly a quarter of a second.
 */
export const slam = (frame: number, fps: number, delay = 0): number =>
  spring({
    frame: frame - delay,
    fps,
    config: { mass: 1, stiffness: 320, damping: criticalDamping(320) },
  });

/** UI pop: damping ratio 0.8, one small overshoot. */
export const pop = (frame: number, fps: number, delay = 0): number =>
  spring({
    frame: frame - delay,
    fps,
    config: { mass: 1, stiffness: 220, damping: 0.8 * criticalDamping(220) },
  });

/** Slower, heavier settle for camera moves (damping ratio 1.0). */
export const glide = (frame: number, fps: number, delay = 0): number =>
  spring({
    frame: frame - delay,
    fps,
    config: { mass: 1, stiffness: 70, damping: criticalDamping(70) },
  });

/** Ease-out used for wipes and anything that must hit an exact end frame. */
export const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
export const EASE_IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);

/** 0 to 1 between two frames, clamped, eased out. */
export const ramp = (
  frame: number,
  from: number,
  to: number,
  easing: (t: number) => number = EASE_OUT,
): number => interpolate(frame, [from, to], [0, 1], { ...CLAMP, easing });

export const lerp = (a: number, b: number, t: number): number =>
  a + (b - a) * t;

export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
