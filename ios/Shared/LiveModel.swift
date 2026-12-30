import ActivityKit
import AppIntents
import Foundation

/// La Live Activity di una missione (Pol, 30/12/2026; disegno in docs/design.md, "Live Activity"): compare all'ora sulla
/// schermata di blocco e nella Dynamic Island, e dopo Inizia mostra il timer, che iOS fa scorrere da solo.
/// Solo titolo, contatto e orari della missione: niente altro esce dalla pagina.
struct MissionActivity: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        /// Quando è partito il timer; nil finché non si preme Inizia.
        var running: Date?
    }
    var mission: String
    var title: String
    var contact: String
    /// Orario della missione, se ce l'ha (una missione avviata col timer può non averlo).
    var start: Date?
    var end: Date?
    /// Minuti previsti: l'esagono si chiude su questi.
    var mins: Int
}

/// I tasti premuti sulla Live Activity, in attesa che la pagina li salvi su GitHub con la loro ora (ui/native.js takeLive),
/// come le spunte del widget. `k`: start, stop, done.
struct LiveAction: Codable, Equatable { var id: String; var k: String; var m: String; var t: Double }

enum LiveQueue {
    private static var file: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: WidgetStore.group)?.appendingPathComponent("live.json")
    }
    static func all() -> [LiveAction] {
        guard let f = file, let d = try? Data(contentsOf: f) else { return [] }
        return (try? JSONDecoder().decode([LiveAction].self, from: d)) ?? []
    }
    private static func save(_ l: [LiveAction]) { if let f = file, let d = try? JSONEncoder().encode(l) { try? d.write(to: f, options: .atomic) } }
    static func add(_ k: String, _ m: String, at: Date = .now) {
        var l = all()
        l.append(LiveAction(id: UUID().uuidString, k: k, m: m, t: (at.timeIntervalSince1970 * 1000).rounded()))
        save(l)
    }
    static func remove(_ ids: [String]) { save(all().filter { !ids.contains($0.id) }) }
}

/// I tasti della Live Activity. Girano nel processo dell'app senza aprirla: segnano il tasto e cambiano subito la Live Activity.
struct LiveStartIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Inizia la missione"
    @Parameter(title: "Missione") var mission: String
    init() { mission = "" }
    init(_ id: String) { mission = id }
    func perform() async throws -> some IntentResult {
        LiveQueue.add("start", mission)
        for a in Activity<MissionActivity>.activities where a.attributes.mission == mission {
            await a.update(ActivityContent(state: .init(running: .now), staleDate: nil))
        }
        return .result()
    }
}

/// Inizia dall'orario d'inizio (Pol, 30/12/2026), come il pulsante con l'ora accanto a Inizia in Oggi (lifelad-v88):
/// il timer parte da lì, se è già passato.
struct LiveStartFromIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Inizia dall'orario"
    @Parameter(title: "Missione") var mission: String
    init() { mission = "" }
    init(_ id: String) { mission = id }
    func perform() async throws -> some IntentResult {
        let acts = Activity<MissionActivity>.activities.filter { $0.attributes.mission == mission }
        let from = min(acts.compactMap(\.attributes.start).first ?? .now, .now)
        LiveQueue.add("start", mission, at: from)
        for a in acts { await a.update(ActivityContent(state: .init(running: from), staleDate: nil)) }
        return .result()
    }
}

struct LiveStopIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Ferma il timer"
    @Parameter(title: "Missione") var mission: String
    init() { mission = "" }
    init(_ id: String) { mission = id }
    func perform() async throws -> some IntentResult {
        LiveQueue.add("stop", mission)
        for a in Activity<MissionActivity>.activities where a.attributes.mission == mission {
            await a.update(ActivityContent(state: .init(running: nil), staleDate: a.attributes.end))
        }
        return .result()
    }
}

struct LiveDoneIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Missione fatta"
    @Parameter(title: "Missione") var mission: String
    init() { mission = "" }
    init(_ id: String) { mission = id }
    func perform() async throws -> some IntentResult {
        LiveQueue.add("done", mission)
        for a in Activity<MissionActivity>.activities where a.attributes.mission == mission {
            await a.end(nil, dismissalPolicy: .immediate)
        }
        return .result()
    }
}
