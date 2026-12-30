import ActivityKit
import SwiftUI
import WidgetKit

/// La Live Activity della missione, col disegno scelto da Pol il 30/12/2026 (docs/tavole/live-activity-scelta.png):
/// il Lad con l'accessorio della famiglia sulla scheda tinta, pulsanti a esagono, il tempo in un esagono che si chiude.
struct MissionLive: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: MissionActivity.self) { ctx in
            LiveCard(a: ctx.attributes, s: ctx.state)
                .activityBackgroundTint(WStyle.family(ctx.attributes.contact).c)
                .activitySystemActionForegroundColor(WStyle.family(ctx.attributes.contact).on)
                .widgetURL(WLink.mission(ctx.attributes.mission))
        } dynamicIsland: { ctx in
            let a = ctx.attributes, s = ctx.state, k = WStyle.family(a.contact).k
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    LadView(state: "pronto", accessory: WStyle.familyName(a.contact), ground: .black).frame(width: 52, height: 52).environment(\.colorScheme, .dark)
                }
                DynamicIslandExpandedRegion(.center) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(a.title).font(WStyle.sans(15, .heavy)).foregroundStyle(.white).lineLimit(1)
                        LiveTime(a: a, s: s, size: 26).foregroundStyle(k)
                    }.frame(maxWidth: .infinity, alignment: .leading)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    LiveButtons(a: a, s: s, dark: true)
                }
            } compactLeading: {
                LadView(state: "pronto", accessory: WStyle.familyName(a.contact), ground: .black).frame(width: 24, height: 24).environment(\.colorScheme, .dark)
            } compactTrailing: {
                LiveTime(a: a, s: s, size: 14, short: true).foregroundStyle(k).frame(maxWidth: 52)
            } minimal: {
                if let r = s.running { HexRing(from: r, mins: a.mins, color: k, track: Color.white.opacity(0.22), width: 2.4).frame(width: 20, height: 20) }
                else { LadView(state: "pronto", accessory: WStyle.familyName(a.contact), ground: .black).frame(width: 22, height: 22).environment(\.colorScheme, .dark) }
            }
            .widgetURL(WLink.mission(a.mission))
            .keylineTint(k)
        }
    }
}
