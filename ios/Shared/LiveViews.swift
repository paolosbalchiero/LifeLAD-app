import SwiftUI
import AppIntents

// Le viste della Live Activity (LifeLADWidget/MissionLive.swift), qui perché anche il guscio le disegni per le prove (WidgetPreview).

/// Sulla schermata di blocco: Lad, titolo, orario o timer, esagono del tempo, pulsanti.
struct LiveCard: View {
    let a: MissionActivity
    let s: MissionActivity.ContentState
    var body: some View {
        let f = WStyle.family(a.contact)
        HStack(spacing: 8) {
            LadView(state: "pronto", accessory: WStyle.familyName(a.contact), ground: f.c).frame(width: 48, height: 48)
            VStack(alignment: .leading, spacing: 2) {
                Text(a.title).font(WStyle.sans(16, .heavy)).lineLimit(2).minimumScaleFactor(0.9)
                LiveTime(a: a, s: s, size: s.running == nil ? 13 : 24)
                    .opacity(s.running == nil ? 0.8 : 1)
                if let r = s.running { LiveBar(from: r, mins: a.mins, color: f.k, track: f.on.opacity(0.16)) }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            LiveButtons(a: a, s: s, dark: false)
        }
        .foregroundStyle(f.on)
        .padding(.horizontal, 14).padding(.vertical, 12)
    }
}

/// Prima di Inizia l'orario ("18:00–19:30"), poi il timer che conta in su.
struct LiveTime: View {
    let a: MissionActivity
    let s: MissionActivity.ContentState
    var size: CGFloat = 13
    var short = false
    var body: some View {
        if let r = s.running {
            Text(timerInterval: r...Date.distantFuture, countsDown: false).font(WStyle.mono(size)).monospacedDigit()
                .multilineTextAlignment(short ? .trailing : .leading)
        } else if let st = a.start {
            Text(short ? hm(st) : hm(st) + (a.end.map { "–" + hm($0) } ?? "")).font(WStyle.mono(size))
        } else {
            Text("\(a.mins)'").font(WStyle.mono(size))
        }
    }
    private func hm(_ d: Date) -> String { WDate.say(d, "HH:mm") }
}

/// All'ora: Sposta, Fatta e l'orario d'inizio (Inizia da lì) piccoli, Inizia grande. In corso: Ferma piccolo, Fatta grande.
/// Sposta apre la scheda della missione nell'app, dove si sceglie quando.
struct LiveButtons: View {
    let a: MissionActivity
    let s: MissionActivity.ContentState
    let dark: Bool
    var body: some View {
        let f = WStyle.family(a.contact)
        let soft = dark ? Color(0x2C2D31) : f.on.opacity(0.14)
        let small = dark ? Color(0xF4F4F2) : f.on
        let bigFill = dark ? f.k : WStyle.ink, bigMark = dark ? Color(0x141518) : WStyle.ground
        HStack(spacing: 4) {
            if s.running == nil {
                if !dark {
                    Link(destination: WLink.mission(a.mission)) { HexButton(symbol: "arrow.right", fill: soft, mark: small, size: 38) }
                    Button(intent: LiveDoneIntent(a.mission)) { HexButton(symbol: "checkmark", fill: soft, mark: small, size: 38) }.buttonStyle(.plain)
                }
                if let st = a.start {
                    Button(intent: LiveStartFromIntent(a.mission)) {
                        ZStack {
                            Hexagon().fill(soft)
                            Text(WDate.say(st, "HH:mm")).font(WStyle.mono(10)).foregroundStyle(small)
                        }.frame(width: 44, height: 44).contentShape(Hexagon())
                    }.buttonStyle(.plain)
                }
                Button(intent: LiveStartIntent(a.mission)) { HexButton(symbol: "play.fill", fill: bigFill, mark: bigMark, size: 48) }.buttonStyle(.plain)
            } else {
                Button(intent: LiveStopIntent(a.mission)) { HexButton(symbol: "stop.fill", fill: soft, mark: small, size: 38) }.buttonStyle(.plain)
                Button(intent: LiveDoneIntent(a.mission)) { HexButton(symbol: "checkmark", fill: bigFill, mark: bigMark, size: 48) }.buttonStyle(.plain)
            }
        }
    }
}

struct HexButton: View {
    let symbol: String
    let fill: Color
    let mark: Color
    let size: CGFloat
    var body: some View {
        ZStack {
            Hexagon().fill(fill)
            Image(systemName: symbol).font(.system(size: size * 0.32, weight: .bold)).foregroundStyle(mark)
        }
        .frame(width: size, height: size)
        .contentShape(Hexagon())
    }
}

/// Esagono con la punta in alto, come quelli dell'app (M12 3 19.79 7.5v9L12 21 4.21 16.5v-9Z su 24).
struct Hexagon: Shape {
    func path(in r: CGRect) -> Path {
        let pts: [(Double, Double)] = [(12, 3), (19.79, 7.5), (19.79, 16.5), (12, 21), (4.21, 16.5), (4.21, 7.5)]
        var p = Path()
        for (i, q) in pts.enumerated() {
            let pt = CGPoint(x: r.minX + q.0 / 24 * r.width, y: r.minY + q.1 / 24 * r.height)
            if i == 0 { p.move(to: pt) } else { p.addLine(to: pt) }
        }
        p.closeSubpath()
        return p
    }
}

/// La barra dei minuti previsti (Pol, 30/12: l'esagono che si chiude non avanzava). iOS fa scorrere da solo solo le sue
/// barre: una forma disegnata da noi resterebbe ferma ad app chiusa, quindi qui la barra di sistema nella tinta piena.
struct LiveBar: View {
    let from: Date
    let mins: Int
    let color: Color
    let track: Color
    var body: some View {
        ProgressView(timerInterval: from...from.addingTimeInterval(Double(max(mins, 1)) * 60), countsDown: false, label: { EmptyView() }, currentValueLabel: { EmptyView() })
            .progressViewStyle(.linear)
            .tint(color)
            .background(track, in: Capsule())
            .frame(height: 6)
            .padding(.top, 4)
    }
}
