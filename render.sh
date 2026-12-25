#!/bin/bash
# ./render.sh <first frame> <frame after the last> <name> : builds the camera program, renders the frames with all cores and packs them as <name>.mp4. Can be started again, finished frames are kept.
set -u; cd "$(dirname "$0")"; A=$1; B=$2; N=$3; mkdir -p out
command -v ffmpeg > /dev/null || (apt-get update -qq && apt-get install -y -qq ffmpeg) > /dev/null 2>&1
command -v g++ > /dev/null || apt-get install -y -qq g++ > /dev/null 2>&1
[ -x zv/zv2 ] || g++ -O3 -march=native -ffast-math -fopenmp -o zv/zv2 zv/zv2.cpp || exit 1
T=$(( (B - A + 2) / 3 )); export ZV=zv2 OMP_NUM_THREADS=2
for i in 0 1 2; do F=$((A + i * T)); E=$((F + T)); [ $E -gt $B ] && E=$B; node zv/run.mjs f1long/film.html frames $F $E 1 16 2 1280 > out/log$i.txt 2>&1 & done; wait
n=0; for ((f = A; f < B; f++)); do [ -f "frames/$(printf %04d $f).jpg" ] && n=$((n + 1)); done; echo "$n of $((B - A)) frames"; [ $n -eq $((B - A)) ] || { cat out/log*.txt | tail -5; exit 2; }
ffmpeg -v error -y -framerate 24 -start_number $A -i frames/%04d.jpg -frames:v $((B - A)) -c:v libx264 -preset medium -crf 12 -pix_fmt yuv420p out/$N.mp4 && ls -la out/$N.mp4 && echo packed
