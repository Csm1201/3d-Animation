#!/bin/bash
# Assemble episode4_bench.mp4 (episode 4, "Off The Bench") from out_b4/t_####.png + overlays_bench + sfx/b4_main.wav.
# The hook (0-3s, slow-motion touchline step) is part of the rendered timeline; the freeze starts at 28.8s.
set -e
cd "$(dirname "$0")"
python3 make_overlays.py bench
DUR=$(python3 -c "print(len(__import__('glob').glob('out_b4/t_*.png'))/30)")
FZ=$(python3 -c "import bench_timing; print(round(bench_timing.FREEZE_AT,3))")
IN=(-framerate 30 -i out_b4/t_%04d.png)
FC="[0:v]scale=1080:1920:flags=lanczos,eq=saturation=0.8:brightness=-0.02:enable='lt(t,3.0)',eq=saturation=0.65:brightness=-0.06:enable='gte(t,$FZ)',vignette=PI/7[v0];"
i=1; last=v0
while read -r name a b; do
  IN+=(-loop 1 -t "$DUR" -i "overlays_bench/$name.png")
  if [ "$a" = "0.0" ]; then FC+="[$i:v]format=rgba[o$i];"; else FC+="[$i:v]format=rgba,fade=in:st=$a:d=0.1:alpha=1[o$i];"; fi
  FC+="[$last][o$i]overlay=0:0:enable='between(t,$a,$b)'[v$i];"
  last=v$i; i=$((i+1))
done < overlays_bench/timeline.txt
[ -f sfx/b4_main.wav ] || python3 make_audio.py bench
IN+=(-i sfx/b4_main.wav)
FC+="[$i:a]anull[a]"
ffmpeg -nostdin -v error -y "${IN[@]}" -filter_complex "$FC" -map "[$last]" -map "[a]" -t "$DUR" \
  -c:v libx264 -crf 18 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -ar 48000 -ac 2 episode4_bench.mp4
echo built
