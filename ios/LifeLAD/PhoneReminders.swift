import EventKit

/// I Promemoria dell'iPhone in LifeLAD (Pol, 29/12/2026). Quello che si chiede a Siri finisce nella lista predefinita:
/// il guscio la legge all'apertura e la pagina ne fa missioni (core/remind.js). Poi i promemoria entrati si segnano come
/// completati: non si cancellano, restano tra i completati se serve recuperarli.
@MainActor
enum PhoneReminders {
    static let store = EKEventStore()

    /// I promemoria non completati della lista predefinita: id, titolo, note, giorno e ora (se Siri li ha dati).
    static func open() async -> [[String: String]] {
        switch EKEventStore.authorizationStatus(for: .reminder) {
        case .fullAccess: break
        case .notDetermined: guard (try? await store.requestFullAccessToReminders()) == true else { return [] }
        default: return []
        }
        guard let list = store.defaultCalendarForNewReminders() else { return [] }
        let pred = store.predicateForIncompleteReminders(withDueDateStarting: nil, ending: nil, calendars: [list])
        // EventKit risponde su un suo thread: la risposta va convertita fuori dal thread principale (crash del 29/12:
        // la chiusura ereditava @MainActor e Swift si fermava appena c'era un promemoria da convertire).
        return await withCheckedContinuation { (c: CheckedContinuation<[[String: String]], Never>) in
            store.fetchReminders(matching: pred) { @Sendable items in c.resume(returning: rows(items)) }
        }
    }

    /// Da EKReminder a testo: id, titolo, note, giorno e ora. Gira sul thread di EventKit.
    nonisolated static func rows(_ items: [EKReminder]?) -> [[String: String]] {
        (items ?? []).map { r in
            var o = ["id": r.calendarItemIdentifier, "title": r.title ?? ""]
            if let n = r.notes, !n.isEmpty { o["notes"] = n }
            if let d = r.dueDateComponents, let y = d.year, let m = d.month, let day = d.day {
                o["day"] = String(format: "%04d-%02d-%02d", y, m, day)
                if let h = d.hour, let min = d.minute { o["time"] = String(format: "%02d:%02d", h, min) }
            }
            return o
        }
    }

    /// Lo stato dei promemoria collegati alle missioni: aperto, completato o cancellato (anche fuori da LifeLAD).
    static func status(_ ids: [String]) -> [String: String] {
        guard EKEventStore.authorizationStatus(for: .reminder) == .fullAccess else { return [:] }
        var out: [String: String] = [:]
        for id in ids {
            guard let r = store.calendarItem(withIdentifier: id) as? EKReminder else { out[id] = "gone"; continue }
            out[id] = r.isCompleted ? "done" : "open"
        }
        return out
    }

    /// Completa i promemoria delle missioni chiuse o tolte in LifeLAD, così non suonano più.
    static func complete(_ ids: [String]) {
        for id in ids {
            guard let r = store.calendarItem(withIdentifier: id) as? EKReminder, !r.isCompleted else { continue }
            r.isCompleted = true
            try? store.save(r, commit: false)
        }
        try? store.commit()
    }
}
