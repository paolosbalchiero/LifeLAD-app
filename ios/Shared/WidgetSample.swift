import Foundation

/// La vita inventata del widget: per l'anteprima nella galleria dei widget e prima che l'app passi i dati veri.
/// Solo nomi inventati: questo file è nel repository pubblico.
enum WidgetSample {
    static func data(_ now: Date) -> WidgetData {
        let f = WDate.iso, today = f.string(from: WDate.gameDay(now)), tomorrow = f.string(from: WDate.gameDay(now).addingTimeInterval(86400 + 3600))
        return WidgetData(at: nil, day: today, stars: 0, lad: "pronto",
            now: WItem(id: "p1", t: "Ripassare il colloquio", c: "lavoro", d: today, time: nil, why: "coda di Claude", next: "Rileggere l'annuncio"),
            items: [
                WItem(id: "p2", t: "Prove con Mario", c: "live", d: today, time: "18:30", why: nil, next: "Portare il cavo"),
                WItem(id: "p3", t: "Bolletta del gas", c: "soldi", d: f.string(from: now.addingTimeInterval(-86400 * 2)), time: nil, why: "fuori posto", next: nil),
                WItem(id: "p4", t: "Cena da Bowser", c: "persone", d: tomorrow, time: "20:00", why: nil, next: "Comprare il vino"),
                WItem(id: "p5", t: "Stampare il vaso", c: "making", d: nil, time: nil, why: "storyline seguita", next: "Aprire il file del vaso"),
                WItem(id: "p6", t: "Corsa al parco", c: "salute", d: nil, time: nil, why: nil, next: "Scarpe e cuffie"),
            ],
            line: [
                WEvent(id: "e1", t: "Colazione con Peach", c: "persone", d: today, a: "09:00", b: "10:00", done: true),
                WEvent(id: "e2", t: "Call con Toad", c: "lavoro", d: today, a: "12:30", b: "13:15", done: nil),
                WEvent(id: "p2", t: "Prove con Mario", c: "live", d: today, a: "18:30", b: "20:00", done: nil),
                WEvent(id: "p4", t: "Cena da Bowser", c: "persone", d: tomorrow, a: "20:00", b: "22:30", done: nil),
            ])
    }
}
