// Renders several stills of one or more compositions in a single process:
// one bundle, one browser. Used for look development and visual checks.
//
//   node scripts/stills.mjs <outDir> <Comp>:<frame>[,<frame>...] [<Comp>:...] [--props='{"lang":"es"}'] [--scale=1]
//
// Example: node scripts/stills.mjs out/lookdev LookDev:30,200,420 Promo:0
import { bundle } from "@remotion/bundler";
import {
  openBrowser,
  renderStill,
  selectComposition,
} from "@remotion/renderer";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const outDir = path.resolve(root, args.shift() ?? "out/stills");
const flags = Object.fromEntries(
  args
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, ...v] = a.slice(2).split("=");
      return [k, v.join("=")];
    }),
);
const jobs = args
  .filter((a) => !a.startsWith("--"))
  .map((a) => {
    const [id, frames] = a.split(":");
    return { id, frames: (frames ?? "0").split(",") };
  });

/**
 * A frame is a number, or a point in a scene of the Promo: "S4@0.6" is 60% into
 * scene S4, "S4+30" is 30 frames after its cut.
 */
const resolveFrame = (token, composition) => {
  const m = /^(S\d+)([@+])([\d.]+)$/.exec(token);
  if (!m) {
    return Number(token);
  }
  const scene = composition.props.timeline?.scenes.find((s) => s.id === m[1]);
  if (!scene) {
    throw new Error(`no scene ${m[1]} in ${composition.id}`);
  }
  const offset =
    m[2] === "@"
      ? Math.round(Number(m[3]) * (scene.durationInFrames - 1))
      : Number(m[3]);
  return scene.from + offset;
};

const inputProps = flags.props ? JSON.parse(flags.props) : {};
const scale = flags.scale ? Number(flags.scale) : 1;
const chromiumOptions = { gl: "angle" };

mkdirSync(outDir, { recursive: true });

const t0 = Date.now();
const serveUrl = await bundle({
  entryPoint: path.join(root, "src/index.ts"),
  publicDir: path.join(root, "public"),
  rspack: true,
});
console.log(`bundled in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

const browser = await openBrowser("chrome", { chromiumOptions });
try {
  for (const job of jobs) {
    const composition = await selectComposition({
      serveUrl,
      id: job.id,
      inputProps,
      puppeteerInstance: browser,
      chromiumOptions,
    });
    if (composition.props.timeline) {
      const tl = composition.props.timeline;
      console.log(
        `${job.id}: ${composition.durationInFrames} frames (${(composition.durationInFrames / composition.fps).toFixed(2)} s), voice: ${tl.voice}`,
      );
      for (const s of tl.scenes) {
        console.log(
          `  ${s.id.padEnd(4)} from ${String(s.from).padStart(5)}  ${(s.durationInFrames / composition.fps).toFixed(2)} s${s.endsOnBeat ? "  on beat" : ""}${s.lines.some((l) => l.estimated) ? "  (estimated)" : ""}`,
        );
      }
    }
    for (const token of job.frames) {
      const frame = resolveFrame(token, composition);
      const t = Date.now();
      const suffix = inputProps.lang ? `-${inputProps.lang}` : "";
      const output = path.join(
        outDir,
        `${job.id}${suffix}-${String(frame).padStart(4, "0")}.png`,
      );
      await renderStill({
        composition,
        serveUrl,
        output,
        frame,
        inputProps,
        scale,
        puppeteerInstance: browser,
        chromiumOptions,
        imageFormat: "png",
      });
      console.log(`${path.relative(root, output)}  ${Date.now() - t} ms`);
    }
  }
} finally {
  await browser.close({ silent: true });
}
