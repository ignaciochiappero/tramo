import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CLAMP } from "../../lib/motion";
import { BarCompare } from "../../terminal/BarCompare";
import {
  BlockBar,
  BoxFrame,
  PhosphorText,
  TerminalScreen,
  TypedLine,
} from "../../terminal/Terminal";
import { TERMINAL } from "../../theme";

/** Every piece of the TERMINAL kit: frame, typed build, block bar, bar comparison with odometer. */
export const TerminalDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const compile = interpolate(frame, [0.9 * fps, 2.0 * fps], [0, 1], CLAMP);

  return (
    <TerminalScreen>
      <BoxFrame
        title=" CRONISTA LABS "
        right=" REPORT 1.0 "
        style={{ height: "100%", boxSizing: "border-box" }}
      >
        <TypedLine
          prompt="C:\cronista> "
          text="cargo build --release"
          at={0.1 * fps}
          cps={34}
        />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 26,
            marginTop: 8,
            opacity: frame > 0.85 * fps ? 1 : 0,
          }}
        >
          <PhosphorText size={44} color={TERMINAL.dim}>
            {"   Compiling cronista v1.0.0"}
          </PhosphorText>
          <BlockBar value={compile} cells={22} cellWidth={20} height={30} />
          <PhosphorText size={44}>{`${Math.round(compile * 100)
            .toString()
            .padStart(3, " ")}%`}</PhosphorText>
        </div>
        <PhosphorText
          size={44}
          color={TERMINAL.hot}
          style={{ marginTop: 8, opacity: compile >= 1 ? 1 : 0 }}
        >
          {"    Finished release [optimized]"}
        </PhosphorText>

        <div style={{ marginTop: 56 }}>
          <BarCompare
            label="DOWNLOAD SIZE"
            unit="MB"
            from={519}
            to={6.7}
            decimals={1}
            fromTag="v0.8 · PYTHON"
            toTag="v1.0 · RUST"
            width={1560}
            at={Math.round(2.2 * fps)}
          />
        </div>
        <PhosphorText
          size={34}
          color={TERMINAL.dim}
          style={{ position: "absolute", left: 60, bottom: 46 }}
        >
          {"* installer size on GitHub. Sample figures for look development."}
        </PhosphorText>
      </BoxFrame>
    </TerminalScreen>
  );
};
