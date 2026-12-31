// swift-tools-version:5.10
// Study Stages – Lernsitzungen aus Lernblöcken, Pausen und Runden.
//  - StudyStagesKern:  reine Logik (Plan, Ablauf), ohne Oberfläche, voll prüfbar
//  - StudyStages:      die App (SwiftUI, Fenster und Menüleiste)
//  - StudyStagesCheck: Zusicherungen für den Kern, `swift run StudyStagesCheck`
import PackageDescription

let package = Package(
    name: "StudyStages",
    platforms: [.macOS(.v14)],
    targets: [
        .target(name: "StudyStagesKern"),
        .executableTarget(name: "StudyStages", dependencies: ["StudyStagesKern"]),
        .executableTarget(name: "StudyStagesCheck", dependencies: ["StudyStagesKern"]),
    ]
)
