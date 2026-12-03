import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Stamp } from "../broadcast/Badge";
import { cue, type TimedScene } from "../compositions/timeline";
import { FONT } from "../fonts";
import { CLAMP, slam } from "../lib/motion";
import { LowerThird } from "../studio/LowerThird";
import { Mark } from "../studio/Marks";
import { MARK_COLOR, TramoStage } from "../studio/TramoStage";
import { BROADCAST, type Lang } from "../theme";
import { click, STUDIO_COPY, STUDIO_VIEWPORT, whoosh, type SceneModule, type SceneProps } from "./shared";

const TOKENS = {
  en: { choose: "choose", dates: "dates", mark: "mark" },
  es: { choose: "elige", dates: "fechas", mark: "marca" },
} as const;

const COPY = {
  en: { stamp: "PAID", card: "TRAMO · TIME CARD", sub: "2 – 27 NOV · SITIO WEB" },
  es: { stamp: "PAGADO", card: "TRAMO · TARJETA DE HORAS", sub: "2 – 27 NOV · SITIO WEB" },
} as const;

export const planS7 = (scene: TimedScene, lang: Lang) => {
  const t = TOKENS[lang];
  const open = Math.max(18, cue(scene, 0, t.choose) - 34);
  const project = open + 36;
  const person = project + 34;
  const dates = Math.max(person + 34, cue(scene, 0, t.dates));
  const summary = dates + 84;
  const mark = Math.max(summary + 44, cue(scene, 0, t.mark));
  const card = mark + 12;
  return { open, project, person, dates, summary, mark, card };
};

const shotAt = (frame: number, p: ReturnType<typeof planS7>): string => {
  if (frame < p.open) return "metrics";
  if (frame < p.project) return "pay-empty";
  if (frame < p.person) return "pay-project";
  if (frame < p.dates) return "pay-ready";
  if (frame < p.summary) return "pay-calendar";
  return "pay-summary";
};

/** The Tramógrafo's punch card, out of its slot: stamped paid. */
const PunchCard: React.FC<{ readonly at: number; readonly lang: Lang }> = ({ at, lang }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rise = slam(frame, fps, at);
  if (frame < at) {
    return null;
  }
  return (
    <div
      style={{
        position: "absolute",
        right: 210,
        top: 170,
        width: 520,
        height: 300,
        translate: `0 ${(1 - rise) * 640}px`,
        rotate: "4deg",
        backgroundColor: "#F1E6C9",
        borderRadius: 14,
        boxShadow: "0 30px 60px rgba(0,0,0,0.55)",
        padding: "26px 30px",
      }}
    >
      <div style={{ height: 16, backgroundColor: BROADCAST.red, opacity: 0.85, marginBottom: 14 }} />
      <div style={{ fontFamily: FONT.display, fontSize: 34, letterSpacing: "0.06em", color: BROADCAST.ink }}>{COPY[lang].card}</div>
      <div style={{ fontFamily: FONT.mono, fontWeight: 700, fontSize: 22, color: BROADCAST.inkSoft, marginTop: 4 }}>{COPY[lang].sub}</div>
      <div style={{ marginTop: 18, display: "grid", gridTemplateColumns: "repeat(16, 1fr)", gap: 9 }}>
        {Array.from({ length: 48 }, (_, i) => (
          <span key={i} style={{ height: 22, borderRadius: 3, backgroundColor: (i * 7) % 5 < 2 ? "#6D5C3C" : "transparent" }} />
        ))}
      </div>
      <Stamp text={COPY[lang].stamp} size={74} at={at + 14} rotate={-12} style={{ position: "absolute", right: 28, top: 92 }} />
    </div>
  );
};

const S7: React.FC<SceneProps> = ({ scene, lang }) => {
  const frame = useCurrentFrame();
  const p = planS7(scene, lang);
  const [markCap, monthCap] = scene.lines[0].captions;
  const dim = interpolate(frame, [p.card, p.card + 10], [0, 0.35], CLAMP);

  return (
    <>
      <TramoStage
        lang={lang}
        shot={shotAt(frame, p)}
        viewport={STUDIO_VIEWPORT}
        shots={[
          { at: 0, focus: "metrics-filters", fill: 0.8, align: [0.5, 0.42] },
          { at: p.open + 2, focus: "dialog", fill: 0.78 },
          { at: p.dates + 4, focus: "calendar", fill: 0.84, align: [0.5, 0.45] },
          { at: p.summary, focus: "dialog", fill: 0.8 },
        ]}
        pointerStart={{ x: 980, y: 520 }}
        pointer={[
          { at: p.open, to: "metrics-paid", click: true, travel: 22 },
          { at: p.project, to: "pay-project", click: true, travel: 20 },
          { at: p.person, to: "pay-person", click: true, travel: 18 },
          { at: p.dates, to: "pay-dates", click: true, travel: 18 },
          { at: p.mark, to: "pay-mark", click: true, travel: 24 },
        ]}
        marks={(anchors) => (
          <>
            <Mark kind="box" target="calendar" anchors={anchors} at={p.dates + 34} until={p.summary} pad={4} seed={6} color={MARK_COLOR} />
            <Mark kind="box" target="pay-summary" anchors={anchors} at={p.summary + 16} until={p.mark} pad={8} seed={2} color={MARK_COLOR} />
          </>
        )}
        overlay={
          <>
            <div style={{ position: "absolute", inset: 0, backgroundColor: `rgba(0,0,0,${dim})` }} />
            <PunchCard at={p.card} lang={lang} />
            <LowerThird title={markCap} sub={STUDIO_COPY[lang].S7} at={8} until={p.mark} />
            <LowerThird title={monthCap} at={p.mark + 6} />
          </>
        }
      />
    </>
  );
};

export const sceneS7: SceneModule = {
  Component: S7,
  looks: () => [{ at: 0, look: "studio", enter: "channel" }],
  sfx: (scene, lang) => {
    const p = planS7(scene, lang);
    return [
      click(p.open, 0),
      click(p.project, 1),
      click(p.person, 0),
      click(p.dates, 1),
      whoosh(p.dates + 4, 1),
      click(p.mark, 0),
      { at: p.card, file: "paper_slide.wav", volume: 0.4 },
      { at: p.card + 14, file: "stamp.wav", volume: 0.55 },
      { at: p.card + 20, file: "cha_ching.wav", volume: 0.3 },
    ];
  },
};
