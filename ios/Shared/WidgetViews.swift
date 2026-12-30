import SwiftUI
import AppIntents
import WidgetKit

/// Il widget di LifeLAD sulla Home: lo stesso disegno deciso da Pol il 25/12/2026 per il widget di Claude
/// (docs/design.md "Widget", widget/widget.js), rifatto in SwiftUI. Piccolo e medio una vista per volta col pulsante
/// in alto che passa alla prossima (la vista scelta resta), grande tutto insieme. Ogni parte apre il suo posto nell'app.

enum WFamily: String { case small, medium, large }

enum WView: String, CaseIterable {
    case adesso = "Adesso", giorno = "Giorno", poi = "Poi", agenda = "Agenda"
    static func list(_ f: WFamily) -> [WView] { f == .small ? [.adesso, .giorno, .poi, .agenda] : [.adesso, .poi, .agenda] }
}

/// Quale vista e quale pagina sono scelte, per formato: restano finché non le cambi (UserDefaults del gruppo).
enum WChoice {
    static var defaults: UserDefaults { UserDefaults(suiteName: WidgetStore.group) ?? .standard }
    static func view(_ f: WFamily) -> WView { let l = WView.list(f); return l[min(l.count - 1, max(0, defaults.integer(forKey: "view." + f.rawValue)))] }
    static func page(_ f: WFamily) -> Int { defaults.integer(forKey: "page." + f.rawValue) }
    static func next(_ f: WFamily) {
        let l = WView.list(f), i = defaults.integer(forKey: "view." + f.rawValue)
        defaults.set((i + 1) % l.count, forKey: "view." + f.rawValue)
        defaults.set(0, forKey: "page." + f.rawValue)
    }
    static func turn(_ f: WFamily, by n: Int) { defaults.set(max(0, page(f) + n), forKey: "page." + f.rawValue) }
}

/// Il pulsante in alto: passa alla vista dopo. Gira nel widget senza aprire l'app.
struct NextViewIntent: AppIntent {
    static let title: LocalizedStringResource = "Vista dopo"
    @Parameter(title: "Formato") var family: String
    init() { family = "small" }
    init(_ f: WFamily) { family = f.rawValue }
    func perform() async throws -> some IntentResult { WChoice.next(WFamily(rawValue: family) ?? .small); return .result() }
}

/// Le frecce di Poi e Agenda: la scheda o le righe dopo.
struct TurnPageIntent: AppIntent {
    static let title: LocalizedStringResource = "Pagina"
    @Parameter(title: "Formato") var family: String
    @Parameter(title: "Verso") var step: Int
    init() { family = "small"; step = 1 }
    init(_ f: WFamily, _ n: Int) { family = f.rawValue; step = n }
    func perform() async throws -> some IntentResult { WChoice.turn(WFamily(rawValue: family) ?? .small, by: step); return .result() }
}

/// Variante B (scelta da Pol il 25/12): spunta il primo passo di una missione dal widget, senza aprire l'app.
/// Lo segna nel contenitore condiviso; l'app lo scrive su GitHub alla prossima apertura, con l'ora della spunta.
struct TickStepIntent: AppIntent {
    static let title: LocalizedStringResource = "Passo fatto"
    @Parameter(title: "Missione") var mission: String
    init() { mission = "" }
    init(_ id: String) { mission = id }
    func perform() async throws -> some IntentResult {
        let d = WidgetStore.read()
        if let x = ([d?.now].compactMap { $0 } + (d?.items ?? [])).first(where: { $0.id == mission }), let st = x.next {
            WidgetTicks.add(mission: mission, step: st)
        }
        return .result()
    }
}

/// Indirizzi che aprono il guscio sul posto giusto (lifelad://, il guscio li passa alla pagina come #m=, #t=, #d=).
enum WLink {
    static func mission(_ id: String) -> URL { URL(string: "lifelad://open#m=" + id)! }
    /// Sposta della Live Activity: apre direttamente Sposta (Pol, 30/12/2026).
    static func move(_ id: String) -> URL { URL(string: "lifelad://open#m=" + id + "&a=move")! }
    static func tab(_ t: String) -> URL { URL(string: "lifelad://open#t=" + t)! }
    static func day(_ d: String) -> URL { URL(string: "lifelad://open#d=" + d)! }
}

struct LifeLADWidgetView: View {
    let data: WidgetData?
    let family: WFamily
    var view: WView = .adesso
    var page: Int = 0
    var now: Date = .now
    /// Variante B: nella scheda di Adesso il primo passo col cerchio, da spuntare senza aprire l'app.
    var stepButton: Bool = false
    /// Passi già spuntati dal widget e non ancora salvati: missione → testo del passo.
    var ticked: [String: String] = [:]

    private let ink = WStyle.ink, gray = WStyle.gray, well = WStyle.well
    private var small: Bool { family == .small }
    private var medium: Bool { family == .medium }

    var body: some View {
        GeometryReader { geo in
            Group {
                if let d = data, d.now != nil { content(d, geo.size) } else { empty }
            }
            .frame(width: geo.size.width, height: geo.size.height, alignment: .topLeading)
        }
    }

    private var empty: some View {
        VStack(alignment: .leading, spacing: 8) {
            Spacer()
            Text("LifeLAD").font(WStyle.sans(15)).foregroundStyle(gray)
            Text("Nessuna missione").font(WStyle.sans(small ? 17 : 28, .bold)).foregroundStyle(ink).lineLimit(2)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .widgetURL(WLink.tab("today"))
    }

    // MARK: date e orari (come widget.js)

    private var cal: Date { WDate.cal.startOfDay(for: now) }
    private var game: Date { WDate.gameDay(now) }
    private var nowMin: Int {
        let c = WDate.cal.dateComponents([.hour, .minute], from: now)
        let extra = WDate.cal.dateComponents([.day], from: game, to: cal).day ?? 0
        return (c.hour ?? 0) * 60 + (c.minute ?? 0) + extra * 1440
    }
    private var dayTitle: String { WDate.say(game, "EEEEd").capitalizedFirst }
    private func when(_ x: WItem) -> String {
        guard let n = WDate.gap(x.d, now: now) else { return "" }
        if n < 0 { return "In ritardo" }
        if n == 0 { return "Oggi" }
        if n == 1 { return "Domani" }
        return WDate.cal.date(byAdding: .day, value: n, to: cal).map { WDate.say($0, "dMMM") } ?? ""
    }
    private func late(_ x: WItem) -> Bool { (WDate.gap(x.d, now: now) ?? 0) < 0 }
    private func info(_ x: WItem) -> String { [when(x), x.time ?? ""].filter { !$0.isEmpty }.joined(separator: " ").nonEmpty ?? x.why ?? "" }

    private struct Span: Hashable { let e: WEvent; let g: Int; let from: Int; let to: Int; let end: Int }
    private func spans(_ d: WidgetData) -> [Span] {
        d.line.compactMap { e in
            guard let day = WDate.day(e.d) else { return nil }
            let g = WDate.cal.dateComponents([.day], from: game, to: day).day ?? 0
            let a = WDate.minutes(e.a), b0 = WDate.minutes(e.b), b = b0 <= a ? b0 + 1440 : b0
            return Span(e: e, g: g, from: a, to: b, end: g * 1440 + b)
        }
    }
    private func ahead(_ d: WidgetData) -> [Span] { spans(d).filter { $0.e.done != true && $0.end > nowMin } }
    private func eventDay(_ s: Span) -> String {
        let calOffset = WDate.cal.dateComponents([.day], from: game, to: cal).day ?? 0
        if s.g == calOffset { return "" }
        if s.g == calOffset + 1 { return "Domani " }
        return WDate.cal.date(byAdding: .day, value: s.g, to: game).map { WDate.say($0, "EEE") + " " } ?? ""
    }

    // MARK: pezzi

    private func mono(_ s: String, _ color: Color? = nil, bold: Bool = false) -> some View {
        Text(s).font(WStyle.mono(13)).fontWeight(bold ? .bold : .medium).foregroundStyle(color ?? gray).lineLimit(1)
    }

    /// La barra del giorno: impegni come blocchi della loro famiglia (quelli passati spenti) e il segno di adesso.
    private func bar(_ d: WidgetData, _ w: CGFloat, _ h: CGFloat, hours: Bool = false) -> some View {
        let from = 6 * 60, to = 25 * 60
        let at = { (m: Int) -> CGFloat in max(0, min(w, w * CGFloat(m - from) / CGFloat(to - from))) }
        let mine = spans(d).filter { $0.g == 0 }
        return Link(destination: WLink.day(WDate.iso.string(from: game))) {
            VStack(alignment: .leading, spacing: 2) {
                ZStack(alignment: .topLeading) {
                    RoundedRectangle(cornerRadius: 6).fill(well).frame(width: w, height: h).offset(y: 4)
                    ForEach(mine, id: \.self) { s in
                        let l = at(s.from), r = max(l + 10, at(s.to))
                        RoundedRectangle(cornerRadius: 5).fill(WStyle.family(s.e.c).k)
                            .opacity(s.e.done == true || s.to <= nowMin ? 0.35 : 1)
                            .frame(width: r - l, height: h).offset(x: min(l, w - 10), y: 4)
                    }
                    RoundedRectangle(cornerRadius: 2).fill(ink).frame(width: 4, height: h + 8).offset(x: max(0, min(w - 4, at(nowMin) - 2)))
                }
                .frame(width: w, height: h + 8, alignment: .topLeading)
                if hours {
                    HStack(spacing: 0) {
                        ForEach([6, 12, 18], id: \.self) { hh in
                            Text(String(hh)).font(WStyle.mono(13)).foregroundStyle(gray).frame(width: hh == 18 ? 7 * w / 19 : 6 * w / 19, alignment: .leading)
                        }
                    }
                }
            }
        }
        .accessibilityLabel("Barra del giorno")
    }

    private func lad(_ contact: String, _ size: CGFloat, ground: Color) -> some View {
        LadView(state: data?.lad ?? "pronto", accessory: WStyle.familyName(contact), ground: ground).frame(width: size, height: size)
    }

    /// Adesso: la scheda piena della sua famiglia, col motivo o il giorno.
    private func nowCard(_ x: WItem, h: CGFloat, size: CGFloat, ladSize: CGFloat, lines: Int, label: String? = nil) -> some View {
        let fm = WStyle.family(x.c), inf = label ?? info(x)
        return Link(destination: WLink.mission(x.id)) {
            HStack(spacing: 8) {
                VStack(alignment: .leading, spacing: small ? 4 : 8) {
                    Text(x.t).font(WStyle.sans(size, .bold)).foregroundStyle(fm.on).lineLimit(lines).minimumScaleFactor(0.75)
                        .multilineTextAlignment(.leading).frame(maxWidth: .infinity, alignment: .leading)
                    if small { mono(inf.nonEmpty ?? "Quando vuoi", fm.on, bold: late(x)).minimumScaleFactor(0.7) }
                    if stepButton && !small, let st = x.next, label == nil {
                        let done = ticked[x.id] == st
                        HStack(spacing: 8) {
                            Button(intent: TickStepIntent(x.id)) {
                                ZStack {
                                    Circle().strokeBorder(fm.on, lineWidth: 1.5)
                                    if done { Circle().fill(fm.on); Image(systemName: "checkmark").font(.system(size: 11, weight: .heavy)).foregroundStyle(fm.c) }
                                }
                                .frame(width: 22, height: 22).contentShape(Circle())
                            }
                            .buttonStyle(.plain).disabled(done)
                            Text(st).font(WStyle.sans(15)).foregroundStyle(fm.on).lineLimit(1).minimumScaleFactor(0.85)
                                .strikethrough(done, color: fm.on).opacity(done ? 0.6 : 1)
                        }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                if ladSize > 0 { lad(x.c, ladSize, ground: fm.c) }
            }
            .padding(.leading, 14).padding(.trailing, ladSize > 0 ? 10 : 14)
            .frame(height: h).frame(maxWidth: .infinity, alignment: .leading)
            .background(fm.c, in: RoundedRectangle(cornerRadius: small || medium ? 16 : 18, style: .continuous))
        }
    }

    /// Poi: la barretta della famiglia, il titolo e sotto il giorno o il passo (nel grande una riga sola col giorno a destra).
    private func row(_ x: WItem, h: CGFloat, size: CGFloat) -> some View {
        let day = [when(x), x.time ?? ""].filter { !$0.isEmpty }.joined(separator: " ")
        let sub = day.nonEmpty ?? ((x.next ?? "").count < 36 ? x.next?.nonEmpty : nil) ?? WStyle.contacts[x.c]?.0 ?? "Quando vuoi"
        return Link(destination: WLink.mission(x.id)) {
            HStack(spacing: 10) {
                Capsule().fill(WStyle.family(x.c).k).frame(width: 4, height: h - 12)
                if family == .large {
                    Text(x.t).font(WStyle.sans(size, .semibold)).foregroundStyle(ink).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
                    if !day.isEmpty { Text(day).font(WStyle.sans(size, late(x) ? .bold : .regular)).foregroundStyle(late(x) ? WStyle.red : gray).lineLimit(1).fixedSize() }
                } else {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(x.t).font(WStyle.sans(size, .semibold)).foregroundStyle(ink).lineLimit(1)
                        Text(sub).font(WStyle.sans(size, late(x) ? .bold : .regular)).foregroundStyle(late(x) ? WStyle.red : gray).lineLimit(1)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            .frame(height: h)
        }
    }

    private func eventRow(_ s: Span, h: CGFloat, size: CGFloat) -> some View {
        Link(destination: WLink.mission(s.e.id)) {
            HStack(spacing: 10) {
                Capsule().fill(WStyle.family(s.e.c).k).frame(width: 4, height: h - 12)
                VStack(alignment: .leading, spacing: 3) {
                    Text(s.e.t).font(WStyle.sans(size, .semibold)).foregroundStyle(ink).lineLimit(1).minimumScaleFactor(0.7)
                    mono(eventDay(s) + s.e.a + (small ? "" : "–" + s.e.b))
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .frame(height: h)
        }
    }

    private func none(_ s: String) -> some View {
        Text(s).font(WStyle.sans(15)).foregroundStyle(gray).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    /// Il titolo della vista è il pulsante che passa alla prossima.
    private var flip: some View {
        Button(intent: NextViewIntent(family)) {
            Text(view.rawValue).font(WStyle.sans(small ? 13 : 15, .bold)).foregroundStyle(ink)
                .frame(width: small ? 68 : 84, height: 32).background(well, in: Capsule())
        }
        .buttonStyle(.plain)
    }

    private func arrows(_ count: Int, per: Int) -> some View {
        let pages = max(1, Int(ceil(Double(count) / Double(per)))), p = min(page, pages - 1)
        return HStack(spacing: 4) {
            Button(intent: TurnPageIntent(family, -1)) { Image(systemName: "chevron.up").font(.system(size: 13, weight: .bold)).frame(width: 28, height: 28).background(well, in: Circle()) }
                .buttonStyle(.plain).opacity(p > 0 ? 1 : 0.3).disabled(p == 0)
            Button(intent: TurnPageIntent(family, 1)) { Image(systemName: "chevron.down").font(.system(size: 13, weight: .bold)).frame(width: 28, height: 28).background(well, in: Circle()) }
                .buttonStyle(.plain).opacity(p < pages - 1 ? 1 : 0.3).disabled(p >= pages - 1)
        }
        .foregroundStyle(ink)
    }

    // MARK: formati

    @ViewBuilder private func content(_ d: WidgetData, _ size: CGSize) -> some View {
        if family == .large { large(d, size) } else { oneView(d, size) }
    }

    @ViewBuilder private func oneView(_ d: WidgetData, _ size: CGSize) -> some View {
        let w = size.width, now0 = d.now!
        let up = ahead(d)
        VStack(alignment: .leading, spacing: small ? 8 : 4) {
            HStack(spacing: 8) {
                flip
                Spacer(minLength: 0)
                if medium && view == .adesso {
                    Link(destination: WLink.tab("today")) { Text(dayTitle).font(WStyle.sans(15, .semibold)).foregroundStyle(ink) }
                    Link(destination: WLink.tab("me")) { lad("", 34, ground: WStyle.ground) }
                }
                if view == .poi && !d.items.isEmpty { arrows(d.items.count, per: small ? 1 : 2) }
                if view == .agenda && !up.isEmpty { arrows(up.count, per: small ? 1 : 2) }
            }
            .frame(height: 32)
            switch view {
            case .adesso:
                if small { nowCard(now0, h: 82, size: 15, ladSize: 0, lines: 3) }
                else { bar(d, w, 16); nowCard(now0, h: stepButton ? 74 : 50, size: 20, ladSize: 40, lines: 1) }
            case .giorno:
                bar(d, w, 16)
                if let first = up.first { eventRow(first, h: 42, size: 13) } else { none("Nessun impegno") }
            case .poi:
                if d.items.isEmpty { none("Niente in coda") }
                else if small { nowCard(d.items[min(page, d.items.count - 1)], h: 90, size: 15, ladSize: 0, lines: 3) }
                else { ForEach(Array(pageOf(d.items, 2)), id: \.self) { row($0, h: floor((size.height - 40) / 2), size: 13) } }
            case .agenda:
                if up.isEmpty { none("Nessun impegno") }
                else if small { let s = up[min(page, up.count - 1)]; nowCard(WItem(id: s.e.id, t: s.e.t, c: s.e.c), h: 90, size: 15, ladSize: 0, lines: 3, label: eventDay(s) + s.e.a) }
                else { ForEach(Array(pageOf(up, 2)), id: \.self) { eventRow($0, h: floor((size.height - 40) / 2), size: 13) } }
            }
        }
        .widgetURL(small ? smallURL(d, up) : nil)
    }

    /// Nel piccolo tutto il widget è un tocco solo: apre quello che mostra.
    private func smallURL(_ d: WidgetData, _ up: [Span]) -> URL {
        switch view {
        case .adesso: return WLink.mission(d.now!.id)
        case .giorno: return WLink.day(WDate.iso.string(from: game))
        case .poi: return d.items.isEmpty ? WLink.tab("today") : WLink.mission(d.items[min(page, d.items.count - 1)].id)
        case .agenda: return up.isEmpty ? WLink.tab("agenda") : WLink.mission(up[min(page, up.count - 1)].e.id)
        }
    }

    private func pageOf<T>(_ list: [T], _ per: Int) -> ArraySlice<T> {
        let pages = max(1, Int(ceil(Double(list.count) / Double(per)))), p = min(page, pages - 1)
        return list[(p * per)..<min(list.count, p * per + per)]
    }

    @ViewBuilder private func large(_ d: WidgetData, _ size: CGSize) -> some View {
        let w = size.width, up = ahead(d), next = up.first
        let stars = d.stars > 0 ? "\(d.stars) fuori posto" : "In pari"
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 10) {
                Link(destination: WLink.tab("me")) { lad("", 40, ground: WStyle.ground) }
                Link(destination: WLink.tab("today")) {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(dayTitle).font(WStyle.sans(17, .bold)).foregroundStyle(ink).lineLimit(1)
                        Text(stars).font(WStyle.sans(15)).foregroundStyle(d.stars > 0 ? WStyle.red : gray).lineLimit(1)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                if let n = next {
                    Link(destination: WLink.mission(n.e.id)) {
                        VStack(alignment: .trailing, spacing: 0) {
                            mono(eventDay(n) + n.e.a, ink, bold: true)
                            Text(n.e.t).font(WStyle.sans(13)).foregroundStyle(gray).lineLimit(1).minimumScaleFactor(0.8)
                        }
                        .frame(width: 120, alignment: .trailing)
                    }
                }
            }
            .frame(height: 40)
            bar(d, w, 16)
            nowCard(d.now!, h: stepButton ? 82 : 56, size: 20, ladSize: 44, lines: 1)
            if d.items.isEmpty { none("Niente in coda") }
            else {
                Text("Poi").font(WStyle.sans(17, .bold)).foregroundStyle(ink).frame(height: 28)
                // Quante righe ci stanno sotto testata (40), barra (24), Adesso (56, o 82 col passo), "Poi" (28) e gli spazi.
                VStack(spacing: 0) { ForEach(d.items.prefix(max(1, Int((size.height - (stepButton ? 206 : 180)) / 33))), id: \.self) { row($0, h: 33, size: 15) } }
            }
        }
    }
}

/// Il Lad dell'app: corpo, occhi dello stato del giorno, accessorio della famiglia.
struct LadView: View {
    let state: String
    let accessory: String?
    let ground: Color
    var body: some View {
        Canvas { ctx, size in
            let r = CGRect(origin: .zero, size: size)
            ctx.fill(LadView.path(LadArt.heads, r), with: .color(WStyle.ink))
            let eyes = state == "ricercato" ? LadArt.eyesWide : state == "meta" ? LadArt.eyesHalf : LadArt.eyesOpen
            ctx.fill(LadView.path(eyes, r), with: .color(state == "ricercato" ? WStyle.redEye : state == "meta" ? WStyle.yellow : ground))
            if state == "meta" { ctx.fill(LadView.path(LadArt.line, r), with: .color(WStyle.ink)) }
            else {
                let m = LadArt.mouth, d = m.r * 2 * size.width
                ctx.fill(Path(ellipseIn: CGRect(x: m.x * size.width - d / 2, y: m.y * size.height - d / 2, width: d, height: d)), with: .color(WStyle.ink))
            }
            if let a = accessory, let cmds = LadArt.acc[a], let fm = WStyle.families[a] { ctx.fill(LadView.path(cmds, r), with: .color(fm.k)) }
        }
        .accessibilityLabel("Lad")
    }
    static func path(_ cmds: [LadCmd], _ r: CGRect) -> Path {
        var p = Path()
        let pt = { (x: Double, y: Double) in CGPoint(x: r.minX + x * r.width, y: r.minY + y * r.height) }
        for c in cmds {
            switch c {
            case let .m(x, y): p.move(to: pt(x, y))
            case let .l(x, y): p.addLine(to: pt(x, y))
            case let .c(x1, y1, x2, y2, x, y): p.addCurve(to: pt(x, y), control1: pt(x1, y1), control2: pt(x2, y2))
            case .z: p.closeSubpath()
            }
        }
        return p
    }
}

extension String {
    var nonEmpty: String? { isEmpty ? nil : self }
    var capitalizedFirst: String { prefix(1).uppercased() + dropFirst() }
}
