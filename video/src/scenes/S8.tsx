import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { cue, type TimedScene } from "../compositions/timeline";
import { CLAMP } from "../lib/motion";
import { LowerThird } from "../studio/LowerThird";
import { Mark } from "../studio/Marks";
import { MARK_COLOR, TramoStage } from "../studio/TramoStage";
import { toWindow, TypedField } from "../studio/TramoWindow";
import type { Lang } from "../theme";
import { click, STUDIO_COPY, STUDIO_VIEWPORT, typeKeys, whoosh, type SceneModule, type SceneProps } from "./shared";

const TOKENS = {
  en: { person: "person", task: "task", adds: "adds" },
  es: { person: "persona", task: "tarea", adds: "combina" },
} as const;

/** What gets typed in the search: the filtered capture searched for it. */
const TYPED = "pantalla";
const TYPE_CPS = 16;

export const planS8 = (scene: TimedScene, lang: Lang) => {
  const t = TOKENS[lang];
  const person = Math.max(26, cue(scene, 0, t.person) - 6);
  const search = Math.max(person + 44, cue(scene, 0, t.task) - 10);
  const typeEnd = search + 8 + Math.round((TYPED.length / TYPE_CPS) * 60);
  // The search waits for the typing to pause, as in the app, then the list narrows.
  const filtered = typeEnd + 30;
  const adds = Math.max(filtered + 34, cue(scene, 0, t.adds));
  return { person, search, typeEnd, filtered, adds };
};

const S8: React.FC<SceneProps> = ({ scene, lang }) => {
  const frame = useCurrentFrame();
  const p = planS8(scene, lang);
  const [historyCap, addsCap] = scene.lines[0].captions;
  const shot = frame < p.person ? "history" : "history-person";
  const fadeT = interpolate(frame, [p.filtered, p.filtered + 12], [0, 1], CLAMP);
  const typed = Math.floor(interpolate(frame, [p.search + 8, p.typeEnd], [0, TYPED.length], CLAMP));

  return (
    <TramoStage
      lang={lang}
      shot={shot}
      fade={frame >= p.filtered ? { shot: "history-filtered", t: fadeT } : null}
      inside={
        frame >= p.search && fadeT < 1 ? (
          <TypedField shot="history-person" anchor="search" text={TYPED} shown={typed} padLeft={36} />
        ) : null
      }
      viewport={STUDIO_VIEWPORT}
      shots={[
        { at: 0, focus: "history-filters", fill: 0.82, align: [0.5, 0.4] },
        { at: p.filtered, focus: toWindow("history-filtered", { x: 272, y: 540, width: 736, height: 560 }), fill: 0.98 },
      ]}
      pointerStart={{ x: 1000, y: 640 }}
      pointer={[
        { at: p.person, to: "filter-person", click: true, travel: 20 },
        { at: p.search, to: "search", click: true, spot: [0.3, 0.5], travel: 18 },
      ]}
      marks={(anchors) => (
        <Mark kind="box" target="history-status" anchors={anchors} at={p.adds} pad={10} seed={3} color={MARK_COLOR} />
      )}
      overlay={
        <>
          <LowerThird title={historyCap} sub={STUDIO_COPY[lang].S8} at={8} until={p.adds} />
          <LowerThird title={addsCap} at={p.adds + 6} />
        </>
      }
    />
  );
};

export const sceneS8: SceneModule = {
  Component: S8,
  looks: () => [{ at: 0, look: "studio", enter: "channel" }],
  sfx: (scene, lang) => {
    const p = planS8(scene, lang);
    return [
      click(p.person, 0),
      click(p.search, 1),
      ...typeKeys(p.search + 8, TYPED, TYPE_CPS, 60, { volume: 0.16, every: 1, seed: 2 }),
      whoosh(p.filtered, 0),
      { at: p.adds, file: "bell_ding.wav", volume: 0.12 },
    ];
  },
};
