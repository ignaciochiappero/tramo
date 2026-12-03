import { staticFile } from "remotion";
import script from "../../script/script.json";
import type { Lang } from "../theme";

export type ScriptLine = {
  readonly id: string;
  readonly scene: string;
  readonly vo: Record<Lang, string>;
  readonly captions: Record<Lang, ReadonlyArray<string>>;
};

export const SCRIPT_LINES = script.lines as ReadonlyArray<ScriptLine>;

/**
 * Which recording is used for line A2c. A second take (`A2c_alt5`) may exist;
 * switch it here and nowhere else.
 */
export const A2C_AUDIO_ID = "A2c";

const audioIdFor = (lineId: string): string =>
  lineId === "A2c" ? A2C_AUDIO_ID : lineId;

export const FPS = 60;

/** Seconds of the opening before the first voice line (the set switching on). */
const LEAD_IN_S = 1.6;
/** The music starts on the first frame after the picture has opened. */
const MUSIC_START_S = 0.95;
/** Seconds after the last voice line: the final card holds, then pull back, switch off, black. */
const TAIL_S = 3.4;
/** Breath between the cut into a scene and its first word. */
const SCENE_LEAD_S = 0.3;
/** Pause between two lines of the same scene. */
const INNER_GAP_S = 0.75;
/**
 * A scene ends this long after its last word at the earliest, and at the latest:
 * room to read what is on screen before the channel changes (DIRECTION.md, pacing).
 */
const MIN_GAP_S = 0.9;
const MAX_GAP_S = 1.5;
/**
 * Shortest a scene may be, in seconds, whatever its voice line. Each idea needs
 * about 5 to 7 s on screen to be read; the call in S5 plays a whole exchange.
 */
const MIN_SCENE_S: Readonly<Record<string, number>> = {
  S1: 9.5,
  S2: 6,
  S4: 12,
  S5: 7,
  S6: 7.5,
  S7: 8.5,
  S8: 7,
  S9: 6.5,
};
const DEFAULT_MIN_SCENE_S = 4.5;
/** Speaking rate assumed for a line that has no recording yet. */
const FALLBACK_WORDS_PER_S = 2.9;
/**
 * Silent cut (no voice-over): each line lasts as long as reading its script text
 * at this calmer rate. The text is never heard; it is the beat sheet the scenes
 * cue their actions on, and the captions carry the message on screen.
 */
const SILENT_WORDS_PER_S = 2.7;

export type TimedWord = {
  readonly text: string;
  /** Frame the word starts on, relative to the start of its line. */
  readonly frame: number;
};

export type TimedLine = {
  readonly id: string;
  readonly audioId: string;
  readonly text: string;
  readonly captions: ReadonlyArray<string>;
  /** Start of the voice, relative to the start of the scene. */
  readonly from: number;
  /** Length of the voice itself, without any gap. */
  readonly durationInFrames: number;
  readonly words: ReadonlyArray<TimedWord>;
  /** True when the timing is a word-count estimate, not the recorded voice. */
  readonly estimated: boolean;
};

export type TimedScene = {
  readonly id: string;
  /** Absolute frame of the cut into the scene. */
  readonly from: number;
  readonly durationInFrames: number;
  readonly lines: ReadonlyArray<TimedLine>;
  /** True when the cut out of the scene lands on a beat of the music. */
  readonly endsOnBeat: boolean;
};

export type Timeline = {
  readonly fps: number;
  readonly totalFrames: number;
  readonly scenes: ReadonlyArray<TimedScene>;
  readonly musicStart: number;
  /** Seconds into the music file where playback starts (a downbeat). */
  readonly musicOffsetS: number;
  readonly musicFile: string;
  /** Absolute frames of the beats of the music. */
  readonly beats: ReadonlyArray<number>;
  /** Where the voice files come from: processed copies, the dry takes, or nowhere yet. */
  readonly voice: "processed" | "dry" | "none";
};

type RawWord = Record<string, unknown>;
type RawLine = Record<string, unknown> & { words?: RawWord[] };

const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

/** `timing.json` per language and line, whatever the exact nesting. */
const findLine = (doc: unknown, lang: Lang, id: string): RawLine | null => {
  if (!doc || typeof doc !== "object") {
    return null;
  }
  const d = doc as Record<string, unknown>;
  const byLang = (d[lang] ?? (d.lines as Record<string, unknown>)?.[lang]) as
    | Record<string, unknown>
    | unknown[]
    | undefined;
  if (Array.isArray(byLang)) {
    return (
      (byLang.find(
        (e) => (e as RawLine)?.id === id || (e as RawLine)?.line === id,
      ) as RawLine) ?? null
    );
  }
  const hit = byLang?.[id];
  return hit && typeof hit === "object" ? (hit as RawLine) : null;
};

const readLine = (
  raw: RawLine | null,
  fps: number,
): { seconds: number; words: TimedWord[] } | null => {
  if (!raw) {
    return null;
  }
  const seconds =
    num(raw.durationSec) ??
    num(raw.duration_s) ??
    num(raw.duration) ??
    num(raw.seconds);
  if (seconds === null) {
    return null;
  }
  const words: TimedWord[] = [];
  for (const w of Array.isArray(raw.words) ? raw.words : []) {
    const text = (w.word ?? w.text ?? w.w) as unknown;
    const start = num(w.start) ?? num(w.start_s) ?? num(w.s) ?? num(w.t);
    if (typeof text === "string" && start !== null) {
      words.push({ text: text.trim(), frame: Math.round(start * fps) });
    }
  }
  return { seconds, words };
};

/** Evenly spaced words for a line that has no measured word times. */
const spreadWords = (text: string, frames: number): TimedWord[] => {
  const tokens = text.split(/\s+/).filter(Boolean);
  return tokens.map((t, i) => ({
    text: t,
    frame: Math.round((i / tokens.length) * frames * 0.96),
  }));
};

const fetchJson = async (path: string): Promise<unknown | null> => {
  try {
    const res = await fetch(staticFile(path));
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
};

type BeatsFile = {
  recommendation?: { track?: string; start_offset_s?: number };
  tracks?: Record<
    string,
    { file?: string; beat_times_s_first_90s?: number[] }
  >;
};

/**
 * Builds the timeline for one language.
 *
 * Every scene is as long as its voice lines plus a small gap. The gap after a
 * scene is chosen between 0.2 s and 0.45 s so that the cut lands on a beat of
 * the music whenever one falls in that window.
 *
 * Voice timing comes from `public/vo/timing.json`. While that file is missing,
 * or for a line it does not cover, the length is ESTIMATED from the word count
 * (2.9 words per second) and the line is flagged `estimated`.
 */
export const loadTimeline = async (
  lang: Lang,
  options: { readonly silent?: boolean } = {},
): Promise<Timeline> => {
  const fps = FPS;
  const silent = options.silent === true;
  const [timing, beatsDoc, processed] = await Promise.all([
    silent ? Promise.resolve(null) : fetchJson("vo/timing.json"),
    fetchJson("music/beats.json") as Promise<BeatsFile | null>,
    silent ? Promise.resolve(null) : fetchJson("vo-fx/manifest.json"),
  ]);

  const trackId = beatsDoc?.recommendation?.track ?? "malt_shop_bop";
  const track = beatsDoc?.tracks?.[trackId];
  const musicOffsetS = beatsDoc?.recommendation?.start_offset_s ?? 0;
  const musicStart = Math.round(MUSIC_START_S * fps);
  const beatSeconds = (track?.beat_times_s_first_90s ?? [])
    .map((b) => MUSIC_START_S + (b - musicOffsetS))
    .filter((b) => b >= MUSIC_START_S);

  const sceneIds = [...new Set(SCRIPT_LINES.map((l) => l.scene))];
  const scenes: TimedScene[] = [];
  let anyMeasured = false;
  let cursorS = 0;

  sceneIds.forEach((sceneId, sceneIndex) => {
    const sceneStartS = cursorS;
    const sceneStartF = Math.round(sceneStartS * fps);
    let t = sceneStartS + (sceneIndex === 0 ? LEAD_IN_S : SCENE_LEAD_S);
    const lines: TimedLine[] = [];

    for (const line of SCRIPT_LINES.filter((l) => l.scene === sceneId)) {
      const audioId = audioIdFor(line.id);
      const measured = readLine(findLine(timing, lang, audioId), fps);
      const text = line.vo[lang];
      const seconds =
        measured?.seconds ??
        Math.max(
          1.2,
          text.split(/\s+/).length /
            (silent ? SILENT_WORDS_PER_S : FALLBACK_WORDS_PER_S),
        );
      const frames = Math.round(seconds * fps);
      if (measured) {
        anyMeasured = true;
      }
      lines.push({
        id: line.id,
        audioId,
        text,
        captions: line.captions[lang],
        from: Math.round(t * fps) - sceneStartF,
        durationInFrames: frames,
        words:
          measured && measured.words.length > 0
            ? measured.words
            : spreadWords(text, frames),
        estimated: !measured,
      });
      t += seconds + INNER_GAP_S;
    }

    const voiceEndS = t - INNER_GAP_S;
    const isLast = sceneIndex === sceneIds.length - 1;
    // The earliest the scene may end: after a pause to read, and not before its minimum length.
    const earliest = Math.max(
      voiceEndS + MIN_GAP_S,
      sceneStartS + (MIN_SCENE_S[sceneId] ?? DEFAULT_MIN_SCENE_S),
    );
    let endS = earliest;
    let endsOnBeat = false;
    if (isLast) {
      endS = voiceEndS + TAIL_S;
    } else {
      const beat = beatSeconds.find(
        (b) => b >= earliest && b <= earliest + (MAX_GAP_S - MIN_GAP_S),
      );
      if (beat !== undefined) {
        endS = beat;
        endsOnBeat = true;
      }
    }
    const endF = Math.round(endS * fps);
    scenes.push({
      id: sceneId,
      from: sceneStartF,
      durationInFrames: endF - sceneStartF,
      lines,
      endsOnBeat,
    });
    cursorS = endF / fps;
  });

  const last = scenes[scenes.length - 1];
  const hasProcessed =
    processed !== null &&
    typeof processed === "object" &&
    Array.isArray((processed as Record<string, unknown>)[lang]);

  return {
    fps,
    totalFrames: last.from + last.durationInFrames,
    scenes,
    musicStart,
    musicOffsetS,
    musicFile: `music/${track?.file ?? "malt_shop_bop.wav"}`,
    beats: beatSeconds.map((b) => Math.round(b * fps)),
    voice: anyMeasured ? (hasProcessed ? "processed" : "dry") : "none",
  };
};

/** Path of a voice file inside `public/`. */
export const voicePath = (
  timeline: Timeline,
  lang: Lang,
  audioId: string,
): string =>
  timeline.voice === "processed"
    ? `vo-fx/${lang}/${audioId}.wav`
    : `vo/${lang}/${audioId}.wav`;

const normalize = (s: string): string =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");

/**
 * Frame, relative to the scene, on which a word of a line is spoken.
 * `token` is matched exactly first, then as a prefix; `nth` picks a later
 * occurrence. If the recording's words do not contain it (speech recognition
 * may spell things differently), the position of the token in the script text
 * is used instead.
 */
export const cue = (
  scene: TimedScene,
  lineIndex: number,
  token: string,
  nth = 0,
): number => {
  const line = scene.lines[lineIndex];
  if (!line) {
    return 0;
  }
  const want = normalize(token);
  const search = (words: ReadonlyArray<string>): number => {
    const norm = words.map(normalize);
    const exact = norm
      .map((w, i) => (w === want ? i : -1))
      .filter((i) => i >= 0);
    if (exact.length > nth) {
      return exact[nth];
    }
    const prefix = norm
      .map((w, i) => (w.startsWith(want) ? i : -1))
      .filter((i) => i >= 0);
    return prefix[Math.min(nth, prefix.length - 1)] ?? -1;
  };

  const spoken = search(line.words.map((w) => w.text));
  if (spoken >= 0) {
    return line.from + line.words[spoken].frame;
  }
  const scriptWords = line.text.split(/\s+/).filter(Boolean);
  const inScript = search(scriptWords);
  const fraction = inScript >= 0 ? inScript / scriptWords.length : 0;
  return line.from + Math.round(fraction * line.durationInFrames * 0.96);
};

/** Frame, relative to the scene, on which a line's voice ends. */
export const lineEnd = (scene: TimedScene, lineIndex: number): number => {
  const line = scene.lines[lineIndex];
  return line ? line.from + line.durationInFrames : scene.durationInFrames;
};
