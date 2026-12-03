import { useLayoutEffect, useState, type RefObject } from "react";
import { useFontsReady } from "../broadcast/Type";

export type AnchorRect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

export type AnchorMap = Readonly<Record<string, AnchorRect>>;

/**
 * Rectangle of an element relative to `root`, from layout offsets. Offsets ignore
 * CSS transforms, so the result is in the app's own coordinates no matter how the
 * camera has scaled or moved the window.
 */
const rectWithin = (el: HTMLElement, root: HTMLElement): AnchorRect | null => {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== root) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  if (node !== root) {
    return null;
  }
  return { x, y, width: el.offsetWidth, height: el.offsetHeight };
};

const sameMap = (a: AnchorMap, b: AnchorMap): boolean => {
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) {
    return false;
  }
  for (const k of ka) {
    const ra = a[k];
    const rb = b[k];
    if (
      !rb ||
      ra.x !== rb.x ||
      ra.y !== rb.y ||
      ra.width !== rb.width ||
      ra.height !== rb.height
    ) {
      return false;
    }
  }
  return true;
};

/**
 * Measures every `[data-anchor]` inside `rootRef` after each render and returns
 * their rectangles in the root's coordinates. The map only changes identity when
 * a rectangle actually moved, so it is safe to use as a dependency.
 * `rootRef` must point at a positioned element (the app window is).
 */
export const useAnchors = (
  rootRef: RefObject<HTMLElement | null>,
): AnchorMap => {
  const [anchors, setAnchors] = useState<AnchorMap>({});
  // Text widths change when the fonts arrive: measure again once they are in.
  const fontsReady = useFontsReady();

  // No dependency list on purpose: layout can change with any prop of the window.
  // The update is guarded by `sameMap`, so it settles after one pass.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) {
      return;
    }
    const next: Record<string, AnchorRect> = {};
    const own = root.getAttribute("data-anchor");
    if (own) {
      next[own] = {
        x: 0,
        y: 0,
        width: root.offsetWidth,
        height: root.offsetHeight,
      };
    }
    root.querySelectorAll<HTMLElement>("[data-anchor]").forEach((el) => {
      const name = el.getAttribute("data-anchor");
      const rect = name ? rectWithin(el, root) : null;
      if (name && rect) {
        next[name] = rect;
      }
    });
    setAnchors((prev) => (sameMap(prev, next) ? prev : next));
  });

  return fontsReady ? anchors : {};
};

export type Target = string | AnchorRect;

export const resolveTarget = (
  target: Target,
  anchors: AnchorMap,
  fallback: AnchorRect,
): AnchorRect =>
  typeof target === "string" ? (anchors[target] ?? fallback) : target;
