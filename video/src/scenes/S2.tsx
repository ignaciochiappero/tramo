import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Stamp } from "../broadcast/Badge";
import { Paper } from "../broadcast/Paper";
import { KineticHeadline } from "../broadcast/Type";
import { cue, type TimedScene } from "../compositions/timeline";
import { FONT } from "../fonts";
import { CLAMP, pop } from "../lib/motion";
import { Hourglass } from "../pixel/Hourglass";
import { BROADCAST, type Lang } from "../theme";
import { SAFE, type SceneModule, type SceneProps } from "./shared";

const TOKENS = {
  en: { sheet: "spreadsheet", nobody: "nobody" },
  es: { sheet: "hoja", nobody: "nadie" },
} as const;

/** The old way, as an exhibit: a timesheet nobody keeps, in our own drawing. */
const SHEET = {
  en: {
    head: ["Day", "Project", "Hours", "Paid?"],
    rows: [
      ["Mon 3", "Website", "3.5", "yes"],
      ["Tue 4", "App", "2", "?"],
      ["Wed 5", "Brand", "??", "?"],
      ["Thu 6", "Website", "4", "I think"],
      ["Fri 7", "Support", "", "?"],
      ["Mon 10", "App", "5?", "no?"],
    ],
    note: "did we bill this?",
  },
  es: {
    head: ["Día", "Proyecto", "Horas", "¿Pagado?"],
    rows: [
      ["lun 3", "Web", "3,5", "sí"],
      ["mar 4", "App", "2", "?"],
      ["mié 5", "Marca", "??", "?"],
      ["jue 6", "Web", "4", "creo"],
      ["vie 7", "Soporte", "", "?"],
      ["lun 10", "App", "¿5?", "¿no?"],
    ],
    note: "¿esto se cobró?",
  },
} as const;

export const planS2 = (scene: TimedScene, lang: Lang) => {
  const t = TOKENS[lang];
  // The exhibit is up right after its headline; the rows fill in as the line goes on.
  const sheet = Math.min(Math.max(14, cue(scene, 0, t.sheet) - 4), 24);
  const nobody = Math.max(sheet + 110, cue(scene, 0, t.nobody));
  return { sheet, nobody };
};

const S2: React.FC<SceneProps> = ({ scene, lang }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = planS2(scene, lang);
  const [exhibitCap, nobodyCap] = scene.lines[0].captions;
  const sheet = SHEET[lang];
  const enter = pop(frame, fps, p.sheet);

  return (
    <Paper halftoneFrom="bottom-right" halftone={0.22}>
      <div style={{ position: "absolute", left: SAFE.x + 10, top: 96 }}>
        <KineticHeadline lines={[exhibitCap]} size={104} maxWidth={1500} at={2} />
      </div>

      {/* The timesheet, as a photograph pinned to the card. */}
      <div
        style={{
          position: "absolute",
          left: 330,
          top: 270,
          width: 1020,
          padding: "34px 40px 46px",
          backgroundColor: "#FBF7EC",
          boxShadow: "10px 14px 0 rgba(23,20,15,0.28)",
          rotate: `${-3 + (1 - enter) * -6}deg`,
          scale: `${0.9 + 0.1 * enter}`,
          opacity: enter,
          backgroundImage: "repeating-linear-gradient(to bottom, transparent 0 63px, #b9c9d8 63px 65px)",
        }}
      >
        <div style={{ display: "grid", gridTemplateColumns: "180px 300px 180px 1fr", fontFamily: FONT.ui, fontWeight: 800, fontSize: 30, color: BROADCAST.inkSoft, height: 64, alignItems: "center", borderBottom: `4px solid ${BROADCAST.ink}` }}>
          {sheet.head.map((h) => (
            <span key={h}>{h}</span>
          ))}
        </div>
        {sheet.rows.map((row, i) => {
          const at = p.sheet + 10 + i * 7;
          const crossed = i === 2 || i === 5;
          return (
            <div
              key={row[0]}
              style={{
                position: "relative",
                display: "grid",
                gridTemplateColumns: "180px 300px 180px 1fr",
                height: 65,
                alignItems: "center",
                fontFamily: FONT.script,
                fontSize: 46,
                color: "#2B3A67",
                opacity: interpolate(frame, [at, at + 5], [0, 1], CLAMP),
              }}
            >
              {row.map((cell, k) => (
                <span key={k} style={{ color: k === 3 && cell.includes("?") ? BROADCAST.red : undefined }}>
                  {cell}
                </span>
              ))}
              {crossed ? (
                <span
                  style={{
                    position: "absolute",
                    left: 470,
                    top: 30,
                    height: 5,
                    width: interpolate(frame, [at + 12, at + 20], [0, 160], CLAMP),
                    backgroundColor: BROADCAST.red,
                    rotate: "-6deg",
                  }}
                />
              ) : null}
            </div>
          );
        })}
        {/* A coffee ring and a sticky note. */}
        <span style={{ position: "absolute", right: 120, top: 210, width: 150, height: 150, borderRadius: "50%", border: "10px solid rgba(120,74,30,0.28)" }} />
        <div
          style={{
            position: "absolute",
            right: -60,
            bottom: -40,
            width: 270,
            height: 200,
            padding: 22,
            backgroundColor: "#F4D85C",
            boxShadow: "6px 8px 0 rgba(23,20,15,0.2)",
            rotate: "7deg",
            fontFamily: FONT.script,
            fontSize: 44,
            color: BROADCAST.ink,
            opacity: interpolate(frame, [p.sheet + 60, p.sheet + 66], [0, 1], CLAMP),
          }}
        >
          {sheet.note}
        </div>
      </div>

      {/* Comes in with the exhibit, after the headline has landed: a long headline's slam would run over it. */}
      <div style={{ position: "absolute", right: SAFE.x + 60, top: 230, opacity: enter }}>
        <Hourglass pixel={11} period={1.6} />
      </div>

      {frame >= p.nobody ? (
        <>
          <Stamp text={nobodyCap.split(/[.?]\s/).pop()?.replace(/\.$/, "") ?? nobodyCap} size={120} at={p.nobody} rotate={-9} style={{ position: "absolute", left: 640, top: 520 }} />
          <div style={{ position: "absolute", left: SAFE.x + 10, bottom: 78 }}>
            <KineticHeadline lines={[nobodyCap]} size={84} maxWidth={1600} at={p.nobody + 6} fill={BROADCAST.red} ghost={BROADCAST.ink} />
          </div>
        </>
      ) : null}
    </Paper>
  );
};

export const sceneS2: SceneModule = {
  Component: S2,
  looks: () => [{ at: 0, look: "broadcast", enter: "channel" }],
  sfx: (scene, lang) => {
    const p = planS2(scene, lang);
    return [
      { at: p.sheet, file: "paper_slide.wav", volume: 0.4 },
      { at: p.sheet + 40, file: "page_flip_1.wav", volume: 0.2 },
      { at: p.nobody, file: "stamp.wav", volume: 0.55 },
      { at: p.nobody + 4, file: "impact_low_1.wav", volume: 0.2 },
    ];
  },
};
