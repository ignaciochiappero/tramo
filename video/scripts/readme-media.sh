#!/usr/bin/env bash
# Makes README media from the finished promos.
#
#   NAME=Promo SUFFIX=-SILENT DOCS=../docs bash scripts/readme-media.sh
#
# Reads out/<NAME>-EN<SUFFIX>.mp4 and out/<NAME>-ES<SUFFIX>.mp4 (scripts/render.sh) and writes in DOCS:
#   tour.avif / tour-es.avif   silent animated AVIF that GitHub plays inline (1280x720, 24 fps)
#   promo.mp4 / promo-es.mp4   720p with sound, light enough to keep in a repository;
#                              GitHub shows a player for it when a README link opens it
# A language whose video is missing is skipped.
set -euo pipefail
cd "$(dirname "$0")/.."
name="${NAME:-Promo}"
suffix="${SUFFIX:-}"
docs="${DOCS:-../docs}"
mkdir -p "$docs"

for pair in "EN:" "ES:-es"; do
  lang="${pair%%:*}"
  out_suffix="${pair#*:}"
  src="out/$name-$lang$suffix.mp4"
  if [ ! -f "$src" ]; then echo "skip $lang: no $src"; continue; fi

  ffmpeg -v error -y -i "$src" -an \
    -vf "fps=24,scale=1280:720:flags=lanczos" \
    -c:v libsvtav1 -crf 42 -preset 6 -pix_fmt yuv420p -svtav1-params tune=0 \
    -f avif "$docs/tour$out_suffix.avif"

  ffmpeg -v error -y -i "$src" \
    -vf "fps=30,scale=1280:720:flags=lanczos" \
    -c:v libx264 -crf 27 -preset slow -pix_fmt yuv420p \
    -c:a aac -b:a 160k -movflags +faststart "$docs/promo$out_suffix.mp4"

  echo "$lang: $(du -h "$docs/tour$out_suffix.avif" | cut -f1) avif, $(du -h "$docs/promo$out_suffix.mp4" | cut -f1) mp4"
done
