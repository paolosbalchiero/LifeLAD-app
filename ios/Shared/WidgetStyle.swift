import SwiftUI
import CoreText

/// Colori e caratteri di LifeLAD (docs/design.md, ui/tokens.css), gli stessi di widget/widget.js.
extension Color {
    init(_ light: UInt32, _ dark: UInt32) {
        self = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: dark) : UIColor(hex: light) })
    }
    init(_ hex: UInt32) { self = Color(UIColor(hex: hex)) }
}

extension UIColor {
    /// 0xRRGGBB, oppure 0xRRGGBBAA quando serve la trasparenza.
    convenience init(hex: UInt32) {
        let alpha = hex > 0xFFFFFF
        let v = alpha ? hex : hex << 8 | 0xFF
        self.init(red: CGFloat(v >> 24 & 0xFF) / 255, green: CGFloat(v >> 16 & 0xFF) / 255, blue: CGFloat(v >> 8 & 0xFF) / 255, alpha: CGFloat(v & 0xFF) / 255)
    }
}

enum WStyle {
    static let ground = Color(0xFFFFFF, 0x16171A)
    static let well = Color(0xF0EFEB, 0x26272B)
    static let ink = Color(0x141518, 0xF4F4F2)
    static let gray = Color(0x141518B3, 0xF4F4F2B3)
    static let red = Color(0xC4281C, 0xFF9C8A)
    static let yellow = Color(0xFFC21A)
    static let redEye = Color(0xF2392C)
    static let tabOn = Color(0xFFFFFF, 0x3A3B40)

    struct Family { let c: Color; let on: Color; let k: Color }
    static let families: [String: Family] = [
        "musica": Family(c: Color(0xFFD9C2, 0x5A2A12), on: Color(0x7A3208, 0xFFD9C2), k: Color(0xFF5B14)),
        "making": Family(c: Color(0xC2EEF7, 0x0D4350), on: Color(0x0A4553, 0xC2EEF7), k: Color(0x0FA3C2)),
        "doveri": Family(c: Color(0xDCDDFB, 0x2E3070), on: Color(0x2B2E80, 0xDCDDFB), k: Color(0x5B5FE0)),
        "cura": Family(c: Color(0xB4EFC9, 0x0F4A2C), on: Color(0x0A4A2A, 0xB4EFC9), k: Color(0x17B35A)),
        "persone": Family(c: Color(0xFBD3EA, 0x5C1840), on: Color(0x7A1450, 0xFBD3EA), k: Color(0xE0358F)),
    ]
    static let neutral = Family(c: well, on: ink, k: Color(0x85827A))
    /// Contatto → (nome, famiglia).
    static let contacts: [String: (String, String)] = [
        "studio": ("Studio", "musica"), "live": ("Live", "musica"), "making": ("Making", "making"), "lavoro": ("Lavoro", "doveri"),
        "soldi": ("Soldi", "doveri"), "salute": ("Salute", "cura"), "casa": ("Casa", "cura"), "persone": ("Persone", "persone"),
    ]
    static func family(_ contact: String) -> Family { contacts[contact].flatMap { families[$0.1] } ?? neutral }
    static func familyName(_ contact: String) -> String? { contacts[contact]?.1 }

    // MARK: caratteri

    /// I file stanno nel pacchetto (Shared/Fonts); si registrano una volta per processo, app o widget.
    static let registered: Bool = {
        for name in ["DMSans-Variable", "DMMono-Medium"] {
            if let url = Bundle.main.url(forResource: name, withExtension: "ttf") { CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil) }
        }
        return true
    }()
    static func sans(_ size: CGFloat, _ weight: Font.Weight = .regular) -> Font { _ = registered; return .custom("DM Sans", size: size).weight(weight) }
    static func mono(_ size: CGFloat = 13) -> Font { _ = registered; return .custom("DM Mono", size: size).weight(.medium) }
}
