"""Create a Swift Playgrounds app for an on-device preview, without Xcode signing."""
from pathlib import Path
import shutil
pad=Path(__file__).resolve().parent
dest=pad/'build/Folio.swiftpm'
if dest.exists(): shutil.rmtree(dest)
dest.mkdir(parents=True)
shutil.copytree(pad/'Web',dest/'Web',ignore=shutil.ignore_patterns('check.js'))
(dest/'Package.swift').write_text('''// swift-tools-version: 5.9
import PackageDescription
import AppleProductTypes

let package = Package(
    name: "Folio",
    platforms: [.iOS("18.0")],
    products: [
        .iOSApplication(
            name: "Folio",
            targets: ["AppModule"],
            bundleIdentifier: "app.folio.yinzhen.pad.preview",
            displayVersion: "1.5.0",
            bundleVersion: "1",
            appIcon: .placeholder(icon: .star),
            accentColor: .presetColor(.orange),
            supportedDeviceFamilies: [.pad],
            supportedInterfaceOrientations: [.portrait, .portraitUpsideDown, .landscapeLeft, .landscapeRight]
        )
    ],
    targets: [.executableTarget(name:"AppModule", path:".", resources:[.copy("Web")])]
)
''')
(dest/'LocalSite.swift').write_text((pad/'LocalSite.swift').read_text().replace('Bundle.main.resourceURL!', 'Bundle.module.resourceURL!'))
source=(pad/'Folio.swift').read_text()
(dest/'Folio.swift').write_text('''import SwiftUI
import UIKit
import WebKit

@main
struct FolioPreview: App {
    var body: some Scene {
        WindowGroup { ReaderView().ignoresSafeArea().statusBarHidden(true) }
    }
}

struct ReaderView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> Library { Library() }
    func updateUIViewController(_ controller: Library, context: Context) {}
}

'''+source[source.index('final class BookPages'):])
