import React from "react";
import type { CrtBurst } from "./params";

export type ChannelChangeProps = {
  /** Frame of the cut, in the timeline of the surrounding `<Crt>`. */
  readonly at: number;
  /** Length of the burst in frames, 4 to 8. Default 7. */
  readonly duration?: number;
  /** 0 to 1. Default 1. */
  readonly strength?: number;
  /** Changes where the tear bands fall. Defaults to `at`. */
  readonly seed?: number;
};

/** The burst a channel change puts on the tube. */
export const channelChange = (
  at: number,
  options: Omit<ChannelChangeProps, "at"> = {},
): CrtBurst => ({
  at,
  kind: "channel",
  duration: options.duration ?? 7,
  strength: options.strength ?? 1,
  seed: options.seed ?? at,
});

/**
 * A channel change: a few frames of static, tearing and colour loss that peak on
 * the cut, then one short vertical roll as the new picture locks.
 *
 * Place it as a direct child of `<Crt>`, next to the scenes it separates, and cut
 * the picture on the same frame:
 *
 *   <Crt look="broadcast">
 *     <Sequence durationInFrames={120}><SceneA /></Sequence>
 *     <ChannelChange at={120} />
 *     <Sequence from={120}><SceneB /></Sequence>
 *   </Crt>
 *
 * It renders nothing itself; `<Crt>` reads it and drives the shader. The burst is
 * deterministic: the same `at` and `seed` always give the same frames.
 */
export const ChannelChange: React.FC<ChannelChangeProps> = () => null;

/** Collects the bursts declared by `<ChannelChange>` elements among `children`. */
export const burstsFromChildren = (children: React.ReactNode): CrtBurst[] => {
  const out: CrtBurst[] = [];
  React.Children.forEach(children, (child) => {
    if (
      React.isValidElement<ChannelChangeProps>(child) &&
      child.type === ChannelChange
    ) {
      const { at, ...options } = child.props;
      out.push(channelChange(at, options));
    }
  });
  return out;
};

/** Scheduled ambient faults between cuts, so long shots do not sit perfectly clean. */
export const ambientFaults = (
  from: number,
  to: number,
  everyFrames: number,
  seed: number,
): CrtBurst[] => {
  const out: CrtBurst[] = [];
  const kinds = ["tear", "drop", "tear", "static"] as const;
  let i = 0;
  for (let at = from + everyFrames; at < to - 10; at += everyFrames) {
    // Deterministic offset so the faults do not land on a metronome.
    const wobble = Math.round(
      (((seed * 9301 + i * 49297) % 233280) / 233280 - 0.5) * everyFrames * 0.5,
    );
    out.push({
      at: at + wobble,
      kind: kinds[i % kinds.length],
      strength: 0.35 + 0.12 * ((i * 7 + seed) % 3),
      seed: seed + i,
    });
    i++;
  }
  return out;
};
