import ActivityKit
import Foundation

/// Le Live Activity delle missioni (Pol, 30/12/2026, docs/design.md "Live Activity"). La pagina manda le missioni con
/// orario dei prossimi giorni e il timer acceso (core/live.js); qui si fanno combaciare le Live Activity con quell'elenco:
/// - il timer acceso ha sempre la sua, che conta in su (anche per una missione senza orario);
/// - una missione già cominciata e non finita la mostra subito, in attesa di Inizia;
/// - le prossime si programmano 15 minuti prima dell'inizio con l'avvio programmato di iOS 26, così compaiono ad app chiusa
///   col conto alla rovescia (prendono il posto della notifica "tra 15 min").
/// Una Live Activity si può chiedere solo con l'app davanti: va bene, la pagina manda l'elenco quando è aperta.
@MainActor
enum Live {
    /// Quante programmarne al massimo, e quanto in là: iOS ne tiene poche insieme.
    static let ahead = 3
    static let window: TimeInterval = 36 * 3600
    /// Compare 15 minuti prima dell'inizio, col conto alla rovescia, al posto della notifica (Pol, 30/12/2026).
    static let lead: TimeInterval = 15 * 60

    struct Item {
        let id: String, title: String, contact: String, start: Date?, end: Date?, mins: Int
        init?(_ o: [String: Any]) {
            guard let id = o["id"] as? String, let title = o["title"] as? String else { return nil }
            self.id = id; self.title = title; contact = o["c"] as? String ?? ""
            start = (o["start"] as? Double).map { Date(timeIntervalSince1970: $0) }
            end = (o["end"] as? Double).map { Date(timeIntervalSince1970: $0) }
            mins = max(1, (o["mins"] as? Int) ?? Int(o["mins"] as? Double ?? 60))
        }
        var attrs: MissionActivity { MissionActivity(mission: id, title: title, contact: contact, start: start, end: end, mins: mins) }
    }

    /// Una Live Activity come deve essere: attributi, timer, e se va programmata per dopo.
    private struct Want { let attrs: MissionActivity; let running: Date?; let at: Date? }

    static func sync(list: [[String: Any]], timer: [String: Any]?) async {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
        let now = Date()
        var want: [String: Want] = [:]
        if let tm = timer, let it = Item(tm), let s = tm["since"] as? Double {
            want[it.id] = Want(attrs: it.attrs, running: Date(timeIntervalSince1970: s), at: nil)
        }
        let items = list.compactMap(Item.init).filter { $0.start != nil }
        for it in items where want[it.id] == nil {
            guard let st = it.start, let en = it.end, st.addingTimeInterval(-lead) <= now, now < en else { continue }
            want[it.id] = Want(attrs: it.attrs, running: nil, at: nil)
        }
        let next = items.filter { want[$0.id] == nil && $0.start!.addingTimeInterval(-lead) > now && $0.start! < now.addingTimeInterval(window) }
            .sorted { $0.start! < $1.start! }.prefix(ahead)
        for it in next { want[it.id] = Want(attrs: it.attrs, running: nil, at: it.start!.addingTimeInterval(-lead)) }

        // Quelle che ci sono: si tiene una sola per missione, e solo se è ancora quella giusta.
        var kept: Set<String> = []
        for a in Activity<MissionActivity>.activities where a.activityState != .ended && a.activityState != .dismissed {
            let id = a.attributes.mission
            guard let w = want[id], !kept.contains(id), same(a.attributes, w.attrs) else {
                await a.end(nil, dismissalPolicy: .immediate); continue
            }
            // Programmata per dopo ma ormai serve adesso (timer acceso prima dell'ora): si rifà.
            if a.activityState == .pending && w.at == nil { await a.end(nil, dismissalPolicy: .immediate); continue }
            kept.insert(id)
            if a.content.state.running != w.running {
                await a.update(ActivityContent(state: .init(running: w.running), staleDate: w.running == nil ? w.attrs.end : nil))
            }
        }
        for (id, w) in want where !kept.contains(id) {
            let content = ActivityContent(state: MissionActivity.ContentState(running: w.running), staleDate: w.running == nil ? w.attrs.end : nil)
            if let at = w.at {
                let alert = AlertConfiguration(title: "\(w.attrs.title)", body: "\(WDate.say(w.attrs.start ?? at, "HH:mm"))", sound: .named("silenzio.caf"))
                _ = try? Activity.request(attributes: w.attrs, content: content, pushType: nil, style: .standard, alertConfiguration: alert, start: at)
            } else {
                _ = try? Activity.request(attributes: w.attrs, content: content, pushType: nil)
            }
        }
    }

    private static func same(_ a: MissionActivity, _ b: MissionActivity) -> Bool {
        a.title == b.title && a.contact == b.contact && a.start == b.start && a.end == b.end && a.mins == b.mins
    }
}
