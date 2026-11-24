#!/usr/bin/env bash
# Render deploy/og-image.html to public/og-image.jpg, the 1200x630 picture shown
# when a link to the app is shared. macOS: uses Google Chrome (headless) for the
# screenshot and the built-in `sips` for the JPEG.
set -euo pipefail
cd "$(dirname "$0")/.."

chrome="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

"$chrome" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --window-size=1200,630 --screenshot="$tmp/og.png" "file://$PWD/deploy/og-image.html" >/dev/null 2>&1

mkdir -p public
# Messaging apps drop previews whose picture is too heavy; JPEG keeps it small.
sips -s format jpeg -s formatOptions 88 "$tmp/og.png" --out public/og-image.jpg >/dev/null
echo "public/og-image.jpg: $(sips -g pixelWidth -g pixelHeight public/og-image.jpg | awk '/pixel/ {print $2}' | paste -sd x -), $(($(stat -f%z public/og-image.jpg) / 1024)) KB"
