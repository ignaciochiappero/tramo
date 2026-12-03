import React from "react";
import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig } from "remotion";
import type { CrtParams } from "../crt/params";
import { clamp01, lerp } from "../lib/motion";
import { noise1 } from "../lib/rand";
import type { PlateSpec } from "./plate";

const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Geometry of the bookend for a push value, shared by the component and its callers. */
export const bookendGeometry = (
  plate: PlateSpec,
  push: number,
  frameWidth: number,
  frameHeight: number,
) => {
  // The plate is authored at twice the frame size; `base` is its on-screen scale at push 0.
  const base = frameWidth / plate.width;
  const sw = plate.screen.width * base;
  const sh = plate.screen.height * base;
  const cx = (plate.screen.x + plate.screen.width / 2) * base;
  const cy = (plate.screen.y + plate.screen.height / 2) * base;
  // At push 1 the glass covers the whole frame.
  const fill = Math.max(frameWidth / sw, frameHeight / sh);
  const p = clamp01(push);
  const scale = Math.exp(Math.log(fill) * p);
  // The picture covers the glass in the wide shot and is never shown larger than life.
  const cover = Math.max(sw / frameWidth, sh / frameHeight);
  const pictureScale = Math.min(cover * scale, 1);
  return {
    base,
    cx,
    cy,
    scale,
    tx: lerp(0, frameWidth / 2 - cx, p),
    ty: lerp(0, frameHeight / 2 - cy, p),
    sw,
    sh,
    /** Size of the picture on screen relative to full frame (1 = fills the frame). */
    pictureScale,
  };
};

/**
 * Tube settings that depend on how large the picture is on screen. In the wide
 * shot the raster is far finer than a pixel, so scanlines and grille would only
 * alias; they come in as the camera reaches the glass.
 */
export const bookendCrtOverrides = (
  look: CrtParams,
  pictureScale: number,
): Partial<CrtParams> => {
  const near = smooth(0.55, 1, pictureScale);
  return {
    scanline: look.scanline * near,
    mask: look.mask * near,
    noise: look.noise * (0.5 + 0.5 * near),
    jitter: look.jitter * near,
    // Seen from across the room the glow of the tube reads stronger.
    bloom: look.bloom + (1 - near) * 0.25,
  };
};

/**
 * The film's bookend: a television in a dim room, with the picture playing on
 * its tube. `push` moves the camera from the wide shot (0) into the glass (1), at
 * which point the picture fills the frame at exactly full size, so the cut to
 * the bare picture is invisible.
 *
 * The light the screen throws on the room (`plate_spill`) is tinted with `glow`
 * and breathes with it; pass the dominant colour of the picture. The glass
 * reflection sits on top with screen blending and fades as the camera arrives.
 */
export const TvBookend: React.FC<{
  readonly plate: PlateSpec;
  readonly push: number;
  /** Colour of the light the picture throws into the room. */
  readonly glow?: string;
  /** Strength of that light, 0 to 1 (follow the tube's power). */
  readonly glowStrength?: number;
  /** The picture: normally a `<Crt>`. */
  readonly children: React.ReactNode;
  /** What moves on the device itself, drawn in plate pixels times `base`. */
  readonly decor?: (base: number) => React.ReactNode;
}> = ({ plate, push, glow = "#fff1dc", glowStrength = 1, children, decor }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const g = bookendGeometry(plate, push, width, height);

  if (push >= 1) {
    return (
      <AbsoluteFill style={{ backgroundColor: "#000" }}>
        {children}
      </AbsoluteFill>
    );
  }

  // The opening in front of the picture widens over the last stretch of the push,
  // so no corner of the glass is still in frame when the camera arrives.
  const open = 1 + 0.6 * smooth(0.82, 1, push);
  const flicker =
    0.9 +
    0.1 * noise1(frame / 5, "spill") +
    0.04 * noise1(frame / 1.7, "spill-fast");
  const plateSize: React.CSSProperties = {
    position: "absolute",
    left: 0,
    top: 0,
    width: plate.width * g.base,
    height: plate.height * g.base,
  };
  const screenLeft = plate.screen.x * g.base;
  const screenTop = plate.screen.y * g.base;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000", overflow: "hidden" }}>
      <div
        style={{
          ...plateSize,
          transformOrigin: `${g.cx}px ${g.cy}px`,
          translate: `${g.tx}px ${g.ty}px`,
          scale: g.scale,
        }}
      >
        <Img src={plate.images.off} style={plateSize} />
        {/* The matte is used as a CSS mask below; loading it here holds the render until it is in. */}
        {plate.images.matte ? (
          <Img
            src={plate.images.matte}
            style={{ ...plateSize, visibility: "hidden" }}
          />
        ) : null}

        {/* Light from the screen on the cabinet, wall and floor. */}
        <div
          style={{
            ...plateSize,
            isolation: "isolate",
            mixBlendMode: "screen",
            opacity: clamp01(glowStrength * flicker),
          }}
        >
          <Img src={plate.images.spill} style={plateSize} />
          <div
            style={{
              ...plateSize,
              backgroundColor: glow,
              mixBlendMode: "multiply",
            }}
          />
        </div>

        {decor?.(g.base)}

        {/* The glass: everything inside is clipped to the tube. */}
        <div
          style={{
            position: "absolute",
            left: screenLeft,
            top: screenTop,
            width: g.sw,
            height: g.sh,
            scale: open,
            overflow: "hidden",
            backgroundColor: "#000",
            ...(plate.images.matte
              ? {
                  maskImage: `url(${plate.images.matte})`,
                  maskMode: "luminance",
                  maskRepeat: "no-repeat",
                  maskSize: `${plate.width * g.base}px ${plate.height * g.base}px`,
                  maskPosition: `${-screenLeft}px ${-screenTop}px`,
                }
              : { borderRadius: plate.cornerRadius * g.base }),
          }}
        >
          <div
            style={{
              position: "absolute",
              left: g.sw / 2 - width / 2,
              top: g.sh / 2 - height / 2,
              width,
              height,
              scale: g.pictureScale / g.scale / open,
            }}
          >
            {children}
          </div>
        </div>

        <Img
          src={plate.images.reflection}
          style={{
            ...plateSize,
            mixBlendMode: "screen",
            opacity: 1 - smooth(0.7, 0.98, push),
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
