// Mouse, keyboard and permission checks for the "control this computer" agent (macOS only).
// Built once by server.mjs into .bin/mac-control. Coordinates are screen points of the main display.
//   perm [ask]                      -> "screen=1 input=1"   (ask = show the macOS permission prompts)
//   size | cursor | front           -> "W H" | "X Y" | bundle id of the app in front
//   move X Y | down | up
//   click X Y left|right|middle COUNT [MODS]
//   drag X1 Y1 X2 Y2 [MODS]
//   scroll X Y up|down|left|right AMOUNT [MODS]
//   type TEXT | key COMBO REPEAT | hold COMBO SECONDS
import Cocoa
import ApplicationServices

let args = CommandLine.arguments
let src = CGEventSource(stateID: .hidSystemState)
func fail(_ s: String) -> Never { FileHandle.standardError.write((s + "\n").data(using: .utf8)!); exit(1) }
func arg(_ i: Int) -> String { i < args.count ? args[i] : "" }
func num(_ i: Int) -> Double { guard let v = Double(arg(i)) else { fail("bad number: \(arg(i))") }; return v }
func pt(_ i: Int) -> CGPoint { CGPoint(x: num(i), y: num(i + 1)) }
func post(_ e: CGEvent?) { e?.post(tap: .cghidEventTap); usleep(8000) }
var here: CGPoint { CGEvent(source: nil)?.location ?? .zero }

let KEYS: [String: CGKeyCode] = [
  "a": 0, "s": 1, "d": 2, "f": 3, "h": 4, "g": 5, "z": 6, "x": 7, "c": 8, "v": 9, "b": 11, "q": 12, "w": 13, "e": 14, "r": 15,
  "y": 16, "t": 17, "1": 18, "2": 19, "3": 20, "4": 21, "6": 22, "5": 23, "=": 24, "equal": 24, "9": 25, "7": 26, "-": 27, "minus": 27,
  "8": 28, "0": 29, "]": 30, "bracketright": 30, "o": 31, "u": 32, "[": 33, "bracketleft": 33, "i": 34, "p": 35, "l": 37, "j": 38,
  "'": 39, "apostrophe": 39, "k": 40, ";": 41, "semicolon": 41, "\\": 42, "backslash": 42, ",": 43, "comma": 43, "/": 44, "slash": 44,
  "n": 45, "m": 46, ".": 47, "period": 47, "`": 50, "grave": 50,
  "return": 36, "enter": 36, "kp_enter": 76, "tab": 48, "space": 49, "backspace": 51, "escape": 53, "esc": 53, "delete": 117,
  "home": 115, "end": 119, "page_up": 116, "prior": 116, "page_down": 121, "next": 121,
  "left": 123, "right": 124, "down": 125, "up": 126,
  "f1": 122, "f2": 120, "f3": 99, "f4": 118, "f5": 96, "f6": 97, "f7": 98, "f8": 100, "f9": 101, "f10": 109, "f11": 103, "f12": 111,
]
let MODS: [String: (CGEventFlags, CGKeyCode)] = [
  "cmd": (.maskCommand, 55), "command": (.maskCommand, 55), "super": (.maskCommand, 55), "meta": (.maskCommand, 55), "win": (.maskCommand, 55),
  "ctrl": (.maskControl, 59), "control": (.maskControl, 59), "alt": (.maskAlternate, 58), "option": (.maskAlternate, 58),
  "shift": (.maskShift, 56), "fn": (.maskSecondaryFn, 63),
]
// "ctrl+shift+t" -> modifiers and the main key (nil when the combo is only modifiers)
func parse(_ combo: String) -> (CGEventFlags, [CGKeyCode], CGKeyCode?) {
  var flags: CGEventFlags = [], held: [CGKeyCode] = [], key: CGKeyCode? = nil
  for raw in combo.split(separator: "+").map(String.init) where !raw.isEmpty {
    let name = raw.lowercased()
    if let m = MODS[name] { flags.insert(m.0); held.append(m.1); continue }
    if raw.count == 1, raw != name, let k = KEYS[name] { flags.insert(.maskShift); held.append(56); key = k; continue } // "A" = shift+a
    guard let k = KEYS[name] else { fail("unknown key: \(raw)") }
    key = k
  }
  return (flags, held, key)
}
func withMods(_ combo: String, _ body: (CGEventFlags) -> Void) {
  let (flags, held, _) = parse(combo)
  for k in held { let e = CGEvent(keyboardEventSource: src, virtualKey: k, keyDown: true); e?.flags = flags; post(e) }
  body(flags)
  for k in held.reversed() { let e = CGEvent(keyboardEventSource: src, virtualKey: k, keyDown: false); e?.flags = []; post(e) }
}
func press(_ combo: String, hold: Double = 0) {
  let (_, _, key) = parse(combo)
  withMods(combo) { flags in
    guard let k = key else { if hold > 0 { usleep(useconds_t(hold * 1_000_000)) }; return }
    let d = CGEvent(keyboardEventSource: src, virtualKey: k, keyDown: true); d?.flags = flags; post(d)
    if hold > 0 { usleep(useconds_t(hold * 1_000_000)) }
    let u = CGEvent(keyboardEventSource: src, virtualKey: k, keyDown: false); u?.flags = flags; post(u)
  }
}
func mouse(_ type: CGEventType, _ p: CGPoint, _ button: CGMouseButton = .left, flags: CGEventFlags = [], clicks: Int64 = 1) {
  let e = CGEvent(mouseEventSource: src, mouseType: type, mouseCursorPosition: p, mouseButton: button)
  e?.flags = flags
  e?.setIntegerValueField(.mouseEventClickState, value: clicks)
  post(e)
}

switch arg(1) {
case "perm":
  if arg(2) == "ask" {
    _ = CGRequestScreenCaptureAccess()
    _ = AXIsProcessTrustedWithOptions([kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary)
  }
  print("screen=\(CGPreflightScreenCaptureAccess() ? 1 : 0) input=\(AXIsProcessTrusted() ? 1 : 0)")
case "size":
  let b = CGDisplayBounds(CGMainDisplayID()); print(Int(b.width), Int(b.height))
case "front":
  print(NSWorkspace.shared.frontmostApplication?.bundleIdentifier ?? "")
case "cursor":
  print(Int(here.x), Int(here.y))
case "move":
  mouse(.mouseMoved, pt(2))
case "down":
  mouse(.leftMouseDown, here)
case "up":
  mouse(.leftMouseUp, here)
case "click":
  let p = pt(2), count = max(1, Int(num(5)))
  let (button, down, up): (CGMouseButton, CGEventType, CGEventType) =
    arg(4) == "right" ? (.right, .rightMouseDown, .rightMouseUp) : arg(4) == "middle" ? (.center, .otherMouseDown, .otherMouseUp) : (.left, .leftMouseDown, .leftMouseUp)
  mouse(.mouseMoved, p)
  withMods(arg(6)) { flags in
    for i in 1...count { mouse(down, p, button, flags: flags, clicks: Int64(i)); mouse(up, p, button, flags: flags, clicks: Int64(i)) }
  }
case "drag":
  let a = pt(2), b = pt(4)
  mouse(.mouseMoved, a)
  withMods(arg(6)) { flags in
    mouse(.leftMouseDown, a, flags: flags)
    for i in 1...20 { let t = Double(i) / 20; mouse(.leftMouseDragged, CGPoint(x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t), flags: flags) }
    mouse(.leftMouseUp, b, flags: flags)
  }
case "scroll":
  mouse(.mouseMoved, pt(2))
  let n = Int32(max(1, num(5))), dir = arg(4)
  let dy: Int32 = dir == "up" ? n : dir == "down" ? -n : 0, dx: Int32 = dir == "left" ? n : dir == "right" ? -n : 0
  withMods(arg(6)) { flags in
    let e = CGEvent(scrollWheelEvent2Source: src, units: .line, wheelCount: 2, wheel1: dy, wheel2: dx, wheel3: 0); e?.flags = flags; post(e)
  }
case "type":
  for ch in arg(2) {
    if ch == "\n" { press("return"); continue }
    let u = Array(String(ch).utf16)
    for down in [true, false] {
      let e = CGEvent(keyboardEventSource: src, virtualKey: 0, keyDown: down)
      e?.flags = [] // a stray modifier must never turn typed text into shortcuts
      e?.keyboardSetUnicodeString(stringLength: u.count, unicodeString: u)
      post(e)
    }
  }
case "key":
  for _ in 0..<max(1, Int(num(3))) { press(arg(2)) }
case "hold":
  press(arg(2), hold: min(300, num(3)))
default:
  fail("unknown command: \(arg(1))")
}
