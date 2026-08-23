#!/usr/bin/env bash
# Regenerate app icon rasters from static/app-icon.svg
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SVG="$ROOT/static/app-icon.svg"
OUT_PNG="$ROOT/resources/icon.png"

if [[ ! -f "$SVG" ]]; then
  echo "Missing $SVG" >&2
  exit 1
fi

mkdir -p "$ROOT/resources"

if command -v rsvg-convert >/dev/null 2>&1; then
  rsvg-convert -w 1024 -h 1024 "$SVG" -o "$OUT_PNG"
elif command -v inkscape >/dev/null 2>&1; then
  inkscape "$SVG" -w 1024 -h 1024 -o "$OUT_PNG"
elif command -v convert >/dev/null 2>&1; then
  convert -background none -resize 1024x1024 "$SVG" "$OUT_PNG"
else
  echo "Need rsvg-convert, inkscape, or ImageMagick convert" >&2
  exit 1
fi

cp "$SVG" "$ROOT/static/favicon.svg"
cp "$SVG" "$ROOT/src/lib/asset/image/app-icon.svg"
cp "$OUT_PNG" "$ROOT/static/icon-1024.png"

RES="$ROOT/android/app/src/main/res"
if command -v convert >/dev/null 2>&1 && [[ -d "$RES" ]]; then
  for pair in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
    dens=${pair%%:*}; size=${pair##*:}
    convert "$OUT_PNG" -resize "${size}x${size}" "$RES/mipmap-${dens}/ic_launcher.png"
    convert "$OUT_PNG" -resize "${size}x${size}" "$RES/mipmap-${dens}/ic_launcher_round.png"
  done
  for pair in mdpi:108 hdpi:162 xhdpi:216 xxhdpi:324 xxxhdpi:432; do
    dens=${pair%%:*}; size=${pair##*:}
    convert "$OUT_PNG" -resize "${size}x${size}" "$RES/mipmap-${dens}/ic_launcher_foreground.png"
  done
fi

IOS_ICON="$ROOT/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"
if [[ -d "$(dirname "$IOS_ICON")" ]]; then
  cp "$OUT_PNG" "$IOS_ICON"
fi

echo "Wrote $OUT_PNG (and favicon / Android mipmaps / iOS AppIcon when available)"
echo "Optional: npx @capacitor/assets generate --iconBackgroundColor '#F7F4EF'"
