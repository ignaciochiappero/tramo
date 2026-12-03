import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { glide } from "../lib/motion";
import {
  resolveTarget,
  type AnchorMap,
  type AnchorRect,
  type Target,
} from "./anchors";

export type CameraShot = {
  /** Frame on which the camera starts moving to this framing. */
  readonly at: number;
  /** What to look at: an anchor name of the app window, or a rectangle in its coordinates. */
  readonly focus: Target;
  /** Share of the viewport the focus should fill, 0 to 1. Default 0.72. */
  readonly fill?: number;
  /** Explicit scale instead of `fill`. */
  readonly scale?: number;
  /** Where the focus sits in the viewport, as fractions. Default centre. */
  readonly align?: readonly [number, number];
};

export type Viewport = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

type Pose = { cx: number; cy: number; scale: number; ax: number; ay: number };

const MAX_SCALE = 2.6;

const poseFor = (
  shot: CameraShot,
  anchors: AnchorMap,
  content: AnchorRect,
  viewport: Viewport,
): Pose => {
  const rect = resolveTarget(shot.focus, anchors, content);
  const fill = shot.fill ?? 0.72;
  const fit = Math.min(
    (viewport.width * fill) / Math.max(1, rect.width),
    (viewport.height * fill) / Math.max(1, rect.height),
  );
  return {
    cx: rect.x + rect.width / 2,
    cy: rect.y + rect.height / 2,
    scale: Math.min(MAX_SCALE, shot.scale ?? fit),
    ax: shot.align?.[0] ?? 0.5,
    ay: shot.align?.[1] ?? 0.5,
  };
};

const mixPose = (a: Pose, b: Pose, t: number): Pose => ({
  cx: a.cx + (b.cx - a.cx) * t,
  cy: a.cy + (b.cy - a.cy) * t,
  // Zoom blends in log space so a push-in feels even from start to end.
  scale: Math.exp(
    Math.log(a.scale) + (Math.log(b.scale) - Math.log(a.scale)) * t,
  ),
  ax: a.ax + (b.ax - a.ax) * t,
  ay: a.ay + (b.ay - a.ay) * t,
});

/**
 * A camera over the app window. Each shot names what to frame; the camera glides
 * from wherever it is to the new framing (critically damped, never a linear move)
 * and keeps a slow drift so a held shot is never frozen.
 *
 * Children are laid out in the app's own coordinates: a pointer or a mark placed
 * at an anchor's rectangle lands on that control at any zoom.
 */
export const CameraRig: React.FC<{
  readonly shots: ReadonlyArray<CameraShot>;
  readonly anchors: AnchorMap;
  /** Size of the content being filmed (the app window). */
  readonly content: { readonly width: number; readonly height: number };
  /** Region of the frame the camera fills. Defaults to the whole frame. */
  readonly viewport?: Viewport;
  /** Amount of idle drift, 0 to 1. */
  readonly drift?: number;
  readonly children: React.ReactNode;
}> = ({ shots, anchors, content, viewport, drift = 1, children }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const view = viewport ?? { x: 0, y: 0, width, height };
  const contentRect: AnchorRect = { x: 0, y: 0, ...content };

  let pose: Pose = poseFor(
    shots[0] ?? { at: 0, focus: contentRect, fill: 0.9 },
    anchors,
    contentRect,
    view,
  );
  for (let i = 1; i < shots.length; i++) {
    const shot = shots[i];
    if (frame < shot.at) {
      break;
    }
    pose = mixPose(
      pose,
      poseFor(shot, anchors, contentRect, view),
      glide(frame, fps, shot.at),
    );
  }

  const t = frame / fps;
  const scale = pose.scale * (1 + drift * 0.004 * Math.sin(t * 0.9));
  const cx = pose.cx + drift * 3 * Math.sin(t * 0.7 + 1.3);
  const cy = pose.cy + drift * 2 * Math.cos(t * 0.55);
  const tx = view.x + view.width * pose.ax - cx * scale;
  const ty = view.y + view.height * pose.ay - cy * scale;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: content.width,
        height: content.height,
        transformOrigin: "0 0",
        translate: `${tx}px ${ty}px`,
        scale,
      }}
    >
      {children}
    </div>
  );
};
