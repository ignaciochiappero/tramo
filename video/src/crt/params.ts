import { clamp01, lerp } from "../lib/motion";
import { noise1, rnd } from "../lib/rand";

/** Every knob of the tube. All values are plain numbers so they can be animated per frame. */
export type CrtParams = {
  /** Barrel distortion of the glass. 0 = flat, 0.08 = a 1950s tube. */
  distortion: number;
  /** Picture size inside the tube; below 1 leaves a black border around the raster. */
  zoom: number;
  /** Corner radius of the glass, as a fraction of the picture height. */
  corner: number;
  /** Darkening toward the edge of the glass, 0 to 1. */
  vignette: number;
  /** Scanline depth, 0 to 1. */
  scanline: number;
  /** Number of scanlines over the picture height. */
  scanlines: number;
  /** Aperture grille strength, 0 to 1. */
  mask: number;
  /** Chroma bleed, in pixels of smear to the right. */
  chromaBleed: number;
  /** Halation around bright areas, 0 to 1. */
  bloom: number;
  /** Convergence error toward the edges, in pixels. */
  aberration: number;
  /** Snow, 0 to 1. */
  noise: number;
  /** Mains hum bar depth, 0 to 1. */
  hum: number;
  /** Field flicker, 0 to 1. */
  flicker: number;
  /** Vertical roll offset, in picture heights. */
  roll: number;
  /** Horizontal tear bands, 0 to 1. */
  tear: number;
  /** Mix toward pure static, 0 to 1. */
  staticAmount: number;
  /** Colour drop-out, 0 to 1. */
  colorDrop: number;
  /** VHS head-switching noise along the bottom edge, 0 to 1. */
  headSwitch: number;
  /** Per-line horizontal jitter, in pixels. */
  jitter: number;
  /** Raster size for power on/off; 1 = full picture. */
  powerX: number;
  powerY: number;
  /** Beam glow on the collapsed raster, 0 to 1. */
  glow: number;
  brightness: number;
  tintR: number;
  tintG: number;
  tintB: number;
  /** Changes the placement of tear bands; any number. */
  seed: number;
};

export type CrtLook = "broadcast" | "terminal" | "studio" | "clean";

const BASE: CrtParams = {
  distortion: 0,
  zoom: 1,
  corner: 0,
  vignette: 0,
  scanline: 0,
  scanlines: 360,
  mask: 0,
  chromaBleed: 0,
  bloom: 0,
  aberration: 0,
  noise: 0,
  hum: 0,
  flicker: 0,
  roll: 0,
  tear: 0,
  staticAmount: 0,
  colorDrop: 0,
  headSwitch: 0,
  jitter: 0,
  powerX: 1,
  powerY: 1,
  glow: 0,
  brightness: 1,
  tintR: 1,
  tintG: 1,
  tintB: 1,
  seed: 1,
};

/** Resting state of the tube for each look (see DIRECTION.md, "The CRT"). */
export const CRT_LOOKS: Record<CrtLook, CrtParams> = {
  broadcast: {
    ...BASE,
    distortion: 0.08,
    zoom: 0.985,
    corner: 0.055,
    vignette: 0.6,
    scanline: 0.34,
    scanlines: 360,
    mask: 0.16,
    chromaBleed: 2.2,
    bloom: 0.26,
    aberration: 1.6,
    noise: 0.055,
    hum: 0.07,
    flicker: 0.035,
    headSwitch: 0.5,
    jitter: 0.5,
    brightness: 1.04,
    tintR: 1.0,
    tintG: 0.985,
    tintB: 0.95,
  },
  terminal: {
    ...BASE,
    distortion: 0.08,
    zoom: 0.985,
    corner: 0.055,
    vignette: 0.7,
    scanline: 0.46,
    scanlines: 360,
    mask: 0.1,
    chromaBleed: 1.2,
    bloom: 0.62,
    aberration: 1.2,
    noise: 0.045,
    hum: 0.09,
    flicker: 0.05,
    headSwitch: 0.25,
    jitter: 0.6,
    brightness: 1.08,
  },
  studio: {
    ...BASE,
    distortion: 0.03,
    zoom: 0.995,
    corner: 0.03,
    vignette: 0.32,
    scanline: 0.14,
    scanlines: 540,
    mask: 0.05,
    chromaBleed: 0.6,
    bloom: 0.14,
    aberration: 0.5,
    noise: 0.018,
    hum: 0.025,
    flicker: 0.012,
    jitter: 0.12,
    brightness: 1.03,
  },
  clean: BASE,
};

const NUMERIC_KEYS = Object.keys(BASE) as Array<keyof CrtParams>;

/** Linear blend between two tube states. `seed` and `scanlines` snap at the midpoint. */
export const mixCrt = (a: CrtParams, b: CrtParams, t: number): CrtParams => {
  const k = clamp01(t);
  const out = { ...a };
  for (const key of NUMERIC_KEYS) {
    out[key] =
      key === "seed" || key === "scanlines"
        ? k < 0.5
          ? a[key]
          : b[key]
        : lerp(a[key], b[key], k);
  }
  return out;
};

export type CrtBurstKind = "channel" | "tear" | "roll" | "static" | "drop";

export type CrtBurst = {
  /** Frame on which the burst peaks (for a channel change: the frame of the cut). */
  at: number;
  kind: CrtBurstKind;
  /** Total length in frames. Channel changes read best at 6 to 8. */
  duration?: number;
  /** Overall strength, 0 to 1. */
  strength?: number;
  seed?: number;
};

const DEFAULT_DURATION: Record<CrtBurstKind, number> = {
  channel: 7,
  tear: 5,
  roll: 10,
  static: 4,
  drop: 8,
};

/**
 * What a burst adds to the tube on a given frame, as partial overrides.
 * A channel change is centred on the cut: static and tear build for a few frames,
 * the picture changes under full static, then the new channel locks in with one
 * short vertical roll.
 */
const burstOverrides = (
  frame: number,
  burst: CrtBurst,
): Partial<CrtParams> | null => {
  const duration = burst.duration ?? DEFAULT_DURATION[burst.kind];
  const strength = burst.strength ?? 1;
  const seed = burst.seed ?? burst.at;

  if (burst.kind === "channel") {
    const lead = Math.max(2, Math.floor(duration * 0.45));
    const tail = duration - lead;
    const local = frame - (burst.at - lead);
    if (local < 0 || local >= duration) {
      return null;
    }
    // 0 at the first frame, 1 at the cut, back to 0 at the end.
    const env =
      local < lead ? (local + 1) / lead : 1 - (local - lead + 1) / (tail + 1);
    const afterCut = local >= lead;
    const lock = afterCut ? 1 - (local - lead) / Math.max(1, tail) : 0;
    return {
      staticAmount: clamp01(env * 1.15) * 0.92 * strength,
      tear: clamp01(env * 1.3) * strength,
      colorDrop: clamp01(env * 1.5) * strength,
      jitter: 6 * env * strength,
      noise: 0.25 * env * strength,
      // The new picture arrives rolling and locks within a few frames.
      roll: afterCut
        ? lock * lock * (0.18 + 0.2 * rnd("roll", seed)) * strength
        : 0,
      brightness: 1 + 0.25 * env * strength,
      seed: seed + local * 3.7,
    };
  }

  const start = burst.at - Math.floor(duration / 2);
  const local = frame - start;
  if (local < 0 || local >= duration) {
    return null;
  }
  const t = local / Math.max(1, duration - 1);
  const env = Math.sin(Math.PI * t);

  switch (burst.kind) {
    case "tear":
      return {
        tear: env * strength,
        jitter: 4 * env * strength,
        colorDrop: 0.4 * env * strength,
        seed: seed + Math.floor(local / 2) * 5.3,
      };
    case "roll":
      // One full slip of the picture, easing into lock.
      return {
        roll: (1 - t) * (1 - t) * strength,
        jitter: 2 * env * strength,
        seed,
      };
    case "static":
      return {
        staticAmount: 0.75 * env * strength,
        noise: 0.2 * env * strength,
        seed: seed + local,
      };
    case "drop":
      return {
        colorDrop: env * strength,
        noise: 0.08 * env * strength,
        seed,
      };
    default:
      return null;
  }
};

/**
 * Small, constant life of the tube so that no frame is identical to the last:
 * the beam brightness wanders and the line jitter breathes.
 */
const idle = (frame: number, params: CrtParams): Partial<CrtParams> => ({
  brightness:
    params.brightness * (1 + (noise1(frame / 9, "beam") - 0.5) * 0.05),
  jitter: params.jitter * (0.6 + 0.8 * noise1(frame / 14, "jitter")),
});

/** Tube state for a frame: the resting look, its idle life, and any bursts on top. */
export const resolveCrt = (
  frame: number,
  look: CrtParams,
  bursts: ReadonlyArray<CrtBurst> = [],
): CrtParams => {
  let out: CrtParams = { ...look, ...idle(frame, look) };
  for (const burst of bursts) {
    const o = burstOverrides(frame, burst);
    if (!o) {
      continue;
    }
    out = {
      ...out,
      ...o,
      // Stronger wins where bursts overlap; the resting look is the floor.
      staticAmount: Math.max(out.staticAmount, o.staticAmount ?? 0),
      tear: Math.max(out.tear, o.tear ?? 0),
      colorDrop: Math.max(out.colorDrop, o.colorDrop ?? 0),
      jitter: Math.max(out.jitter, o.jitter ?? 0),
      noise: Math.max(out.noise, o.noise ?? 0),
      roll: out.roll + (o.roll ?? 0),
      brightness: out.brightness * (o.brightness ?? 1),
    };
  }
  return out;
};

/**
 * Power-on curve, 0 to 1: a dot, a horizontal line, then the picture opens
 * vertically while the tube warms up. Power-off is the same curve run backwards.
 */
export const powerState = (progress: number): Partial<CrtParams> => {
  const p = clamp01(progress);
  const lineOpen = clamp01(p / 0.28);
  const pictureOpen = clamp01((p - 0.28) / 0.5);
  const warm = clamp01((p - 0.2) / 0.8);
  const easeOut = (t: number) => 1 - (1 - t) ** 3;
  return {
    powerX: lerp(0.004, 1, easeOut(lineOpen)),
    powerY: lerp(0.003, 1, easeOut(pictureOpen)),
    glow: (1 - pictureOpen) * (0.35 + 0.65 * lineOpen) * (p <= 0 ? 0 : 1),
    brightness: lerp(0.0, 1, Math.sqrt(warm)) * (p <= 0 ? 0 : 1),
    staticAmount: (1 - clamp01((p - 0.3) / 0.45)) * 0.5 * (p <= 0 ? 0 : 1),
  };
};
