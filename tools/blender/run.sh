#!/bin/sh
# One Blender at a time, at low priority: tools/blender/run.sh <map> [--quick] [--shot]
cd "$(dirname "$0")/../.."
exec nice -n 15 "${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" -b --python-exit-code 1 --python tools/blender/build.py -- "$@"
