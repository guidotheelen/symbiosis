import Cocoa
import GameController
import IOKit.hid

// Controllers that WebKit does not pass on to the page. It only knows the ones Apple's GameController framework lists. For the
// 8BitDo Ultimate 2C over Bluetooth, supportsHIDDevice says yes, but it never appears in controllers() (macOS 27.2, Steam running).
// This reads such a pad directly and hands it to src/pad.js as window.__pads, in the shape of the Gamepad API.
// So only the list counts: a pad that really is in it is left to WebKit.
final class Pads {
    // Layouts measured on the real thing, in the order of the standard gamepad: A B X Y LB RB LT RT SELECT START L3 R3. The cross is the hat.
    typealias Layout = (name: String, buttons: [Int], sticks: [Int], triggers: [Int])
    static let known: [Int: Layout] = [
        0x2DC8_301B: ("8BitDo Ultimate 2C Wireless", [1, 2, 4, 5, 7, 8, 9, 10, 11, 12, 14, 15], [0x1_0030, 0x1_0031, 0x1_0032, 0x1_0035], [0x2_00C5, 0x2_00C4]),
    ]
    final class Pad { var id = "", index = 0, layout: Layout?, buttons: [Int: Bool] = [:], axes: [Int: Double] = [:], hat = 8, count = 0, order: [Int] = [], hasHat = false, product: String?, apple = false, listed = false }
    private var manager: IOHIDManager!, pads: [IOHIDDevice: Pad] = [:], next = 100, waiting = false, active = true, last = ""
    let send: (String) -> Void
    init(send: @escaping (String) -> Void) { self.send = send }

    func start() {
        for n in [Notification.Name.GCControllerDidConnect, .GCControllerDidDisconnect] { NotificationCenter.default.addObserver(forName: n, object: nil, queue: .main) { [weak self] _ in self?.changed() } }
        manager = IOHIDManagerCreate(kCFAllocatorDefault, IOOptionBits(kIOHIDOptionsTypeNone)); let this = Unmanaged.passUnretained(self).toOpaque()
        IOHIDManagerSetDeviceMatchingMultiple(manager, [4, 5].map { [kIOHIDDeviceUsagePageKey: 1, kIOHIDDeviceUsageKey: $0] } as CFArray)
        IOHIDManagerRegisterDeviceMatchingCallback(manager, { c, _, _, d in Pads.me(c).add(d) }, this)
        IOHIDManagerRegisterDeviceRemovalCallback(manager, { c, _, _, d in let p = Pads.me(c); p.pads[d] = nil; p.changed() }, this)
        IOHIDManagerRegisterInputValueCallback(manager, { c, _, _, v in Pads.me(c).value(v) }, this)
        IOHIDManagerScheduleWithRunLoop(manager, CFRunLoopGetMain(), CFRunLoopMode.commonModes.rawValue); IOHIDManagerOpen(manager, IOOptionBits(kIOHIDOptionsTypeNone))
    }
    // Another program in front: let go of everything, so nothing stays pressed.
    func front(_ on: Bool) { active = on; if !on { for p in pads.values { p.buttons = [:]; p.axes = [:]; p.hat = 8 } }; changed() }

    private static func me(_ c: UnsafeMutableRawPointer?) -> Pads { Unmanaged<Pads>.fromOpaque(c!).takeUnretainedValue() }
    private func text(_ d: IOHIDDevice, _ k: String) -> String? { IOHIDDeviceGetProperty(d, k as CFString) as? String }
    private func number(_ d: IOHIDDevice, _ k: String) -> Int { (IOHIDDeviceGetProperty(d, k as CFString) as? NSNumber)?.intValue ?? 0 }
    private func add(_ d: IOHIDDevice) {
        // Steam mirrors a pad as a virtual one; the real one is enough
        if text(d, kIOHIDTransportKey) == "Virtual" { return }
        let p = Pad(), v = number(d, kIOHIDVendorIDKey), q = number(d, kIOHIDProductIDKey); p.layout = Pads.known[v << 16 | q]
        p.product = text(d, kIOHIDProductKey); p.apple = GCController.supportsHIDDevice(d)
        p.id = "\(p.layout?.name ?? p.product ?? "Controller") (Vendor: \(String(format: "%04x", v)) Product: \(String(format: "%04x", q)))"
        for e in (IOHIDDeviceCopyMatchingElements(d, nil, 0) as? [IOHIDElement]) ?? [] where [1, 2, 3].contains(IOHIDElementGetType(e).rawValue) {
            let u = Pads.usage(e); if u >> 16 == 9 { p.count = max(p.count, min(32, u & 0xFFFF)) } else if u == 0x1_0039 { p.hasHat = true } else if Pads.axis(u), !p.order.contains(u) { p.order.append(u) }
        }
        p.order.sort(); p.index = next; next += 1; pads[d] = p; changed()
    }
    private static func usage(_ e: IOHIDElement) -> Int { Int(IOHIDElementGetUsagePage(e)) << 16 | Int(IOHIDElementGetUsage(e) & 0xFFFF) }
    private static func axis(_ u: Int) -> Bool { (0x1_0030...0x1_0035).contains(u) || u == 0x2_00C4 || u == 0x2_00C5 }
    private func value(_ v: IOHIDValue) {
        let e = IOHIDValueGetElement(v), u = Pads.usage(e); guard active, let p = pads[IOHIDElementGetDevice(e)] else { return }
        let x = IOHIDValueGetIntegerValue(v), lo = IOHIDElementGetLogicalMin(e), hi = IOHIDElementGetLogicalMax(e)
        if u >> 16 == 9 { p.buttons[u & 0xFFFF] = x != 0 } else if u == 0x1_0039 { p.hat = x >= lo && x <= hi ? (x - lo) * 8 / (hi - lo + 1) : 8 }
        else if Pads.axis(u), hi > lo { p.axes[u] = Double(x - lo) / Double(hi - lo) * 2 - 1 } else { return }
        if !p.listed { changed() }
    }
    // One message for all changes of a moment; a stick alone sends a hundred a second.
    func changed() { if waiting { return }; waiting = true; RunLoop.main.add(Timer(timeInterval: 0.003, repeats: false) { [weak self] _ in self?.waiting = false; self?.flush() }, forMode: .common) }
    // Does WebKit have it already? The same name, or a pad we have no layout for that Apple supports while it lists something.
    private func listed(_ p: Pad, _ apple: [GCController]) -> Bool { (p.product != nil && apple.contains { $0.vendorName == p.product }) || (p.apple && p.layout == nil && !apple.isEmpty) }
    private func flush() {
        let apple = GCController.controllers(); for p in pads.values { p.listed = listed(p, apple) }
        let l = pads.values.filter { !$0.listed }.sorted { $0.index < $1.index }.map(Pads.shape)
        if let d = try? JSONSerialization.data(withJSONObject: l, options: .sortedKeys), let s = String(data: d, encoding: .utf8), s != last { last = s; send("window.__pads=\(s)") }
    }
    func resend() { last = ""; changed() } // a new page knows no controllers yet

    static func shape(_ p: Pad) -> [String: Any] {
        let r = { (v: Double) in (v * 1000).rounded() / 1000 }, up = p.hat == 7 || p.hat < 2, right = (1...3).contains(p.hat), down = (3...5).contains(p.hat), left = (5...7).contains(p.hat)
        var b: [Double], a: [Double]; let k = p.layout
        if let k { // sticks rest between 127 and 128 of 255, triggers at 0
            b = k.buttons.map { p.buttons[$0] == true ? 1 : 0 }; for (i, t) in k.triggers.enumerated() { b[6 + i] = max(b[6 + i], r(((p.axes[t] ?? -1) + 1) / 2)) }
            b += [up, down, left, right].map { $0 ? 1 : 0 }; a = k.sticks.map { r(p.axes[$0] ?? 0) }
        } else { // unknown: everything as it comes, the setup screen of the game learns it; the hat as one axis, 9/7 at rest
            b = (0..<p.count).map { p.buttons[$0 + 1] == true ? 1 : 0 }; a = p.order.map { r(p.axes[$0] ?? 0) }; if p.hasHat { a.append(r(Double(p.hat) * 2 / 7 - 1)) }
        }
        return ["id": p.id, "index": p.index, "connected": true, "mapping": k == nil ? "" : "standard", "axes": a, "buttons": b.map { ["pressed": $0 > 0.5, "value": $0] }]
    }
}
