#!/bin/zsh
# Baut dist/StudyStages-Windows-<Version>.zip zum Weitergeben (Installer + Anleitung). Läuft auf dem Mac.
set -euo pipefail
cd "${0:A:h}/../windows"
[[ -d node_modules/electron ]] || npm ci --no-fund --no-audit
npm run paket
version=1.0
ordner=$(mktemp -d); trap 'rm -rf "$ordner"' EXIT
cp "build/StudyStages-Setup-$version.exe" "$ordner/"
cp bau/ReadMe.txt "$ordner/How to Install.txt"
cp bau/Anleitung.txt "$ordner/Anleitung (Deutsch).txt"
mkdir -p ../dist
rm -f "../dist/StudyStages-Windows-$version.zip"
(cd "$ordner" && zip -q -X "$OLDPWD/../dist/StudyStages-Windows-$version.zip" *)
rm -rf build
echo "✓ dist/StudyStages-Windows-$version.zip"
