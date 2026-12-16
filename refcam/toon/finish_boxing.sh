#!/bin/bash
# Assemble boxing_small_vs_big.mp4 from out_box/t_####.png + overlays_boxing + sfx/box_main.wav.
set -e
cd "$(dirname "$0")"
python3 make_overlays.py boxing
DUR=$(python3 -c "print(len(__import__('glob').glob('out_box/t_*.png'))/30)")
IN=(-framerate 30 -i out_box/t_%04d.png)
FC="[0:v]scale=1080:1920:flags=lanczos,eq=saturation=0.75:brightness=-0.09:enable='gte(t,16.2)',vignette=PI/6[v0];"
i=1; last=v0
while read -r name a b; do
  IN+=(-loop 1 -t "$DUR" -i "overlays_boxing/$name.png")
  FC+="[$i:v]format=rgba,fade=in:st=$a:d=0.12:alpha=1[o$i];"
  FC+="[$last][o$i]overlay=0:0:enable='between(t,$a,$b)'[v$i];"
  last=v$i; i=$((i+1))
done < overlays_boxing/timeline.txt
[ -f sfx/box_main.wav ] || python3 make_audio.py boxing
IN+=(-i sfx/box_main.wav)
FC+="[$i:a]anull[a]"
ffmpeg -nostdin -v error -y "${IN[@]}" -filter_complex "$FC" -map "[$last]" -map "[a]" -t "$DUR" \
  -c:v libx264 -crf 18 -pix_fmt yuv420p -r 30 -af loudnorm=I=-14:TP=-1:LRA=11 -c:a aac -b:a 192k -ar 48000 -ac 2 boxing_small_vs_big.mp4
echo built
