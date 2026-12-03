# Assets used by the television plates

The plates in `public/tv/` are rendered by `build_tv_scene.py` (Blender 5.2, Cycles).

## Modelled in the script (no third-party asset)

The television set (cabinet, sloped picture mask, spherical tube face, brass trims, speaker cloth
panel, fluted knobs, pilot jewel, maker's plate, tapered legs), the side table, the table lamp, the
rabbit-ear aerial, the wall, baseboard, wall outlet and power cord.

The maker's plate text is set in Bahnschrift, a font that ships with Windows; only its rendered
image is distributed.

## Downloaded assets

All from [Poly Haven](https://polyhaven.com), licence
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (public domain, no attribution
required; credited here anyway). `fetch_assets.mjs` downloads exactly these files.

| Asset | Type | Author(s) | Used for | URL |
|---|---|---|---|---|
| Book Encyclopedia Set 01 (2k, glTF) | Model | John Malcolm | Three books lying on the set | https://polyhaven.com/a/book_encyclopedia_set_01 |
| Black Walnut Veneer 02 (4k) | Texture | Jenelle van Heerden | Cabinet, front panel, legs, side table | https://polyhaven.com/a/black_walnut_veneer_02 |
| Herringbone Parquet (2k) | Texture | Jenelle van Heerden, Sergej Majboroda | Floor | https://polyhaven.com/a/herringbone_parquet |
| Beige Wall 001 (2k) | Texture | Dimitrios Savva, Rico Cilliers | Painted plaster wall (recoloured) | https://polyhaven.com/a/beige_wall_001 |
| Rough Linen (2k) | Texture | colormass, Rico Cilliers | Weave of the speaker cloth and the lamp shade (recoloured) | https://polyhaven.com/a/rough_linen |
| Fireplace (2k EXR) | HDRI | Greg Zaal | Room reflections in the glass, brass and lacquer, and faint ambient light | https://polyhaven.com/a/fireplace |

## Re-rendering

```bash
node fetch_assets.mjs <assets-dir>
bash render.sh <assets-dir> ../public/tv off,spill,matte,reflection 3840 <samples>
bash finish.sh ../public/tv
```
