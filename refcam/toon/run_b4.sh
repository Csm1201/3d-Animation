#!/bin/bash
# Render episode 4 until every frame exists, restarting Blender if it crashes (it resumes from the last saved frame).
cd "$(dirname "$0")"
N=$(python3 -c "import bench_timing as b; print(int(round(b.D*30)))")
for try in $(seq 1 30); do
  have=$(ls out_b4/t_*.png 2>/dev/null | wc -l)
  [ "$have" -ge "$N" ] && { echo "all $N frames done"; exit 0; }
  echo "pass $try: $have/$N frames"
  /home/user/dl/blender-4.2.3-linux-x64/blender -b -P bench_scene.py -- out_b4 CYCLES 50 || echo "blender exited $?"
done
