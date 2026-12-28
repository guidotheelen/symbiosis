#!/bin/bash
# Builds Symbiosis.app from the web sources. Usage: npm run app
set -euo pipefail
cd "$(dirname "$0")/.."
B=build; A=$B/Symbiosis.app; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$B"; rm -rf "$A"; mkdir -p "$A/Contents/MacOS" "$A/Contents/Resources/game"
cp index.html "$A/Contents/Resources/game/"; cp -R src "$A/Contents/Resources/game/src"
node mac/icon.mjs "$T/icon.png"; mkdir "$T/i.iconset"
for s in 16 32 128 256 512; do sips -z $s $s "$T/icon.png" --out "$T/i.iconset/icon_${s}x${s}.png" >/dev/null; d=$((s*2)); sips -z $d $d "$T/icon.png" --out "$T/i.iconset/icon_${s}x${s}@2x.png" >/dev/null; done
iconutil -c icns "$T/i.iconset" -o "$A/Contents/Resources/icon.icns"
cat > "$A/Contents/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict>
<key>CFBundleName</key><string>Symbiosis</string><key>CFBundleExecutable</key><string>Symbiosis</string><key>CFBundleIdentifier</key><string>local.symbiosis.game</string>
<key>CFBundleIconFile</key><string>icon</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>0.1.0</string>
<key>LSMinimumSystemVersion</key><string>13.0</string><key>NSHighResolutionCapable</key><true/><key>LSApplicationCategoryType</key><string>public.app-category.games</string></dict></plist>
P
swiftc -O -swift-version 5 -target arm64-apple-macosx13.0 mac/main.swift mac/pads.swift -o "$A/Contents/MacOS/Symbiosis" -framework Cocoa -framework WebKit -framework IOKit -framework GameController
codesign --force --sign - "$A" 2>/dev/null
echo "Built $A ($(du -sh "$A" | cut -f1 | tr -d ' '))"
