import Foundation
import Network

// A stable, loopback-only origin lets WKWebView use IndexedDB, PDF.js module
// workers and SubtleCrypto. The server has no user files or write endpoints.
final class LocalSite {
    private let queue = DispatchQueue(label: "folio.assets")
    private let key = UUID().uuidString
    private var listener: NWListener?
    private let host = "127.0.0.1:52481"
    private let root = Bundle.main.resourceURL!.appendingPathComponent("Web")
    private let types = ["html":"text/html", "js":"text/javascript", "mjs":"text/javascript",
                         "css":"text/css", "json":"application/json", "webmanifest":"application/manifest+json",
                         "woff2":"font/woff2", "png":"image/png", "jpg":"image/jpeg", "webp":"image/webp",
                         "svg":"image/svg+xml", "ogg":"audio/ogg", "wasm":"application/wasm"]
    var home: URL { URL(string:"http://\(host)/\(key)/index.html")! }

    func start(_ completion: @escaping (Error?) -> Void) throws {
        let config = NWParameters.tcp
        config.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: 52481)
        config.allowLocalEndpointReuse = true
        let server = try NWListener(using: config)
        listener = server
        server.newConnectionHandler = { [weak self] connection in
            guard let self else { connection.cancel(); return }
            connection.start(queue: self.queue)
            self.read(connection, Data())
            self.queue.asyncAfter(deadline:.now()+30) { [weak connection] in connection?.cancel() }
        }
        server.stateUpdateHandler = { state in
            switch state {
            case .ready: DispatchQueue.main.async { completion(nil) }
            case .failed(let error): DispatchQueue.main.async { completion(error) }
            default: break
            }
        }
        server.start(queue:queue)
    }

    private func read(_ c: NWConnection, _ prefix: Data) {
        c.receive(minimumIncompleteLength:1, maximumLength:8192) { [weak self] data,_,done,error in
            guard let self, let data, error == nil else { c.cancel(); return }
            let bytes = prefix + data
            guard bytes.count <= 16384 else { c.cancel(); return }
            guard let end = bytes.range(of:Data("\r\n\r\n".utf8)) else {
                if done { c.cancel() } else { self.read(c,bytes) }
                return
            }
            let lines = String(decoding:bytes[..<end.lowerBound],as:UTF8.self).components(separatedBy:"\r\n")
            let request = lines[0].split(separator:" ")
            guard request.count == 3, request[0] == "GET",
                  lines.contains(where: { $0.lowercased() == "host: "+self.host }),
                  let path = String(request[1].prefix(while: { $0 != "?" })).removingPercentEncoding,
                  path.hasPrefix("/"+self.key+"/"), !path.contains(".."), !path.contains("\0")
            else { self.send(c,nil); return }
            let relative = String(path.dropFirst(self.key.count+2))
            let url = self.root.appendingPathComponent(relative)
            guard url.standardizedFileURL.path.hasPrefix(self.root.path+"/"),
                  let file = try? Data(contentsOf:url,options:.mappedIfSafe) else { self.send(c,nil); return }
            self.send(c,file,self.types[url.pathExtension] ?? "application/octet-stream")
        }
    }
    private func send(_ c:NWConnection, _ file:Data?, _ type:String="text/plain") {
        let status = file == nil ? "404 Not Found" : "200 OK"
        let headers = "HTTP/1.1 \(status)\r\nContent-Type: \(type)\r\nContent-Length: \(file?.count ?? 0)\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"
        c.send(content:Data(headers.utf8)+(file ?? Data()),completion:.contentProcessed { _ in c.cancel() })
    }
    deinit { listener?.cancel() }
}
