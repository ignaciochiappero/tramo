import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { cue, type TimedScene } from "../compositions/timeline";
import { CLAMP, EASE_IN_OUT } from "../lib/motion";
import { LowerThird } from "../studio/LowerThird";
import { Mark } from "../studio/Marks";
import { MARK_COLOR, TramoStage } from "../studio/TramoStage";
import { capture, toWindow } from "../studio/TramoWindow";
import type { Lang } from "../theme";
import { click, STUDIO_COPY, STUDIO_VIEWPORT, whoosh, type SceneModule, type SceneProps } from "./shared";

const TOKENS = {
  en: { range: "range", where: "where", person: "person" },
  es: { range: "rango", where: "adónde", person: "persona" },
} as const;

/** Scrolls, in page pixels: the whole chart in view, then both bar charts. */
const CHART_SCROLL = 300;
const BARS_SCROLL = 560;

export const planS6 = (scene: TimedScene, lang: Lang) => {
  const t = TOKENS[lang];
  const pick = Math.max(30, cue(scene, 0, t.range) - 6);
  const chart = Math.max(pick + 100, cue(scene, 0, t.where) - 6);
  const people = Math.max(chart + 110, cue(scene, 0, t.person, 0) - 4);
  return { pick, chart, people, end: scene.durationInFrames };
};

const S6: React.FC<SceneProps> = ({ scene, lang }) => {
  const frame = useCurrentFrame();
  const p = planS6(scene, lang);
  const [rangeCap, splitCap] = scene.lines[0].captions;
  const calendar = frame >= p.pick && frame < p.chart;
  const scroll = interpolate(
    frame,
    [p.chart - 6, p.chart + 30, p.people - 14, p.people + 36],
    [0, CHART_SCROLL, CHART_SCROLL, BARS_SCROLL],
    { ...CLAMP, easing: EASE_IN_OUT },
  );
  const a = capture("metrics").anchors;
  const chartRect = toWindow("metrics", a.chart, CHART_SCROLL);
  const barsRect = toWindow(
    "metrics",
    { x: a["section-2"].x, y: a["section-2"].y, width: a["section-3"].x + a["section-3"].width - a["section-2"].x, height: a["section-2"].height },
    BARS_SCROLL,
  );

  return (
    <TramoStage
      lang={lang}
      shot={calendar ? "metrics-calendar" : "metrics"}
      scroll={calendar ? 0 : scroll}
      viewport={STUDIO_VIEWPORT}
      shots={[
        { at: 0, focus: "metrics-filters", fill: 0.82, align: [0.5, 0.4] },
        { at: p.pick + 4, focus: "calendar", fill: 0.78, align: [0.5, 0.48] },
        { at: p.chart, focus: chartRect, fill: 0.9 },
        { at: p.people - 10, focus: barsRect, fill: 0.92 },
      ]}
      pointerStart={{ x: 900, y: 600 }}
      pointer={frame < p.chart ? [{ at: p.pick, to: "metrics-dates", click: true, travel: 22 }] : undefined}
      marks={(anchors) => (
        <>
          <Mark kind="box" target="metrics-dates" anchors={anchors} at={p.pick - 20} until={p.pick + 30} pad={6} color={MARK_COLOR} />
          <Mark kind="circle" target={barsRect} anchors={anchors} at={p.people + 40} pad={12} seed={8} color={MARK_COLOR} />
        </>
      )}
      overlay={
        <>
          <LowerThird title={rangeCap} sub={STUDIO_COPY[lang].S6} at={8} until={p.people} />
          <LowerThird title={splitCap} at={p.people + 6} />
        </>
      }
    />
  );
};

export const sceneS6: SceneModule = {
  Component: S6,
  looks: () => [{ at: 0, look: "studio", enter: "channel" }],
  sfx: (scene, lang) => {
    const p = planS6(scene, lang);
    return [click(p.pick, 0), whoosh(p.chart, 1), whoosh(p.people - 14, 2)];
  },
};
