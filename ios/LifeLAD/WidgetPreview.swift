#if DEBUG
import SwiftUI

/// Solo per le prove: con LIFELAD_RENDER=<cartella> il guscio disegna il widget in ogni formato e vista, chiaro e scuro,
/// alle misure di un iPhone 16 Pro Max, con una vita inventata (Mario, Bowser…), e si chiude.
@MainActor
enum WidgetPreview {
    static let sizes: [(WFamily, CGSize)] = [(.small, CGSize(width: 170, height: 170)), (.medium, CGSize(width: 364, height: 170)), (.large, CGSize(width: 364, height: 382))]

    static func sample(_ now: Date) -> WidgetData {
        var d = WidgetSample.data(now)
        d.stars = 1; d.lad = "meta"
        d.items.append(WItem(id: "p7", t: "Mix della traccia 2", c: "studio", d: nil, time: nil, why: "storyline seguita", next: "Aprire la sessione"))
        return d
    }

    static func run(to dir: String) {
        // Le 15:10 di oggi: la colazione è passata, la call anche, le prove stasera.
        let now = WDate.cal.date(bySettingHour: 15, minute: 10, second: 0, of: .now)!
        let data = sample(now)
        for scheme in [ColorScheme.light, .dark] {
            for (fam, size) in sizes {
                let variants: [(WView, Bool)] = (fam == .large ? [(WView.adesso, false), (.adesso, true)] : WView.list(fam).map { ($0, false) } + (fam == .medium ? [(.adesso, true)] : []))
                for (v, step) in variants {
                    let card = LifeLADWidgetView(data: data, family: fam, view: v, now: now, stepButton: step)
                        .padding(16)
                        .frame(width: size.width, height: size.height)
                        .background(WStyle.ground, in: RoundedRectangle(cornerRadius: 24, style: .continuous))
                        .padding(14)
                        .background(scheme == .dark ? Color(0x0B0C0E) : Color(0xD9D6CF))
                        .environment(\.colorScheme, scheme)
                    let r = ImageRenderer(content: card)
                    r.scale = 3
                    let name = "\(fam.rawValue)-\(v.rawValue.lowercased())\(step ? "-passo" : "")-\(scheme == .dark ? "scuro" : "chiaro").png"
                    if let img = r.uiImage, let png = img.pngData() { try? png.write(to: URL(fileURLWithPath: dir).appendingPathComponent(name)) }
                }
            }
        }
        print("WIDGET disegnati in", dir)
    }
}
#endif

#if DEBUG
/// Le Live Activity (Pol, 30/12/2026) con missioni inventate: all'ora e in corso, Musica e Persone, chiaro e scuro.
extension WidgetPreview {
    static func runLive(to dir: String) {
        let base = WDate.cal.date(bySettingHour: 18, minute: 0, second: 0, of: .now)!
        let items = [
            MissionActivity(mission: "p1", title: "Prove per la serata", contact: "live", start: base, end: base.addingTimeInterval(90 * 60), mins: 90),
            MissionActivity(mission: "c1", title: "Cena da Mario", contact: "persone", start: base.addingTimeInterval(150 * 60), end: base.addingTimeInterval(270 * 60), mins: 120)
        ]
        for scheme in [ColorScheme.light, .dark] {
            for a in items {
                for running in [nil, Date.now.addingTimeInterval(-754)] as [Date?] {
                    let card = LiveCard(a: a, s: .init(running: running))
                        .frame(width: 370)
                        .background(WStyle.family(a.contact).c, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
                        .padding(14)
                        .background(Color(0x2F3B47))
                        .environment(\.colorScheme, scheme)
                    let r = ImageRenderer(content: card)
                    r.scale = 3
                    let name = "live-\(a.contact)-\(running == nil ? "ora" : "corso")-\(scheme == .dark ? "scuro" : "chiaro").png"
                    if let img = r.uiImage, let png = img.pngData() { try? png.write(to: URL(fileURLWithPath: dir).appendingPathComponent(name)) }
                }
            }
        }
        print("LIVE disegnate in", dir)
    }
}
#endif
