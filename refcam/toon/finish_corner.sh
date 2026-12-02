#!/bin/bash
# Assemble episode1_corner.mp4 (episode 1) from out_corner/t_####.png + overlays_corner + sfx/*.wav (make_audio.py).
set -e
cd "$(dirname "$0")"
python3 make_overlays.py corner
DUR=$(python3 -c "print(len(__import__('glob').glob('out_corner/t_*.png'))/30)")
IN=(-framerate 30 -i out_corner/t_%04d.png)
FC="[0:v]scale=1080:1920:flags=lanczos,eq=saturation=0.75:enable='between(t,7.6,10.6)',eq=saturation=0.35:brightness=-0.09:enable='gte(t,16.6)',vignette=PI/7[v0];"
i=1; last=v0
while read -r name a b; do
  IN+=(-loop 1 -t "$DUR" -i "overlays_corner/$name.png")
  if [ "$a" = "0.0" ]; then FC+="[$i:v]format=rgba[o$i];"; else FC+="[$i:v]format=rgba,fade=in:st=$a:d=0.1:alpha=1[o$i];"; fi
  FC+="[$last][o$i]overlay=0:0:enable='between(t,$a,$b)'[v$i];"
  last=v$i; i=$((i+1))
done < overlays_corner/timeline.txt
A=$i
# match sound (crowd, chant, gasps, roar, boos, kicks, post, net) from make_audio.py
[ -f sfx/main_audio.wav ] || python3 make_audio.py
IN+=(-i sfx/main_audio.wav)
FC+="[$A:a]anull[a]"
ffmpeg -nostdin -v error -y "${IN[@]}" -filter_complex "$FC" -map "[$last]" -map "[a]" -t "$DUR" \
  -c:v libx264 -crf 18 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -ar 48000 -ac 2 main_corner.mp4

# hook: open on the arm moment from the slow replay (output frames 270-317, contact ~0.8s in) with the hook text,
# then cut to the corner from the start.
HS=270; HN=48
ffmpeg -nostdin -v error -y -framerate 30 -start_number $HS -i out_corner/t_%04d.png -loop 1 -t 1.6 -i overlays_corner/hook.png \
  -loop 1 -t 1.6 -i overlays_corner/calls.png \
  -i sfx/hook_audio.wav \
  -filter_complex "[0:v]trim=end_frame=$HN,scale=1080:1920:flags=lanczos,eq=saturation=0.8,vignette=PI/7[b];[b][1:v]overlay=0:0[b1];[b1][2:v]overlay=0:0[v];[3:a]anull[a]" \
  -map "[v]" -map "[a]" -t 1.6 -c:v libx264 -crf 18 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -ar 48000 -ac 2 hook_corner.mp4
ffmpeg -nostdin -v error -y -i hook_corner.mp4 -i main_corner.mp4 \
  -filter_complex "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[v][a]" -map "[v]" -map "[a]" \
  -c:v libx264 -crf 18 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k episode1_corner.mp4
rm -f hook_corner.mp4 main_corner.mp4 && echo built
