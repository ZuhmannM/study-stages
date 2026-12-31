// Zeichnet das App-Symbol: ein Ring aus Lernblöcken und Pausen. Aufruf: swift symbol.swift <ordner.iconset>
import AppKit
let ziel = CommandLine.arguments[1]
func farbe(_ h: Int) -> NSColor { NSColor(srgbRed: Double(h >> 16 & 255) / 255, green: Double(h >> 8 & 255) / 255, blue: Double(h & 255) / 255, alpha: 1) }
for (name, px) in [("16x16", 16), ("16x16@2x", 32), ("32x32", 32), ("32x32@2x", 64), ("128x128", 128), ("128x128@2x", 256),
                   ("256x256", 256), ("256x256@2x", 512), ("512x512", 512), ("512x512@2x", 1024)] {
    let bild = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px, bitsPerSample: 8, samplesPerPixel: 4,
                                hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bild)
    let e = Double(px) / 1024
    farbe(0x4B57D6).setFill()
    NSBezierPath(roundedRect: NSRect(x: 100 * e, y: 100 * e, width: 824 * e, height: 824 * e), xRadius: 185 * e, yRadius: 185 * e).fill()
    // Vier Stücke im Uhrzeigersinn ab oben: lang (Lernen), kurz (Pause), lang, kurz
    var winkel = 90.0
    for (grad, f) in [(132.0, 0xFFFFFF), (48.0, 0x6FE0B4), (132.0, 0xFFFFFF), (48.0, 0x6FE0B4)] {
        let bogen = NSBezierPath()
        bogen.appendArc(withCenter: NSPoint(x: 512 * e, y: 512 * e), radius: 235 * e, startAngle: winkel - 7, endAngle: winkel - grad + 7, clockwise: true)
        bogen.lineWidth = 92 * e
        farbe(f).setStroke()
        bogen.stroke()
        winkel -= grad
    }
    try! bild.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(ziel)/icon_\(name).png"))
}
