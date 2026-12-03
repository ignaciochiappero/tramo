import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Stamp } from "../broadcast/Badge";
import { CLAIMS, FOOTNOTES } from "../compositions/claims";
import { cue, type TimedScene } from "../compositions/timeline";
import { FONT } from "../fonts";
import { CLAMP, EASE_OUT } from "../lib/motion";
import { Odometer } from "../terminal/Odometer";
import { BoxFrame, PhosphorText, TerminalScreen, TypedLine } from "../terminal/Terminal";
import { TERMINAL, type Lang } from "../theme";
import { counterTicks, SAFE, typeKeys, type SceneModule, type SceneProps } from "./shared";

const TOKENS = {
  en: { tests: "tests", one: "one", four: "four" },
  es: { tests: "tests", one: "una", four: "cuatro" },
} as const;

const COPY = {
  en: { right: "TRAMÓGRAFO · MOD. 57", passing: "PASSING", ok: "OK" },
  es: { right: "TRAMÓGRAFO · MOD. 57", passing: "EN VERDE", ok: "OK" },
} as const;

const COMMAND = "pnpm test";
/** Real test files of the repository, as Vitest lists them. */
const FILES = [
  "features/time/paid.test.ts",
  "features/time/history.test.ts",
  "features/metrics/aggregate.test.ts",
  "features/guide/tour.test.ts",
  "lib/pagination.test.ts",
];

export const planS4 = (scene: TimedScene, lang: Lang) => {
  const t = TOKENS[lang];
  const command = 12;
  const files = command + 40;
  const passed = Math.max(files + FILES.length * 8 + 14, cue(scene, 0, t.tests));
  const one = Math.max(passed + 90, cue(scene, 1, t.one));
  const four = Math.max(one + 90, cue(scene, 1, t.four));
  return { command, files, passed, one, four };
};

const Figure: React.FC<{ readonly label: string; readonly value: number; readonly unit: string; readonly at: number; readonly digits: number }> = ({
  label,
  value,
  unit,
  at,
  digits,
}) => {
  const frame = useCurrentFrame();
  const shown = interpolate(frame, [at, at + 30], [value > 9 ? 0 : 9, value], { ...CLAMP, easing: EASE_OUT });
  if (frame < at - 10) {
    return null;
  }
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 34, opacity: interpolate(frame, [at - 10, at], [0, 1], CLAMP) }}>
      <PhosphorText size={54} color={TERMINAL.dim} style={{ width: 760, whiteSpace: "nowrap" }}>
        {label}
      </PhosphorText>
      <Odometer value={shown} integerDigits={digits} size={120} color={TERMINAL.hot} leading="blank" glow />
      <PhosphorText size={64} color={TERMINAL.phosphor}>
        {unit}
      </PhosphorText>
    </div>
  );
};

const S4: React.FC<SceneProps> = ({ scene, lang }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = planS4(scene, lang);
  const [hoodCap, passingCap] = scene.lines[0].captions;
  const [bulkCap, historyCap] = scene.lines[1].captions;
  const [bulkLabel, bulkFigure] = bulkCap.split(": ");
  const [historyLabel, historyFigure] = historyCap.split(": ");
  const tests = interpolate(frame, [p.passed - 24, p.passed + 6], [0, CLAIMS.tests], { ...CLAMP, easing: EASE_OUT });
  const reportIn = frame >= p.one - 20;

  return (
    <TerminalScreen padding={`${SAFE.y + 10}px ${SAFE.x}px`}>
      <BoxFrame title={hoodCap} right={COPY[lang].right} style={{ height: "100%" }}>
        {!reportIn ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <TypedLine text={COMMAND} at={p.command} cps={14} prompt="$ " size={60} color={TERMINAL.phosphor} />
            {FILES.map((file, i) => (
              <PhosphorText key={file} size={40} color={TERMINAL.dim} style={{ opacity: frame >= p.files + i * 8 ? 1 : 0 }}>
                {` ✓ ${file}`}
              </PhosphorText>
            ))}
            <PhosphorText size={40} color={TERMINAL.dim} style={{ opacity: frame >= p.files + FILES.length * 8 ? 1 : 0 }}>
              {"   …"}
            </PhosphorText>
            <div style={{ marginTop: 26, display: "flex", alignItems: "baseline", gap: 30, opacity: frame >= p.passed - 24 ? 1 : 0 }}>
              <Odometer value={tests} integerDigits={3} size={150} color={TERMINAL.hot} leading="blank" glow />
              <PhosphorText size={78} color={TERMINAL.phosphor}>
                {passingCap}
              </PhosphorText>
            </div>
            {frame >= p.passed ? (
              <Stamp text={COPY[lang].passing} size={80} at={p.passed + 4} rotate={-8} color={TERMINAL.phosphor} style={{ position: "absolute", right: 260, top: 420 }} />
            ) : null}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 70, marginTop: 40 }}>
            <Figure label={bulkLabel} value={CLAIMS.bulkStatements} unit={bulkFigure.replace(/^\d+\s*/, "")} at={p.one} digits={1} />
            <Figure label={historyLabel} value={CLAIMS.historyStatements} unit={historyFigure.replace(/^\d+\s*/, "")} at={p.four} digits={1} />
          </div>
        )}
        <div
          style={{
            position: "absolute",
            left: 40,
            right: 40,
            bottom: 26,
            fontFamily: FONT.terminal,
            fontSize: 38,
            color: TERMINAL.dim,
            opacity: reportIn ? interpolate(frame, [p.one, p.one + 0.4 * fps], [0, 1], CLAMP) : 0,
          }}
        >
          {`* ${FOOTNOTES[lang][0]}`}
        </div>
      </BoxFrame>
    </TerminalScreen>
  );
};

export const sceneS4: SceneModule = {
  Component: S4,
  looks: (scene, lang) => [
    { at: 0, look: "terminal", enter: "channel" },
    { at: planS4(scene, lang).one - 20, look: "terminal", enter: "channel" },
  ],
  sfx: (scene, lang) => {
    const p = planS4(scene, lang);
    return [
      ...typeKeys(p.command, COMMAND, 14, 60, { volume: 0.2 }),
      { at: p.command + Math.round((COMMAND.length / 14) * 60) + 2, file: "type_return.wav", volume: 0.3 },
      ...FILES.map((_, i) => ({ at: p.files + i * 8, file: `counter_tick_${(i % 6) + 1}.wav`, volume: 0.12 })),
      ...counterTicks(p.passed - 24, 30, { volume: 0.16 }),
      { at: p.passed + 4, file: "stamp.wav", volume: 0.5 },
      { at: p.passed + 8, file: "bell_ding.wav", volume: 0.18 },
      ...counterTicks(p.one, 30, { volume: 0.16, seed: 1 }),
      { at: p.one + 30, file: "bell_ding.wav", volume: 0.2 },
      ...counterTicks(p.four, 30, { volume: 0.16, seed: 2 }),
      { at: p.four + 30, file: "bell_ding.wav", volume: 0.2 },
    ];
  },
};
