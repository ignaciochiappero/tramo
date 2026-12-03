import { loadFont as loadAnton } from "@remotion/google-fonts/Anton";
import { loadFont as loadBigShoulders } from "@remotion/google-fonts/BigShoulders";
import { loadFont as loadGeist } from "@remotion/google-fonts/Geist";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadVT323 } from "@remotion/google-fonts/VT323";
import { loadFont as loadYellowtail } from "@remotion/google-fonts/Yellowtail";

// "latin-ext" is not needed: Spanish accents and inverted marks live in "latin".
const anton = loadAnton("normal", { weights: ["400"], subsets: ["latin"] });
const yellowtail = loadYellowtail("normal", {
  weights: ["400"],
  subsets: ["latin"],
});
const vt323 = loadVT323("normal", { weights: ["400"], subsets: ["latin"] });
const inter = loadInter("normal", {
  weights: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
});
// Tramo's own faces: Big Shoulders for titles and big numbers, Geist for the rest.
const bigShoulders = loadBigShoulders("normal", { weights: ["700", "800", "900"], subsets: ["latin"] });
const geist = loadGeist("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] });
const jetbrainsMono = loadJetBrainsMono("normal", {
  weights: ["400", "500", "700"],
  subsets: ["latin"],
});

export const FONT = {
  /** Headlines, always caps. */
  display: anton.fontFamily,
  /** One-word script accents. */
  script: yellowtail.fontFamily,
  /** Red phosphor terminal. */
  terminal: vt323.fontFamily,
  /** App UI and small print. */
  ui: inter.fontFamily,
  /** App UI monospace. */
  mono: jetbrainsMono.fontFamily,
  /** Tramo's poster face: titles and big numbers. */
  poster: bigShoulders.fontFamily,
  /** Tramo's UI face. */
  app: geist.fontFamily,
} as const;

export const waitForFonts = (): Promise<unknown> =>
  Promise.all([
    anton.waitUntilDone(),
    yellowtail.waitUntilDone(),
    vt323.waitUntilDone(),
    inter.waitUntilDone(),
    jetbrainsMono.waitUntilDone(),
    bigShoulders.waitUntilDone(),
    geist.waitUntilDone(),
  ]);
