#!/usr/bin/env bash
# Render one wallpaper script to public/wallpapers: 3840x2160 JPEG, plus the 480 px WebP the cards use.
# Usage: bash resources/wallpaper-src/render.sh sakura-line   (run from the project folder; needs Chrome and ffmpeg)
set -euo pipefail
name="$1"
tmp="$(mktemp -d)"
chrome="${CHROME:-/c/Program Files/Google/Chrome/Application/chrome.exe}"
ffmpeg="${FFMPEG:-$(ls -d /c/Users/*/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg*/ffmpeg-*/bin 2>/dev/null | head -1)/ffmpeg.exe}"
py "resources/wallpaper-src/$name.py" > "$tmp/$name.svg"
"$chrome" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size=1920,1080 \
  --screenshot="$tmp/$name.png" "file:///$(cygpath -m "$tmp/$name.svg" 2>/dev/null || echo "$tmp/$name.svg")" >/dev/null 2>&1
"$ffmpeg" -y -loglevel error -i "$tmp/$name.png" -q:v 2 "public/wallpapers/$name.jpg"
"$ffmpeg" -y -loglevel error -i "public/wallpapers/$name.jpg" -vf scale=480:-2:flags=lanczos -c:v libwebp -quality 78 -compression_level 6 "public/wallpapers/small/$name.webp"
cp "$tmp/$name.png" "${KEEP_PNG:-/dev/null}" 2>/dev/null || true
rm -rf "$tmp"
ls -l "public/wallpapers/$name.jpg" "public/wallpapers/small/$name.webp"
