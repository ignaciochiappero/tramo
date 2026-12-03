// Downloads the CC0 Poly Haven assets used by the TV plates into a local folder.
// Usage: node fetch_assets.mjs <target-dir>
// Everything fetched here is CC0 (https://polyhaven.com/license). See ASSETS.md.
import { mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";

const target = process.argv[2];
if (!target) {
  console.error("usage: node fetch_assets.mjs <target-dir>");
  process.exit(1);
}

const UA = { "User-Agent": "asset-fetch/1.0" };

/** [asset id, kind, resolution] */
const ASSETS = [
  ["book_encyclopedia_set_01", "model", "2k"],
  ["black_walnut_veneer_02", "texture", "4k"],
  ["herringbone_parquet", "texture", "2k"],
  ["beige_wall_001", "texture", "2k"],
  ["rough_linen", "texture", "2k"],
  ["fireplace", "hdri", "2k"],
];

const exists = async (p) => access(p).then(() => true, () => false);

async function download(url, file) {
  if (await exists(file)) return;
  await mkdir(path.dirname(file), { recursive: true });
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  console.log("  +", path.relative(target, file));
}

for (const [id, kind, res] of ASSETS) {
  console.log(id, kind, res);
  const files = await (await fetch(`https://api.polyhaven.com/files/${id}`, { headers: UA })).json();
  const dir = path.join(target, id);
  if (kind === "model") {
    const entry = files.gltf[res].gltf;
    await download(entry.url, path.join(dir, `${id}.gltf`));
    for (const [rel, inc] of Object.entries(entry.include ?? {})) {
      await download(inc.url, path.join(dir, rel));
    }
  } else if (kind === "texture") {
    for (const map of ["Diffuse", "nor_gl", "Rough"]) {
      const m = files[map]?.[res];
      if (!m) continue;
      const fmt = m.jpg ?? m.png ?? m.exr;
      await download(fmt.url, path.join(dir, `${id}_${map}${path.extname(new URL(fmt.url).pathname)}`));
    }
  } else if (kind === "hdri") {
    const entry = files.hdri[res].exr ?? files.hdri[res].hdr;
    await download(entry.url, path.join(dir, `${id}${path.extname(new URL(entry.url).pathname)}`));
  }
}
console.log("done");
