import React, { useMemo } from "react";
import {
  AbsoluteFill,
  HtmlInCanvas,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { burstsFromChildren } from "./ChannelChange";
import { crtEffect } from "./crt-effect";
import {
  CRT_LOOKS,
  powerState,
  resolveCrt,
  type CrtBurst,
  type CrtLook,
  type CrtParams,
} from "./params";

export type CrtSegment = {
  /** First frame of the segment. */
  readonly from: number;
  readonly look: CrtLook;
  /**
   * How the segment is entered. "channel" (default) fires a channel-change burst
   * on its first frame; "cut" changes the tube state silently.
   */
  readonly enter?: "channel" | "cut";
};

export type CrtProps = {
  /** Resting look of the tube, or explicit parameters. */
  readonly look?: CrtLook | CrtParams;
  /**
   * Looks over time. When given, it replaces `look` and adds a channel change at
   * every boundary. To add one by hand, put a `<ChannelChange at={...} />` among
   * the children.
   */
  readonly segments?: ReadonlyArray<CrtSegment>;
  /** Extra faults: tears, rolls, static, colour drops, channel changes. */
  readonly bursts?: ReadonlyArray<CrtBurst>;
  /** 0 = set switched off, 1 = picture fully open. */
  readonly power?: number;
  /** Last word on any parameter for this frame. */
  readonly overrides?: Partial<CrtParams>;
  readonly children: React.ReactNode;
};

const lookAt = (
  frame: number,
  segments: ReadonlyArray<CrtSegment>,
): CrtLook => {
  let current = segments[0]?.look ?? "broadcast";
  for (const segment of segments) {
    if (segment.from <= frame) {
      current = segment.look;
    }
  }
  return current;
};

/** Channel-change bursts implied by a list of segments. */
export const burstsFromSegments = (
  segments: ReadonlyArray<CrtSegment>,
): CrtBurst[] =>
  segments
    .filter((s, i) => i > 0 && (s.enter ?? "channel") === "channel")
    .map((s) => ({ at: s.from, kind: "channel" as const, seed: s.from }));

/**
 * The television tube. Everything inside is captured with `<HtmlInCanvas>` and
 * run through the CRT shader. Mount it once around the whole film so the GL
 * state is created a single time.
 */
export const Crt: React.FC<CrtProps> = ({
  look = "broadcast",
  segments,
  bursts,
  power = 1,
  overrides,
  children,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  const allBursts = useMemo(
    () => [
      ...(segments ? burstsFromSegments(segments) : []),
      ...burstsFromChildren(children),
      ...(bursts ?? []),
    ],
    [segments, bursts, children],
  );

  const resting: CrtParams = segments
    ? CRT_LOOKS[lookAt(frame, segments)]
    : typeof look === "string"
      ? CRT_LOOKS[look]
      : look;

  let params = resolveCrt(frame, resting, allBursts);
  if (power < 1) {
    const p = powerState(power);
    params = {
      ...params,
      ...p,
      brightness: params.brightness * (p.brightness ?? 1),
      staticAmount: Math.max(params.staticAmount, p.staticAmount ?? 0),
    };
  }
  if (overrides) {
    params = { ...params, ...overrides };
  }

  return (
    <HtmlInCanvas
      width={width}
      height={height}
      effects={[crtEffect({ ...params, frame })]}
    >
      <AbsoluteFill style={{ backgroundColor: "#000" }}>
        {children}
      </AbsoluteFill>
    </HtmlInCanvas>
  );
};
