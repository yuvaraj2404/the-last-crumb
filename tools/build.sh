#!/bin/sh
# Rebuilds public/models from the downloaded sources. Needs Blender.
#   npm run assets                 everything
#   npm run assets -- castle       only this map (after changing it in shared/maps.js)
set -e
cd "$(dirname "$0")/.."
BLENDER="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
mkdir -p raw/tex raw/out
node tools/fetch-assets.mjs
node tools/make-textures.mjs
node -e "import('./shared/maps.js').then((m) => require('fs').writeFileSync('raw/maps.json', JSON.stringify(Object.fromEntries(Object.entries(m.MAPS).map(([k, v]) => [k, { ...v, doorWidth: m.DOOR_W, wallThickness: m.WALL_T }])))))"
if [ $# -eq 0 ]; then
  "$BLENDER" -b --python tools/build_items.py
  "$BLENDER" -b --python tools/build_props.py
  node tools/pack-assets.mjs rat gus items props
  set -- hotel castle garden works wharf market
fi
for map in "$@"; do
  tools/blender/run.sh "$map"
  node tools/pack-assets.mjs "$map"
done
