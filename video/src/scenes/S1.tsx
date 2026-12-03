import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Paper } from "../broadcast/Paper";
import { TramoMark } from "../broadcast/TramoMark";
import { KineticHeadline, PrintType, ScriptAccent } from "../broadcast/Type";
import { cue, type TimedScene } from "../compositions/timeline";
import { CLAMP } from "../lib/motion";
import { LowerThird } from "../studio/LowerThird";
import { Mark } from "../studio/Marks";
import { MARK_COLOR, TramoStage } from "../studio/TramoStage";
import { capture, toWindow, TypedField } from "../studio/TramoWindow";
import { BROADCAST, type Lang } from "../theme";
import { click, SAFE, STUDIO_COPY, STUDIO_VIEWPORT, typeKeys, whoosh, type SceneModule, type SceneProps } from "./shared";

const TOKENS = {
  en: { name: "tramo", pick: "pick", play: "play", pause: "pause", same: "same" },
  es: { name: "tramo", pick: "elige", play: "play", pause: "pausa", same: "mismo" },
} as const;

const COPY = { en: { meet: "Meet" }, es: { meet: "Les presentamos" } } as const;

/** What gets typed into the task's description: the app's own demo text. */
const TYPED = "Pantalla de inicio";
const TYPE_CPS = 22;

export const planS1 = (scene: TimedScene, lang: Lang) => {
  const t = TOKENS[lang];
  const fps = 60;
  const name = Math.max(12, cue(scene, 0, t.name));
  const channel = Math.max(name + 70, cue(scene, 0, t.pick) - 20);
  const taskOpen = Math.max(channel + 34, cue(scene, 0, t.pick) + 6);
  const taskPick = taskOpen + 34;
  const typeStart = taskPick + 14;
  const typeEnd = typeStart + Math.round((TYPED.length / TYPE_CPS) * fps);
  const play = Math.max(typeEnd + 16, cue(scene, 0, t.play));
  const pause = Math.max(play + 150, cue(scene, 0, t.pause));
  const same = Math.max(pause + 30, cue(scene, 0, t.same));
  return { name, channel, taskOpen, taskPick, typeStart, typeEnd, play, pause, same };
};

const MarkCard: React.FC<{ readonly lang: Lang; readonly nameAt: number; readonly title: string; readonly tagline: string }> = ({
  lang,
  nameAt,
  title,
  tagline,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const assembled = interpolate(frame, [2, nameAt + 10], [0, 1], CLAMP);
  return (
    <Paper halftoneFrom="top-left" halftone={0.2}>
      <div style={{ position: "absolute", left: SAFE.x + 90, top: 300, display: "flex", alignItems: "center", gap: 90 }}>
        <TramoMark size={420} fill={BROADCAST.ink} ink={BROADCAST.paper} assemble={assembled} />
        <div>
          <ScriptAccent size={110} at={nameAt - 8} style={{ marginBottom: -4 }}>
            {COPY[lang].meet}
          </ScriptAccent>
          <KineticHeadline lines={[title]} size={250} maxWidth={1000} at={nameAt} />
          <div
            style={{
              marginTop: 18,
              height: 8,
              width: interpolate(frame, [nameAt + 6, nameAt + 0.4 * fps], [0, 760], CLAMP),
              backgroundColor: BROADCAST.ink,
            }}
          />
          <div style={{ marginTop: 26, opacity: interpolate(frame, [nameAt + 14, nameAt + 24], [0, 1], CLAMP) }}>
            <PrintType size={58} font="display" fill={BROADCAST.red} ghost={BROADCAST.ink}>
              {tagline}
            </PrintType>
          </div>
        </div>
      </div>
    </Paper>
  );
};

/** The clock as the capture shows it: one capture per second while it runs. */
const shotAt = (frame: number, p: ReturnType<typeof planS1>): string => {
  if (frame < p.taskOpen) return "home-idle";
  if (frame < p.taskPick) return "home-tasks";
  if (frame < p.typeEnd) return "home-task";
  if (frame < p.play) return "home-ready";
  if (frame < p.pause) return `run-${Math.min(7, Math.floor((frame - p.play) / 60))}`;
  return "paused-fresh";
};

const S1: React.FC<SceneProps> = ({ scene, lang }) => {
  const frame = useCurrentFrame();
  const p = planS1(scene, lang);
  const [title, tagline, pickCap, pauseCap] = scene.lines[0].captions;

  if (frame < p.channel) {
    return <MarkCard lang={lang} nameAt={p.name} title={title} tagline={tagline} />;
  }

  const shot = shotAt(frame, p);
  const typed = Math.floor(interpolate(frame, [p.typeStart, p.typeEnd], [0, TYPED.length], CLAMP));
  // The three tiles of the clock, as one rectangle.
  const tiles = capture("run-0").anchors;
  const clock = tiles["tile-0"] && tiles["tile-2"]
    ? toWindow("run-0", {
        x: tiles["tile-0"].x - 10,
        y: tiles["tile-0"].y - 10,
        width: tiles["tile-2"].x + tiles["tile-2"].width - tiles["tile-0"].x + 20,
        height: tiles["tile-0"].height + 20,
      })
    : "timer";

  return (
    <TramoStage
      lang={lang}
      shot={shot}
      inside={shot === "home-task" ? <TypedField shot="home-task" anchor="description" text={TYPED} shown={typed} /> : null}
      viewport={STUDIO_VIEWPORT}
      shots={[
        { at: p.channel, focus: "timer", fill: 0.9, align: [0.5, 0.46] },
        { at: p.play - 10, focus: clock, fill: 0.62, align: [0.45, 0.5] },
        { at: p.same + 30, focus: "timer", fill: 0.86, align: [0.5, 0.46] },
      ]}
      pointerStart={{ x: 1100, y: 760 }}
      pointer={[
        { at: p.channel + 24, to: "project", travel: 22 },
        { at: p.taskOpen, to: "timer-task", click: true, travel: 22 },
        { at: p.taskPick, to: "listbox", click: true, spot: [0.3, 0.26], travel: 20 },
        { at: p.typeStart - 4, to: "description", click: true, spot: [0.2, 0.5], travel: 18 },
        { at: p.play, to: "play", click: true, spot: [0.5, 0.5], travel: 24 },
        { at: p.pause, to: "play", click: true, spot: [0.5, 0.5], travel: 10 },
      ]}
      marks={(anchors) => (
        <>
          <Mark kind="box" target="project" anchors={anchors} at={p.channel + 28} until={p.taskOpen} pad={6} color={MARK_COLOR} />
          <Mark kind="circle" target={clock} anchors={anchors} at={p.same} pad={10} seed={5} color={MARK_COLOR} />
        </>
      )}
      overlay={
        <>
          <LowerThird title={pickCap} sub={STUDIO_COPY[lang].S1} at={p.channel + 8} until={p.pause} />
          <LowerThird title={pauseCap} at={p.pause} />
        </>
      }
    />
  );
};

export const sceneS1: SceneModule = {
  Component: S1,
  looks: (scene, lang) => [
    { at: 0, look: "broadcast", enter: "channel" },
    { at: planS1(scene, lang).channel, look: "studio", enter: "channel" },
  ],
  sfx: (scene, lang) => {
    const p = planS1(scene, lang);
    return [
      { at: p.name, file: "stamp.wav", volume: 0.5 },
      click(p.taskOpen, 0),
      click(p.taskPick, 1),
      click(p.typeStart - 4, 0),
      ...typeKeys(p.typeStart, TYPED, TYPE_CPS, 60, { volume: 0.16, every: 2 }),
      whoosh(p.play - 10, 0),
      click(p.play, 1),
      { at: p.play + 2, file: "switch_heavy.wav", volume: 0.18 },
      click(p.pause, 0),
      { at: p.pause + 2, file: "clunk_2.wav", volume: 0.22 },
      { at: p.same, file: "bell_ding.wav", volume: 0.12 },
    ];
  },
};
