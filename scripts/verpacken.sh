#!/bin/zsh
# Baut dist/StudyStages-<Version>.dmg zum Weitergeben, für Apple-Chips und Intel.
set -euo pipefail
cd "${0:A:h}/.."
swift run -q StudyStagesCheck
swift build -c release --product StudyStages --arch arm64 --arch x86_64
bin=$(swift build -c release --product StudyStages --arch arm64 --arch x86_64 --show-bin-path)
version=$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' Resources/Info.plist)
ordner=$(mktemp -d); trap 'rm -rf "$ordner"' EXIT
app="$ordner/Study Stages.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources" dist
cp "$bin/StudyStages" "$app/Contents/MacOS/"
strip -S -x "$app/Contents/MacOS/StudyStages"
cp Resources/Info.plist "$app/Contents/"
cp -R Resources/AppIcon.icns Resources/Musik Resources/en.lproj Resources/de.lproj "$app/Contents/Resources/"
xattr -cr "$app"
codesign --force --sign - "$app"
cp Resources/ReadMe.txt "$ordner/How to Install.txt"
cp Resources/Anleitung.txt "$ordner/Anleitung (Deutsch).txt"
ln -s /Applications "$ordner/Applications"
hdiutil create -quiet -ov -volname "Study Stages" -srcfolder "$ordner" -format UDZO "dist/StudyStages-$version.dmg"
echo "✓ dist/StudyStages-$version.dmg"
