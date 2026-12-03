import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Badge, Stamp } from "../../broadcast/Badge";
import { Paper } from "../../broadcast/Paper";
import { Atom, Burst, Rule, Sparkle } from "../../broadcast/Shapes";
import { KineticHeadline, PrintType, ScriptAccent } from "../../broadcast/Type";
import { FONT } from "../../fonts";
import { CLAMP, EASE_OUT, pop } from "../../lib/motion";
import { Crab, FileSprite, SnakeHauler } from "../../pixel/Sprite";
import { BROADCAST } from "../../theme";

/** Every piece of the BROADCAST kit on one card: slam headline, burst, badges, sprites, stamp. */
export const BroadcastDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const burstIn = pop(frame, fps, 0.35 * fps);

  return (
    <Paper halftoneFrom="bottom-right" halftone={0.24}>
      {/* Sparkles: slow drift, each on its own phase. */}
      {[
        [1500, 120, 90, 0],
        [1690, 300, 46, 0.3],
        [1330, 250, 34, 0.6],
        [250, 880, 60, 0.15],
      ].map(([x, y, size, phase], i) => (
        <Sparkle
          key={i}
          size={size}
          color={i % 2 === 0 ? BROADCAST.ink : BROADCAST.mustard}
          style={{
            position: "absolute",
            left: x,
            top: y,
            rotate: `${frame * 0.35 + i * 20}deg`,
            scale:
              0.85 + 0.15 * Math.sin((frame / fps + phase) * Math.PI * 2 * 0.6),
          }}
        />
      ))}

      <div style={{ position: "absolute", left: 110, top: 92 }}>
        <div
          style={{
            fontFamily: FONT.ui,
            fontWeight: 800,
            fontSize: 24,
            letterSpacing: "0.32em",
            color: BROADCAST.inkSoft,
            marginBottom: 20,
            opacity: interpolate(frame, [4, 12], [0, 1], CLAMP),
          }}
        >
          AN IMPORTANT ANNOUNCEMENT
        </div>
        <KineticHeadline
          lines={["Rewritten", "in Rust"]}
          size={236}
          fill={BROADCAST.ink}
          ghost={BROADCAST.red}
          enter="slam"
          at={0.1 * fps}
          stagger={7}
        />
        <Rule
          width={860}
          progress={interpolate(frame, [0.5 * fps, 0.9 * fps], [0, 1], {
            ...CLAMP,
            easing: EASE_OUT,
          })}
          style={{ marginTop: 26 }}
        />
      </div>

      <div
        style={{
          position: "absolute",
          left: 1080,
          top: 590,
          display: "flex",
          gap: 22,
          alignItems: "center",
        }}
      >
        <Badge at={0.7 * fps} size={36}>
          Free
        </Badge>
        <Badge at={0.8 * fps} size={36} fill={BROADCAST.ink} rotate={-2}>
          Open source
        </Badge>
        <Badge
          at={0.9 * fps}
          size={36}
          fill={BROADCAST.mustard}
          color={BROADCAST.ink}
          rotate={1.5}
        >
          100% local
        </Badge>
      </div>

      {/* Seal with a script accent. */}
      <div
        style={{
          position: "absolute",
          left: 1180,
          top: 70,
          scale: interpolate(burstIn, [0, 1], [0, 1], {
            output: "perceptual-scale",
          }),
          rotate: `${-10 + frame * 0.12}deg`,
        }}
      >
        <Burst size={390} points={20} depth={0.16} fill={BROADCAST.red}>
          <div style={{ rotate: `${10 - frame * 0.12}deg` }}>
            <PrintType size={150} fill={BROADCAST.paper} ghost={null}>
              1.0
            </PrintType>
          </div>
        </Burst>
      </div>
      <div style={{ position: "absolute", left: 1090, top: 392 }}>
        <ScriptAccent size={150} at={0.55 * fps}>
          Now in Rust!
        </ScriptAccent>
      </div>

      <Atom
        size={130}
        spin={frame / (fps * 2.4)}
        style={{ position: "absolute", left: 1720, top: 668 }}
      />

      {/* Sprites: the old build hauling its load, the new one with nothing to carry. */}
      <div style={{ position: "absolute", left: 110, bottom: 84 }}>
        <SnakeHauler
          pixel={7}
          labels={["web\nbrowser", "python", "libs"]}
          style={{
            translate: `${interpolate(frame, [0, 4 * fps], [-40, 60])}px 0`,
          }}
        />
      </div>
      <div style={{ position: "absolute", left: 800, bottom: 84 }}>
        <Crab
          pixel={10}
          style={{
            translate: `${interpolate(frame, [0, 4 * fps], [0, 90])}px 0`,
          }}
        />
      </div>
      {/* All the new build has to carry: one file. */}
      <div style={{ position: "absolute", left: 1090, bottom: 92 }}>
        <FileSprite pixel={7} />
      </div>

      <div style={{ position: "absolute", left: 1210, bottom: 96 }}>
        <Stamp
          text="77× smaller"
          sub="measured"
          at={1.5 * fps}
          size={80}
          rotate={-7}
        />
      </div>
    </Paper>
  );
};
