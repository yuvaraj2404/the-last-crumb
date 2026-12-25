#!/bin/bash
# ./job.sh <page with query> <name> <frames> <rays> <moments> <width> : renders all frames with every core and packs them as out/<name>.mp4. Can be started again, finished frames are kept.
set -u; cd "$(dirname "$0")"; P=$1; N=$2; T=$3; mkdir -p out; [ -s "out/$N.mp4" ] && { echo "$N is already packed"; exit 0; }
command -v ffmpeg > /dev/null || (apt-get update -qq && apt-get install -y -qq ffmpeg) > /dev/null 2>&1
command -v g++ > /dev/null || apt-get install -y -qq g++ > /dev/null 2>&1
[ -x zv/zv ] || g++ -O3 -march=native -ffast-math -fopenmp -o zv/zv zv/zv.cpp || exit 1
Q=$(( (T + 2) / 3 )); export ZV=zv OMP_NUM_THREADS=2
for i in 0 1 2; do F=$((i * Q)); E=$((F + Q)); [ $E -gt $T ] && E=$T; node zv/run.mjs "$P" "frames/$N" $F $E 1 $4 $5 $6 > "out/$N.$i.log" 2>&1 & done; wait
n=$(ls "frames/$N" | grep -c 'jpg$'); [ "$n" -ge "$T" ] || { echo "$N: only $n of $T frames"; cat out/$N.*.log | tail -4; exit 2; }
ffmpeg -v error -y -framerate 24 -i "frames/$N/%04d.jpg" -frames:v "$T" -c:v libx264 -preset medium -crf 12 -pix_fmt yuv420p "out/$N.tmp.mp4" && mv "out/$N.tmp.mp4" "out/$N.mp4" && rm -rf "frames/$N" && echo "packed $N $(stat -c %s "out/$N.mp4")"
