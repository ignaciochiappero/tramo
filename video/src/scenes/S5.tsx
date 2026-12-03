import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { cue, type TimedScene } from "../compositions/timeline";
import { CLAMP, EASE_IN_OUT } from "../lib/motion";
import { LowerThird } from "../studio/LowerThird";
import { Mark } from "../studio/Marks";
import { MARK_COLOR, TramoStage } from "../studio/TramoStage";
import { toWindow } from "../studio/TramoWindow";
import type { Lang } from "../theme";
import { click, STUDIO_COPY, STUDIO_VIEWPORT, whoosh, type SceneModule, type SceneProps } from "./shared";

const TOKENS = {
  en: { tasks: "shared", week: "week" },
  es: { tasks: "compartidas", week: "semana" },
} as const;

/** How far the team's week scrolls, in page pixels: from the totals down into the blocks. */
const TEAM_SCROLL = 520;

export const planS5 = (scene: TimedScene, lang: Lang) => {
  const t = TOKENS[lang];
  const open = Math.max(26, cue(scene, 0, t.tasks) - 8);
  const week = Math.max(open + 110, cue(scene, 0, t.week) - 6);
  return { open, week, end: scene.durationInFrames };
};

const S5: React.FC<SceneProps> = ({ scene, lang }) => {
  const frame = useCurrentFrame();
  const p = planS5(scene, lang);
  const [tasksCap, weekCap] = scene.lines[0].captions;
  const team = frame >= p.week;
  const scroll = team ? interpolate(frame, [p.week + 30, p.end - 10], [0, TEAM_SCROLL], { ...CLAMP, easing: EASE_IN_OUT }) : 0;

  return (
    <TramoStage
      lang={lang}
      shot={team ? "team" : frame < p.open ? "home-idle" : "home-tasks"}
      scroll={scroll}
      viewport={STUDIO_VIEWPORT}
      shots={[
        { at: 0, focus: "timer", fill: 0.88, align: [0.5, 0.45] },
        { at: p.open + 4, focus: "listbox", fill: 0.66, align: [0.55, 0.46] },
        { at: p.week, focus: toWindow("team", { x: 144, y: 250, width: 992, height: 560 }), fill: 0.98 },
      ]}
      pointerStart={{ x: 700, y: 520 }}
      pointer={team ? undefined : [{ at: p.open, to: "timer-task", click: true, travel: 20 }]}
      marks={(anchors) => (team ? null : <Mark kind="circle" target="listbox" anchors={anchors} at={p.open + 16} until={p.week} pad={10} seed={4} color={MARK_COLOR} />)}
      overlay={
        <>
          <LowerThird title={tasksCap} sub={STUDIO_COPY[lang].S5} at={8} until={p.week} />
          <LowerThird title={weekCap} at={p.week + 6} />
        </>
      }
    />
  );
};

export const sceneS5: SceneModule = {
  Component: S5,
  looks: (scene, lang) => [
    { at: 0, look: "studio", enter: "channel" },
    { at: planS5(scene, lang).week, look: "studio", enter: "channel" },
  ],
  sfx: (scene, lang) => {
    const p = planS5(scene, lang);
    return [click(p.open, 0), whoosh(p.open + 4, 1), whoosh(p.week + 30, 2, 0.08)];
  },
};
