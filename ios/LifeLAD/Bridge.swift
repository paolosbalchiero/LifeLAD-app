import UIKit
import WebKit
import UserNotifications
import WidgetKit

/// Il ponte tra la pagina e iOS (docs/guscio.md, tappa 2). La pagina manda pochi messaggi a `lad`
/// (ui/native.js): vibra, programma le notifiche, chiede cosa c'è in attesa. Niente dati personali restano qui:
/// le notifiche hanno solo titolo, testo, ora e l'id della missione da aprire.
@MainActor
final class Bridge: NSObject, WKScriptMessageHandler {
    /// Uno solo per tutta l'app: è anche il delegato delle notifiche, che va messo prima che l'app finisca di aprirsi.
    static let shared = Bridge()
    weak var web: WKWebView?
    /// Toccata una notifica: la pagina apre la scheda di quella missione. Se l'app si è aperta proprio da lì
    /// la pagina non c'è ancora: l'id aspetta finché qualcuno sa aprirlo.
    var open: ((String) -> Void)? { didSet { if let id = waiting, let open { waiting = nil; open(id) } } }
    private var waiting: String?

    private let light = UIImpactFeedbackGenerator(style: .light)
    private let medium = UIImpactFeedbackGenerator(style: .medium)
    private let rigid = UIImpactFeedbackGenerator(style: .rigid)
    private let done = UINotificationFeedbackGenerator()
    private let center = UNUserNotificationCenter.current()
    static let prefix = "lad."

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        // Solo la pagina di LifeLAD: un riquadro dentro la pagina non può parlare col telefono.
        guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any], let k = body["k"] as? String else { return }
        switch k {
        case "haptic": haptic(body["s"] as? String ?? "tap")
        case "notify": Task { await schedule(body["list"] as? [[String: Any]] ?? []) }
        case "ask": Task { await answer(body["what"] as? String ?? "") }
        case "widget": widget(body["data"])
        case "health": Task { await sendHealth() }
        case "ticks": Task { await sendTicks() }
        case "reminders": Task { await sendReminders(body["ids"] as? [String] ?? []) }
        case "remindersDone": PhoneReminders.complete(body["ids"] as? [String] ?? [])
        case "calendar": Task { await PhoneCalendar.sync(from: body["from"] as? Double ?? 0, to: body["to"] as? Double ?? 0, cals: body["cals"] as? [[String: Any]] ?? [], list: body["list"] as? [[String: Any]] ?? []) }
        case "ticksDone": WidgetTicks.remove(body["ids"] as? [String] ?? []); WidgetCenter.shared.reloadAllTimelines()
        case "live": Task { await Live.sync(list: body["list"] as? [[String: Any]] ?? [], timer: body["timer"] as? [String: Any]) }
        case "liveActions": Task { await sendLiveActions() }
        case "liveDone": LiveQueue.remove(body["ids"] as? [String] ?? [])
        default: break
        }
    }

    // MARK: vibrazione

    /// Il vocabolario è in ui/native.js. Ogni generatore si riprepara dopo l'uso: nei gesti gli scatti arrivano
    /// a raffica e il motore pronto risponde subito. iOS rispetta da solo il "Feedback aptico di sistema".
    /// Tarature sull'iPhone di Pol (25/12): "rigid" pieno seguito da "tap" leggero è il gesto giusto ("in oggi",
    /// perfetto); lo scatto di selezione e il colpo `.soft` di iOS erano troppo deboli, quindi "tick" è un colpo
    /// secco a 0,6 e "soft" un colpo medio a 0,7.
    private func haptic(_ s: String) {
        switch s {
        case "tick": rigid.impactOccurred(intensity: 0.6); rigid.prepare()
        case "rigid": rigid.impactOccurred(); rigid.prepare()
        case "soft": medium.impactOccurred(intensity: 0.7)
        case "done": done.notificationOccurred(.success)
        case "warn": done.notificationOccurred(.warning)
        case "prep": rigid.prepare(); light.prepare()
        default: light.impactOccurred()
        }
    }

    // MARK: widget (tappa 3)

    /// I dati del widget dalla pagina: nel contenitore condiviso, poi il widget si ridisegna.
    private func widget(_ data: Any?) {
        guard let data, JSONSerialization.isValidJSONObject(data), let raw = try? JSONSerialization.data(withJSONObject: data) else { return }
        if WidgetStore.write(raw) { WidgetCenter.shared.reloadAllTimelines() }
    }

    /// Le spunte fatte dal widget, alla pagina che le salva su GitHub (window.lad.ticks, ui/native.js).
    private func sendTicks() async {
        let list = WidgetTicks.all().map { ["id": $0.id, "m": $0.m, "s": $0.s, "t": $0.t] as [String: Any] }
        guard let data = try? JSONSerialization.data(withJSONObject: list), let json = String(data: data, encoding: .utf8) else { return }
        _ = try? await web?.evaluateJavaScript("window.lad && window.lad.ticks(\(json))")
    }

    // MARK: Live Activity (Pol, 30/12)

    /// I tasti premuti sulle Live Activity, alla pagina che li salva su GitHub (window.lad.live, ui/native.js).
    private func sendLiveActions() async {
        let list = LiveQueue.all().map { ["id": $0.id, "k": $0.k, "m": $0.m, "t": $0.t] as [String: Any] }
        guard let data = try? JSONSerialization.data(withJSONObject: list), let json = String(data: data, encoding: .utf8) else { return }
        _ = try? await web?.evaluateJavaScript("window.lad && window.lad.live(\(json))")
    }

    // MARK: Promemoria (Pol, 29/12)

    /// Alla pagina (window.lad.reminders, ui/native.js): i promemoria aperti della lista predefinita e lo stato di quelli
    /// già collegati alle missioni.
    private func sendReminders(_ ids: [String]) async {
        let open = await PhoneReminders.open()
        let out: [String: Any] = ["open": open, "status": PhoneReminders.status(ids)]
        guard let data = try? JSONSerialization.data(withJSONObject: out), let json = String(data: data, encoding: .utf8) else { return }
        _ = try? await web?.evaluateJavaScript("window.lad && window.lad.reminders(\(json))")
    }

    // MARK: Salute (tappa 4)

    /// Gli ultimi giorni di Salute alla pagina, nel testo del Comando rapido (window.lad.health, ui/native.js).
    private func sendHealth() async {
        let text = await Health.read()
        let arg = text.flatMap { try? String(data: JSONSerialization.data(withJSONObject: [$0]), encoding: .utf8) }.map { String($0.dropFirst().dropLast()) } ?? "null"
        _ = try? await web?.evaluateJavaScript("window.lad && window.lad.health(\(arg))")
    }

    // MARK: notifiche

    /// Sostituisce tutte le notifiche di LifeLAD in attesa con l'elenco della pagina.
    /// Il permesso si chiede la prima volta che c'è davvero qualcosa da ricordare, non all'apertura.
    private func schedule(_ list: [[String: Any]]) async {
        let old = await center.pendingNotificationRequests().map(\.identifier).filter { $0.hasPrefix(Self.prefix) }
        center.removePendingNotificationRequests(withIdentifiers: old)
        guard !list.isEmpty, await allowed() else { return }
        let now = Date()
        for item in list {
            guard let id = item["id"] as? String, let at = item["at"] as? Double, let title = item["title"] as? String else { continue }
            let when = Date(timeIntervalSince1970: at)
            guard when > now else { continue }
            let c = UNMutableNotificationContent()
            c.title = title
            c.body = item["body"] as? String ?? ""
            c.sound = .default
            c.threadIdentifier = item["kind"] as? String ?? "lad"
            if let m = item["missionId"] as? String { c.userInfo = ["m": m] }
            let parts = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute, .second], from: when)
            let req = UNNotificationRequest(identifier: Self.prefix + id, content: c, trigger: UNCalendarNotificationTrigger(dateMatching: parts, repeats: false))
            try? await center.add(req)
        }
    }

    private func allowed() async -> Bool {
        switch await center.notificationSettings().authorizationStatus {
        case .authorized, .provisional, .ephemeral: return true
        case .notDetermined: return (try? await center.requestAuthorization(options: [.alert, .sound, .badge])) ?? false
        default: return false
        }
    }

    /// Per le prove: la pagina chiede cosa c'è in attesa e riceve l'elenco in `window.lad.reply`.
    private func answer(_ what: String) async {
        guard what == "pending" else { return }
        let reqs = await center.pendingNotificationRequests().filter { $0.identifier.hasPrefix(Self.prefix) }
        let out = reqs.map { r -> [String: Any] in
            let at = (r.trigger as? UNCalendarNotificationTrigger)?.nextTriggerDate()?.timeIntervalSince1970 ?? 0
            return ["id": String(r.identifier.dropFirst(Self.prefix.count)), "title": r.content.title, "body": r.content.body, "at": at]
        }
        guard let data = try? JSONSerialization.data(withJSONObject: out), let json = String(data: data, encoding: .utf8) else { return }
        _ = try? await web?.evaluateJavaScript("window.lad && window.lad.reply(\(json))")
    }
}

/// Le notifiche si vedono anche ad app aperta, e toccandole si apre la missione.
/// Versione col completamento, chiamato sul thread principale: con quella `async` iOS la chiude da un thread
/// secondario e UIKit si ferma (crash provato sul simulatore il 25/12).
extension Bridge: UNUserNotificationCenterDelegate {
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler completionHandler: @escaping @Sendable (UNNotificationPresentationOptions) -> Void) {
        DispatchQueue.main.async { completionHandler([.banner, .sound, .list]) }
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping @Sendable () -> Void) {
        let m = response.notification.request.content.userInfo["m"] as? String
        DispatchQueue.main.async {
            MainActor.assumeIsolated {
                if let m { if let open = self.open { open(m) } else { self.waiting = m } }
            }
            completionHandler()
        }
    }
}
