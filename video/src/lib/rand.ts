import { random } from "remotion";

/** Deterministic value in [0, 1) for a seed made of any parts. */
export const rnd = (...parts: Array<string | number>): number =>
  random(parts.join("|"));

/** Deterministic value in [min, max). */
export const rndRange = (
  min: number,
  max: number,
  ...parts: Array<string | number>
): number => min + (max - min) * rnd(...parts);

/** Smooth 1D value noise in [0, 1], deterministic per seed. */
export const noise1 = (x: number, seed: string | number = 0): number => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return rnd(seed, i) * (1 - u) + rnd(seed, i + 1) * u;
};
