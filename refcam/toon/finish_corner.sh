#!/bin/bash
# Assemble episode1_corner.mp4 (episode 1) from out_corner/t_####.png + overlays_corner + synthesised sound.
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
# ball contacts: kick, header, post (metal clang), punch, shin, arm, volley
HIT() { echo "gte(t,$1)*exp(-$3*(t-$1))*sin(2*PI*$2*(t-$1))*$4"; }
E="$(HIT 1.0 90 30 0.9)+$(HIT 2.1 140 35 0.6)+$(HIT 2.8 880 6 0.35)+$(HIT 2.8 1330 8 0.25)+$(HIT 3.3 120 35 0.7)+$(HIT 4.25 110 35 0.6)+$(HIT 4.7 160 40 0.45)+$(HIT 5.6 80 25 1.0)"
IN+=(-f lavfi -i "aevalsrc='$E':d=7.6")
IN+=(-f lavfi -i "anoisesrc=d=$DUR:c=pink:a=0.06,lowpass=f=1100")
IN+=(-f lavfi -i "anoisesrc=d=$DUR:c=pink:a=0.07,lowpass=f=300")
IN+=(-f lavfi -i "anoisesrc=d=5:c=pink:a=0.32,lowpass=f=1600,afade=in:d=0.15,afade=out:st=2:d=3")
IN+=(-f lavfi -i "anoisesrc=d=6:c=pink:a=0.16,lowpass=f=1300,afade=in:d=0.4,afade=out:st=3:d=3")
IN+=(-f lavfi -i "aevalsrc='0.9*sin(2*PI*52*t)*exp(-25*mod(t,0.8))+0.6*sin(2*PI*46*t)*exp(-25*mod(t+0.6,0.8))':d=6.5")
IN+=(-f lavfi -i "aevalsrc='0.35*sin(2*PI*880*t)*exp(-5*t)+0.2*sin(2*PI*1320*t)*exp(-6*t)':d=1.5")
FC+="[$A:a]volume=1[hits];"
FC+="[$((A+1)):a]volume='if(between(t,7.6,10.6),0.15,1)':eval=frame[c1];"
FC+="[$((A+2)):a]volume='if(between(t,7.6,10.6),1.4,0)':eval=frame[c2];"
FC+="[$((A+3)):a]adelay=6000|6000[roar];"
FC+="[$((A+4)):a]adelay=10600|10600[boo];"
FC+="[$((A+5)):a]adelay=15300|15300[hb];"
FC+="[$((A+6)):a]adelay=16800|16800[ding];"
FC+="[hits][c1][c2][roar][boo][hb][ding]amix=inputs=7:normalize=0,alimiter=limit=0.9[a]"
ffmpeg -nostdin -v error -y "${IN[@]}" -filter_complex "$FC" -map "[$last]" -map "[a]" -t "$DUR" \
  -c:v libx264 -crf 18 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -ar 48000 -ac 2 main_corner.mp4

# hook: open on the arm moment from the slow replay (output frames 270-317, contact ~0.8s in) with the hook text,
# then cut to the corner from the start.
HS=270; HN=48
ffmpeg -nostdin -v error -y -framerate 30 -start_number $HS -i out_corner/t_%04d.png -loop 1 -t 1.6 -i overlays_corner/hook.png \
  -loop 1 -t 1.6 -i overlays_corner/calls.png \
  -f lavfi -i "anoisesrc=d=1.6:c=pink:a=0.09,lowpass=f=900" \
  -f lavfi -i "aevalsrc='gte(t,0.8)*exp(-30*(t-0.8))*sin(2*PI*160*(t-0.8))*0.6':d=1.6" \
  -filter_complex "[0:v]trim=end_frame=$HN,scale=1080:1920:flags=lanczos,eq=saturation=0.8,vignette=PI/7[b];[b][1:v]overlay=0:0[b1];[b1][2:v]overlay=0:0[v];[3:a][4:a]amix=inputs=2:normalize=0[a]" \
  -map "[v]" -map "[a]" -t 1.6 -c:v libx264 -crf 18 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -ar 48000 -ac 2 hook_corner.mp4
ffmpeg -nostdin -v error -y -i hook_corner.mp4 -i main_corner.mp4 \
  -filter_complex "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[v][a]" -map "[v]" -map "[a]" \
  -c:v libx264 -crf 18 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k episode1_corner.mp4
rm -f hook_corner.mp4 main_corner.mp4 && echo built
