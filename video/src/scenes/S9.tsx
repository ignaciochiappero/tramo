import React from "react";
import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { TramoMark } from "../broadcast/TramoMark";
import { cue, type TimedScene } from "../compositions/timeline";
import { FONT } from "../fonts";
import { CLAMP, slam } from "../lib/motion";
import { LowerThird } from "../studio/LowerThird";
import { TramoStage } from "../studio/TramoStage";
import { capture, toWindow } from "../studio/TramoWindow";
import { TRAMO, type Lang } from "../theme";
import { click, STUDIO_COPY, STUDIO_VIEWPORT, whoosh, type SceneModule, type SceneProps } from "./shared";

const TOKENS = {
  en: { floating: "floating" },
  es: { floating: "flotante" },
} as const;

/** The palettes in the order they snap past, each in one of its modes. */
const THEMES = [
  "theme-lima-dark",
  "theme-cielo-dark",
  "theme-orquidea-dark",
  "theme-ambar-light",
  "theme-salvia-light",
  "theme-coral-dark",
  "theme-indigo-light",
  "theme-grafito-dark",
] as const;
const THEME_FRAMES = 24;

export const planS9 = (scene: TimedScene, lang: Lang) => {
  const start = 10;
  const floating = Math.max(start + THEMES.length * THEME_FRAMES + 14, cue(scene, 0, TOKENS[lang].floating) - 8);
  return { start, floating };
};

/** The floating window, over whatever else is on screen: its own small frame. */
const FloatingClock: React.FC<{ readonly at: number }> = ({ at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < at) {
    return null;
  }
  const rise = slam(frame, fps, at);
  const tick = Math.min(3, Math.floor((frame - at) / fps));
  const pip = capture(`pip-${tick}`);
  const scale = 1.05;
  return (
    <div
      style={{
        position: "absolute",
        right: 230,
        top: 140,
        translate: `${(1 - rise) * 120}px ${(1 - rise) * 40}px`,
        opacity: rise,
        borderRadius: 14,
        overflow: "hidden",
        boxShadow: "0 40px 80px rgba(0,0,0,0.65), 0 0 0 1px rgba(255,255,255,0.08)",
      }}
    >
      <div style={{ height: 34, backgroundColor: "#0e0f0c", display: "flex", alignItems: "center", gap: 8, paddingLeft: 12, fontFamily: FONT.app, fontSize: 14, color: TRAMO.ink }}>
        <TramoMark size={16} />
        Tramo
      </div>
      <Img src={staticFile(pip.file)} style={{ display: "block", width: pip.width * scale, height: pip.height * scale }} />
    </div>
  );
};

const S9: React.FC<SceneProps> = ({ scene, lang }) => {
  const frame = useCurrentFrame();
  const p = planS9(scene, lang);
  const [themesCap, floatCap] = scene.lines[0].captions;
  const index = Math.max(0, Math.min(THEMES.length - 1, Math.floor((frame - p.start) / THEME_FRAMES)));
  const floating = frame >= p.floating;
  const shot = floating ? "theme-lima-dark" : THEMES[index];
  const tiles = capture("theme-lima-dark").anchors;
  const clock = toWindow("theme-lima-dark", {
    x: tiles["tile-0"].x - 20,
    y: tiles["tile-0"].y - 40,
    width: tiles["play"].x + tiles["play"].width - tiles["tile-0"].x + 40,
    height: tiles["tile-0"].height + 120,
  });
  const dim = interpolate(frame, [p.floating, p.floating + 10], [0, 0.45], CLAMP);

  return (
    <TramoStage
      lang={lang}
      shot={shot}
      viewport={STUDIO_VIEWPORT}
      shots={[
        { at: 0, focus: clock, fill: 0.82 },
        { at: p.floating - 6, focus: "window", fill: 0.92, align: [0.42, 0.5] },
      ]}
      overlay={
        <>
          <div style={{ position: "absolute", inset: 0, backgroundColor: `rgba(0,0,0,${dim})` }} />
          <FloatingClock at={p.floating} />
          <LowerThird title={themesCap} at={8} until={p.floating} />
          <LowerThird title={floatCap} sub={STUDIO_COPY[lang].S9} at={p.floating + 6} />
        </>
      }
    />
  );
};

export const sceneS9: SceneModule = {
  Component: S9,
  looks: () => [{ at: 0, look: "studio", enter: "channel" }],
  sfx: (scene, lang) => {
    const p = planS9(scene, lang);
    return [
      ...THEMES.slice(1).map((_, i) => click(p.start + (i + 1) * THEME_FRAMES, i)),
      whoosh(p.floating, 2),
      { at: p.floating + 4, file: "switch_heavy.wav", volume: 0.16 },
    ];
  },
};
