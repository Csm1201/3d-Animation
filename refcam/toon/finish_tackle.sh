#!/bin/bash
# Assemble episode3_tackle.mp4 (episode 3) from out_tk/t_####.png + overlays_tackle + sfx/*.wav (make_audio.py).
set -e
cd "$(dirname "$0")"
python3 make_overlays.py tackle
DUR=$(python3 -c "print(len(__import__('glob').glob('out_tk/t_*.png'))/30)")
IN=(-framerate 30 -i out_tk/t_%04d.png)
FC="[0:v]scale=1080:1920:flags=lanczos,eq=saturation=0.75:enable='between(t,5.2,8.2)',eq=saturation=0.65:brightness=-0.06:enable='gte(t,14.0)',vignette=PI/7[v0];"
i=1; last=v0
while read -r name a b; do
  IN+=(-loop 1 -t "$DUR" -i "overlays_tackle/$name.png")
  if [ "$a" = "0.0" ]; then FC+="[$i:v]format=rgba[o$i];"; else FC+="[$i:v]format=rgba,fade=in:st=$a:d=0.1:alpha=1[o$i];"; fi
  FC+="[$last][o$i]overlay=0:0:enable='between(t,$a,$b)'[v$i];"
  last=v$i; i=$((i+1))
done < overlays_tackle/timeline.txt
A=$i
# match sound (crowd, chant, gasps, roar, boos, kicks, post, net) from make_audio.py
[ -f sfx/tk_main.wav ] || python3 make_audio.py tackle
IN+=(-i sfx/tk_main.wav)
FC+="[$A:a]anull[a]"
ffmpeg -nostdin -v error -y "${IN[@]}" -filter_complex "$FC" -map "[$last]" -map "[a]" -t "$DUR" \
  -c:v libx264 -crf 18 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -ar 48000 -ac 2 main_tk.mp4

# hook: open on the slide from the slow replay (output frames 167-214: the touch on the ball, then the ankle) with the hook text,
# then cut to the break from the start.
HS=167; HN=48
ffmpeg -nostdin -v error -y -framerate 30 -start_number $HS -i out_tk/t_%04d.png -loop 1 -t 1.6 -i overlays_tackle/hook.png \
  -loop 1 -t 1.6 -i overlays_tackle/calls.png \
  -i sfx/tk_hook.wav \
  -filter_complex "[0:v]trim=end_frame=$HN,scale=1080:1920:flags=lanczos,eq=saturation=0.8,vignette=PI/7[b];[b][1:v]overlay=0:0[b1];[b1][2:v]overlay=0:0[v];[3:a]anull[a]" \
  -map "[v]" -map "[a]" -t 1.6 -c:v libx264 -crf 18 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -ar 48000 -ac 2 hook_tk.mp4
ffmpeg -nostdin -v error -y -i hook_tk.mp4 -i main_tk.mp4 \
  -filter_complex "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[v][a]" -map "[v]" -map "[a]" \
  -c:v libx264 -crf 18 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k episode3_tackle.mp4
rm -f hook_tk.mp4 main_tk.mp4 && echo built
