import type React from "react";
import type { TimedScene } from "../compositions/timeline";
import type { CrtBurst, CrtLook } from "../crt/params";
import type { Viewport } from "../studio/CameraRig";
import type { Lang } from "../theme";

export type SceneProps = {
  readonly scene: TimedScene;
  readonly lang: Lang;
};

/** One sound, placed on a frame relative to the start of its scene. */
export type Sfx = {
  readonly at: number;
  /** File name inside `public/sfx`. */
  readonly file: string;
  readonly volume: number;
};

export type LookCue = {
  /** Frame relative to the scene on which the look starts. */
  readonly at: number;
  readonly look: CrtLook;
  /** "channel" plays a channel change (static, tear, clunk); "cut" does not. */
  readonly enter: "channel" | "cut";
};

/**
 * A scene of the film: its picture, the looks it passes through, its sounds,
 * and any extra faults of the tube. `looks`, `sfx` and the component all derive
 * their frames from the same plan, so picture and sound cannot drift apart.
 */
export type SceneModule = {
  readonly Component: React.FC<SceneProps>;
  readonly looks: (scene: TimedScene, lang: Lang) => LookCue[];
  readonly sfx: (scene: TimedScene, lang: Lang) => Sfx[];
  readonly bursts?: (scene: TimedScene, lang: Lang) => CrtBurst[];
};

/** Keeps captions and the app clear of the tube's rounded corners (about 6%). */
export const SAFE = { x: 124, y: 70 } as const;

/** Region the app is filmed in when a lower third sits under it. */
export const STUDIO_VIEWPORT: Viewport = {
  x: 0,
  y: 0,
  width: 1920,
  height: 850,
};

const TYPE_KEYS = 8;

/**
 * Typewriter keys under typed text: one strike every few characters, cycling
 * through the eight samples so the same key never sounds twice in a row.
 */
export const typeKeys = (
  at: number,
  text: string,
  cps: number,
  fps: number,
  options: { volume?: number; every?: number; seed?: number } = {},
): Sfx[] => {
  const { volume = 0.22, every = 3, seed = 0 } = options;
  const out: Sfx[] = [];
  let strike = 0;
  for (let i = 0; i < text.length; i += every) {
    if (text[i] === " ") {
      continue;
    }
    // A step of 3 through 8 samples visits every key before repeating one.
    const key = ((strike * 3 + seed) % TYPE_KEYS) + 1;
    out.push({
      at: at + Math.round((i / cps) * fps),
      file: `type_key_${key}.wav`,
      // Small level changes keep a run of keys from sounding like a machine.
      volume: volume * (0.8 + 0.2 * ((strike * 7 + seed) % 3) * 0.5),
    });
    strike++;
  }
  return out;
};

/** Split-flap ticks under a rolling number, slowing as it lands. */
export const counterTicks = (
  at: number,
  frames: number,
  options: { volume?: number; seed?: number } = {},
): Sfx[] => {
  const { volume = 0.2, seed = 0 } = options;
  const out: Sfx[] = [];
  let f = 0;
  let i = 0;
  while (f < frames) {
    out.push({
      at: at + Math.round(f),
      file: `counter_tick_${((i * 5 + seed) % 6) + 1}.wav`,
      volume: volume * (0.75 + 0.25 * ((i + seed) % 2)),
    });
    // Three frames apart at first, eight by the end.
    f += 3 + 5 * (f / frames) ** 2;
    i++;
  }
  return out;
};

export const whoosh = (at: number, n = 0, volume = 0.1): Sfx => ({
  at: Math.max(0, at - 4),
  file: `whoosh_fast_${(n % 3) + 1}.wav`,
  volume,
});

export const click = (at: number, n = 0): Sfx => ({
  at,
  file: `mouse_click_${(n % 2) + 1}.wav`,
  volume: 0.45,
});

/** Sub line of each STUDIO scene's lower third: one more true thing about the app. */
export const STUDIO_COPY: Record<Lang, Record<"S1" | "S5" | "S6" | "S7" | "S8" | "S9", string>> = {
  en: {
    S1: "Project, team task and a note. The clock does the rest.",
    S5: "Anyone who tracks time can add one.",
    S6: "This week, 4 or 12 weeks, or any range up to a year.",
    S7: "Project, person and dates, in that order.",
    S8: "Filters apply on their own. No button to press.",
    S9: "The floating clock works in desktop Chrome and Edge.",
  },
  es: {
    S1: "Proyecto, tarea del equipo y una nota. El reloj hace el resto.",
    S5: "Cualquiera que registra horas puede crear una.",
    S6: "Esta semana, 4 o 12 semanas, o el rango que quieras, hasta un año.",
    S7: "Proyecto, persona y fechas, en ese orden.",
    S8: "Los filtros se aplican solos, sin botón.",
    S9: "El reloj flotante funciona en Chrome y Edge de escritorio.",
  },
};
