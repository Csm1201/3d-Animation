#!/bin/bash
# Assemble toon.mp4 from out/t_####.png + overlays/*.png (timeline.txt) + synthesised sound.
set -e
cd "$(dirname "$0")"
python3 make_overlays.py penalty
DUR=$(python3 -c "print(len(__import__('glob').glob('out/t_*.png'))/30)")
IN=(-framerate 30 -i out/t_%04d.png)
FC="[0:v]scale=1080:1920:flags=lanczos,eq=saturation=0.35:brightness=-0.09:enable='gte(t,17.7)',vignette=PI/7[v0];"
i=1; last=v0
while read -r name a b; do
  IN+=(-loop 1 -t "$DUR" -i "overlays_penalty/$name.png")
  FC+="[$i:v]format=rgba,fade=in:st=$a:d=0.12:alpha=1[o$i];[$last][o$i]overlay=0:0:enable='between(t,$a,$b)'[v$i];"
  last=v$i; i=$((i+1))
done < overlays_penalty/timeline.txt
A=$i
# sound: crowd bed (muffled during slow-mo), roar at the tackle, heartbeat, a ding for the question
IN+=(-f lavfi -i "anoisesrc=d=$DUR:c=pink:a=0.05,lowpass=f=1100")
IN+=(-f lavfi -i "anoisesrc=d=$DUR:c=pink:a=0.06,lowpass=f=300")
IN+=(-f lavfi -i "anoisesrc=d=3.5:c=pink:a=0.25,lowpass=f=1400,afade=in:d=0.3,afade=out:st=1.5:d=2")
IN+=(-f lavfi -i "aevalsrc='0.9*sin(2*PI*52*t)*exp(-25*mod(t,0.85))+0.6*sin(2*PI*46*t)*exp(-25*mod(t+0.6,0.85))':d=8")
IN+=(-f lavfi -i "aevalsrc='0.35*sin(2*PI*880*t)*exp(-5*t)+0.2*sin(2*PI*1320*t)*exp(-6*t)':d=1.5")
FC+="[$A:a]volume='if(between(t,5.5,8.5),0.15,1)':eval=frame[c1];"
FC+="[$((A+1)):a]volume='if(between(t,5.5,8.5),1.4,0)':eval=frame[c2];"
FC+="[$((A+2)):a]adelay=8400|8400[roar];"
FC+="[$((A+3)):a]adelay=14700|14700[hb];"
FC+="[$((A+4)):a]adelay=17800|17800[ding];"
FC+="[c1][c2][roar][hb][ding]amix=inputs=5:normalize=0,alimiter=limit=0.9[a]"
ffmpeg -nostdin -v error -y "${IN[@]}" -filter_complex "$FC" -map "[$last]" -map "[a]" -t "$DUR" \
  -c:v libx264 -crf 18 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k toon.mp4 && echo built
