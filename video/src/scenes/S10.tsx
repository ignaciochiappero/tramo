import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Badge } from "../broadcast/Badge";
import { TramoMark } from "../broadcast/TramoMark";
import { Paper } from "../broadcast/Paper";
import { Atom, Burst, Sparkle } from "../broadcast/Shapes";
import { KineticHeadline, PrintType, ScriptAccent } from "../broadcast/Type";
import { cue, lineEnd, type TimedScene } from "../compositions/timeline";
import { FONT } from "../fonts";
import { CLAMP, pop } from "../lib/motion";
import { Hourglass } from "../pixel/Hourglass";
import { BROADCAST, type Lang } from "../theme";
import { SAFE, typeKeys, type SceneModule, type SceneProps } from "./shared";

const TOKENS = {
  en: { free: "free", open: "open", word: "run", get: "get", today: "today" },
  es: { free: "gratis", open: "código", word: "instálalo", get: "encuéntralo", today: "hoy" },
} as const;

const COPY = {
  en: { today: "Today!", tagline: "Your work, block by block. Apache-2.0." },
  es: { today: "¡Hoy!", tagline: "Tu trabajo, tramo a tramo. Licencia Apache-2.0." },
} as const;

const URL_CPS = 40;

export const planS10 = (scene: TimedScene, lang: Lang) => {
  const t = TOKENS[lang];
  const free = Math.max(6, cue(scene, 0, t.free));
  const open = Math.max(free + 14, cue(scene, 0, t.open));
  const local = Math.max(open + 14, cue(scene, 0, t.word));
  const get = Math.max(local + 30, cue(scene, 0, t.get) - 4);
  const today = Math.max(get + 40, cue(scene, 0, t.today));
  return { free, open, local, get, today, end: lineEnd(scene, 0) };
};

const S10: React.FC<SceneProps> = ({ scene, lang }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = planS10(scene, lang);
  const [freeCap, openCap, localCap, url] = scene.lines[0].captions;
  const final = frame >= p.get;
  const shown = Math.floor(interpolate(frame, [p.get + 8, p.get + 8 + (url.length / URL_CPS) * fps], [0, url.length], CLAMP));
  const today = pop(frame, fps, p.today);

  if (!final) {
    // Three promises, each slammed on its word.
    return (
      <Paper halftoneFrom="bottom-right" halftone={0.24}>
        <div
          style={{
            position: "absolute",
            left: SAFE.x + 20,
            right: SAFE.x + 20,
            top: 0,
            bottom: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: 26,
          }}
        >
          <KineticHeadline lines={[freeCap]} size={220} at={p.free} />
          <KineticHeadline lines={[openCap]} size={220} at={p.open} fill={BROADCAST.red} ghost={BROADCAST.ink} />
          {frame >= p.local ? (
            <Badge size={96} fill={BROADCAST.mustard} at={p.local} rotate={-3}>
              {localCap}
            </Badge>
          ) : null}
        </div>
        <Atom
          size={260}
          spin={frame * 2}
          style={{ position: "absolute", right: SAFE.x + 60, top: 140, opacity: frame >= p.free ? 1 : 0 }}
        />
      </Paper>
    );
  }

  return (
    <Paper halftoneFrom="top-left" halftone={0.2}>
      {[
        [1540, 170, 70],
        [1730, 520, 36],
        [240, 860, 44],
      ].map(([x, y, size], i) => (
        <Sparkle
          key={i}
          size={size}
          color={i === 1 ? BROADCAST.mustard : BROADCAST.ink}
          style={{ position: "absolute", left: x, top: y, rotate: `${frame * 0.6 + i * 30}deg` }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 150,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
          <TramoMark size={200} fill={BROADCAST.ink} ink={BROADCAST.paper} />
          <KineticHeadline lines={["TRAMO"]} size={210} at={p.get} />
        </div>
        <div
          style={{
            marginTop: 18,
            fontFamily: FONT.ui,
            fontWeight: 700,
            fontSize: 38,
            color: BROADCAST.inkSoft,
            opacity: interpolate(frame - p.get, [6, 16], [0, 1], CLAMP),
          }}
        >
          {COPY[lang].tagline}
        </div>
        {/* The address, typed on a strip of paper tape. */}
        <div
          style={{
            marginTop: 58,
            padding: "22px 40px 16px",
            backgroundColor: BROADCAST.ink,
            boxShadow: "9px 10px 0 rgba(23,20,15,0.3)",
            rotate: "-1deg",
          }}
        >
          <PrintType size={66} font="mono" fill={BROADCAST.paper} ghost={BROADCAST.red}>
            {url.slice(0, Math.max(1, shown)) + (shown < url.length && Math.floor(frame / 8) % 2 ? "▌" : " ")}
          </PrintType>
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          right: SAFE.x + 40,
          bottom: 120,
          scale: interpolate(today, [0, 1], [0, 1], { output: "perceptual-scale" }),
          rotate: `${-8 + frame * 0.15}deg`,
          opacity: frame >= p.today ? 1 : 0,
        }}
      >
        <Burst size={300} points={18} depth={0.18}>
          <div style={{ rotate: `${8 - frame * 0.15}deg` }}>
            <ScriptAccent size={92} color={BROADCAST.paper}>
              {COPY[lang].today}
            </ScriptAccent>
          </div>
        </Burst>
      </div>
      <div style={{ position: "absolute", left: SAFE.x + 40, bottom: 100 }}>
        <Hourglass pixel={10} period={2.2} />
      </div>
    </Paper>
  );
};

export const sceneS10: SceneModule = {
  Component: S10,
  looks: (scene, lang) => [
    { at: 0, look: "broadcast", enter: "channel" },
    { at: planS10(scene, lang).get, look: "broadcast", enter: "channel" },
  ],
  sfx: (scene, lang) => {
    const p = planS10(scene, lang);
    const url = scene.lines[0].captions[3];
    return [
      { at: p.free, file: "stamp.wav", volume: 0.45 },
      { at: p.open, file: "stamp.wav", volume: 0.45 },
      { at: p.local, file: "bell_ding.wav", volume: 0.25 },
      ...typeKeys(p.get + 8, url, URL_CPS, 60, { every: 2, volume: 0.18, seed: 2 }),
      { at: p.get + 8 + Math.round((url.length / URL_CPS) * 60) + 2, file: "type_return.wav", volume: 0.3 },
      { at: p.today, file: "cha_ching.wav", volume: 0.4 },
    ];
  },
};
