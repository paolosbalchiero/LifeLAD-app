import CoreLocation
import EventKit
import UIKit

/// Gli impegni di LifeLAD nel Calendario del telefono (docs/guscio.md, tappa 7; Pol, 29/12/2026).
/// Una direzione sola: la pagina manda l'elenco (core/calsync.js) e il guscio rifà il calendario "LifeLAD" uguale,
/// tra `from` e `to`. Ogni evento porta nel link `lifelad://open#m=<id>`: così si ritrova, e toccandolo si apre la
/// scheda. Gli eventi senza quel link (scritti a mano in quel calendario) non si toccano. Fuori dalla finestra
/// il calendario resta com'era.
@MainActor
enum PhoneCalendar {
    static let store = EKEventStore()
    static let title = "LifeLAD"
    static let link = "lifelad://open#m="
    private static let key = "lad.calendarId"
    static let silent = Date(timeIntervalSinceReferenceDate: 0)

    /// Allinea il calendario. Il permesso si chiede la prima volta che c'è davvero un impegno da scrivere.
    /// Torna quanti eventi ha aggiunto, cambiato e tolto, o nil se non può (permesso negato, nessun calendario).
    @discardableResult
    static func sync(from: Double, to: Double, list: [[String: Any]]) async -> (added: Int, changed: Int, removed: Int)? {
        guard await allowed(ask: !list.isEmpty), let cal = calendar() else { return nil }
        let start = Date(timeIntervalSince1970: from), end = Date(timeIntervalSince1970: to)
        var have: [String: EKEvent] = [:]
        var removed = 0
        for ev in store.events(matching: store.predicateForEvents(withStart: start, end: end, calendars: [cal])) {
            guard let id = missionId(ev) else { continue }
            // Lo stesso impegno due volte (un'allineamento interrotto): si tiene il primo.
            if have[id] != nil { try? store.remove(ev, span: .thisEvent, commit: false); removed += 1 } else { have[id] = ev }
        }
        var added = 0, changed = 0
        for item in list {
            guard let id = item["id"] as? String, let s = item["start"] as? Double, let e = item["end"] as? Double,
                  let title = item["title"] as? String else { continue }
            let ev = have.removeValue(forKey: id) ?? {
                let n = EKEvent(eventStore: store); n.calendar = cal; n.url = URL(string: link + id); added += 1; return n
            }()
            let isNew = ev.eventIdentifier == nil
            if fill(ev, title: title, start: Date(timeIntervalSince1970: s), end: Date(timeIntervalSince1970: e),
                    place: item["place"] as? String, lat: item["lat"] as? Double, lon: item["lon"] as? Double) || isNew {
                if !isNew { changed += 1 }
                try? store.save(ev, span: .thisEvent, commit: false)
            }
        }
        // Rimasti: impegni tolti, chiusi come "non serve", o passati su Google.
        for ev in have.values { try? store.remove(ev, span: .thisEvent, commit: false); removed += 1 }
        try? store.commit()
        return (added, changed, removed)
    }

    /// Scrive i campi che cambiano; torna true se ha cambiato qualcosa.
    private static func fill(_ ev: EKEvent, title: String, start: Date, end: Date, place: String?, lat: Double?, lon: Double?) -> Bool {
        var dirty = false
        if ev.title != title { ev.title = title; dirty = true }
        if ev.startDate != start { ev.startDate = start; dirty = true }
        if ev.endDate != end { ev.endDate = end; dirty = true }
        if ev.isAllDay { ev.isAllDay = false; dirty = true }
        let loc = place?.isEmpty == false ? place : nil
        if ev.location != loc {
            ev.location = loc
            if let loc, let lat, let lon {
                let s = EKStructuredLocation(title: loc); s.geoLocation = CLLocation(latitude: lat, longitude: lon)
                ev.structuredLocation = s
            }
            dirty = true
        }
        // Gli avvisi li dà solo LifeLAD (core/reminders.js; Pol, 29/12/2026: "tutto passa da lì"). Un evento senza avvisi
        // prende quello predefinito di iOS (Impostazioni › Calendario), che suonerebbe all'ora dell'evento: per questo ne
        // ha uno solo, fermo al 1/1/2001, che è già passato e non suona mai.
        let alarms = ev.alarms ?? []
        if alarms.count != 1 || alarms[0].absoluteDate != silent { ev.alarms = [EKAlarm(absoluteDate: silent)]; dirty = true }
        return dirty
    }

    static func missionId(_ ev: EKEvent) -> String? {
        guard let u = ev.url?.absoluteString, u.hasPrefix(link) else { return nil }
        let id = String(u.dropFirst(link.count))
        return id.isEmpty ? nil : id
    }

    /// Il calendario "LifeLAD": quello già fatto, se c'è ancora; altrimenti uno nuovo in iCloud, così si vede anche
    /// sul Mac (sul telefono senza iCloud resta solo qui).
    static func calendar() -> EKCalendar? {
        let all = store.calendars(for: .event)
        if let id = UserDefaults.standard.string(forKey: key), let c = all.first(where: { $0.calendarIdentifier == id }) { return c }
        if let c = all.first(where: { $0.title == title && $0.allowsContentModifications }) {
            UserDefaults.standard.set(c.calendarIdentifier, forKey: key); return c
        }
        let source = store.sources.first { $0.sourceType == .calDAV && $0.title == "iCloud" }
            ?? store.defaultCalendarForNewEvents?.source
            ?? store.sources.first { $0.sourceType == .local }
        guard let source else { return nil }
        let c = EKCalendar(for: .event, eventStore: store)
        c.title = title
        c.source = source
        c.cgColor = UIColor(red: 1.0, green: 0.761, blue: 0.102, alpha: 1).cgColor // il giallo di LifeLAD (ui/tokens.css)
        do { try store.saveCalendar(c, commit: true) } catch { return nil }
        UserDefaults.standard.set(c.calendarIdentifier, forKey: key)
        return c
    }

    private static func allowed(ask: Bool) async -> Bool {
        switch EKEventStore.authorizationStatus(for: .event) {
        case .fullAccess: return true
        case .notDetermined: return ask ? ((try? await store.requestFullAccessToEvents()) ?? false) : false
        default: return false
        }
    }

    /// Per le prove: cosa c'è nel calendario "LifeLAD" tra `from` e `to`.
    static func listed(from: Double, to: Double) -> [[String: Any]] {
        guard EKEventStore.authorizationStatus(for: .event) == .fullAccess, let cal = calendar() else { return [] }
        let p = store.predicateForEvents(withStart: Date(timeIntervalSince1970: from), end: Date(timeIntervalSince1970: to), calendars: [cal])
        return store.events(matching: p).map { ev in
            ["id": missionId(ev) ?? "", "title": ev.title ?? "", "start": ev.startDate.timeIntervalSince1970,
             "end": ev.endDate.timeIntervalSince1970, "place": ev.location ?? ""]
        }
    }
}
