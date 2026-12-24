#!/bin/bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
[[ $(uname -s) == Darwin && $(uname -m) == arm64 ]] || { echo "此脚本仅用于 Apple 芯片 Mac"; exit 1; }
mkdir -p dist
[[ ! -e dist/Folio.app ]] || { echo '请先移走 dist/Folio.app，再重新构建。'; exit 1; }
archive=electron-v45.8.2-darwin-arm64.zip
if [[ ! -f dist/$archive ]]; then
  curl -fL --retry 2 "https://github.com/electron/electron/releases/download/v45.8.2/$archive" -o "dist/$archive.part"
  mv "dist/$archive.part" "dist/$archive"
fi
echo "4b70082b29acbb746d1a0d4f20290ca7f988f2c07a29a2082b2b3b88bac79b1e  dist/$archive" | shasum -a 256 -c -
tmp="$(mktemp -d "$root/dist/build.XXXXXXXX")"
trap 'rm -rf "$tmp"' EXIT
ditto -xk "dist/$archive" "$tmp/runtime"
cd "$tmp"
name=Folio
a=Folio.app
mv runtime/Electron.app "$a"
c="$a/Contents"
r="$c/Resources"
d="$r/app"
mkdir -p "$d"
mv "$c/MacOS/Electron" "$c/MacOS/$name"
mv "$r/default_app.asar" "$name-default.asar"
cp -R "$root"/{assets,css,fonts,icons,js,vendor,index.html,manifest.webmanifest,*.cjs,package.json,print.*} "$d/"
python3 - "$d/assets" <<'PYTHON'
import json, sys
from pathlib import Path
p = Path(sys.argv[1])
(p/'scenes.json').write_text(json.dumps(sorted(x.stem for x in (p/'views').glob('*.jpg'))))
PYTHON
if [[ -d "$d/assets/views" ]]; then
  mkdir -p "$d/assets/previews"
  for img in "$d"/assets/views/*.jpg; do
    [[ -f "$img" ]] || continue
    sips -Z 256 "$img" --out "$d/assets/previews/$(basename "$img")" >/dev/null
  done
fi
cp runtime/LICENSE* "$r/"
for key in CFBundleName CFBundleDisplayName CFBundleExecutable;do plutil -replace "$key" -string "$name" "$c/Info.plist";done
plutil -remove ElectronAsarIntegrity "$c/Info.plist"
plutil -replace CFBundleIdentifier -string "local.reader.$name" "$c/Info.plist"
plutil -replace CFBundleShortVersionString -string 1.4.1 "$c/Info.plist"
plutil -replace CFBundleVersion -string 1.4.1 "$c/Info.plist"
plutil -replace LSApplicationCategoryType -string public.app-category.books "$c/Info.plist"
mkdir -p folio.iconset
for n in 16 32 128 256 512;do
 sips -z $n $n "$root"/icons/icon-512.png --out folio.iconset/icon_${n}x${n}.png >/dev/null
 m=$((2*n))
 sips -z $m $m "$root"/icons/icon-512.png --out folio.iconset/icon_${n}x${n}@2x.png >/dev/null
done
python3 "$root/scripts/icons.py"; cp folio.icns "$r/electron.icns"
codesign --deep --force --sign - "$a"
codesign --verify --deep --strict "$a"
mv "$a" "$root/dist/Folio.app"
