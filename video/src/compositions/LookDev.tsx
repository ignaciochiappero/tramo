import React from "react";
import {
  AbsoluteFill,
  interpolate,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
  type CalculateMetadataFunction,
} from "remotion";
import { loadPlate, STAND_IN_PLATE, type PlateSpec } from "../bookend/plate";
import {
  bookendCrtOverrides,
  bookendGeometry,
  TvBookend,
} from "../bookend/TvBookend";
import { TestCard } from "../broadcast/TestCard";
import { ambientFaults } from "../crt/ChannelChange";
import { Crt, type CrtSegment } from "../crt/Crt";
import { CRT_LOOKS, type CrtLook } from "../crt/params";
import { CLAMP, EASE_IN_OUT } from "../lib/motion";
import { BroadcastDemo } from "./lookdev/BroadcastDemo";
import { TramoWindow } from "../studio/TramoWindow";
import { TerminalDemo } from "./lookdev/TerminalDemo";
import { LOOK_GLOW } from "../theme";

export type LookDevProps = {
  readonly plate: PlateSpec | null;
};

export const calculateLookDevMetadata: CalculateMetadataFunction<
  LookDevProps
> = async ({ props }) => ({ props: { ...props, plate: await loadPlate() } });

/**
 * Look-development reel, about 14 s. One pass through everything the film is
 * built from: the television bookend switching on, the push into its screen,
 * then BROADCAST, TERMINAL and STUDIO with a channel change between each, and the
 * pull-back with the set switching off. Used for stills, not for delivery.
 */
export const LookDev: React.FC<LookDevProps> = ({ plate: plateProp }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  const plate = plateProp ?? STAND_IN_PLATE;

  const card = Math.round(2.5 * fps);
  const broadcast = card + Math.round(3 * fps);
  const terminal = broadcast + Math.round(3.5 * fps);
  const studio = terminal + Math.round(3.5 * fps);
  const end = durationInFrames;

  const segments: CrtSegment[] = [
    { from: 0, look: "broadcast" },
    { from: card, look: "broadcast" },
    { from: broadcast, look: "terminal" },
    { from: terminal, look: "studio" },
    { from: studio, look: "broadcast" },
  ];
  const look: CrtLook =
    [...segments].reverse().find((s) => s.from <= frame)?.look ?? "broadcast";

  // Opening: the set warms up, then the camera pushes into the glass.
  const powerOn = interpolate(frame, [0.3 * fps, 1.2 * fps], [0, 1], CLAMP);
  const pushIn = interpolate(frame, [1.0 * fps, card], [0, 1], {
    ...CLAMP,
    easing: EASE_IN_OUT,
  });
  // Closing: pull back, then switch off.
  const pullOut = interpolate(
    frame,
    [studio + 0.15 * fps, studio + 0.95 * fps],
    [0, 1],
    {
      ...CLAMP,
      easing: EASE_IN_OUT,
    },
  );
  const powerOff = interpolate(
    frame,
    [end - 0.55 * fps, end - 0.1 * fps],
    [1, 0],
    CLAMP,
  );

  const push = frame < studio ? pushIn : 1 - pullOut;
  const power = Math.min(powerOn, powerOff);
  const geometry = bookendGeometry(plate, push, width, height);

  return (
    <TvBookend
      plate={plate}
      push={push}
      glow={LOOK_GLOW[look]}
      glowStrength={power}
    >
      <Crt
        segments={segments}
        bursts={[
          ...ambientFaults(card, broadcast, Math.round(1.3 * fps), 3),
          ...ambientFaults(broadcast, terminal, Math.round(1.6 * fps), 5),
        ]}
        power={power}
        overrides={
          push < 1
            ? bookendCrtOverrides(CRT_LOOKS[look], geometry.pictureScale)
            : undefined
        }
      >
        <Sequence durationInFrames={card} name="Test card">
          <TestCard
            title="Please stand by"
            sub="An important announcement follows"
          />
        </Sequence>
        <Sequence
          from={card}
          durationInFrames={broadcast - card}
          name="Broadcast kit"
        >
          <BroadcastDemo />
        </Sequence>
        <Sequence
          from={broadcast}
          durationInFrames={terminal - broadcast}
          name="Terminal kit"
        >
          <TerminalDemo />
        </Sequence>
        <Sequence
          from={terminal}
          durationInFrames={studio - terminal}
          name="Studio kit"
        >
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", backgroundColor: "#0b0c09" }}>
            <TramoWindow shot="home-running" />
          </AbsoluteFill>
        </Sequence>
        <Sequence
          from={studio}
          durationInFrames={end - studio}
          name="Sign-off card"
        >
          <TestCard
            title="Now in Rust"
            sub="github.com/ignaciochiappero/cronista"
          />
        </Sequence>
      </Crt>
    </TvBookend>
  );
};
