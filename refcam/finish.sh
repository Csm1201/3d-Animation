#!/bin/bash
# Build refcam.mp4 from out/f_####.png with a REC label and whistle sounds
cd "$(dirname "$0")/out"
F=/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf
SH="shadowcolor=black@0.6:shadowx=3:shadowy=3"
# whistle: 3.2kHz tone with fast trill, two blasts
W="sine=f=3200:d=0.7,volume=0.35,tremolo=f=28:d=0.6"
ffmpeg -nostdin -v error -y -framerate 60 -i f_%04d.png \
  -f lavfi -i "$W" -f lavfi -i "sine=f=3200:d=0.35,volume=0.3,tremolo=f=28:d=0.6" \
  -f lavfi -i "anoisesrc=d=12:c=pink:a=0.04,lowpass=f=900" \
  -filter_complex "[0:v]scale=1080:1920:flags=lanczos,vignette=PI/6,noise=alls=5:allf=t,drawtext=fontfile=$F:text='● REC':fontsize=40:fontcolor=0xFF3B3B:$SH:x=60:y=250:enable='lt(mod(t,1),0.6)',drawtext=fontfile=$F:text='REF CAM':fontsize=40:fontcolor=white:$SH:x=200:y=250[v];[1:a]adelay=6000|6000[a1];[2:a]adelay=9300|9300[a2];[3:a][a1][a2]amix=inputs=3:normalize=0[a]" \
  -map "[v]" -map "[a]" -t 12 -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k ../refcam.mp4 && echo built
