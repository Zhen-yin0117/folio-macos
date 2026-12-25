import UIKit
import WebKit

@main
final class Application: UIResponder, UIApplicationDelegate {
}

final class Scene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene=scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene:scene)
        window.rootViewController = Library()
        window.makeKeyAndVisible()
        self.window = window
    }
}

final class BookPages: UIPrintPageRenderer {
    override var paperRect: CGRect { CGRect(x:0,y:0,width:408,height:595) }
    override var printableRect: CGRect { paperRect.insetBy(dx:36,dy:40) }
    func render(_ view: WKWebView, to url:URL) throws -> Int {
        addPrintFormatter(view.viewPrintFormatter(), startingAtPageAt:0)
        let count = numberOfPages
        guard count > 0, count <= 5000 else { throw Failure("排版页数异常，请分卷后重试。") }
        try UIGraphicsPDFRenderer(bounds:paperRect).writePDF(to:url) { pdf in
            prepare(forDrawingPages:NSRange(location:0,length:count))
            for i in 0..<count {
                autoreleasepool {
                    pdf.beginPage()
                    drawPage(at:i,in:paperRect)
                }
            }
        }
        return try FileManager.default.attributesOfItem(atPath:url.path)[.size] as? Int ?? 0
    }
}

struct Failure: LocalizedError {
    var message:String
    init(_ s:String) { message = s }
    var errorDescription:String? { message }
}

final class Library: UIViewController, WKNavigationDelegate, WKScriptMessageHandlerWithReply, UIPencilInteractionDelegate {
    private let site = LocalSite()
    private var browser: WKWebView!
    private let scratch = FileManager.default.temporaryDirectory.appendingPathComponent("FolioExport",isDirectory:true)
    private var pdf: URL { scratch.appendingPathComponent("layout.pdf") }
    private var export: URL?
    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override func viewDidLoad() {
        super.viewDidLoad()
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.addScriptMessageHandler(self, contentWorld:.page, name:"folioPad")
        browser = WKWebView(frame:view.bounds,configuration:config)
        browser.backgroundColor = UIColor(red:0.90,green:0.89,blue:0.86,alpha:1)
        browser.autoresizingMask = [.flexibleWidth,.flexibleHeight]
        browser.navigationDelegate = self
        browser.scrollView.contentInsetAdjustmentBehavior = .never
        browser.scrollView.bounces = false
        browser.scrollView.pinchGestureRecognizer?.isEnabled = false
        browser.allowsLinkPreview = false
        view.addSubview(browser)
        let pencil = UIPencilInteraction()
        pencil.delegate = self
        browser.addInteraction(pencil)
        NotificationCenter.default.addObserver(self,selector:#selector(save),name:UIApplication.willResignActiveNotification,object:nil)
        do {
            try? FileManager.default.removeItem(at:scratch)
            try FileManager.default.createDirectory(at:scratch,withIntermediateDirectories:true)
            try site.start { [weak self] error in
                guard let self else { return }
                if let error { self.problem(error); return }
                self.browser.load(URLRequest(url:self.site.home))
            }
        } catch { problem(error) }
    }
    @objc private func save() { browser.evaluateJavaScript("window.folioPadPause?.()") }
    func pencilInteractionDidTap(_ interaction: UIPencilInteraction) {
        let action = UIPencilInteraction.preferredTapAction
        guard action == .switchEraser || action == .switchPrevious else { return }
        browser.evaluateJavaScript("window.folioPadTap?.(\(action == .switchEraser))")
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.load(URLRequest(url:site.home))
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler:@escaping (WKNavigationActionPolicy)->Void) {
        decisionHandler(action.request.url == site.home && action.targetFrame?.isMainFrame == true ? .allow : .cancel)
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation:WKNavigation!,withError error:Error) { problem(error) }
    private func problem(_ error:Error) {
        let alert = UIAlertController(title:"书架暂时无法打开",message:error.localizedDescription,preferredStyle:.alert)
        alert.addAction(UIAlertAction(title:"重试",style:.default) { _ in self.browser.load(URLRequest(url:self.site.home)) })
        present(alert,animated:true)
    }
    func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage,
                               replyHandler:@escaping (Any?,String?)->Void) {
        guard message.frameInfo.isMainFrame, message.webView === browser, browser.url == site.home,
              let data = message.body as? [String:Any],let op = data["op"] as? String else { replyHandler(nil,"来源无效");return }
        do {
            switch op {
            case "print":
                let size = try BookPages().render(browser,to:pdf)
                replyHandler(size,nil)
            case "part":
                guard let offset = data["offset"] as? Int, offset >= 0 else { throw Failure("页码无效") }
                let f = try FileHandle(forReadingFrom:pdf)
                defer { try? f.close() }
                try f.seek(toOffset:UInt64(offset))
                replyHandler(try f.read(upToCount:524288)?.base64EncodedString(),nil)
            case "release":
                try? FileManager.default.removeItem(at:pdf)
                replyHandler(true,nil)
            case "begin":
                guard let name = data["name"] as? String, !name.contains("/"), name.count < 240,
                      ["zip","pdf"].contains((name as NSString).pathExtension.lowercased()) else { throw Failure("文件名无效") }
                let url = scratch.appendingPathComponent(UUID().uuidString,isDirectory:true)
                try FileManager.default.createDirectory(at:url,withIntermediateDirectories:true)
                export = url.appendingPathComponent(name)
                try Data().write(to:export!)
                replyHandler(true,nil)
            case "append":
                guard let file=export,let value=data["value"] as? String,let bytes=Data(base64Encoded:value) else { throw Failure("文件写入失败") }
                let f = try FileHandle(forWritingTo:file)
                defer { try? f.close() }
                try f.seekToEnd()
                try f.write(contentsOf:bytes)
                replyHandler(true,nil)
            case "share":
                guard let file=export else { throw Failure("未找到备份") }
                export=nil
                let sheet=UIActivityViewController(activityItems:[file],applicationActivities:nil)
                sheet.popoverPresentationController?.sourceView=view
                sheet.popoverPresentationController?.sourceRect=CGRect(x:view.bounds.midX,y:view.bounds.midY,width:1,height:1)
                sheet.completionWithItemsHandler={ _,done,_,error in
                    try? FileManager.default.removeItem(at:file.deletingLastPathComponent())
                    replyHandler(done,error?.localizedDescription)
                }
                present(sheet,animated:true)
            #if DEBUG
            case "test":
                guard ProcessInfo.processInfo.arguments.contains("--folio-smoke") else { throw Failure("未启用自检") }
                let file=FileManager.default.urls(for:.documentDirectory,in:.userDomainMask)[0].appendingPathComponent("check.txt")
                try (data["result"] as? String ?? "ERROR").write(to:file,atomically:true,encoding:.utf8)
                replyHandler(true,nil)
            #endif
            default:throw Failure("操作无效")
            }
        } catch { replyHandler(nil,error.localizedDescription) }
    }
    #if DEBUG
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        if ProcessInfo.processInfo.arguments.contains("--folio-smoke") {
            webView.evaluateJavaScript("void import('./check.js').catch(e=>webkit.messageHandlers.folioPad.postMessage({op:'test',result:String(e)}))")
        }
    }
    #endif
}
