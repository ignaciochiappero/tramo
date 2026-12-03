#!/usr/bin/env bash
# Post-processes the rendered passes in <tv-dir>:
#   glass_reflection<sfx>.png = glass_reflection_raw<sfx>.png limited to the visible glass (screen_matte)
#   preview<sfx>.jpg          = 1920x1080 check: mid-grey picture in the screen, reflection on top, spill at 50%
# Usage: finish.sh <tv-dir> [suffix]
set -euo pipefail
D="$1"; SFX="${2:-}"
ffmpeg -y -v error -i "$D/glass_reflection_raw$SFX.png" -i "$D/screen_matte$SFX.png" \
  -filter_complex "[0]format=gbrp16le[a];[1]format=gbrp16le[b];[a][b]blend=all_mode=multiply,format=rgb48be" \
  -frames:v 1 -update 1 "$D/glass_reflection$SFX.png"
ffmpeg -y -v error -i "$D/plate_off$SFX.png" -i "$D/plate_spill$SFX.png" -i "$D/screen_matte$SFX.png" -i "$D/glass_reflection$SFX.png" \
  -filter_complex "\
[0]format=gbrp[off];\
[1]format=gbrp,colorchannelmixer=rr=0.5:gg=0.5:bb=0.5[spill];\
[2]format=gbrp[matte];\
[3]format=gbrp[refl];\
[off][spill]blend=all_mode=screen[lit];\
[refl]split[r1][r2];\
[r1]lutrgb=r=128:g=128:b=128[grey];\
[grey][r2]blend=all_mode=screen[pic];\
[lit][pic][matte]maskedmerge,scale=1920:1080:flags=lanczos" \
  -frames:v 1 -update 1 -q:v 2 "$D/preview$SFX.jpg"
echo "finished $D ($SFX)"
