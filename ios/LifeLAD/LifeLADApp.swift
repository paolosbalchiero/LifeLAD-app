import SwiftUI
import UserNotifications

/// Il delegato delle notifiche va messo prima che l'app finisca di aprirsi, altrimenti il tocco
/// su una notifica che apre l'app da chiusa si perde.
final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        MainActor.assumeIsolated { UNUserNotificationCenter.current().delegate = Bridge.shared }
        return true
    }
}

@main
struct LifeLADApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @StateObject private var shell = WebShell()

    init() {
        #if DEBUG
        if let dir = ProcessInfo.processInfo.environment["LIFELAD_RENDER"] { MainActor.assumeIsolated { WidgetPreview.run(to: dir); WidgetPreview.runLive(to: dir) }; exit(0) }
        #endif
    }

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color("Launch")
                WebView(web: shell.web)
                if shell.failed { Offline(retry: shell.load) }
            }
            // I margini del telefono e la tastiera li gestisce la pagina.
            .ignoresSafeArea()
            // Toccando il widget: lifelad://open#m=<id> e simili.
            .onOpenURL { shell.open($0) }
        }
    }
}

private struct WebView: UIViewRepresentable {
    let web: UIView
    func makeUIView(context: Context) -> UIView { web }
    func updateUIView(_ view: UIView, context: Context) {}
}

/// Prima apertura senza rete: non c'è ancora niente da mostrare. Un segno solo, che si tocca per riprovare.
private struct Offline: View {
    let retry: () -> Void
    var body: some View {
        Button(action: retry) {
            Image(systemName: "wifi.slash").font(.system(size: 44, weight: .semibold)).foregroundStyle(.primary)
                .frame(maxWidth: .infinity, maxHeight: .infinity).background(Color("Launch"))
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Riprova")
    }
}
