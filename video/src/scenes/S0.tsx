import React from "react";
import {
  interpolate,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Paper } from "../broadcast/Paper";
import { Burst, Sparkle } from "../broadcast/Shapes";
import { TestCard } from "../broadcast/TestCard";
import { KineticHeadline, PrintType } from "../broadcast/Type";
import { cue, type TimedScene } from "../compositions/timeline";
import { FONT } from "../fonts";
import { CLAMP, pop } from "../lib/motion";
import { Hourglass } from "../pixel/Hourglass";
import { BROADCAST, type Lang } from "../theme";
import { SAFE, type SceneModule, type SceneProps } from "./shared";

const TOKENS = {
  en: { interrupt: "we", rewritten: "where", rust: "day" },
  es: { interrupt: "interrumpimos", rewritten: "en", rust: "dia" },
} as const;

/** Where the question breaks into its two lines. */
const SPLIT = { en: 2, es: 3 } as const;

const COPY = {
  en: { sub: "An important announcement follows", label: "AN IMPORTANT ANNOUNCEMENT" },
  es: { sub: "Sigue un anuncio importante", label: "UN ANUNCIO IMPORTANTE" },
} as const;

/** Frames of the opening, relative to the scene (which starts on frame 0 of the film). */
export const planS0 = (scene: TimedScene, lang: Lang) => {
  const t = TOKENS[lang];
  const interrupt = cue(scene, 0, t.interrupt);
  const rewritten = cue(scene, 0, t.rewritten);
  const rust = Math.max(rewritten + 12, cue(scene, 0, t.rust));
  return {
    powerOnStart: 9,
    powerOnEnd: 57,
    pushStart: 30,
    // The camera is inside the glass well before the channel changes.
    pushEnd: Math.min(rewritten - 14, interrupt + 64),
    interrupt,
    rewritten,
    rust,
  };
};

const SlamCard: React.FC<{
  readonly lang: Lang;
  readonly caption: string;
  readonly rustAt: number;
}> = ({ lang, caption, rustAt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = caption.split(" ");
  const first = words.slice(0, SPLIT[lang]).join(" ");
  const rest = words.slice(SPLIT[lang]);
  const seal = pop(frame, fps, rustAt + 5);
  return (
    <Paper halftoneFrom="bottom-right" halftone={0.24}>
      {[
        [1500, 150, 84, 0],
        [1690, 420, 40, 0.4],
        [1250, 96, 30, 0.7],
      ].map(([x, y, size, phase], i) => (
        <Sparkle
          key={i}
          size={size}
          color={i === 1 ? BROADCAST.mustard : BROADCAST.ink}
          style={{
            position: "absolute",
            left: x,
            top: y,
            rotate: `${frame * 0.5 + i * 25}deg`,
            scale: 0.8 + 0.2 * Math.sin((frame / fps + phase) * 4),
            opacity: frame > 6 + i * 4 ? 1 : 0,
          }}
        />
      ))}
      <div style={{ position: "absolute", left: SAFE.x + 16, top: 150 }}>
        <div
          style={{
            fontFamily: FONT.ui,
            fontWeight: 800,
            fontSize: 26,
            letterSpacing: "0.32em",
            color: BROADCAST.inkSoft,
            marginBottom: 22,
          }}
        >
          {COPY[lang].label}
        </div>
        <KineticHeadline lines={[first]} size={230} maxWidth={1180} at={1} />
        <KineticHeadline
          lines={[rest.join(" ")]}
          size={230}
          maxWidth={1180}
          fill={BROADCAST.red}
          ghost={BROADCAST.ink}
          at={rustAt}
          style={{ marginTop: 6 }}
        />
      </div>
      <div
        style={{
          position: "absolute",
          left: 1370,
          top: 250,
          scale: interpolate(seal, [0, 1], [0, 1], {
            output: "perceptual-scale",
          }),
          rotate: `${-10 + frame * 0.2}deg`,
        }}
      >
        <Burst size={360} points={20} depth={0.16}>
          <div style={{ rotate: `${10 - frame * 0.2}deg` }}>
            <PrintType size={170} fill={BROADCAST.paper} ghost={null}>
              ?
            </PrintType>
          </div>
        </Burst>
      </div>
      <div
        style={{
          position: "absolute",
          right: SAFE.x + 60,
          bottom: 96,
          translate: `${interpolate(frame, [rustAt + 8, rustAt + 26], [420, 0], CLAMP)}px 0`,
        }}
      >
        <Hourglass pixel={12} period={1.4} />
      </div>
    </Paper>
  );
};

const S0: React.FC<SceneProps> = ({ scene, lang }) => {
  const frame = useCurrentFrame();
  const p = planS0(scene, lang);
  const captions = scene.lines[0].captions;

  if (frame < p.rewritten) {
    // The title band flips over as the voice starts.
    const flip = interpolate(
      frame,
      [p.interrupt - 5, p.interrupt, p.interrupt + 6],
      [1, 0.04, 1],
      CLAMP,
    );
    return (
      <TestCard
        title={frame < p.interrupt ? captions[0] : captions[1]}
        sub={COPY[lang].sub}
        titleScaleY={flip}
      />
    );
  }
  return (
    <Sequence from={p.rewritten}>
      <SlamCard
        lang={lang}
        caption={captions[2]}
        rustAt={p.rust - p.rewritten}
      />
    </Sequence>
  );
};

export const sceneS0: SceneModule = {
  Component: S0,
  looks: (scene, lang) => [
    { at: 0, look: "broadcast", enter: "cut" },
    { at: planS0(scene, lang).rewritten, look: "broadcast", enter: "channel" },
  ],
  sfx: (scene, lang) => {
    const p = planS0(scene, lang);
    return [
      { at: p.powerOnStart, file: "tv_on.wav", volume: 0.7 },
      { at: p.interrupt - 2, file: "switch_heavy.wav", volume: 0.25 },
      { at: p.rewritten + 3, file: "impact_low_1.wav", volume: 0.3 },
      { at: p.rust, file: "stamp.wav", volume: 0.55 },
      { at: p.rust + 6, file: "bell_ding.wav", volume: 0.2 },
    ];
  },
};
