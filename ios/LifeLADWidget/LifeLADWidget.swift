import WidgetKit
import SwiftUI

/// Il widget di LifeLAD sulla Home (docs/guscio.md, tappa 3). Le viste sono in Shared/WidgetViews.swift, uguali
/// a quelle disegnate e approvate da Pol il 25/12 (variante B: il primo passo di Adesso si spunta da qui).
@main
struct LifeLADWidgets: WidgetBundle {
    var body: some Widget {
        LifeLADHome()
        MissionLive()
    }
}

struct LifeLADHome: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LifeLADHome", provider: Provider()) { entry in
            LifeLADWidgetView(data: entry.data, family: entry.family, view: entry.view, page: entry.page, now: entry.date, stepButton: true, ticked: entry.ticked)
                .containerBackground(WStyle.ground, for: .widget)
        }
        .configurationDisplayName("LifeLAD")
        .description("Com'è la giornata e cosa fare adesso.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

struct Entry: TimelineEntry {
    let date: Date
    let data: WidgetData?
    let family: WFamily
    let view: WView
    let page: Int
    let ticked: [String: String]
}

struct Provider: TimelineProvider {
    private func fam(_ f: WidgetFamily) -> WFamily { f == .systemSmall ? .small : f == .systemMedium ? .medium : .large }
    private func entry(_ date: Date, _ f: WidgetFamily, data: WidgetData?) -> Entry {
        let w = fam(f)
        return Entry(date: date, data: data, family: w, view: WChoice.view(w), page: WChoice.page(w), ticked: WidgetTicks.pending())
    }

    func placeholder(in context: Context) -> Entry { entry(.now, context.family, data: WidgetSample.data(.now)) }

    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        completion(entry(.now, context.family, data: context.isPreview ? WidgetSample.data(.now) : WidgetStore.read() ?? WidgetSample.data(.now)))
    }

    /// I dati arrivano dall'app quando la usi; qui il tempo scorre da solo: il segno di adesso sulla barra, "Oggi" e
    /// "Domani", gli impegni passati. Ogni ora per mezza giornata, poi ogni tre, come il widget di Claude.
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        let data = WidgetStore.read(), now = Date.now
        let hour = Calendar.current.dateInterval(of: .hour, for: now)?.start ?? now
        let steps = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 14, 17, 20, 23]
        let dates = [now] + steps.map { hour.addingTimeInterval(Double($0 + 1) * 3600 + 1) }
        completion(Timeline(entries: dates.map { entry($0, context.family, data: data) }, policy: .atEnd))
    }
}
