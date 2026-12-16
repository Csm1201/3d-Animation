#!/bin/bash
# Render the boxing short until every frame exists, restarting Blender if it crashes (it resumes from the last saved frame).
cd "$(dirname "$0")"
N=600
mkdir -p out_box
for try in $(seq 1 30); do
  have=$(ls out_box/t_*.png 2>/dev/null | wc -l)
  [ "$have" -ge "$N" ] && { echo "all $N frames done"; exit 0; }
  echo "pass $try: $have/$N frames"
  /home/user/dl/blender-4.2.3-linux-x64/blender -b -P boxing_scene.py -- out_box CYCLES 50 || echo "blender exited $?"
done
