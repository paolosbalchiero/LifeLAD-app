import SwiftUI
import WebKit
import Network

/// La pagina di LifeLAD dentro il guscio: apre l'app web pubblicata e manda fuori tutto quello che non è suo.
@MainActor
final class WebShell: NSObject, ObservableObject {
    static let home = URL(string: "https://paolosbalchiero.github.io/LifeLAD-app/")!

    @Published private(set) var failed = false
    let web: WKWebView
    private let start: URL
    private var ready = false
    private var pendingHash: String?

    override init() {
        let conf = WKWebViewConfiguration()
        conf.allowsInlineMediaPlayback = true
        conf.applicationNameForUserAgent = "LifeLADGuscio"
        // Solo con questo WebKit accende il service worker per i domini di WKAppBoundDomains.
        conf.limitsNavigationsToAppBoundDomains = true
        var start = Self.home
        #if DEBUG
        // Prove sul simulatore: un server sul Mac al posto di GitHub, uno script prima della pagina, la rete spenta.
        let env = ProcessInfo.processInfo.environment
        if let u = env["LIFELAD_URL"].flatMap(URL.init(string:)) { start = u; conf.limitsNavigationsToAppBoundDomains = false }
        if let js = env["LIFELAD_JS"] { conf.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
        if env["LIFELAD_OFFLINE"] != nil {
            conf.websiteDataStore.proxyConfigurations = [ProxyConfiguration(httpCONNECTProxy: .hostPort(host: "127.0.0.1", port: 9))]
        }
        #endif
        // Il ponte verso iOS (ui/native.js): vibrazione e notifiche.
        conf.userContentController.add(Bridge.shared, name: "lad")
        self.start = start
        web = WKWebView(frame: .zero, configuration: conf)
        super.init()
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false // niente lampo bianco all'apertura al buio
        web.backgroundColor = .clear
        web.scrollView.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsLinkPreview = false
        Bridge.shared.web = web
        #if DEBUG
        web.isInspectable = true
        #endif
        load()
        Bridge.shared.open = { [weak self] id in self?.openMission(id) }
        #if DEBUG
        if let probe = env["LIFELAD_PROBE"] { Task { await report(probe) } }
        #endif
    }

    #if DEBUG
    /// Esegue uno script nella pagina dopo qualche secondo e scrive il risultato nella console.
    private func report(_ js: String) async {
        try? await Task.sleep(for: .seconds(6))
        let out = try? await web.callAsyncJavaScript(js, contentWorld: .page)
        let geo = responds(to: NSSelectorFromString("webView:requestGeolocationPermissionForOrigin:initiatedByFrame:decisionHandler:"))
        print("PROVA", out ?? "nessuna risposta", "geo:", geo, "guasto:", failed)
    }
    #endif

    func load() {
        failed = false
        web.load(URLRequest(url: start))
    }

    /// Da una notifica: la scheda della missione.
    func openMission(_ id: String) { openHash("m=" + id) }

    /// Dal widget: lifelad://open#m=<id> (missione), #t=<schermata>, #d=<giorno>, come i link di ui/app.js readDeep.
    func open(_ url: URL) {
        guard url.scheme == "lifelad", let f = url.fragment else { return }
        openHash(f)
    }

    /// Solo forme note e caratteri semplici: il testo finisce in uno script della pagina.
    private func openHash(_ f: String) {
        guard f.range(of: "^[mtd]=[A-Za-z0-9_-]{1,40}(&a=move)?$", options: .regularExpression) != nil else { return }
        if ready { web.evaluateJavaScript("location.hash = '\(f)'") } else { pendingHash = f }
    }

    private func isOurs(_ url: URL) -> Bool {
        url.host() == start.host() && url.port == start.port && url.path().hasPrefix(start.path())
    }

    private func openOutside(_ url: URL) {
        // http(s) va in Safari o nell'app che possiede il link; shortcuts:, tel:, mailto: alla loro app.
        UIApplication.shared.open(url)
    }
}

extension WebShell: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url else { return .cancel }
        if action.targetFrame?.isMainFrame == false || url.scheme == "about" || url.scheme == "blob" { return .allow }
        // target="_blank": ci pensa createWebViewWith.
        if action.targetFrame == nil { return .allow }
        if isOurs(url) { return .allow }
        openOutside(url)
        return .cancel
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        failed = false
        ready = true
        if let h = pendingHash { pendingHash = nil; openHash(h) }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        // Ricarica partita nel mezzo, o link che abbiamo mandato fuori (WebKit 102): non sono guasti.
        let e = error as NSError
        if e.code == NSURLErrorCancelled || (e.domain == "WebKitErrorDomain" && e.code == 102) { return }
        failed = true
    }

    /// iOS chiude la pagina quando gli serve memoria: tornando si troverebbe uno schermo vuoto.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { load() }
}

extension WebShell: WKUIDelegate {
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { openOutside(url) }
        return nil
    }

    /// Il permesso vero è quello di iOS per l'app; la seconda domanda di WebKit a ogni apertura non serve.
    @available(iOS 27.0, *)
    func webView(_ webView: WKWebView, requestGeolocationPermissionFor origin: WKSecurityOrigin, initiatedBy frame: WKFrameInfo) async -> WKPermissionDecision {
        origin.host == start.host() ? .grant : .deny
    }
}
