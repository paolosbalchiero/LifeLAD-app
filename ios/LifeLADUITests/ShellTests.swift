import XCTest

/// Prove del guscio sul simulatore. Senza LIFELAD_URL si apre l'app pubblicata, che chiede la chiave;
/// con LIFELAD_URL e LIFELAD_JS (server finto sul Mac) si prova con dei dati.
///   TEST_RUNNER_LIFELAD_URL=http://127.0.0.1:8971/ TEST_RUNNER_LIFELAD_JS="$(cat inject.js)" xcodebuild test ...
final class ShellTests: XCTestCase {
    private let env = ProcessInfo.processInfo.environment
    @MainActor private var safari: XCUIApplication { XCUIApplication(bundleIdentifier: "com.apple.mobilesafari") }

    @MainActor private func open(data: Bool) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchEnvironment["LIFELAD_URL"] = env["LIFELAD_URL"]
        app.launchEnvironment["LIFELAD_JS"] = data ? env["LIFELAD_JS"] : env["LIFELAD_URL"] == nil ? nil : "localStorage.clear()"
        app.launch()
        return app
    }
    @MainActor private func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name; a.lifetime = .keepAlways
        add(a)
    }
    override func setUp() { continueAfterFailure = true }

    @MainActor func testPrimaApertura() {
        let app = open(data: false), web = app.webViews, link = web.links["Apri GitHub"]
        let begin = web.buttons.element(matching: NSPredicate(format: "label BEGINSWITH 'Collega i tuoi dati'"))
        XCTAssert(begin.waitForExistence(timeout: 20), "la pagina non arriva")
        sleep(1); shot("prima")
        begin.tap()
        XCTAssert(link.waitForExistence(timeout: 5))
        link.tap()
        XCTAssert(safari.wait(for: .runningForeground, timeout: 10), "il link esterno non va in Safari")
        app.activate()
        XCTAssert(link.waitForExistence(timeout: 5), "tornando la pagina non c'è più")
        web.buttons["Avanti"].tap()
        web.secureTextFields.firstMatch.tap()
        let wide = web.buttons["Controlla e continua"].frame
        XCTAssert(wide.maxX <= app.frame.maxX, "toccando il campo la pagina si ingrandisce")
        XCTAssert(app.keyboards.firstMatch.waitForExistence(timeout: 5), "la tastiera non si apre")
        shot("tastiera")
    }

    @MainActor func testConDati() throws {
        try XCTSkipIf(env["LIFELAD_URL"] == nil, "serve il server finto")
        let app = open(data: true), web = app.webViews
        let ask = web.buttons["Richiedi dati sonno"]
        XCTAssert(ask.waitForExistence(timeout: 20), "Oggi non arriva")
        shot("oggi")
        ask.tap()
        let board = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let out = XCUIApplication(bundleIdentifier: "com.apple.shortcuts").wait(for: .runningForeground, timeout: 8)
        shot("comando")
        XCTAssert(out || board.alerts.firstMatch.exists, "il Comando rapido non si apre")
        app.activate()
        web.buttons["Missioni"].firstMatch.tap(); sleep(2); shot("missioni")
        web.buttons["Mappa"].firstMatch.tap(); sleep(3)
        web.buttons["Dove sono"].firstMatch.tap()
        // Serve l'app appena installata: è la prima volta che chiede la posizione.
        XCTAssert(board.alerts.firstMatch.waitForExistence(timeout: 6), "iOS non chiede la posizione")
        shot("permesso"); board.alerts.buttons.element(boundBy: 1).tap()
        sleep(2); shot("mappa")
        XCTAssertFalse(app.alerts.firstMatch.exists, "WebKit chiede una seconda volta")
        app.terminate(); app.launch()
        web.buttons["Mappa"].firstMatch.tap(); sleep(3); shot("mappa2")
        XCTAssertFalse(app.alerts.firstMatch.exists || board.alerts.firstMatch.exists, "la posizione si richiede a ogni apertura")
    }

    /// Tappa 2: con il server di prova (ios/prove/serve.mjs) l'impegno "Prova con Mario" comincia tra 17 minuti,
    /// quindi il suo promemoria suona dopo uno o due minuti. Serve l'app appena installata (prima domanda del permesso).
    @MainActor func testNotifiche() throws {
        try XCTSkipIf(env["LIFELAD_URL"] == nil, "serve il server di prova")
        let app = XCUIApplication()
        app.launchEnvironment["LIFELAD_URL"] = env["LIFELAD_URL"]
        app.launch()
        let web = app.webViews, board = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        // L'impegno finito un'ora fa: la nuvoletta chiede.
        let asked = web.staticTexts.containing(NSPredicate(format: "label CONTAINS[c] 'hai fatto'")).firstMatch
        XCTAssert(asked.waitForExistence(timeout: 20), "la nuvoletta non chiede dell'impegno finito")
        // Il permesso arriva la prima volta che c'è qualcosa da ricordare.
        let alert = board.alerts.firstMatch
        XCTAssert(alert.waitForExistence(timeout: 10), "iOS non chiede il permesso per le notifiche")
        shot("permesso")
        alert.buttons.element(boundBy: 1).tap()
        sleep(2); shot("oggi")
        // App chiusa: il promemoria deve arrivare da solo.
        XCUIDevice.shared.press(.home)
        let banner = board.otherElements.containing(NSPredicate(format: "label CONTAINS 'Prova con Mario'")).firstMatch
        XCTAssert(banner.waitForExistence(timeout: 120), "il promemoria non arriva")
        shot("notifica")
        banner.tap()
        // Toccandola si apre la scheda di quella missione.
        XCTAssert(app.wait(for: .runningForeground, timeout: 10), "toccando la notifica l'app non si apre")
        let title = web.staticTexts.containing(NSPredicate(format: "label CONTAINS 'Prova con Mario'")).firstMatch
        XCTAssert(title.waitForExistence(timeout: 10), "la scheda della missione non si apre")
        sleep(1); shot("scheda")
    }

    /// Tappa 3: il widget sulla Home. Lo aggiunge come una persona (tieni premuto, Modifica, Aggiungi widget),
    /// poi tocca il cerchio del passo. Serve il server di prova (Adesso: "Annaffiare le piante").
    @MainActor func testWidget() throws {
        try XCTSkipIf(env["LIFELAD_URL"] == nil, "serve il server di prova")
        let app = XCUIApplication()
        app.launchEnvironment["LIFELAD_URL"] = env["LIFELAD_URL"]
        app.launch()
        sleep(8)
        let board = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        if board.alerts.firstMatch.exists { board.alerts.buttons.element(boundBy: 1).tap() }
        XCUIDevice.shared.press(.home)
        sleep(2)
        board.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.62)).press(forDuration: 1.6)
        sleep(1); shot("modifica")
        let edit = board.buttons["Edit"].firstMatch
        if edit.waitForExistence(timeout: 4) { edit.tap(); sleep(1) }
        shot("menu")
        let addWidget = board.buttons.containing(NSPredicate(format: "label CONTAINS[c] 'Widget'")).firstMatch
        XCTAssert(addWidget.waitForExistence(timeout: 4), "non trovo Aggiungi widget"); addWidget.tap()
        sleep(2); shot("galleria")
        let search = board.searchFields.firstMatch
        if search.waitForExistence(timeout: 4) { search.tap(); search.typeText("LifeLAD"); sleep(2) }
        shot("cerca")
        let ours = board.cells.containing(NSPredicate(format: "label CONTAINS 'LifeLAD'")).firstMatch
        let ours2 = board.buttons.containing(NSPredicate(format: "label CONTAINS 'LifeLAD'")).firstMatch
        if ours.waitForExistence(timeout: 4) { ours.tap() } else if ours2.exists { ours2.tap() } else { XCTFail("LifeLAD non è nella galleria") }
        sleep(2); shot("formati")
        // Il medio: si scorre una volta a sinistra tra i formati.
        board.swipeLeft(); sleep(1); shot("medio")
        let add = board.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[c] 'Add Widget'")).firstMatch
        if add.waitForExistence(timeout: 4) { add.tap() } else { board.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.905)).tap() }
        sleep(2)
        board.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.95)).tap() // esce dalla modifica
        sleep(3); shot("home")
        let step = board.buttons.containing(NSPredicate(format: "label CONTAINS[c] 'Riempire'")).firstMatch
        let any = board.otherElements.containing(NSPredicate(format: "label CONTAINS 'Annaffiare'")).firstMatch
        XCTAssert(step.exists || any.exists, "il widget non mostra Adesso")
        // Il cerchio del passo, in basso a sinistra nella scheda di Adesso: lo spunta senza aprire l'app.
        let card = board.buttons.containing(NSPredicate(format: "label CONTAINS 'Annaffiare'")).firstMatch
        XCTAssert(card.waitForExistence(timeout: 5), "non trovo la scheda di Adesso nel widget")
        let f = card.frame
        board.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.minX + 25, dy: f.maxY - 18)).tap()
        sleep(3); shot("spuntato")
        XCTAssert(app.state != .runningForeground, "toccando il cerchio si è aperta l'app")
        // Aprendo l'app la spunta si salva e il widget passa al passo dopo.
        app.activate(); sleep(7)
        XCUIDevice.shared.press(.home); sleep(4); shot("dopo")
        let next = board.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'Bagnare il basilico'")).firstMatch
        XCTAssert(next.waitForExistence(timeout: 8), "il widget non è passato al passo dopo")
        // Toccando la scheda (non il cerchio) si apre l'app sulla scheda di quella missione.
        let card2 = board.buttons.containing(NSPredicate(format: "label CONTAINS 'Annaffiare'")).firstMatch
        board.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: card2.frame.midX + 40, dy: card2.frame.minY + 16)).tap()
        XCTAssert(app.wait(for: .runningForeground, timeout: 8), "toccando la scheda l'app non si apre")
        let sheet = app.webViews.buttons.containing(NSPredicate(format: "label CONTAINS[c] 'Spezzala'")).firstMatch
        XCTAssert(sheet.waitForExistence(timeout: 8) || app.webViews.staticTexts["Contesto"].exists, "non si apre la scheda della missione")
        sleep(1); shot("scheda dal widget")
    }

    /// Tappa 4: Salute letta dal guscio. Il foglio dei permessi è di iOS e un test non lo tocca: qui il guscio consegna
    /// un testo già fatto (LIFELAD_HEALTH_TEXT, stesso formato del Comando rapido) e si prova tutto il resto: la notte
    /// 23:40-7:10 nella tessera, l'allenamento di forza di ieri che chiude una volta la missione "Allenamento".
    @MainActor func testSalute() throws {
        try XCTSkipIf(env["LIFELAD_URL"] == nil, "serve il server di prova")
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = TimeZone(identifier: "Europe/Rome"); f.dateFormat = "yyyy-MM-dd"
        var cal = Calendar(identifier: .gregorian); cal.timeZone = f.timeZone
        let today = f.string(from: Date()), yesterday = f.string(from: cal.date(byAdding: .day, value: -1, to: Date())!)
        let text = ["S|Core|\(yesterday)T23:40|\(today)T01:10", "S|Deep|\(today)T01:10|\(today)T02:30", "S|REM|\(today)T02:30|\(today)T03:20",
                    "S|Awake|\(today)T03:20|\(today)T03:30", "S|Core|\(today)T03:30|\(today)T06:00", "S|REM|\(today)T06:00|\(today)T07:10",
                    "P|9300|\(yesterday)T00:00", "K|540|\(yesterday)T00:00", "R|57|\(yesterday)T00:00",
                    "W|Strength|\(yesterday)T18:00|\(yesterday)T18:50"].joined(separator: "\n")
        let app = XCUIApplication()
        app.launchEnvironment["LIFELAD_URL"] = env["LIFELAD_URL"]
        app.launchEnvironment["LIFELAD_HEALTH_TEXT"] = text
        app.launch()
        let board = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        if board.alerts.firstMatch.waitForExistence(timeout: 10) { board.alerts.buttons.element(boundBy: 1).tap() } // notifiche
        // All'apertura il guscio legge già Salute: la riga "Richiedi dati sonno" sparisce e la tessera mostra la notte.
        let sleepTile = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS '7,3'")).firstMatch
        XCTAssert(sleepTile.waitForExistence(timeout: 15), "la notte non è arrivata (tessera senza 7,3 h)")
        XCTAssertFalse(app.webViews.buttons["Richiedi dati sonno"].exists, "la riga della notte è rimasta")
        XCTAssert(app.wait(for: .runningForeground, timeout: 1), "si è aperta un'altra app (il Comando rapido?)")
        shot("salute arrivata")
        // L'allenamento di forza conta: chiude una volta la missione settimanale (avviso "+XP").
        let trained = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'XP' AND (label CONTAINS[c] 'allenament' OR label CONTAINS[c] 'train')")).firstMatch
        XCTAssert(trained.waitForExistence(timeout: 8), "l'allenamento non ha chiuso la missione")
        shot("allenamento")
    }
}
