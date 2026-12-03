#!/usr/bin/env bash
# Renders the promo in one language and masters its sound.
#
#   bash scripts/render.sh en      # or es
#   SCALE=0.5 bash scripts/render.sh en   # half-size draft
#   SILENT=1 bash scripts/render.sh es    # no voice-over
#   TIMEOUT_MS=180000 bash scripts/render.sh es   # more time to load on a busy machine
#
# 1. Remotion renders 1920x1080 at 60 fps, H.264 (yuv420p), into out/raw-<lang>.mp4.
# 2. A two-pass loudnorm brings the mix to -14 LUFS integrated with a true peak
#    of at most -1.5 dBTP (the targets for LinkedIn and X), video copied as is,
#    into out/<NAME>-<LANG>[-SILENT].mp4 (NAME defaults to "Promo").
set -euo pipefail
cd "$(dirname "$0")/.."

lang="${1:?usage: render.sh <en|es>}"
scale="${SCALE:-1}"
# SILENT=1: no voice-over, music and sound effects only (timing from reading speed).
silent=false; tag=""
if [ "${SILENT:-0}" = "1" ]; then silent=true; tag="-SILENT"; fi
upper="$(echo "$lang" | tr '[:lower:]' '[:upper:]')"
raw="out/raw-$lang$tag.mp4"
final="out/${NAME:-Promo}-$upper$tag.mp4"
[ "$scale" = "1" ] || final="out/draft-$lang$tag.mp4"

mkdir -p out
npx remotion render Promo "$raw" \
  --props="{\"lang\":\"$lang\",\"silent\":$silent}" \
  --codec=h264 --crf=20 --x264-preset=medium --pixel-format=yuv420p \
  --audio-codec=aac --audio-bitrate=256k \
  --scale="$scale" --gl=angle \
  --timeout="${TIMEOUT_MS:-90000}"

# Pass 1: measure.
stats="$(ffmpeg -hide_banner -nostats -i "$raw" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')"
get() { echo "$stats" | sed -n "s/.*\"$1\" : \"\([^\"]*\)\".*/\1/p"; }

# Pass 2: apply, linear when possible.
ffmpeg -v error -y -i "$raw" -c:v copy \
  -af "loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$(get input_i):measured_TP=$(get input_tp):measured_LRA=$(get input_lra):measured_thresh=$(get input_thresh):offset=$(get target_offset):linear=true,alimiter=limit=0.7:level=false,aresample=48000" \
  -c:a aac -b:a 256k -movflags +faststart "$final"

echo "wrote $final"
ffmpeg -hide_banner -nostats -i "$final" -af ebur128=peak=true:framelog=quiet -f null - 2>&1 | sed -n '/Summary/,$p'
