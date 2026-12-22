#!/bin/sh
# Rebuilds public/models from the downloaded sources. Needs Blender.
set -e
cd "$(dirname "$0")/.."
BLENDER="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
mkdir -p raw/tex raw/out
node tools/fetch-assets.mjs
node tools/make-textures.mjs
node -e "import('./shared/config.js').then((c) => require('fs').writeFileSync('raw/config.json', JSON.stringify(c)))"
"$BLENDER" -b --python tools/build_items.py
"$BLENDER" -b --python tools/build_props.py
"$BLENDER" -b --python tools/build_hotel.py
node tools/pack-assets.mjs
