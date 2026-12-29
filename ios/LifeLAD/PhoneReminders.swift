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
        // Convertiti in testo dentro la risposta di EventKit: gli EKReminder non passano tra i thread.
        return await withCheckedContinuation { (c: CheckedContinuation<[[String: String]], Never>) in
            store.fetchReminders(matching: pred) { items in
                let out = (items ?? []).map { r -> [String: String] in
                    var o = ["id": r.calendarItemIdentifier, "title": r.title ?? ""]
                    if let n = r.notes, !n.isEmpty { o["notes"] = n }
                    if let d = r.dueDateComponents, let y = d.year, let m = d.month, let day = d.day {
                        o["day"] = String(format: "%04d-%02d-%02d", y, m, day)
                        if let h = d.hour, let min = d.minute { o["time"] = String(format: "%02d:%02d", h, min) }
                    }
                    return o
                }
                c.resume(returning: out)
            }
        }
    }

    /// Segna completati i promemoria entrati in LifeLAD.
    static func complete(_ ids: [String]) {
        for id in ids {
            guard let r = store.calendarItem(withIdentifier: id) as? EKReminder, !r.isCompleted else { continue }
            r.isCompleted = true
            try? store.save(r, commit: false)
        }
        try? store.commit()
    }
}
