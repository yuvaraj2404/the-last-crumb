#!/bin/bash
# ./stock.sh <first> <end> : clips without letters from stock/clips.json, without grain
cd "$(dirname "$0")"; for ((k = $1; k < $2; k++)); do N=$(python3 -c "import json;print(json.load(open('stock/clips.json'))[$k]['file'])"); J=$(python3 -c "import json,urllib.parse as u;print(u.quote(json.dumps(json.load(open('stock/clips.json'))[$k]),safe=''))"); W=$(python3 -c "import json;print(1920 if json.load(open('stock/clips.json'))[$k].get('wide') else 1080)"); ./job.sh "looks/shopfilm.html?grain=0&job=$J" "$N" 240 36 1 $W || exit 2; done; echo "all packed"
