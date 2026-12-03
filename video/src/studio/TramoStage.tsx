import React, { useRef } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT } from "../fonts";
import { TRAMO, type Lang } from "../theme";
import { useAnchors, type AnchorMap } from "./anchors";
import { CameraRig, type CameraShot, type Viewport } from "./CameraRig";
import { Pointer, type PointerStep } from "./Pointer";
import { TRAMO_APP_SIZE, TramoWindow, type CaptureName } from "./TramoWindow";

/** Colour of the pointer and the hand-drawn marks on the app: brass, from the Tramógrafo. */
export const MARK_COLOR = "#E9B949";

/** The room Tramo is filmed in: its dark ground, a dot grid and a slow lime glow. */
const Backdrop: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pulse = 1 + 0.05 * Math.sin((frame / fps) * 1.6);
  return (
    <AbsoluteFill style={{ backgroundColor: "#0b0c09", overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "30%",
          width: 1500 * pulse,
          height: 1500 * pulse,
          translate: "-52% -50%",
          borderRadius: "50%",
          background: `radial-gradient(closest-side, ${TRAMO.lime}1c, transparent)`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.05) 1.3px, transparent 1.4px)",
          backgroundSize: "30px 30px",
        }}
      />
    </AbsoluteFill>
  );
};

const DEMO = { en: "DEMO DATA", es: "DATOS DE EJEMPLO" } as const;

/**
 * One shot of Tramo: the room, the camera, the window on a capture, the pointer,
 * marks drawn from the measured anchors, and `overlay` above it all, outside the
 * camera (lower thirds). A small tag says the data is made up.
 */
export const TramoStage: React.FC<{
  readonly lang: Lang;
  readonly shot: CaptureName;
  readonly scroll?: number;
  readonly fade?: { readonly shot: CaptureName; readonly t: number } | null;
  /** Drawn over the page, inside the window (typed text). */
  readonly inside?: React.ReactNode;
  readonly shots: ReadonlyArray<CameraShot>;
  readonly pointer?: ReadonlyArray<PointerStep>;
  readonly pointerStart?: { readonly x: number; readonly y: number };
  readonly marks?: (anchors: AnchorMap) => React.ReactNode;
  readonly viewport?: Viewport;
  readonly drift?: number;
  readonly overlay?: React.ReactNode;
}> = ({ lang, shot, scroll, fade, inside, shots, pointer, pointerStart, marks, viewport, drift, overlay }) => {
  const windowRef = useRef<HTMLDivElement>(null);
  const anchors = useAnchors(windowRef);

  return (
    <AbsoluteFill>
      <Backdrop />
      <CameraRig shots={shots} anchors={anchors} content={TRAMO_APP_SIZE} viewport={viewport} drift={drift}>
        <div ref={windowRef} style={{ position: "relative", width: TRAMO_APP_SIZE.width, height: TRAMO_APP_SIZE.height }}>
          <TramoWindow shot={shot} scroll={scroll} fade={fade} overlay={inside} />
        </div>
        {marks ? marks(anchors) : null}
        {pointer ? <Pointer steps={pointer} anchors={anchors} start={pointerStart} color={MARK_COLOR} /> : null}
      </CameraRig>
      <div
        style={{
          position: "absolute",
          right: 116,
          top: 66,
          padding: "9px 12px 9px 16px",
          borderRadius: 999,
          // A backing of the app's ground, so the tag never sits on the controls when the camera is close.
          backgroundColor: "rgba(22, 23, 19, 0.85)",
          fontFamily: FONT.ui,
          fontWeight: 700,
          fontSize: 15,
          letterSpacing: "0.28em",
          color: "rgba(247, 247, 240, 0.6)",
        }}
      >
        {DEMO[lang]}
      </div>
      {overlay}
    </AbsoluteFill>
  );
};
