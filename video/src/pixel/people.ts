import { PixelGrid } from "./raster";
import type { Palette, SpriteFrame } from "./sprites";

/**
 * Two people on a video call, as pixel-art webcam portraits (our own designs).
 * Head and shoulders on a 48 x 40 grid; the mouth has three poses for talking,
 * the eyes can blink. Rooms behind them are 80 x 45 (16:9) and sit under the bust.
 */

export const BUST_SIZE = { width: 48, height: 40 } as const;
export const ROOM_SIZE = { width: 80, height: 45 } as const;

export type Mouth = 0 | 1 | 2;
export type Person = "host" | "guest";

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

/* --------------------------------------------------------------- people -- */

export const PEOPLE_PALETTE: Record<Person, Palette> = {
  // The person recording: headset, dark hair, the brand's red sweater.
  host: {
    k: "#1b1612",
    s: "#e6b48f",
    S: "#c58b68",
    h: "#3a2a20",
    H: "#5b4434",
    c: "#d8433f",
    C: "#a8302f",
    w: "#f3ede4",
    e: "#2a201a",
    m: "#7a2f2a",
    p: "#2b2d33",
    P: "#4a4e57",
  },
  // The person on the call: long auburn hair, a blue blouse.
  guest: {
    k: "#1b1612",
    s: "#f0c3a0",
    S: "#d29a78",
    h: "#9a4a26",
    H: "#c46a3a",
    c: "#4f7fd1",
    C: "#3b62a8",
    w: "#f6f1ea",
    e: "#2a201a",
    m: "#8a3a36",
    p: "#2b2d33",
    P: "#4a4e57",
  },
};

export const personFrame = (who: Person, mouth: Mouth, blink: boolean): SpriteFrame =>
  memo(`${who}|${mouth}|${blink}`, () => {
    const g = new PixelGrid(BUST_SIZE.width, BUST_SIZE.height);
    const cx = 24;

    // Long hair falls behind the head and onto the shoulders.
    if (who === "guest") {
      g.ellipse(cx, 19, 12.5, 13, "h");
      g.rect(12, 19, 25, 13, "h");
      g.ellipse(cx, 31, 12.5, 3, "h");
    }

    // Shoulders and chest, shaded on the right.
    g.ellipse(cx, 41, 18, 9.5, "c");
    g.recolor("c", "C", (x, y) => x > 33 || y > 38);
    // Neck, with the shadow of the chin.
    g.rect(21, 25, 7, 7, "s");
    g.rect(21, 25, 7, 2, "S");
    if (who === "host") {
      // Crew-neck collar of a T-shirt under the sweater.
      g.ellipse(cx, 32.5, 4.5, 1.6, "w");
    } else {
      // A V neck.
      g.line(20, 31, 24, 35, "s");
      g.line(28, 31, 24, 35, "s");
      g.rect(22, 31, 5, 3, "s");
    }

    // Head and ears.
    g.ellipse(cx, 16.5, 8.4, 10, "s");
    g.ellipse(15.6, 18, 1.5, 2, "s");
    g.ellipse(32.4, 18, 1.5, 2, "s");
    // Shade along the right cheek and under the jaw.
    g.recolor("s", "S", (x, y) => (x >= 31 && y >= 10 && y <= 24) || (y === 26 && x > 19 && x < 29));

    // Hair.
    if (who === "host") {
      g.ellipse(cx, 10.5, 9.2, 5.6, "h");
      g.rect(15, 10, 2, 6, "h");
      g.rect(31, 10, 2, 5, "h");
      g.recolor("h", "H", (x, y) => y <= 7 && x >= 20 && x <= 27);
    } else {
      // A fringe swept to one side, and the hair framing the face.
      g.ellipse(cx, 10, 9.6, 5.8, "h");
      g.line(16, 11, 22, 13, "h", 0.8);
      g.rect(15, 10, 3, 14, "h");
      g.rect(31, 10, 3, 14, "h");
      g.recolor("h", "H", (x, y) => (y <= 8 && x >= 18 && x <= 25) || (x === 16 && y > 14 && y < 22));
    }

    // Brows, eyes, nose.
    g.rect(19, 15, 3, 1, "h");
    g.rect(26, 15, 3, 1, "h");
    if (blink) {
      g.rect(19, 18, 3, 1, "S");
      g.rect(26, 18, 3, 1, "S");
    } else {
      g.rect(20, 17, 2, 2, "e");
      g.rect(26, 17, 2, 2, "e");
      g.set(20, 17, "w");
      g.set(26, 17, "w");
    }
    g.rect(24, 20, 1, 2, "S");

    // Mouth: closed, half open, open.
    if (mouth === 0) {
      g.rect(22, 23, 5, 1, "m");
    } else if (mouth === 1) {
      g.rect(22, 23, 5, 2, "m");
      g.rect(23, 23, 3, 1, "w");
    } else {
      g.rect(22, 22, 5, 4, "m");
      g.rect(23, 22, 3, 1, "w");
      g.rect(23, 25, 3, 1, "S");
    }

    // The headset of the person recording: band, ear cups and a microphone boom.
    if (who === "host") {
      for (let a = Math.PI * 1.05; a <= Math.PI * 1.95; a += 0.04) {
        g.set(cx + Math.cos(a) * 10.4, 15 + Math.sin(a) * 10.8, "p");
      }
      g.rect(13, 14, 3, 7, "p");
      g.rect(32, 14, 3, 7, "p");
      g.rect(13, 15, 1, 5, "P");
      g.line(15, 21, 20, 25, "p");
      g.rect(20, 24, 2, 2, "P");
    }

    g.outline("k", []);
    return g.rows();
  });

/* ---------------------------------------------------------------- rooms -- */

export const ROOM_PALETTE: Record<Person, Palette> = {
  host: {
    a: "#3e4a57",
    A: "#34404c",
    b: "#6e4b30",
    B: "#553a25",
    r: "#c2463f",
    y: "#d9a440",
    t: "#3f8f86",
    g: "#4f8a4a",
    G: "#3a6b39",
    o: "#b5653a",
    l: "#f2e0b0",
  },
  guest: {
    a: "#6b5a4d",
    A: "#5c4d42",
    b: "#e9e1d2",
    B: "#cfc5b3",
    r: "#9fc6e6",
    y: "#dcecf6",
    t: "#7a8f5a",
    g: "#4f8a4a",
    G: "#3a6b39",
    o: "#a0522d",
    l: "#ffe6a8",
  },
};

/** The room behind each person, softly out of focus the way a webcam sees it. */
export const roomFrame = (who: Person): SpriteFrame =>
  memo(`room|${who}`, () => {
    const g = new PixelGrid(ROOM_SIZE.width, ROOM_SIZE.height);
    g.rect(0, 0, 80, 45, "a");
    // A darker band at the bottom: the back of the chair and the desk.
    g.rect(0, 38, 80, 7, "A");

    if (who === "host") {
      // A bookshelf on the left with two rows of books.
      g.rect(3, 6, 20, 30, "B");
      g.rect(4, 7, 18, 28, "b");
      g.rect(4, 20, 18, 1, "B");
      const colours = ["r", "y", "t", "r", "y", "t", "y", "r"];
      colours.forEach((c, i) => {
        g.rect(5 + i * 2, 12 + (i % 3), 2, 8 - (i % 3), c);
        g.rect(5 + i * 2, 25 + ((i + 1) % 2), 2, 9 - ((i + 1) % 2), colours[(i + 3) % colours.length]);
      });
      // A plant on the right.
      g.rect(66, 30, 7, 6, "o");
      g.ellipse(69.5, 25, 6, 6, "g");
      g.ellipse(67, 22, 3, 3.5, "G");
      g.ellipse(72.5, 21, 2.5, 3, "G");
      // A framed picture.
      g.rect(56, 7, 12, 9, "B");
      g.rect(57, 8, 10, 7, "l");
      g.rect(57, 12, 10, 3, "t");
    } else {
      // A window on the right with a pale sky, and a lamp on the left.
      g.rect(52, 4, 24, 26, "B");
      g.rect(53, 5, 22, 24, "r");
      g.rect(53, 16, 22, 1, "b");
      g.rect(63, 5, 1, 24, "b");
      g.ellipse(58, 10, 3, 1.4, "y");
      g.ellipse(70, 21, 3.5, 1.4, "y");
      g.rect(5, 24, 8, 1, "o");
      g.rect(8, 24, 2, 12, "o");
      g.ellipse(9, 20, 5, 4, "l");
      g.rect(4, 16, 11, 4, "l");
      // A small plant on the sill.
      g.rect(56, 26, 5, 4, "o");
      g.ellipse(58.5, 23, 3.5, 3, "g");
    }
    return g.rows();
  });
