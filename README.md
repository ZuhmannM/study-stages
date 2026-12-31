# Study Stages

*A private side project, built in my spare time. Free, no warranty.*

A study timer that splits a session into study blocks, breaks and rounds. There is a macOS app (Swift/SwiftUI) and a Windows app (Electron). The interface is in English, or in German if your system is set to German.

## Features

- Plan block length, break length, number of rounds and an optional long break, or pick a preset
- Note a topic for each study block
- Start, pause, skip, go back, or add 5 minutes
- A closed window does not end the session: it stays in the menu bar (macOS) or next to the clock (Windows)
- Notifications and an optional sound at each change
- Built-in music: a different piece for each study block, another one for breaks

## macOS

Requires macOS 14 or newer.

```sh
swift run StudyStagesCheck            # checks for the core logic
./scripts/baue.sh                # builds dist/Study Stages.app
./scripts/baue.sh --installieren # builds it and replaces /Applications/Study Stages.app
./scripts/verpacken.sh           # builds a .dmg for Apple silicon and Intel
```

The build scripts sign ad hoc; the app is not notarized.

## Windows

Requires Windows 10 or 11 (64-bit). The installer is built on a Mac:

```sh
./scripts/verpacken-windows.sh   # builds a .zip with the installer
```

For development, inside `windows/`: `npm ci`, then `npm start` or `npm test`. The installer is not signed.

## Languages

The app follows the system language and falls back to English. On a Mac you can choose one under System Settings → General → Language & Region → Applications; on Windows, start the app with `--lang=en-US` or `--lang=de`.

English texts are written directly in the code. The German ones are in `Resources/de.lproj/Localizable.strings` (macOS) and `windows/src/sprache.js` (Windows). Identifiers and code comments are in German.

## Layout

- `Sources/StudyStagesKern` – session logic without UI
- `Sources/StudyStages` – macOS app
- `Sources/StudyStagesCheck` – checks for the core logic
- `windows/` – Windows app
- `scripts/` – build scripts, icon and music generators
- `Resources/` – icon, music, German texts, `Info.plist`

The music is computed by `scripts/musik.py` (needs numpy and `afconvert`) and contains no third-party recordings. The icon is drawn by `scripts/symbol.swift`. Music and icon are covered by the MIT license like the code.

## Deutsch

Study Stages ist ein Lern-Timer: Du planst Lernblöcke, Pausen und Runden, notierst je Block ein Thema, und die App führt dich durch die Sitzung. Es gibt sie für macOS 14 oder neuer und für Windows 10 oder 11. Die Oberfläche ist englisch, auf einem deutsch eingestellten System deutsch. Die Musik ist selbst erzeugt. Ein privates Projekt, in der Freizeit gebaut, kostenlos und ohne Gewähr.

## License

MIT, see [LICENSE](LICENSE).
