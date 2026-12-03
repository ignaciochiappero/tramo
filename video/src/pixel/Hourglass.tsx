import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { BROADCAST } from "../theme";
import { Sprite } from "./Sprite";
import type { Palette, SpriteFrame } from "./sprites";

/** Our own pixel hourglass (13×19): ink frame, brass caps, sand that runs down. */
const W = 13;
const H = 19;
const MID = 6;

const PALETTE: Palette = {
  k: BROADCAST.ink,
  m: BROADCAST.mustard,
  s: "#C98A2B",
  w: "#FFF8EA",
};

const cache = new Map<number, SpriteFrame>();

/** `level` 0 to 4: how much sand has run into the lower bulb. */
const hourglassFrame = (level: number): SpriteFrame => {
  const hit = cache.get(level);
  if (hit) {
    return hit;
  }
  const rows: string[] = [];
  for (let y = 0; y < H; y++) {
    const row = Array.from({ length: W }, () => ".");
    if (y <= 1 || y >= H - 2) {
      for (let x = 0; x < W; x++) {
        row[x] = y === 0 || y === H - 1 ? "k" : "m";
      }
    } else {
      const d = Math.abs(y - 9);
      const half = 1 + Math.floor((d * 4) / 7);
      row[MID - half] = "k";
      row[MID + half] = "k";
      for (let x = MID - half + 1; x < MID + half; x++) {
        const top = y < 9 && y >= 9 - (5 - level);
        const bottom = y > 9 && y >= H - 3 - level;
        if (top || bottom) {
          row[x] = "s";
        }
      }
      if (y === 4 || y === 13) {
        row[MID - half + 1] = row[MID - half + 1] === "s" ? "s" : "w";
      }
    }
    // The stream through the neck while sand is still on top.
    if (level < 4 && y >= 9 && y < H - 3 - level) {
      row[MID] = "s";
    }
    rows.push(row.join(""));
  }
  cache.set(level, rows);
  return rows;
};

/** The hourglass, running: the sand falls, then it flips and starts over. */
export const Hourglass: React.FC<{
  readonly pixel?: number;
  /** Seconds a full run takes. */
  readonly period?: number;
  readonly style?: React.CSSProperties;
}> = ({ pixel = 10, period = 2.4, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = (frame / fps / period) % 1;
  const flipping = t > 0.86;
  const level = Math.min(4, Math.floor((t / 0.86) * 5));
  return (
    <Sprite
      frame={hourglassFrame(flipping ? 4 : level)}
      palette={PALETTE}
      pixel={pixel}
      style={{ rotate: flipping ? `${((t - 0.86) / 0.14) * 180}deg` : undefined, ...style }}
    />
  );
};
