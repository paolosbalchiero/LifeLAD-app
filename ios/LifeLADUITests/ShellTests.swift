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
}
