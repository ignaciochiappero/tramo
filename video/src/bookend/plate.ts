import { staticFile } from "remotion";

/**
 * The 3D television plates and where the picture tube sits in them.
 * Contract (files in `public/tv`, rendered by `tv3d/`):
 *   plate_off.png         the room with the set switched off
 *   plate_spill.png       the same camera with the screen as the only light
 *   screen_matte.png      white on the tube's glass, black elsewhere
 *   glass_reflection.png  what the glass reflects, on black
 *   plate.json            the screen rectangle in plate pixels
 */
export type PlateSpec = {
  /** Size of the plate images, in pixels. */
  readonly width: number;
  readonly height: number;
  /** Bounding box of the tube's visible glass, in plate pixels. */
  readonly screen: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
  /** Corner radius of the glass, in plate pixels. Only used when there is no matte. */
  readonly cornerRadius: number;
  readonly images: {
    readonly off: string;
    readonly spill: string;
    readonly matte: string | null;
    readonly reflection: string;
  };
  /** True when the plates are the built-in stand-in rather than the 3D renders. */
  readonly standIn: boolean;
};

type Pt = { x: number; y: number };

const asPoint = (v: unknown): Pt | null => {
  if (
    Array.isArray(v) &&
    v.length >= 2 &&
    v.every((n) => typeof n === "number")
  ) {
    return { x: v[0], y: v[1] };
  }
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.x === "number" && typeof o.y === "number") {
      return { x: o.x, y: o.y };
    }
  }
  return null;
};

const asPoints = (v: unknown): Pt[] | null => {
  const list = Array.isArray(v)
    ? v
    : v && typeof v === "object"
      ? Object.values(v as Record<string, unknown>)
      : null;
  if (!list || list.length < 3) {
    return null;
  }
  const pts = list.map(asPoint);
  return pts.every((p) => p !== null) ? (pts as Pt[]) : null;
};

const asBox = (v: unknown): PlateSpec["screen"] | null => {
  if (
    Array.isArray(v) &&
    v.length === 4 &&
    v.every((n) => typeof n === "number")
  ) {
    // [x0, y0, x1, y1]
    return { x: v[0], y: v[1], width: v[2] - v[0], height: v[3] - v[1] };
  }
  if (v && typeof v === "object") {
    const o = v as Record<string, number>;
    const w = o.width ?? o.w;
    const h = o.height ?? o.h;
    const x = o.x ?? o.left ?? o.x0 ?? o.min_x ?? o.xmin;
    const y = o.y ?? o.top ?? o.y0 ?? o.min_y ?? o.ymin;
    if ([x, y, w, h].every((n) => typeof n === "number")) {
      return { x, y, width: w, height: h };
    }
    const x1 = o.x1 ?? o.right ?? o.max_x ?? o.xmax;
    const y1 = o.y1 ?? o.bottom ?? o.max_y ?? o.ymax;
    if ([x, y, x1, y1].every((n) => typeof n === "number")) {
      return { x, y, width: x1 - x, height: y1 - y };
    }
  }
  return null;
};

/** Finds the first value whose key matches, anywhere in the document. */
const find = <T>(
  doc: unknown,
  keyMatches: (key: string) => boolean,
  parse: (value: unknown) => T | null,
): T | null => {
  if (!doc || typeof doc !== "object") {
    return null;
  }
  for (const [key, value] of Object.entries(doc as Record<string, unknown>)) {
    if (keyMatches(key.toLowerCase())) {
      const parsed = parse(value);
      if (parsed) {
        return parsed;
      }
    }
  }
  for (const value of Object.values(doc as Record<string, unknown>)) {
    const nested = find(value, keyMatches, parse);
    if (nested) {
      return nested;
    }
  }
  return null;
};

/**
 * Reads `plate.json` without assuming its exact field names: it looks for a
 * bounding box, and failing that derives one from the four screen corners.
 */
export const parsePlateJson = (
  doc: unknown,
): Omit<PlateSpec, "images" | "standIn"> | null => {
  const box =
    find(
      doc,
      (k) =>
        k.includes("bbox") || k.includes("bounding") || k === "screen_rect",
      asBox,
    ) ??
    (() => {
      const corners = find(
        doc,
        (k) => k.includes("corner") && !k.includes("radius"),
        asPoints,
      );
      if (!corners) {
        return null;
      }
      const xs = corners.map((p) => p.x);
      const ys = corners.map((p) => p.y);
      return {
        x: Math.min(...xs),
        y: Math.min(...ys),
        width: Math.max(...xs) - Math.min(...xs),
        height: Math.max(...ys) - Math.min(...ys),
      };
    })();
  if (!box || box.width <= 0 || box.height <= 0) {
    return null;
  }
  const num = (v: unknown) => (typeof v === "number" ? v : null);
  const size = find(
    doc,
    // tv3d/build_tv_scene.py writes "image_size": [width, height].
    (k) => k === "image_size" || k === "resolution" || k === "frame" || k === "size",
    (v) => {
      const p = asPoint(v);
      if (p) {
        return p;
      }
      const o = (v ?? {}) as Record<string, unknown>;
      return typeof o.width === "number" && typeof o.height === "number"
        ? { x: o.width, y: o.height }
        : null;
    },
  );
  return {
    width: size?.x ?? 3840,
    height: size?.y ?? 2160,
    screen: box,
    cornerRadius:
      find(doc, (k) => k.includes("radius"), num) ??
      Math.min(box.width, box.height) * 0.1,
  };
};

/* ---------------------------------------------------------- the device -- */

import { TRAMOGRAFO_PLATE } from "./tramografo";

/** The drawn plates: the Tramógrafo, used whenever no rendered plates are in public/tv. */
export const STAND_IN_PLATE: PlateSpec = TRAMOGRAFO_PLATE;

/**
 * The plates to use: the 3D renders when `public/tv/plate.json` exists and can
 * be read, the drawn stand-in otherwise. Call it from `calculateMetadata`.
 */
export const loadPlate = async (): Promise<PlateSpec> => {
  try {
    const res = await fetch(staticFile("tv/plate.json"));
    if (!res.ok) {
      return STAND_IN_PLATE;
    }
    const parsed = parsePlateJson(await res.json());
    if (!parsed) {
      return STAND_IN_PLATE;
    }
    return {
      ...parsed,
      images: {
        off: staticFile("tv/plate_off.png"),
        spill: staticFile("tv/plate_spill.png"),
        matte: staticFile("tv/screen_matte.png"),
        reflection: staticFile("tv/glass_reflection.png"),
      },
      standIn: false,
    };
  } catch {
    return STAND_IN_PLATE;
  }
};
