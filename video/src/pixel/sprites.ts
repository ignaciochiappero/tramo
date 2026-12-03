import { BROADCAST } from "../theme";
import { PixelGrid } from "./raster";

export type SpriteFrame = ReadonlyArray<string>;
export type Palette = Readonly<Record<string, string>>;

const cache = new Map<string, SpriteFrame>();
const memo = (key: string, build: () => SpriteFrame): SpriteFrame => {
  const hit = cache.get(key);
  if (hit) {
    return hit;
  }
  const made = build();
  cache.set(key, made);
  return made;
};

/* ------------------------------------------------------------------ crab -- */

export const CRAB_PALETTE: Palette = {
  k: BROADCAST.ink,
  r: BROADCAST.red,
  o: "#FF9C8F",
  w: "#FFF8EA",
};

export const CRAB_SIZE = { width: 33, height: 22 } as const;

/**
 * The Rust build's mascot: a small, quick crab (our own design).
 * `legs` alternates the walking pose, `claws` 0 = shut, 1 = open, `blink` shuts the eyes.
 */
export const crabFrame = (
  legs: 0 | 1,
  claws: 0 | 1,
  blink: boolean,
): SpriteFrame =>
  memo(`crab|${legs}|${claws}|${blink}`, () => {
    const W = CRAB_SIZE.width;
    const g = new PixelGrid(W, CRAB_SIZE.height);
    const mx = (x: number) => W - 1 - x;
    const both = (draw: (m: (x: number) => number) => void) => {
      draw((x) => x);
      draw(mx);
    };

    // Legs, three a side, lifting in alternation.
    const legDefs = [
      { hip: [9, 15], knee: [5, 16], foot: [3, 19] },
      { hip: [10, 16], knee: [7, 18], foot: [6, 20] },
      { hip: [12, 17], knee: [11, 19], foot: [10, 20] },
    ] as const;
    both((m) => {
      legDefs.forEach((leg, i) => {
        const lift = (i + legs) % 2 === 0 ? -1 : 0;
        g.line(
          m(leg.hip[0]),
          leg.hip[1],
          m(leg.knee[0]),
          leg.knee[1] + lift,
          "r",
        );
        g.line(
          m(leg.knee[0]),
          leg.knee[1] + lift,
          m(leg.foot[0]),
          leg.foot[1] + lift,
          "r",
        );
      });
    });

    // Arms and claws.
    both((m) => {
      g.line(m(8), 13, m(5), 10, "r", 0.7);
      g.ellipse(m(4.5), 6, 3.6, 3.3, "r");
    });
    // The pincer: a slot from the top. One pixel wide reads as shut once outlined.
    if (claws === 1) {
      both((m) => {
        g.rect(Math.min(m(3), m(6)), 2, 4, 2, ".");
        g.rect(Math.min(m(4), m(5)), 4, 2, 2, ".");
      });
    } else {
      both((m) => {
        g.rect(m(4.5) < W / 2 ? 4 : mx(4), 2, 1, 4, ".");
      });
    }

    // Body.
    g.ellipse(16, 14, 8.6, 5.2, "r");

    // Eye stalks and eyes.
    both((m) => {
      g.rect(Math.min(m(13), m(13)), 7, 1, 3, "r");
      const ex = Math.min(m(12), m(14));
      if (blink) {
        g.rect(ex, 5, 3, 2, "r");
      } else {
        g.rect(ex, 4, 3, 3, "w");
      }
    });

    g.outline("k");

    // Details drawn after the outline so they stay one pixel.
    if (blink) {
      g.rect(12, 5, 3, 1, "k");
      g.rect(mx(14), 5, 3, 1, "k");
    } else {
      g.set(14, 5, "k");
      g.set(mx(14), 5, "k");
    }
    // Smile.
    g.set(14, 16, "k")
      .set(15, 17, "k")
      .set(16, 17, "k")
      .set(17, 17, "k")
      .set(18, 16, "k");
    // Shell highlight and claw highlights.
    g.line(10, 12, 13, 10, "o");
    g.set(3, 7, "o").set(3, 8, "o");
    g.set(mx(6), 7, "o").set(mx(6), 8, "o");

    return g.rows();
  });

/* ----------------------------------------------------------------- snake -- */

export const SNAKE_PALETTE: Palette = {
  k: BROADCAST.ink,
  g: BROADCAST.mustard,
  o: "#F8E6B4",
  t: BROADCAST.red,
};

export const SNAKE_SIZE = { width: 52, height: 22 } as const;
export const SNAKE_FRAMES = 4;

/**
 * The old build's mascot: a snake hauling its load (our own design).
 * Four frames make one slither cycle; the tongue flicks on the first two.
 */
export const snakeFrame = (index: number): SpriteFrame =>
  memo(`snake|${index % SNAKE_FRAMES}`, () => {
    const i = index % SNAKE_FRAMES;
    const g = new PixelGrid(SNAKE_SIZE.width, SNAKE_SIZE.height);
    const phase = (i / SNAKE_FRAMES) * Math.PI * 2;
    const yAt = (s: number) =>
      13 +
      (1.3 + 2.6 * Math.min(1, s * 2.2)) *
        Math.sin(s * Math.PI * 3.1 - phase) *
        (1 - 0.45 * s);
    const rAt = (s: number) => 0.8 + 1.9 * Math.min(1, s * 3);

    // Body: round dots along the wave, thin at the tail.
    const steps = 140;
    for (let n = 0; n <= steps; n++) {
      const s = n / steps;
      g.ellipse(3 + s * 33, yAt(s), rAt(s), rAt(s), "g");
    }
    // Head: wider than the neck and held a little higher.
    const hy = Math.round(yAt(1) - 1.6);
    g.line(36, yAt(1), 39, hy, "g", 2.6);
    g.ellipse(41.5, hy, 4.6, 3.3, "g");
    g.ellipse(45, hy + 0.6, 2.2, 2.2, "g");

    // Tongue: forked, flicking.
    if (i < 2) {
      g.line(48, hy + 1, 50, hy + 1, "t");
      g.set(51, hy, "t").set(51, hy + 2, "t");
    } else {
      g.set(48, hy + 1, "t");
    }

    // Lighter belly: the lowest pixel of every column of the body.
    for (let x = 0; x < SNAKE_SIZE.width; x++) {
      for (let y = SNAKE_SIZE.height - 1; y >= 0; y--) {
        if (g.get(x, y) === "g") {
          g.set(x, y, "o");
          break;
        }
      }
    }

    g.outline("k", ["t"]);

    // Markings along the back: a light spot every few pixels of body.
    for (let n = 14; n < steps - 6; n += 16) {
      const s = n / steps;
      const x = Math.round(3 + s * 33);
      const y = Math.round(yAt(s) - rAt(s) + 1);
      if (g.get(x, y) === "g" && g.get(x + 1, y) === "g") {
        g.set(x, y, "o").set(x + 1, y, "o");
      }
    }
    // Eye: two light pixels with a pupil, looking where it is going.
    g.set(42, hy - 2, "o")
      .set(43, hy - 2, "o")
      .set(42, hy - 1, "o")
      .set(43, hy - 1, "k");
    return g.rows();
  });

/* ----------------------------------------------------------------- crate -- */

export const CRATE_PALETTE: Palette = {
  k: BROADCAST.ink,
  b: "#CDA76C",
  d: "#93703C",
  l: BROADCAST.paper,
};

export const CRATE_SIZE = { width: 18, height: 14 } as const;

/** A shipping crate with a paper label; the label text is set over it in type. */
export const crateFrame = (): SpriteFrame =>
  memo("crate", () => {
    const { width: W, height: H } = CRATE_SIZE;
    const g = new PixelGrid(W, H);
    g.rect(1, 1, W - 2, H - 2, "b");
    // Frame boards.
    g.rect(1, 1, W - 2, 2, "d");
    g.rect(1, H - 3, W - 2, 2, "d");
    g.rect(1, 1, 2, H - 2, "d");
    g.rect(W - 3, 1, 2, H - 2, "d");
    // Label.
    g.rect(4, 4, W - 8, H - 8, "l");
    g.outline("k");
    // Nails.
    g.set(2, 2, "k")
      .set(W - 3, 2, "k")
      .set(2, H - 3, "k")
      .set(W - 3, H - 3, "k");
    return g.rows();
  });

export const CART_SIZE = { width: 26, height: 9 } as const;

/** The flat cart the crates ride on. `wheel` 0 to 3 turns the wheels. */
export const cartFrame = (wheel: number): SpriteFrame =>
  memo(`cart|${wheel % 4}`, () => {
    const { width: W, height: H } = CART_SIZE;
    const g = new PixelGrid(W, H);
    g.rect(1, 1, W - 2, 2, "d");
    g.ellipse(6, 5.5, 2.6, 2.6, "b");
    g.ellipse(W - 7, 5.5, 2.6, 2.6, "b");
    g.outline("k");
    // One light pixel travels round each hub so the wheels read as turning.
    const spoke = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ][wheel % 4];
    for (const cx of [6, W - 7]) {
      g.set(cx, 5.5, "d").set(cx + spoke[0], Math.round(5.5) + spoke[1], "l");
    }
    return g.rows();
  });

/* ------------------------------------------------------------- one file -- */

export const FILE_PALETTE: Palette = {
  k: BROADCAST.ink,
  l: "#FFF8EA",
  r: BROADCAST.red,
  d: "#D8CDB4",
};

export const FILE_SIZE = { width: 12, height: 15 } as const;

/** The single executable the crates collapse into: a sheet with a folded corner. */
export const fileFrame = (): SpriteFrame =>
  memo("file", () => {
    const { width: W, height: H } = FILE_SIZE;
    const g = new PixelGrid(W, H);
    g.rect(1, 1, W - 2, H - 2, "l");
    // Folded corner.
    g.rect(W - 4, 1, 3, 3, ".");
    g.set(W - 4, 1, "d")
      .set(W - 4, 2, "d")
      .set(W - 4, 3, "d")
      .set(W - 3, 3, "d")
      .set(W - 2, 3, "d");
    g.outline("k");
    g.set(W - 3, 2, "k").set(W - 2, 2, ".");
    // A red band where an icon would sit, and two text lines.
    g.rect(3, 6, 6, 2, "r");
    g.rect(3, 9, 6, 1, "d");
    g.rect(3, 11, 4, 1, "d");
    return g.rows();
  });
