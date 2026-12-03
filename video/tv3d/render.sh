#!/usr/bin/env bash
# Runs build_tv_scene.py in headless Blender.
# Usage: render.sh <assets-dir> <out-dir> <passes> <width> <samples> [extra build_tv_scene.py args...]
#
# Optional: export TV3D_LOCKS=<folder> to share the machine politely. Before every single render the
# script waits until that folder holds no other heavy-*.lock and no want-perf.flag, creates
# heavy-tv3d.lock for the duration of that one render and removes it straight after.
set -euo pipefail
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.2/blender.exe}"
HERE="$(cd "$(dirname "$0")" && pwd)"
ASSETS="$1"; OUT="$2"; PASSES="$3"; WIDTH="$4"; SAMPLES="$5"; shift 5
if [ -n "${TV3D_LOCKS:-}" ]; then
  trap 'rm -f "$TV3D_LOCKS/heavy-tv3d.lock"' EXIT
fi
"$BLENDER" -b --factory-startup -P "$HERE/build_tv_scene.py" -- \
  --assets "$(cygpath -aw "$ASSETS")" --out "$(cygpath -aw "$OUT")" \
  --passes "$PASSES" --width "$WIDTH" --samples "$SAMPLES" "$@"
