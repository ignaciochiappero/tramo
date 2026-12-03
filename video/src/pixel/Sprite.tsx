import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { FONT } from "../fonts";
import { BROADCAST } from "../theme";
import {
  CART_SIZE,
  CRAB_PALETTE,
  CRAB_SIZE,
  CRATE_PALETTE,
  CRATE_SIZE,
  FILE_PALETTE,
  FILE_SIZE,
  SNAKE_FRAMES,
  SNAKE_PALETTE,
  SNAKE_SIZE,
  cartFrame,
  crabFrame,
  crateFrame,
  fileFrame,
  snakeFrame,
  type Palette,
  type SpriteFrame,
} from "./sprites";

export type SpriteProps = {
  readonly frame: SpriteFrame;
  readonly palette: Palette;
  /** Size of one sprite pixel on screen. Keep it an integer. */
  readonly pixel: number;
  readonly flip?: boolean;
  readonly style?: React.CSSProperties;
};

/**
 * Draws one sprite frame on a fixed grid with hard pixel edges. Horizontal runs
 * of the same colour become a single rectangle.
 */
export const Sprite: React.FC<SpriteProps> = ({
  frame,
  palette,
  pixel,
  flip = false,
  style,
}) => {
  const height = frame.length;
  const width = frame[0]?.length ?? 0;
  const rects: React.ReactNode[] = [];
  for (let y = 0; y < height; y++) {
    const row = frame[y];
    let x = 0;
    while (x < width) {
      const key = row[x];
      let run = 1;
      while (x + run < width && row[x + run] === key) {
        run++;
      }
      if (key !== "." && palette[key]) {
        rects.push(
          <rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width={run}
            height={1}
            fill={palette[key]}
          />,
        );
      }
      x += run;
    }
  }
  return (
    <svg
      width={width * pixel}
      height={height * pixel}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
      style={{
        display: "block",
        scale: flip ? "-1 1" : undefined,
        ...style,
      }}
    >
      {rects}
    </svg>
  );
};

/** The crab, alive: it shuffles its legs, snaps its claws and blinks now and then. */
export const Crab: React.FC<{
  readonly pixel?: number;
  /** Frames per walking pose. */
  readonly stepFrames?: number;
  readonly flip?: boolean;
  readonly style?: React.CSSProperties;
}> = ({ pixel = 8, stepFrames = 6, flip, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const legs = (Math.floor(frame / stepFrames) % 2) as 0 | 1;
  // Two quick snaps every second and a half.
  const beat = frame % Math.round(1.5 * fps);
  const claws = (beat < 5 || (beat > 10 && beat < 15) ? 1 : 0) as 0 | 1;
  const blink = frame % Math.round(2.3 * fps) < 5;
  return (
    <Sprite
      frame={crabFrame(legs, claws, blink)}
      palette={CRAB_PALETTE}
      pixel={pixel}
      flip={flip}
      style={{ translate: `0 ${legs === 0 ? 0 : -pixel}px`, ...style }}
    />
  );
};

export const CRAB_PIXELS = CRAB_SIZE;

/** A crate with its label set in type over the paper patch. */
export const Crate: React.FC<{
  readonly label: string;
  readonly pixel?: number;
  readonly style?: React.CSSProperties;
}> = ({ label, pixel = 8, style }) => (
  <div
    style={{
      position: "relative",
      width: CRATE_SIZE.width * pixel,
      height: CRATE_SIZE.height * pixel,
      ...style,
    }}
  >
    <Sprite frame={crateFrame()} palette={CRATE_PALETTE} pixel={pixel} />
    <div
      style={{
        position: "absolute",
        left: 4 * pixel,
        top: 4 * pixel,
        width: (CRATE_SIZE.width - 8) * pixel,
        height: (CRATE_SIZE.height - 8) * pixel,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        fontFamily: FONT.terminal,
        fontSize: pixel * 2.5,
        lineHeight: 0.82,
        color: BROADCAST.ink,
        textTransform: "uppercase",
        whiteSpace: "pre-line",
      }}
    >
      {label}
    </div>
  </div>
);

/** The executable, as a single sheet. */
export const FileSprite: React.FC<{
  readonly pixel?: number;
  readonly style?: React.CSSProperties;
}> = ({ pixel = 8, style }) => (
  <Sprite
    frame={fileFrame()}
    palette={FILE_PALETTE}
    pixel={pixel}
    style={style}
  />
);

export const FILE_PIXELS = FILE_SIZE;

/**
 * The snake hauling a cart stacked with crates. The stack sways as it rolls, the
 * tallest crates the most.
 */
export const SnakeHauler: React.FC<{
  readonly labels: ReadonlyArray<string>;
  readonly pixel?: number;
  /** Frames per slither pose. */
  readonly stepFrames?: number;
  readonly style?: React.CSSProperties;
}> = ({ labels, pixel = 8, stepFrames = 7, style }) => {
  const frame = useCurrentFrame();
  const step = Math.floor(frame / stepFrames);
  const cartWidth = CART_SIZE.width * pixel;
  const crateH = (CRATE_SIZE.height - 1) * pixel;
  const stackHeight = labels.length * crateH + pixel;
  const ropeLength = 7 * pixel;
  const height = Math.max(
    stackHeight + CART_SIZE.height * pixel,
    SNAKE_SIZE.height * pixel,
  );
  const sway = Math.sin((frame / stepFrames / SNAKE_FRAMES) * Math.PI * 2);

  return (
    <div
      style={{
        position: "relative",
        width: cartWidth + ropeLength + SNAKE_SIZE.width * pixel,
        height,
        ...style,
      }}
    >
      {/* Cart and its load. */}
      <div style={{ position: "absolute", left: 0, bottom: 0 }}>
        <Sprite frame={cartFrame(step)} palette={CRATE_PALETTE} pixel={pixel} />
      </div>
      {labels.map((label, i) => {
        // Round the sway to whole sprite pixels so the stack never blurs.
        const lean = Math.round((sway * (i + 1)) / 2.2) * pixel * 0.5;
        const jog = (i % 2 === 0 ? 0 : 1) * pixel;
        return (
          <Crate
            key={`${label}-${i}`}
            label={label}
            pixel={pixel}
            style={{
              position: "absolute",
              left: 4 * pixel + jog - pixel + lean,
              bottom: (CART_SIZE.height - 3) * pixel + i * crateH,
            }}
          />
        );
      })}
      {/* Rope. */}
      <div
        style={{
          position: "absolute",
          left: cartWidth - pixel,
          bottom: 5 * pixel,
          width: ropeLength + 4 * pixel,
          height: pixel,
          backgroundColor: BROADCAST.ink,
        }}
      />
      <div style={{ position: "absolute", right: 0, bottom: 0 }}>
        <Sprite
          frame={snakeFrame(step)}
          palette={SNAKE_PALETTE}
          pixel={pixel}
        />
      </div>
    </div>
  );
};
