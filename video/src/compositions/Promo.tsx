import { Audio } from "@remotion/media";
import React, { useMemo } from "react";
import {
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  type CalculateMetadataFunction,
} from "remotion";
import { z } from "zod";
import { loadPlate, STAND_IN_PLATE, type PlateSpec } from "../bookend/plate";
import { bookendCrtOverrides, bookendGeometry, TvBookend } from "../bookend/TvBookend";
import { TramografoDecor } from "../bookend/TramografoDecor";
import { Crt, type CrtSegment } from "../crt/Crt";
import { ambientFaults } from "../crt/ChannelChange";
import { CRT_LOOKS, type CrtBurst, type CrtLook } from "../crt/params";
import { CLAMP, EASE_IN_OUT } from "../lib/motion";
import { planS0, sceneS0 } from "../scenes/S0";
import { sceneS1 } from "../scenes/S1";
import { sceneS2 } from "../scenes/S2";
import { sceneS4 } from "../scenes/S4";
import { sceneS5 } from "../scenes/S5";
import { sceneS6 } from "../scenes/S6";
import { sceneS7 } from "../scenes/S7";
import { sceneS8 } from "../scenes/S8";
import { sceneS9 } from "../scenes/S9";
import { sceneS10 } from "../scenes/S10";
import type { SceneModule, Sfx } from "../scenes/shared";
import { LOOK_GLOW, type Lang } from "../theme";
import { lineEnd, loadTimeline, voicePath, type Timeline } from "./timeline";

export const promoSchema = z.object({
  lang: z.enum(["en", "es"]),
  /** No voice-over: music and sound effects only, line timing from reading speed. */
  silent: z.boolean(),
});

export type PromoProps = z.infer<typeof promoSchema> & {
  /** Filled in by `calculatePromoMetadata`. */
  readonly plate?: PlateSpec | null;
  readonly timeline?: Timeline | null;
};

const SCENES: Record<string, SceneModule> = {
  S0: sceneS0,
  S1: sceneS1,
  S2: sceneS2,
  S4: sceneS4,
  S5: sceneS5,
  S6: sceneS6,
  S7: sceneS7,
  S8: sceneS8,
  S9: sceneS9,
  S10: sceneS10,
};

/** Music level, before and under the voice (about -10 dB). */
const MUSIC_LEVEL = 0.5;
const MUSIC_DUCKED = 0.16;
const DUCK_RAMP = 7;

export const calculatePromoMetadata: CalculateMetadataFunction<PromoProps> = async ({
  props,
  defaultProps,
}) => {
  const lang = (props.lang ?? defaultProps.lang) as Lang;
  const silent = Boolean(props.silent ?? defaultProps.silent);
  const [plate, timeline] = await Promise.all([loadPlate(), loadTimeline(lang, { silent })]);
  return {
    fps: timeline.fps,
    durationInFrames: timeline.totalFrames,
    props: { ...props, lang, silent, plate, timeline },
  };
};

/** Every frame number the film needs, computed once from the timeline. */
const usePlan = (timeline: Timeline, lang: Lang, durationInFrames: number, fps: number) =>
  useMemo(() => {
    const segments: CrtSegment[] = [];
    const bursts: CrtBurst[] = [];
    const sfx: Sfx[] = [];
    const voice: Array<{ from: number; duration: number; src: string }> = [];

    for (const scene of timeline.scenes) {
      const module = SCENES[scene.id];
      if (!module) {
        continue;
      }
      for (const look of module.looks(scene, lang)) {
        segments.push({ from: scene.from + look.at, look: look.look, enter: look.enter });
      }
      for (const b of module.bursts?.(scene, lang) ?? []) {
        bursts.push({ ...b, at: scene.from + b.at });
      }
      for (const s of module.sfx(scene, lang)) {
        sfx.push({ ...s, at: scene.from + s.at });
      }
      for (const line of scene.lines) {
        if (timeline.voice !== "none" && !line.estimated) {
          voice.push({
            from: scene.from + line.from,
            duration: line.durationInFrames,
            src: voicePath(timeline, lang, line.audioId),
          });
        }
      }
      // Long shots should not sit perfectly clean: a light fault every few seconds, heard too.
      const faults = ambientFaults(scene.from, scene.from + scene.durationInFrames, Math.round(3.2 * fps), scene.from);
      bursts.push(...faults);
      faults.forEach((f, i) => {
        if (f.kind === "tear") {
          sfx.push({ at: f.at, file: `vhs_glitch_${(i % 3) + 1}.wav`, volume: 0.07 });
        } else if (f.kind === "static") {
          sfx.push({ at: f.at, file: `static_burst_${(i % 4) + 1}.wav`, volume: 0.08 });
        }
      });
    }
    // The first segment of the film is the set switching on, not a channel change.
    segments.sort((a, b) => a.from - b.from);
    if (segments[0]) {
      segments[0] = { ...segments[0], from: 0, enter: "cut" };
    }

    const s0 = timeline.scenes[0];
    const p0 = planS0(s0, lang);
    const last = timeline.scenes[timeline.scenes.length - 1];
    const voiceEnd = last.from + lineEnd(last, last.lines.length - 1);
    const pullFrom = voiceEnd + Math.round(0.35 * fps);
    const pullTo = pullFrom + Math.round(0.9 * fps);
    const offFrom = durationInFrames - Math.round(0.85 * fps);
    const offTo = durationInFrames - Math.round(0.3 * fps);
    sfx.push({ at: offFrom - 2, file: "tv_off.wav", volume: 0.7 });

    return { segments, bursts, sfx, voice, p0, pullFrom, pullTo, offFrom, offTo };
  }, [timeline, lang, durationInFrames, fps]);

const Music: React.FC<{
  readonly timeline: Timeline;
  readonly voice: ReadonlyArray<{ from: number; duration: number }>;
  readonly until: number;
}> = ({ timeline, voice, until }) => {
  const { fps } = useVideoConfig();
  const start = timeline.musicStart;
  const volume = (f: number): number => {
    const abs = f + start;
    let duck = 0;
    for (const v of voice) {
      duck = Math.max(
        duck,
        interpolate(abs, [v.from - DUCK_RAMP, v.from, v.from + v.duration, v.from + v.duration + DUCK_RAMP], [0, 1, 1, 0], CLAMP),
      );
    }
    const fadeIn = interpolate(f, [0, 10], [0, 1], CLAMP);
    return fadeIn * (MUSIC_LEVEL + (MUSIC_DUCKED - MUSIC_LEVEL) * duck);
  };
  return (
    <Sequence from={start} durationInFrames={Math.max(1, until - start)} name="Music">
      <Audio
        src={staticFile(timeline.musicFile)}
        trimBefore={Math.round(timeline.musicOffsetS * fps)}
        volume={volume}
      />
    </Sequence>
  );
};

/** The dial points at the section on screen: one position per feature scene. */
const DIAL: Readonly<Record<string, number>> = { S1: 0, S5: 1, S6: 2, S7: 3, S8: 4, S9: 5 };

const dialAt = (timeline: Timeline, frame: number): number => {
  const current = [...timeline.scenes].reverse().find((s) => s.from <= frame);
  return DIAL[current?.id ?? ""] ?? 0;
};

/** The counter reads 00:00 until the camera pulls back, then rolls up a full week of work. */
const counterAt = (frame: number, from: number, to: number): string => {
  const minutes = Math.round(interpolate(frame, [from, to], [0, 40 * 60], { ...CLAMP, easing: EASE_IN_OUT }));
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return `${hh}:${mm}`;
};

export const Promo: React.FC<PromoProps> = ({ lang, plate: plateProp, timeline }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  if (!timeline) {
    throw new Error("Promo needs its timeline: render it through calculatePromoMetadata.");
  }
  const plate = plateProp ?? STAND_IN_PLATE;
  const plan = usePlan(timeline, lang, durationInFrames, fps);
  const { p0 } = plan;

  const look: CrtLook =
    [...plan.segments].reverse().find((s) => s.from <= frame)?.look ?? "broadcast";

  // Switching on, pushing into the glass; at the end, pulling back and switching off.
  const powerOn = interpolate(frame, [p0.powerOnStart, p0.powerOnEnd], [0, 1], CLAMP);
  const powerOff = interpolate(frame, [plan.offFrom, plan.offTo], [1, 0], CLAMP);
  const pushIn = interpolate(frame, [p0.pushStart, p0.pushEnd], [0, 1], { ...CLAMP, easing: EASE_IN_OUT });
  const pullOut = interpolate(frame, [plan.pullFrom, plan.pullTo], [0, 1], { ...CLAMP, easing: EASE_IN_OUT });
  const push = frame >= plan.pullFrom ? 1 - pullOut : pushIn;
  const power = Math.min(powerOn, powerOff);
  const geometry = bookendGeometry(plate, push, width, height);

  return (
    <>
      <TvBookend
        plate={plate}
        push={push}
        glow={LOOK_GLOW[look]}
        glowStrength={power}
        decor={(base) => (
          <TramografoDecor
            base={base}
            power={power}
            counter={counterAt(frame, plan.pullFrom, plan.offFrom)}
            dial={dialAt(timeline, frame)}
          />
        )}
      >
        <Crt
          segments={plan.segments}
          bursts={plan.bursts}
          power={power}
          overrides={push < 1 ? bookendCrtOverrides(CRT_LOOKS[look], geometry.pictureScale) : undefined}
        >
          {timeline.scenes.map((scene) => {
            const module = SCENES[scene.id];
            if (!module) {
              return null;
            }
            const { Component } = module;
            return (
              <Sequence key={scene.id} from={scene.from} durationInFrames={scene.durationInFrames} name={scene.id}>
                <Component scene={scene} lang={lang} />
              </Sequence>
            );
          })}
        </Crt>
      </TvBookend>

      {/* Sound. */}
      <Audio src={staticFile("sfx/room_tone_loop.wav")} loop volume={0.35} />
      {plan.segments.map((segment, i) => {
        const next = plan.segments[i + 1]?.from ?? durationInFrames;
        return segment.look === "broadcast" && next - segment.from > 20 ? (
          <Sequence key={`projector-${segment.from}`} from={segment.from} durationInFrames={next - segment.from} name="Projector">
            <Audio src={staticFile("sfx/projector_loop.wav")} loop volume={0.08} />
          </Sequence>
        ) : null;
      })}
      {plan.segments
        .filter((s) => s.enter === "channel")
        .map((s, i) => (
          <Sequence key={`channel-${s.from}`} from={Math.max(0, s.from - 3)} durationInFrames={40} name="Channel">
            <Audio src={staticFile(`sfx/static_burst_${(i % 4) + 1}.wav`)} volume={0.32} />
            <Sequence from={3}>
              <Audio src={staticFile(`sfx/clunk_${(i % 3) + 1}.wav`)} volume={0.5} />
            </Sequence>
          </Sequence>
        ))}
      <Music timeline={timeline} voice={plan.voice} until={plan.offFrom + 4} />
      {plan.voice.map((v) => (
        <Sequence key={v.src} from={v.from} durationInFrames={v.duration + 30} name={`Voice ${v.src}`}>
          <Audio src={staticFile(v.src)} />
        </Sequence>
      ))}
      {plan.sfx
        .filter((s) => s.at >= 0 && s.at < durationInFrames)
        .map((s, i) => (
          <Sequence key={`sfx-${i}`} from={s.at} durationInFrames={Math.min(240, durationInFrames - s.at)} name={s.file}>
            <Audio src={staticFile(`sfx/${s.file}`)} volume={s.volume} />
          </Sequence>
        ))}
    </>
  );
};
