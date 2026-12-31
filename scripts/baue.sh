#!/bin/zsh
# Prüft den Kern, baut dist/Study Stages.app und legt sie mit --installieren nach /Applications.
set -euo pipefail
cd "${0:A:h}/.."
swift run -q StudyStagesCheck
swift build -c release --product StudyStages
app="dist/Study Stages.app"
rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
if [[ ! -f Resources/AppIcon.icns ]]; then
  tmp=$(mktemp -d)/AppIcon.iconset; mkdir -p "$tmp"
  swift scripts/symbol.swift "$tmp"
  iconutil -c icns "$tmp" -o Resources/AppIcon.icns
fi
cp .build/release/StudyStages "$app/Contents/MacOS/"
cp Resources/Info.plist "$app/Contents/"
cp Resources/AppIcon.icns "$app/Contents/Resources/"
cp -R Resources/Musik Resources/en.lproj Resources/de.lproj "$app/Contents/Resources/"
# Sonst stehen die Build-Pfade dieses Rechners im Programm.
strip -S "$app/Contents/MacOS/StudyStages"
codesign --force --sign - "$app"
if [[ "${1:-}" == "--installieren" ]]; then
  rm -rf "/Applications/Study Stages.app"
  cp -R "$app" /Applications/
  echo "✓ /Applications/Study Stages.app"
else
  echo "✓ $app"
fi
