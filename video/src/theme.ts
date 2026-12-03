/** Design tokens for the three looks of the film (see DIRECTION.md). */

export const BROADCAST = {
  paper: "#EFE6D2",
  paperShade: "#E2D6BC",
  ink: "#17140F",
  inkSoft: "#4A4338",
  red: "#F23B4C",
  redHot: "#FF5A4E",
  mustard: "#E2A83A",
} as const;

/** Green phosphor, leaning to Tramo's lime: the Tramógrafo's own tube. */
export const TERMINAL = {
  bg: "#050704",
  phosphor: "#B8F25A",
  dim: "#6E9A32",
  faint: "#24330F",
  hot: "#EEFFD2",
} as const;

/** Tramo's own colours (its default theme, Lima on dark). */
export const TRAMO = {
  lime: "#c5ef5a",
  onLime: "#171a0c",
  ground: "#161713",
  surface: "#20211c",
  raised: "#2a2b25",
  ink: "#f7f7f0",
} as const;

export const BRAND = {
  bg: "#0b0c0f",
  red: "#ff5a4e",
  redDeep: "#F23B4C",
  redLight: "#FF6A55",
  ink: "#F5F5F7",
} as const;

export const VIDEO = {
  width: 1920,
  height: 1080,
  fps: 60,
} as const;

export type Lang = "en" | "es";

/** Colour the screen throws on the room in each look of the tube (tints the spill pass of the set). */
export const LOOK_GLOW = {
  broadcast: "#F3E7CF",
  terminal: "#A8E64A",
  studio: "#B8C4E0",
  clean: "#FFFFFF",
} as const;
