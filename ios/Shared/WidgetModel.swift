import Foundation

/// I dati del widget, gli stessi di `data.json` (core/widget.js, tools/widget-data.mjs): solo titoli di Adesso e delle
/// prossime cose, contatto, giorno, ora, motivo e prossimo passo (sì di Pol del 24/12/2026). Niente altro.
struct WidgetData: Codable, Equatable {
    var at: String?
    var day: String
    var stars: Int
    var lad: String
    var now: WItem?
    var items: [WItem]
    var line: [WEvent]
}

struct WItem: Codable, Equatable, Hashable {
    var id: String
    var t: String
    var c: String
    var d: String?
    var time: String?
    var why: String?
    var next: String?
}

struct WEvent: Codable, Equatable, Hashable {
    var id: String
    var t: String
    var c: String
    var d: String
    var a: String
    var b: String
    var done: Bool?
}

/// Dove app e widget si passano i dati: un file nel contenitore condiviso (App Group).
enum WidgetStore {
    static var group: String { Bundle.main.object(forInfoDictionaryKey: "LifeLADGroup") as? String ?? "group.app.lifelad.shell" }
    private static var file: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?.appendingPathComponent("widget.json")
    }
    static func read() -> WidgetData? {
        guard let f = file, let d = try? Data(contentsOf: f) else { return nil }
        return try? JSONDecoder().decode(WidgetData.self, from: d)
    }
    static func write(_ raw: Data) -> Bool {
        guard let f = file, (try? JSONDecoder().decode(WidgetData.self, from: raw)) != nil else { return false }
        return (try? raw.write(to: f, options: .atomic)) != nil
    }
}

/// Le date di LifeLAD: ora di Roma, e il giorno finisce alle 5 (docs/regole.md §7).
enum WDate {
    static let rome = TimeZone(identifier: "Europe/Rome")!
    static var cal: Calendar { var c = Calendar(identifier: .gregorian); c.timeZone = rome; return c }
    static let iso: DateFormatter = { let f = DateFormatter(); f.calendar = Calendar(identifier: .gregorian); f.timeZone = rome; f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"; return f }()
    static func day(_ s: String?) -> Date? { s.flatMap { iso.date(from: String($0.prefix(10))) } }
    /// Giorni tra la data (YYYY-MM-DD) e oggi di calendario.
    static func gap(_ s: String?, now: Date) -> Int? {
        guard let d = day(s) else { return nil }
        return cal.dateComponents([.day], from: cal.startOfDay(for: now), to: d).day
    }
    static func gameDay(_ now: Date) -> Date { cal.startOfDay(for: now.addingTimeInterval(-5 * 3600)) }
    static func minutes(_ hm: String) -> Int { (Int(hm.prefix(2)) ?? 0) * 60 + (Int(hm.suffix(2)) ?? 0) }
    static func say(_ d: Date, _ format: String) -> String {
        let f = DateFormatter(); f.locale = Locale(identifier: "it_IT"); f.timeZone = rome; f.setLocalizedDateFormatFromTemplate(format)
        return f.string(from: d)
    }
}

/// Le spunte fatte dal widget (variante B, Pol 25/12/2026): restano qui finché l'app non le salva su GitHub
/// con la loro ora (ui/native.js takeTicks). `s` è il testo del passo che il widget mostrava: se intanto è
/// cambiato, l'app non spunta niente.
struct WidgetTick: Codable, Equatable { var id: String; var m: String; var s: String; var t: Double }

enum WidgetTicks {
    private static var file: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: WidgetStore.group)?.appendingPathComponent("ticks.json")
    }
    static func all() -> [WidgetTick] {
        guard let f = file, let d = try? Data(contentsOf: f) else { return [] }
        return (try? JSONDecoder().decode([WidgetTick].self, from: d)) ?? []
    }
    private static func save(_ l: [WidgetTick]) { if let f = file, let d = try? JSONEncoder().encode(l) { try? d.write(to: f, options: .atomic) } }
    static func add(mission: String, step: String, at: Date = .now) {
        var l = all()
        guard !l.contains(where: { $0.m == mission && $0.s == step }) else { return }
        l.append(WidgetTick(id: UUID().uuidString, m: mission, s: step, t: (at.timeIntervalSince1970 * 1000).rounded()))
        save(l)
    }
    static func remove(_ ids: [String]) { save(all().filter { !ids.contains($0.id) }) }
    /// Missioni il cui passo mostrato è già spuntato dal widget e aspetta di essere salvato.
    static func pending() -> [String: String] { Dictionary(all().map { ($0.m, $0.s) }, uniquingKeysWith: { a, _ in a }) }
}
