// Windows twin of mac-control.swift: one command per run, same arguments, compiled by computer.mjs with the
// csc.exe that ships with every Windows 10/11 (.NET Framework 4, so C# 5: no $"", no => members).
// Coordinates are physical pixels of the primary screen (the process declares itself DPI aware).
using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Threading;

static class WinControl {
  [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx, dy; public uint mouseData, dwFlags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort wVk, wScan; public uint dwFlags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct UNION { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public UNION u; }
  [StructLayout(LayoutKind.Sequential)] struct POINT { public int x, y; }

  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] inputs, int size);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern short VkKeyScan(char c);

  const uint DOWN_L = 0x02, UP_L = 0x04, DOWN_R = 0x08, UP_R = 0x10, DOWN_M = 0x20, UP_M = 0x40, WHEEL = 0x0800, HWHEEL = 0x1000;
  const uint KEYUP = 0x2, UNICODE = 0x4, EXTENDED = 0x1;

  static void Send(INPUT i) { SendInput(1, new INPUT[] { i }, Marshal.SizeOf(typeof(INPUT))); }
  static void Mouse(uint flags, int data) { INPUT i = new INPUT(); i.type = 0; i.u.mi.dwFlags = flags; i.u.mi.mouseData = (uint)data; Send(i); }
  static void Key(ushort vk, bool up) {
    INPUT i = new INPUT(); i.type = 1; i.u.ki.wVk = vk;
    i.u.ki.dwFlags = (up ? KEYUP : 0) | (IsExtended(vk) ? EXTENDED : 0); Send(i);
  }
  static void TypeChar(char c, bool up) { INPUT i = new INPUT(); i.type = 1; i.u.ki.wScan = c; i.u.ki.dwFlags = UNICODE | (up ? KEYUP : 0); Send(i); }
  static bool IsExtended(ushort vk) { return (vk >= 0x21 && vk <= 0x28) || vk == 0x2D || vk == 0x2E || vk == 0x5B || vk == 0x5C || vk == 0x5D; }

  // xdotool-style names, as Claude sends them
  static ushort Vk(string name) {
    string n = name.ToLowerInvariant();
    switch (n) {
      case "return": case "enter": case "kp_enter": return 0x0D;
      case "tab": return 0x09; case "escape": case "esc": return 0x1B; case "backspace": return 0x08;
      case "delete": case "del": return 0x2E; case "insert": return 0x2D; case "space": return 0x20;
      case "up": return 0x26; case "down": return 0x28; case "left": return 0x25; case "right": return 0x27;
      case "home": return 0x24; case "end": return 0x23; case "page_up": case "prior": case "pageup": return 0x21;
      case "page_down": case "next": case "pagedown": return 0x22; case "menu": return 0x5D;
      case "ctrl": case "control": case "control_l": case "control_r": return 0x11;
      case "shift": case "shift_l": case "shift_r": return 0x10;
      case "alt": case "alt_l": case "alt_r": case "option": return 0x12;
      case "super": case "super_l": case "super_r": case "win": case "windows": case "meta": case "cmd": case "command": return 0x5B;
      case "minus": return 0xBD; case "plus": case "equal": return 0xBB; case "comma": return 0xBC; case "period": return 0xBE;
      case "slash": return 0xBF; case "semicolon": return 0xBA; case "apostrophe": return 0xDE; case "grave": return 0xC0;
      case "bracketleft": return 0xDB; case "bracketright": return 0xDD; case "backslash": return 0xDC;
      case "print": return 0x2C; case "caps_lock": return 0x14;
    }
    if (n.Length > 1 && n[0] == 'f') { int f; if (int.TryParse(n.Substring(1), out f) && f >= 1 && f <= 24) return (ushort)(0x6F + f); }
    if (name.Length == 1) { char c = char.ToUpperInvariant(name[0]); if ((c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')) return c; short s = VkKeyScan(name[0]); if (s != -1) return (ushort)(s & 0xFF); }
    throw new Exception("Unknown key: " + name);
  }
  static ushort[] Combo(string combo) {
    if (string.IsNullOrEmpty(combo)) return new ushort[0];
    string[] parts = combo.Split('+'); ushort[] keys = new ushort[parts.Length];
    for (int i = 0; i < parts.Length; i++) keys[i] = Vk(parts[i].Trim());
    return keys;
  }
  static void Press(ushort[] keys) { foreach (ushort k in keys) Key(k, false); }
  static void Release(ushort[] keys) { for (int i = keys.Length - 1; i >= 0; i--) Key(keys[i], true); }

  static void Click(int x, int y, string button, int count, string mods) {
    ushort[] m = Combo(mods);
    uint down = button == "right" ? DOWN_R : button == "middle" ? DOWN_M : DOWN_L;
    uint up = button == "right" ? UP_R : button == "middle" ? UP_M : UP_L;
    SetCursorPos(x, y); Thread.Sleep(30);
    Press(m);
    for (int i = 0; i < count; i++) { Mouse(down, 0); Mouse(up, 0); Thread.Sleep(40); }
    Release(m);
  }

  static void Shot(string file, int w, int h) {
    int W = GetSystemMetrics(0), H = GetSystemMetrics(1);
    using (Bitmap full = new Bitmap(W, H)) using (Bitmap small = new Bitmap(w, h)) {
      using (Graphics g = Graphics.FromImage(full)) g.CopyFromScreen(0, 0, 0, 0, new Size(W, H));
      using (Graphics g = Graphics.FromImage(small)) { g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.DrawImage(full, 0, 0, w, h); }
      ImageCodecInfo jpg = null;
      foreach (ImageCodecInfo c in ImageCodecInfo.GetImageEncoders()) if (c.MimeType == "image/jpeg") jpg = c;
      EncoderParameters p = new EncoderParameters(1); p.Param[0] = new EncoderParameter(Encoder.Quality, 70L);
      small.Save(file, jpg, p);
    }
  }

  static int Main(string[] a) {
    SetProcessDPIAware();
    try {
      string cmd = a.Length > 0 ? a[0] : "";
      Func<int, int> I = delegate(int k) { return int.Parse(a[k]); };
      Func<int, string> S = delegate(int k) { return a.Length > k ? a[k] : ""; };
      switch (cmd) {
        case "perm": Console.WriteLine("screen=1 input=1"); break; // Windows asks for nothing; it only blocks input into admin windows
        case "size": Console.WriteLine(GetSystemMetrics(0) + " " + GetSystemMetrics(1)); break;
        case "cursor": { POINT p; GetCursorPos(out p); Console.WriteLine(p.x + " " + p.y); break; }
        case "front": {
          uint pid; GetWindowThreadProcessId(GetForegroundWindow(), out pid);
          try { Console.WriteLine(Process.GetProcessById((int)pid).ProcessName); } catch { Console.WriteLine("unknown"); }
          break;
        }
        case "move": SetCursorPos(I(1), I(2)); break;
        case "down": Mouse(DOWN_L, 0); break;
        case "up": Mouse(UP_L, 0); break;
        case "click": Click(I(1), I(2), S(3), Math.Max(1, I(4)), S(5)); break;
        case "drag": {
          ushort[] m = Combo(S(5)); int x0 = I(1), y0 = I(2), x1 = I(3), y1 = I(4);
          SetCursorPos(x0, y0); Press(m); Mouse(DOWN_L, 0);
          for (int i = 1; i <= 20; i++) { SetCursorPos(x0 + (x1 - x0) * i / 20, y0 + (y1 - y0) * i / 20); Thread.Sleep(15); }
          Mouse(UP_L, 0); Release(m); break;
        }
        case "scroll": {
          ushort[] m = Combo(S(5)); string dir = S(3); int n = I(4);
          SetCursorPos(I(1), I(2)); Press(m);
          for (int i = 0; i < n; i++) {
            if (dir == "up" || dir == "down") Mouse(WHEEL, dir == "up" ? 120 : -120);
            else Mouse(HWHEEL, dir == "right" ? 120 : -120);
            Thread.Sleep(20);
          }
          Release(m); break;
        }
        case "type": foreach (char c in S(1)) { if (c == '\n') { Key(0x0D, false); Key(0x0D, true); } else { TypeChar(c, false); TypeChar(c, true); } Thread.Sleep(5); } break;
        case "key": { ushort[] k = Combo(S(1)); int n = Math.Max(1, I(2)); for (int i = 0; i < n; i++) { Press(k); Release(k); Thread.Sleep(30); } break; }
        case "hold": { ushort[] k = Combo(S(1)); Press(k); Thread.Sleep((int)(double.Parse(S(2), System.Globalization.CultureInfo.InvariantCulture) * 1000)); Release(k); break; }
        case "shot": Shot(S(1), I(2), I(3)); break;
        default: Console.Error.WriteLine("unknown command: " + cmd); return 2;
      }
      return 0;
    } catch (Exception e) { Console.Error.WriteLine(e.Message); return 1; }
  }
}
