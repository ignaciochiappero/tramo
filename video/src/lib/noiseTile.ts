import { useEffect, useState } from "react";
import { continueRender, delayRender } from "remotion";

/**
 * A small tile of deterministic grain, built once per seed and reused as a CSS
 * background. Shifting its position on twos gives film grain without paying for
 * an SVG turbulence filter on every frame.
 */
const cache = new Map<string, string>();

const mulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const noiseTile = (options: {
  size?: number;
  seed?: number;
  /** 0 to 255: how opaque the strongest speck is. */
  alpha?: number;
  /** "mono" = dark specks only, "both" = dark and light specks. */
  mode?: "mono" | "both";
  rgb?: [number, number, number];
}): string => {
  const { size = 256, seed = 1, alpha = 40, mode = "both", rgb } = options;
  const key = `${size}|${seed}|${alpha}|${mode}|${rgb?.join(",") ?? ""}`;
  const hit = cache.get(key);
  if (hit) {
    return hit;
  }
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return "";
  }
  const img = ctx.createImageData(size, size);
  const next = mulberry32(seed);
  for (let i = 0; i < size * size; i++) {
    const v = next();
    const light = mode === "both" && next() > 0.5;
    const c = rgb ?? (light ? [255, 255, 255] : [0, 0, 0]);
    img.data[i * 4] = c[0];
    img.data[i * 4 + 1] = c[1];
    img.data[i * 4 + 2] = c[2];
    img.data[i * 4 + 3] = Math.round(v * v * alpha);
  }
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL("image/png");
  cache.set(key, url);
  return url;
};

const decoded = new Set<string>();

/**
 * The tile as a URL that is safe to use as a CSS background: the render is held
 * until the browser has decoded it once, so the first frame cannot be captured
 * without its grain.
 */
export const useNoiseTile = (
  options: Parameters<typeof noiseTile>[0],
): string => {
  const url = noiseTile(options);
  const [handle] = useState(() =>
    decoded.has(url) ? null : delayRender("Decoding grain tile"),
  );
  useEffect(() => {
    if (handle === null) {
      return;
    }
    const img = new Image();
    img.src = url;
    img
      .decode()
      .catch(() => undefined)
      .then(() => {
        decoded.add(url);
        continueRender(handle);
      });
  }, [handle, url]);
  return url;
};
