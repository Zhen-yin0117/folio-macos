"""Create a Swift Playgrounds app for an on-device preview, without Xcode signing."""
from pathlib import Path
import json, plistlib, shutil
pad=Path(__file__).resolve().parent
dest=pad/'build/Folio.swiftpm'
if dest.exists(): shutil.rmtree(dest)
dest.mkdir(parents=True)
resources=dest/'Resources'
resources.mkdir()
web=pad/'Web'
index={}
data=bytearray()
for file in sorted(web.rglob('*')):
    if not file.is_file() or file.name in ['check.js','.DS_Store']:continue
    start=len(data)
    data.extend(file.read_bytes())
    index[file.relative_to(web).as_posix()]=[start,len(data)]
header=json.dumps(index,separators=(',',':')).encode()
with (resources/'FolioWeb.bin').open('wb') as out:
    out.write(f'{len(header):08d}'.encode())
    out.write(header)
    out.write(data)
(dest/'Local.plist').write_bytes(plistlib.dumps({'NSAppTransportSecurity':{'NSAllowsLocalNetworking':True}}))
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
            bundleVersion: "2",
            appIcon: .placeholder(icon: .star),
            accentColor: .presetColor(.orange),
            supportedDeviceFamilies: [.pad],
            supportedInterfaceOrientations: [.portrait, .portraitUpsideDown, .landscapeLeft, .landscapeRight],
            additionalInfoPlistContentFilePath: "Local.plist"
        )
    ],
    targets: [.executableTarget(name:"AppModule", path:".", exclude:["Local.plist"], resources:[.process("Resources")])]
)
''')
site=(pad/'LocalSite.swift').read_text()
site=site[:site.index('    private let root')] + (pad/'PreviewAssets.swift.in').read_text() + site[site.index('    private let types'):]
site=site.replace('        let config = NWParameters.tcp','        try prepare()\n        let config = NWParameters.tcp')
site=site[:site.index('            let url = self.root')] + '''            let ext=(relative as NSString).pathExtension
            self.send(c,self.resource(relative),self.types[ext] ?? "application/octet-stream")
''' + site[site.index('        }\n    }\n    private func send'):]
(dest/'LocalSite.swift').write_text(site)
source=(pad/'Folio.swift').read_text()
source=(pad/'Preview.swift.in').read_text()+'\n'+source[source.index('final class BookPages'):]
source=source[:source.index('        do {\n            try? FileManager')]+'        configureStartup()\n    }\n'+source[source.index('    @objc private func save'):]
source=source[:source.index('    private func problem')]+(pad/'PreviewBoot.swift.in').read_text()+source[source.index('    func userContentController'):]
source=source[:source.index('            #if DEBUG')]+source[source.index('            default:throw Failure'):]
source=source[:source.index('    #if DEBUG')]+'}\n'
(dest/'Folio.swift').write_text(source)
