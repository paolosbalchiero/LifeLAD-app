import CoreLocation
import EventKit
import UIKit

/// Gli impegni di LifeLAD nel Calendario del telefono (docs/guscio.md, tappa 7; Pol, 29/12/2026).
/// Una direzione sola: LifeLAD è il nucleo e il Calendario una vista. La pagina manda l'elenco (core/calsync.js) e il
/// guscio rifà uguali i calendari "LifeLAD · <contatto>", uno per contatto coi colori dell'app, tra `from` e `to`.
/// Ogni evento porta nel link `lifelad://open#m=<id>`: così si ritrova, e toccandolo si apre la scheda. Gli eventi senza
/// quel link (scritti a mano in quei calendari) non si toccano. Fuori dalla finestra i calendari restano com'erano.
@MainActor
enum PhoneCalendar {
    static let store = EKEventStore()
    static let link = "lifelad://open#m="
    private static let keyPrefix = "lad.cal."
    /// Il calendario unico della prima versione (v111): si toglie al primo allineamento con quelli per contatto.
    private static let oldKey = "lad.calendarId"
    /// Segna che gli avvisi scritti fino al 31/12/2026 sono stati tolti da tutti gli eventi, anche passati.
    private static let cleanKey = "lad.calNoAlarms"

    struct Cal { let id: String; let title: String; let color: UIColor }

    /// Allinea i calendari. Il permesso si chiede la prima volta che c'è davvero un impegno da scrivere.
    /// Torna quanti eventi ha aggiunto, cambiato e tolto, o nil se non può (permesso negato).
    @discardableResult
    static func sync(from: Double, to: Double, cals: [[String: Any]], list: [[String: Any]]) async -> (added: Int, changed: Int, removed: Int)? {
        guard await allowed(ask: !list.isEmpty) else { return nil }
        dropOld()
        let wanted = cals.compactMap { c -> Cal? in
            guard let id = c["id"] as? String, let title = c["title"] as? String else { return nil }
            return Cal(id: id, title: title, color: UIColor(hex: c["color"] as? String) ?? .systemYellow)
        }
        let start = Date(timeIntervalSince1970: from), end = Date(timeIntervalSince1970: to)
        let existing = wanted.compactMap { find($0) }
        dropAlarms(existing)
        var have: [String: EKEvent] = [:]
        var removed = 0
        if !existing.isEmpty {
            for ev in store.events(matching: store.predicateForEvents(withStart: start, end: end, calendars: existing)) {
                guard let id = missionId(ev) else { continue }
                // Lo stesso impegno due volte (un allineamento interrotto): si tiene il primo.
                if have[id] != nil { try? store.remove(ev, span: .thisEvent, commit: false); removed += 1 } else { have[id] = ev }
            }
        }
        var added = 0, changed = 0
        for item in list {
            guard let id = item["id"] as? String, let s = item["start"] as? Double, let e = item["end"] as? Double,
                  let title = item["title"] as? String,
                  let spec = wanted.first(where: { $0.id == item["cal"] as? String }) ?? wanted.last,
                  let cal = calendar(spec) else { continue }
            let ev = have.removeValue(forKey: id) ?? {
                let n = EKEvent(eventStore: store); n.calendar = cal; n.url = URL(string: link + id); added += 1; return n
            }()
            let isNew = ev.eventIdentifier == nil
            var dirty = fill(ev, title: title, start: Date(timeIntervalSince1970: s), end: Date(timeIntervalSince1970: e),
                             place: item["place"] as? String, lat: item["lat"] as? Double, lon: item["lon"] as? Double)
            // Contatto cambiato: l'evento passa nell'altro calendario.
            if ev.calendar?.calendarIdentifier != cal.calendarIdentifier { ev.calendar = cal; dirty = true }
            if dirty || isNew {
                if !isNew { changed += 1 }
                try? store.save(ev, span: .thisEvent, commit: false)
            }
        }
        // Rimasti: impegni tolti o chiusi come "non serve".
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
        // Gli avvisi li dà solo LifeLAD (core/reminders.js): negli eventi non se ne scrive nessuno, nemmeno finto (Pol,
        // 31/12/2026). iOS può aggiungere il suo predefinito e un'app non può impedirlo: si spegne nelle Impostazioni.
        if ev.hasAlarms { ev.alarms = nil; dirty = true }
        return dirty
    }

    /// Una volta sola: via gli avvisi dagli eventi di LifeLAD già scritti, compresi quelli fuori dalla finestra.
    private static func dropAlarms(_ cals: [EKCalendar]) {
        guard !cals.isEmpty, !UserDefaults.standard.bool(forKey: cleanKey) else { return }
        let year: TimeInterval = 365 * 24 * 3600, now = Date()
        let events = store.events(matching: store.predicateForEvents(withStart: now - year, end: now + year, calendars: cals))
        do {
            for ev in events where ev.hasAlarms && missionId(ev) != nil {
                ev.alarms = nil
                try store.save(ev, span: .thisEvent, commit: false)
            }
            try store.commit()
            UserDefaults.standard.set(true, forKey: cleanKey)
        } catch { /* Si riprova al prossimo allineamento. */ }
    }

    static func missionId(_ ev: EKEvent) -> String? {
        guard let u = ev.url?.absoluteString, u.hasPrefix(link) else { return nil }
        let id = String(u.dropFirst(link.count))
        return id.isEmpty ? nil : id
    }

    /// Il calendario di un contatto se c'è già (per id salvato, poi per nome), col nome e il colore di adesso.
    private static func find(_ spec: Cal) -> EKCalendar? {
        let all = store.calendars(for: .event)
        let key = keyPrefix + spec.id
        let c = UserDefaults.standard.string(forKey: key).flatMap { id in all.first { $0.calendarIdentifier == id } }
            ?? all.first { $0.title == spec.title && $0.allowsContentModifications }
        guard let c else { return nil }
        UserDefaults.standard.set(c.calendarIdentifier, forKey: key)
        if c.title != spec.title || hex(c.cgColor) != hex(spec.color.cgColor) {
            c.title = spec.title; c.cgColor = spec.color.cgColor
            try? store.saveCalendar(c, commit: true)
        }
        return c
    }

    /// Quello già fatto, oppure uno nuovo in iCloud, così si vede anche sul Mac (senza iCloud resta sul telefono).
    private static func calendar(_ spec: Cal) -> EKCalendar? {
        if let c = find(spec) { return c }
        let source = store.sources.first { $0.sourceType == .calDAV && $0.title == "iCloud" }
            ?? store.defaultCalendarForNewEvents?.source
            ?? store.sources.first { $0.sourceType == .local }
        guard let source else { return nil }
        let c = EKCalendar(for: .event, eventStore: store)
        c.title = spec.title
        c.source = source
        c.cgColor = spec.color.cgColor
        do { try store.saveCalendar(c, commit: true) } catch { return nil }
        UserDefaults.standard.set(c.calendarIdentifier, forKey: keyPrefix + spec.id)
        return c
    }

    /// Toglie il calendario unico "LifeLAD" della v111, solo se l'aveva fatto il guscio (id salvato).
    private static func dropOld() {
        guard let id = UserDefaults.standard.string(forKey: oldKey) else { return }
        if let c = store.calendar(withIdentifier: id) { try? store.removeCalendar(c, commit: true) }
        UserDefaults.standard.removeObject(forKey: oldKey)
    }

    /// Il colore come "#RRGGBB" in sRGB, per confrontarlo senza le differenze di spazio colore.
    private static func hex(_ c: CGColor?) -> String {
        guard let c, let s = CGColorSpace(name: CGColorSpace.sRGB),
              let k = c.converted(to: s, intent: .defaultIntent, options: nil)?.components, k.count >= 3 else { return "" }
        return k.prefix(3).map { String(format: "%02X", Int(($0 * 255).rounded())) }.joined()
    }

    private static func allowed(ask: Bool) async -> Bool {
        switch EKEventStore.authorizationStatus(for: .event) {
        case .fullAccess: return true
        case .notDetermined: return ask ? ((try? await store.requestFullAccessToEvents()) ?? false) : false
        default: return false
        }
    }
}

private extension UIColor {
    /// "#RRGGBB" → colore; nil se non è in quella forma.
    convenience init?(hex: String?) {
        guard let hex, hex.count == 7, hex.hasPrefix("#"), let v = UInt32(hex.dropFirst(), radix: 16) else { return nil }
        self.init(red: CGFloat(v >> 16 & 0xFF) / 255, green: CGFloat(v >> 8 & 0xFF) / 255, blue: CGFloat(v & 0xFF) / 255, alpha: 1)
    }
}
