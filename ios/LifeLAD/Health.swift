import Foundation
import HealthKit

/// Salute letta dal guscio (docs/guscio.md, tappa 4) al posto del Comando rapido "LifeLAD Salute": gli ultimi 8 giorni,
/// nello stesso testo che il Comando rapido scriveva in dati/salute (core/health.js parseHealth), così la pagina usa la
/// logica che c'è già. In più gli allenamenti, che dal Comando rapido non arrivavano.
///   S|valore|inizio|fine   sonno (Core, Deep, REM, Asleep, Awake, In Bed)
///   P|passi|giorno   K|kcal attive|giorno   R|battiti a riposo|giorno   W|tipo|inizio|fine
/// I dati restano sul telefono finché la pagina non li scrive nei giorni del repository privato, come prima.
enum Health {
    static let store = HKHealthStore()
    static let days = 8
    static var available: Bool { HKHealthStore.isHealthDataAvailable() }

    static let sleep = HKCategoryType(.sleepAnalysis)
    static let steps = HKQuantityType(.stepCount)
    static let energy = HKQuantityType(.activeEnergyBurned)
    static let rest = HKQuantityType(.restingHeartRate)
    static let workouts = HKWorkoutType.workoutType()
    static var readTypes: Set<HKObjectType> { [sleep, steps, energy, rest, workouts] }

    private static let rome = TimeZone(identifier: "Europe/Rome")!
    private static let stamp: DateFormatter = {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = rome; f.dateFormat = "yyyy-MM-dd'T'HH:mm"; return f
    }()
    private static var cal: Calendar { var c = Calendar(identifier: .gregorian); c.timeZone = rome; return c }

    /// Chiede il permesso la prima volta (iOS lo chiede una volta sola), poi legge. nil se Salute non c'è.
    static func read(now: Date = .now) async -> String? {
        #if DEBUG
        // Prove sul simulatore, che non ha dati: il testo arriva già fatto (il foglio dei permessi di Salute è di iOS
        // e un test non lo può toccare). Le letture vere si provano sull'iPhone.
        if let text = ProcessInfo.processInfo.environment["LIFELAD_HEALTH_TEXT"] { return text }
        #endif
        guard available else { return nil }
        do { try await store.requestAuthorization(toShare: [], read: readTypes) } catch { return nil }
        let from = cal.date(byAdding: .day, value: -days, to: cal.startOfDay(for: now))!
        var lines: [String] = []
        lines += await sleepLines(from: from, to: now)
        lines += await dailyLines("P", steps, .count(), .cumulativeSum, from: from, to: now)
        lines += await dailyLines("K", energy, .kilocalorie(), .cumulativeSum, from: from, to: now)
        lines += await dailyLines("R", rest, HKUnit.count().unitDivided(by: .minute()), .discreteAverage, from: from, to: now)
        lines += await workoutLines(from: from, to: now)
        return lines.joined(separator: "\n")
    }

    private static func sleepLines(from: Date, to: Date) async -> [String] {
        let q = HKSampleQueryDescriptor(predicates: [.categorySample(type: sleep, predicate: HKQuery.predicateForSamples(withStart: from, end: to))],
                                        sortDescriptors: [SortDescriptor(\.startDate)])
        guard let samples = try? await q.result(for: store) else { return [] }
        return samples.map { s in "S|\(sleepName(s.value))|\(stamp.string(from: s.startDate))|\(stamp.string(from: s.endDate))" }
    }

    static func sleepName(_ v: Int) -> String {
        switch HKCategoryValueSleepAnalysis(rawValue: v) {
        case .inBed: return "In Bed"
        case .awake: return "Awake"
        case .asleepCore: return "Core"
        case .asleepDeep: return "Deep"
        case .asleepREM: return "REM"
        default: return "Asleep"
        }
    }

    /// Una riga per giorno (ora di Roma), come il Comando rapido raggruppato per giorno. Salute toglie da sola i
    /// doppioni tra telefono e Watch.
    private static func dailyLines(_ k: String, _ type: HKQuantityType, _ unit: HKUnit, _ opts: HKStatisticsOptions, from: Date, to: Date) async -> [String] {
        let q = HKStatisticsCollectionQueryDescriptor(predicate: .quantitySample(type: type, predicate: HKQuery.predicateForSamples(withStart: from, end: to)),
                                                      options: opts, anchorDate: from, intervalComponents: DateComponents(day: 1))
        guard let coll = try? await q.result(for: store) else { return [] }
        var out: [String] = []
        coll.enumerateStatistics(from: from, to: to) { st, _ in
            let qty = opts.contains(.cumulativeSum) ? st.sumQuantity() : st.averageQuantity()
            guard let v = qty?.doubleValue(for: unit), v > 0 else { return }
            out.append("\(k)|\(Int(v.rounded()))|\(stamp.string(from: st.startDate))")
        }
        return out
    }

    private static func workoutLines(from: Date, to: Date) async -> [String] {
        let q = HKSampleQueryDescriptor(predicates: [.workout(HKQuery.predicateForSamples(withStart: from, end: to))], sortDescriptors: [SortDescriptor(\.startDate)])
        guard let list = try? await q.result(for: store) else { return [] }
        return list.map { w in "W|\(workoutName(w.workoutActivityType))|\(stamp.string(from: w.startDate))|\(stamp.string(from: w.endDate))" }
    }

    /// I nomi che core/workouts.js riconosce (walk, bike, run, swim, gym); il resto arriva come "Other".
    static func workoutName(_ t: HKWorkoutActivityType) -> String {
        switch t {
        case .walking: return "Walking"
        case .hiking: return "Hiking"
        case .cycling, .handCycling: return "Cycling"
        case .running: return "Running"
        case .swimming: return "Swimming"
        case .traditionalStrengthTraining, .functionalStrengthTraining, .coreTraining, .crossTraining, .highIntensityIntervalTraining: return "Strength"
        default: return "Other \(t.rawValue)"
        }
    }
}
