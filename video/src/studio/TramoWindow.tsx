import React from "react";
import { Img, staticFile } from "remotion";
import captures from "../../public/app/captures.json";
import { TramoMark } from "../broadcast/TramoMark";
import { FONT } from "../fonts";
import { TRAMO } from "../theme";

/**
 * Tramo itself, as the camera films it: a browser window showing a real
 * capture of the app (public/app, taken from the app's own components with
 * demo data). Every rectangle measured at capture time becomes a `data-anchor`,
 * so the camera, the pointer and the marks find the real controls.
 */

type Rect = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
type Capture = {
  readonly file: string;
  readonly width: number;
  readonly height: number;
  readonly scrollY: number;
  readonly anchors: Readonly<Record<string, Rect>>;
};

const CAPTURES = captures as unknown as Readonly<Record<string, Capture>>;
export type CaptureName = string;

/** CSS pixels of the captured page, as the browser had them. */
const PAGE_W = 1280;
const VIEW_H = 800;
/** Window pixels per page pixel. */
export const K = 1425 / PAGE_W;
/** Height of the window's title bar. */
export const BAR = 46;

export const TRAMO_APP_SIZE = { width: 1425, height: Math.round(BAR + VIEW_H * K) } as const;

export const capture = (name: CaptureName): Capture => {
  const c = CAPTURES[name];
  if (!c) {
    throw new Error(`No capture named "${name}" in public/app/captures.json`);
  }
  return c;
};

/** A rectangle of a capture, in window pixels, for a given scroll of the page (page pixels). */
export const toWindow = (name: CaptureName, rect: Rect, scroll = 0): Rect => {
  const c = capture(name);
  return {
    x: rect.x * K,
    y: BAR + (rect.y - c.scrollY - scroll) * K,
    width: rect.width * K,
    height: rect.height * K,
  };
};

const Layer: React.FC<{ readonly name: CaptureName; readonly scroll: number; readonly opacity?: number }> = ({
  name,
  scroll,
  opacity = 1,
}) => {
  const c = capture(name);
  return (
    <Img
      src={staticFile(c.file)}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: c.width * K,
        height: c.height * K,
        translate: `0 ${-scroll * K}px`,
        opacity,
      }}
    />
  );
};

export const TramoWindow: React.FC<{
  /** The capture on screen. */
  readonly shot: CaptureName;
  /** How far the page is scrolled, in page pixels (full-page captures). */
  readonly scroll?: number;
  /** A second capture dissolving in over the first, `t` from 0 to 1. */
  readonly fade?: { readonly shot: CaptureName; readonly t: number } | null;
  /** Drawn over the page: typed text, highlights. Coordinates in window pixels. */
  readonly overlay?: React.ReactNode;
}> = ({ shot, scroll = 0, fade = null, overlay }) => {
  // The anchors come from whichever capture dominates the frame.
  const anchorShot = fade && fade.t >= 0.5 ? fade.shot : shot;
  const anchors = capture(anchorShot).anchors;

  return (
    <div
      data-anchor="window"
      style={{
        position: "relative",
        width: TRAMO_APP_SIZE.width,
        height: TRAMO_APP_SIZE.height,
        borderRadius: 18,
        overflow: "hidden",
        backgroundColor: TRAMO.ground,
        boxShadow: "0 40px 90px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.06)",
      }}
    >
      {/* Title bar: a plain browser window with the app's tab. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          right: 0,
          height: BAR,
          backgroundColor: "#0e0f0c",
          display: "flex",
          alignItems: "center",
          gap: 9,
          paddingLeft: 18,
        }}
      >
        {["#e8685a", "#e6b445", "#7dbb53"].map((c) => (
          <span key={c} style={{ width: 13, height: 13, borderRadius: "50%", backgroundColor: c, opacity: 0.85 }} />
        ))}
        <div
          style={{
            marginLeft: 22,
            height: 32,
            marginTop: 14,
            padding: "0 18px 0 12px",
            display: "flex",
            alignItems: "center",
            gap: 9,
            borderRadius: "10px 10px 0 0",
            backgroundColor: TRAMO.ground,
            fontFamily: FONT.app,
            fontWeight: 500,
            fontSize: 15,
            color: TRAMO.ink,
          }}
        >
          <TramoMark size={18} />
          Tramo
        </div>
      </div>

      <div style={{ position: "absolute", left: 0, top: BAR, right: 0, bottom: 0, overflow: "hidden" }}>
        <Layer name={shot} scroll={scroll} />
        {fade ? <Layer name={fade.shot} scroll={scroll} opacity={fade.t} /> : null}
      </div>

      {Object.entries(anchors).map(([name, rect]) => {
        const r = toWindow(anchorShot, rect, scroll);
        return (
          <div
            key={name}
            data-anchor={name}
            style={{ position: "absolute", left: r.x, top: r.y, width: r.width, height: r.height, pointerEvents: "none" }}
          />
        );
      })}

      {overlay}
    </div>
  );
};

/** Text typed into one of the app's fields, drawn over its capture. */
export const TypedField: React.FC<{
  readonly shot: CaptureName;
  readonly anchor: string;
  readonly text: string;
  /** Characters on screen. */
  readonly shown: number;
  readonly scroll?: number;
  /** Left padding of the field's text, in page pixels. */
  readonly padLeft?: number;
  readonly background?: string;
  readonly caret?: boolean;
}> = ({ shot, anchor, text, shown, scroll = 0, padLeft = 12, background = TRAMO.raised, caret = true }) => {
  const rect = capture(shot).anchors[anchor];
  if (!rect) {
    return null;
  }
  const r = toWindow(shot, rect, scroll);
  return (
    <div
      style={{
        position: "absolute",
        left: r.x + padLeft * K,
        top: r.y + 4,
        width: r.width - padLeft * K - 8,
        height: r.height - 8,
        display: "flex",
        alignItems: "center",
        backgroundColor: background,
        fontFamily: FONT.app,
        fontSize: 14 * K,
        color: TRAMO.ink,
        whiteSpace: "pre",
      }}
    >
      {text.slice(0, shown)}
      {caret ? <span style={{ width: 1.5, height: 17 * K, marginLeft: 1, backgroundColor: TRAMO.ink }} /> : null}
    </div>
  );
};
