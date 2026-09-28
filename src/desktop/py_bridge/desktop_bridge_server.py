"""
Win32 Desktop Bridge Server — real, persistent HTTP implementation of the
10-endpoint contract originally designed in the Antigravity "brain" history
(implementation_plan.md, Sec. 7) but never built. Runs as a detached
background process, spawned once by Node (see src/core/DesktopBridgeServer.ts),
and answers DesktopBridgeClient.ts's requests for real instead of always
falling to connection-refused.

No new dependencies: pywin32, pyautogui, mss, keyboard, pyperclip are already
present in .venv (verified before writing this file).
"""
import sys
import json
import base64
import ctypes
import subprocess
import threading
import time
from urllib.parse import parse_qs
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

try:
    import win32gui
    import win32process
    import win32con
    import win32clipboard
    HAS_WIN32 = True
except ImportError:
    HAS_WIN32 = False

try:
    import mss
    HAS_MSS = True
except ImportError:
    HAS_MSS = False

try:
    import pyautogui
    pyautogui.FAILSAFE = False
    HAS_PYAUTOGUI = True
except ImportError:
    HAS_PYAUTOGUI = False

try:
    import keyboard as kb
    HAS_KEYBOARD = True
except ImportError:
    HAS_KEYBOARD = False

# Real Win32 SendInput hardware scancode injection (KEYEVENTF_SCANCODE) — the
# canonical ctypes recipe for keystrokes DirectInput-reading games (legacy
# DirectX titles, PCSX2/RPCS3/DuckStation) accept but synthetic WM_KEYDOWN
# (what the "keyboard" library sends) does not. ScancodeTranslator.ts on the
# Node side already computes the exact scancode + dwFlags bitmask this needs;
# this just forwards them into a real SendInput call instead of silently
# collapsing every action into a high-level keyboard.press_and_release().
PUL = ctypes.POINTER(ctypes.c_ulong)


class _KeyBdInput(ctypes.Structure):
    _fields_ = [("wVk", ctypes.c_ushort), ("wScan", ctypes.c_ushort),
                ("dwFlags", ctypes.c_ulong), ("time", ctypes.c_ulong),
                ("dwExtraInfo", PUL)]


class _HardwareInput(ctypes.Structure):
    _fields_ = [("uMsg", ctypes.c_ulong), ("wParamL", ctypes.c_short), ("wParamH", ctypes.c_ushort)]


class _MouseInput(ctypes.Structure):
    _fields_ = [("dx", ctypes.c_long), ("dy", ctypes.c_long), ("mouseData", ctypes.c_ulong),
                ("dwFlags", ctypes.c_ulong), ("time", ctypes.c_ulong), ("dwExtraInfo", PUL)]


class _InputUnion(ctypes.Union):
    _fields_ = [("ki", _KeyBdInput), ("mi", _MouseInput), ("hi", _HardwareInput)]


class _Input(ctypes.Structure):
    _fields_ = [("type", ctypes.c_ulong), ("ii", _InputUnion)]


INPUT_KEYBOARD = 1


def send_scancode_input(scancode, dw_flags):
    extra = ctypes.c_ulong(0)
    ii_ = _InputUnion()
    ii_.ki = _KeyBdInput(0, scancode, dw_flags, 0, ctypes.pointer(extra))
    packet = _Input(INPUT_KEYBOARD, ii_)
    sent = ctypes.windll.user32.SendInput(1, ctypes.pointer(packet), ctypes.sizeof(packet))
    if sent != 1:
        raise OSError(f"SendInput reported {sent} events sent (expected 1) — GetLastError={ctypes.GetLastError()}")

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 9903
# Optional 2nd arg: the Windows virtual desktop this instance is dedicated to.
# Unset/0 means "whatever desktop is currently active" (the normal/real
# desktop_bridge surface). When set, every write action below best-effort
# switches to that desktop first, so this instance always acts on the AI's
# own virtual desktop instead of the one the user is looking at.
TARGET_DESKTOP = int(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[2] else 0
DWMWA_CLOAKED = 14


def is_window_cloaked(hwnd):
    """Reads DWMWA_CLOAKED via dwmapi — the same signal VirtualDesktopManager.ts
    checks on the Node side for the -32000,-32000 coordinate quirk."""
    try:
        val = ctypes.c_int(0)
        dwmapi = ctypes.windll.dwmapi
        dwmapi.DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, ctypes.byref(val), ctypes.sizeof(val))
        return val.value != 0
    except Exception:
        return False


def enum_windows():
    windows = []
    if not HAS_WIN32:
        return windows

    def callback(hwnd, _):
        try:
            if not win32gui.IsWindow(hwnd):
                return True
            title = win32gui.GetWindowText(hwnd)
            if not title:
                return True
            rect = win32gui.GetWindowRect(hwnd)
            _, pid = win32process.GetWindowThreadProcessId(hwnd)
            class_name = win32gui.GetClassName(hwnd)
            windows.append({
                "hwnd": hwnd,
                "title": title,
                "class_name": class_name,
                "pid": pid,
                "rect": {"left": rect[0], "top": rect[1], "right": rect[2], "bottom": rect[3]},
                "is_cloaked": is_window_cloaked(hwnd),
            })
        except Exception:
            pass
        return True

    win32gui.EnumWindows(callback, None)
    return windows


def take_screenshot_b64():
    if not HAS_MSS:
        return None, None, None
    with mss.mss() as sct:
        monitor = sct.monitors[1]
        shot = sct.grab(monitor)
        png_bytes = mss.tools.to_png(shot.rgb, shot.size)
        return base64.b64encode(png_bytes).decode("ascii"), shot.size[0], shot.size[1]


def switch_virtual_desktop(desktop_id, current_hint=None):
    """Best-effort: real IVirtualDesktopManager COM interop is fragile and
    changes shape across Windows builds. Ctrl+Win+Left/Right is the stable,
    version-agnostic way to move between desktops, so we simulate N presses
    in the needed direction. Caller (Node side) tracks/reports current
    desktop separately; this just moves relative to whatever iscurrent."""
    if not HAS_KEYBOARD:
        return False
    try:
        direction = "right" if (current_hint is None or desktop_id > current_hint) else "left"
        steps = abs(desktop_id - (current_hint or 1)) or 1
        for _ in range(steps):
            kb.press_and_release(f"ctrl+win+{direction}")
            time.sleep(0.15)
        return True
    except Exception:
        return False


def ensure_target_desktop():
    """Best-effort pre-action guard for the desktop_bridge_virtual instance.
    Relies on there being exactly 2 Windows virtual desktops (per this host's
    known setup): moving "right" once always lands on/stays on desktop 2,
    since Windows does not wrap past the last desktop by default. This is
    intentionally not a general N-desktop solution — see switch_virtual_desktop's
    own docstring for why real COM-based tracking was avoided."""
    if TARGET_DESKTOP:
        switch_virtual_desktop(TARGET_DESKTOP, current_hint=None)


class BridgeHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass  # keep stdout clean; this process has no stdio-purity requirement of its own but no need for noise

    def _send_json(self, payload, status=200):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "127.0.0.1")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self):
        length = int(self.headers.get("Content-Length", 0))
        if length == 0:
            return {}
        raw = self.rfile.read(length)
        try:
            return json.loads(raw)
        except Exception:
            return {}

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/status":
            mouse = None
            if HAS_PYAUTOGUI:
                try:
                    pos = pyautogui.position()
                    mouse = {"x": pos.x, "y": pos.y}
                except Exception:
                    pass

            resolution = None
            if HAS_MSS:
                try:
                    with mss.mss() as sct:
                        mon = sct.monitors[1]
                        resolution = {"width": mon["width"], "height": mon["height"]}
                except Exception:
                    pass

            dpi_scale = None
            try:
                # GetScaleFactorForDevice(0) == DEVICE_PRIMARY: returns the
                # real per-monitor DPI scale as a percentage (100/125/150/...).
                pct = ctypes.windll.shcore.GetScaleFactorForDevice(0)
                if pct and pct > 0:
                    dpi_scale = round(pct / 100.0, 2)
            except Exception:
                pass

            self._send_json({
                "status": "ok",
                "online": True,
                "capabilities": {
                    "win32": HAS_WIN32, "mss": HAS_MSS,
                    "pyautogui": HAS_PYAUTOGUI, "keyboard": HAS_KEYBOARD,
                },
                "targetDesktop": TARGET_DESKTOP or None,
                # totalDesktops is a known fixed constant of this host's setup
                # (CLAUDE.md Rule 5: "User has 2 virtual desktops"), not a live
                # probe — which virtual desktop is currently ACTIVE genuinely
                # can't be determined reliably without fragile COM interop
                # (see switch_virtual_desktop's docstring), so desktopId is
                # deliberately omitted rather than faked; the Node-side
                # VirtualDesktopManager already defaults gracefully when absent.
                "totalDesktops": 2,
                "mouse": mouse,
                "resolution": resolution,
                "dpiScale": dpi_scale,
                "version": "v1.0.0-real",
            })
        elif path == "/windows":
            self._send_json({"windows": enum_windows()})
        elif path == "/screenshot":
            img, width, height = take_screenshot_b64()
            if img is None:
                self._send_json({"error": "mss not available"}, 500)
            else:
                self._send_json({"image": img, "width": width, "height": height})
        elif path == "/uia_tree":
            # Honestly unimplemented: a real UIAutomation COM tree walker
            # (comtypes/UIAutomationCore) was never built here — this used to
            # be a bare 404, indistinguishable from "endpoint doesn't exist"
            # vs "this capability was never finished". 501 lets callers on
            # the Node side (UiaTreeEngine.captureHierarchy) eventually tell
            # the two apart instead of silently treating both as "found
            # nothing".
            self._send_json({"error": "not_implemented", "message": "UIAutomation tree capture is not implemented in this bridge."}, 501)

        elif path == "/clipboard":
            if not HAS_WIN32:
                self._send_json({"content": ""})
                return
            try:
                win32clipboard.OpenClipboard()
                try:
                    data = win32clipboard.GetClipboardData(win32con.CF_UNICODETEXT)
                except Exception:
                    data = ""
                win32clipboard.CloseClipboard()
                self._send_json({"content": data or ""})
            except Exception as e:
                self._send_json({"content": "", "error": str(e)})

        elif path == "/mouse_pos":
            # Another endpoint documented in DesktopBridgeClient's "12 REST
            # Endpoints" but never routed here — always 404'd, silently
            # falling back to the PyAutoGuiEngine subprocess worker.
            if not HAS_PYAUTOGUI:
                self._send_json({"error": "pyautogui not available"}, 500)
                return
            try:
                pos = pyautogui.position()
                self._send_json({"x": pos.x, "y": pos.y})
            except Exception as e:
                self._send_json({"error": str(e)}, 500)

        elif path == "/pixel":
            qs = parse_qs(self.path.split("?", 1)[1]) if "?" in self.path else {}
            x = int(qs.get("x", [0])[0])
            y = int(qs.get("y", [0])[0])
            if not HAS_PYAUTOGUI:
                self._send_json({"error": "pyautogui not available"}, 500)
                return
            try:
                r, g, b = pyautogui.pixel(x, y)
                self._send_json({"r": r, "g": g, "b": b, "hex": f"#{r:02x}{g:02x}{b:02x}"})
            except Exception as e:
                # Same honesty fix as pyautogui_worker.py's pixel_color: a
                # failed GDI read is a real error, not a legitimate black pixel.
                self._send_json({"error": str(e)}, 500)

        else:
            self._send_json({"error": "Not Found", "path": path}, 404)

    def do_POST(self):
        path = self.path.split("?")[0]
        payload = self._read_json_body()

        if path == "/launch":
            cmd = payload.get("cmd")
            args = payload.get("args", [])
            if not cmd:
                self._send_json({"error": "cmd required"}, 400)
                return
            try:
                ensure_target_desktop()
                proc = subprocess.Popen([cmd] + list(args), shell=False)
                self._send_json({"success": True, "pid": proc.pid})
            except Exception as e:
                self._send_json({"success": False, "error": str(e)}, 500)

        elif path == "/press":
            scancode = payload.get("scancode")
            flags = payload.get("flags")
            action = payload.get("action", "press")
            duration_ms = payload.get("durationMs", 50)
            raw_key = payload.get("rawKey") or payload.get("key")

            if scancode is not None and flags is not None:
                # Real hardware SendInput path (matches the client's own
                # DirectInput/SendInput documentation).
                try:
                    ensure_target_desktop()
                    KEYEVENTF_KEYUP = 0x0002
                    if action == "press":
                        send_scancode_input(int(scancode), int(flags))
                        time.sleep(max(duration_ms, 0) / 1000.0)
                        send_scancode_input(int(scancode), int(flags) | KEYEVENTF_KEYUP)
                    else:
                        # 'down' and 'up' already carry the correct KEYUP bit
                        # (or lack thereof) precomputed by ScancodeTranslator.
                        send_scancode_input(int(scancode), int(flags))
                    self._send_json({"success": True, "method": "sendinput_scancode"})
                except Exception as e:
                    self._send_json({"success": False, "error": str(e)}, 500)
                return

            # Fallback: no scancode/flags supplied — best-effort high-level
            # keyboard-library press (NOT hardware SendInput; some DirectInput
            # titles will not see this).
            if not raw_key or not HAS_KEYBOARD:
                self._send_json({"success": False}, 400)
                return
            try:
                ensure_target_desktop()
                if action == "down":
                    kb.press(raw_key)
                elif action == "up":
                    kb.release(raw_key)
                else:
                    kb.press_and_release(raw_key)
                self._send_json({"success": True, "method": "keyboard_library"})
            except Exception as e:
                self._send_json({"success": False, "error": str(e)}, 500)

        elif path == "/click":
            x, y = payload.get("x"), payload.get("y")
            button = payload.get("button", "left")
            clicks = int(payload.get("clicks", 1) or 1)
            normalized = bool(payload.get("normalized", False))
            if x is None or y is None or not HAS_PYAUTOGUI:
                self._send_json({"success": False}, 400)
                return
            try:
                ensure_target_desktop()
                if normalized and HAS_MSS:
                    # x/y arrive as 0..1 fractions of the primary monitor —
                    # previously passed straight into pyautogui as raw pixel
                    # coordinates, so a normalized click always landed near
                    # the top-left corner instead of the intended spot.
                    with mss.mss() as sct:
                        mon = sct.monitors[1]
                        x = mon["left"] + float(x) * mon["width"]
                        y = mon["top"] + float(y) * mon["height"]
                pyautogui.click(x=x, y=y, button=button, clicks=clicks)
                self._send_json({"success": True})
            except Exception as e:
                self._send_json({"success": False, "error": str(e)}, 500)

        elif path == "/kill":
            pid = payload.get("pid")
            hwnd = payload.get("hwnd")
            force = bool(payload.get("force", False))
            try:
                target_pid = pid
                if target_pid is None and hwnd and HAS_WIN32:
                    _, target_pid = win32process.GetWindowThreadProcessId(hwnd)
                if target_pid is None and hwnd is None:
                    self._send_json({"success": False, "error": "pid or hwnd required"}, 400)
                    return

                # Graceful path: post WM_CLOSE and give the app a chance to
                # exit cleanly (save dialogs, etc.) before ever force-killing
                # — the client's `force` flag was previously read nowhere,
                # so every close request was a hard taskkill /F regardless.
                if not force and hwnd and HAS_WIN32:
                    win32gui.PostMessage(hwnd, win32con.WM_CLOSE, 0, 0)
                    closed_gracefully = False
                    for _ in range(20):  # ~4s at 200ms polling
                        time.sleep(0.2)
                        if not win32gui.IsWindow(hwnd):
                            closed_gracefully = True
                            break
                    if closed_gracefully:
                        self._send_json({"success": True, "pid": target_pid, "method": "wm_close"})
                        return
                    # Fall through to forced kill below.

                subprocess.run(["taskkill", "/PID", str(target_pid), "/F"], capture_output=True)
                self._send_json({"success": True, "pid": target_pid, "method": "taskkill_force"})
            except Exception as e:
                self._send_json({"success": False, "error": str(e)}, 500)

        elif path == "/focus":
            hwnd = payload.get("hwnd")
            title = payload.get("title")
            if not HAS_WIN32:
                self._send_json({"success": False}, 400)
                return
            if not hwnd and title:
                # Title-based lookup was completely unimplemented server-side
                # (only 'hwnd' was ever read) — every by-title focus request
                # 400'd here and always fell back to the slower Node-side
                # win32Superpowers.listWindows() path. Real substring match now.
                for w in enum_windows():
                    if title.lower() in (w.get("title") or "").lower():
                        hwnd = w["hwnd"]
                        break
            if not hwnd:
                self._send_json({"success": False, "error": "no matching window for hwnd/title"}, 400)
                return
            try:
                ensure_target_desktop()
                if win32gui.IsIconic(hwnd):
                    win32gui.ShowWindow(hwnd, win32con.SW_RESTORE)
                win32gui.SetForegroundWindow(hwnd)
                self._send_json({"success": True, "hwnd": hwnd})
            except Exception as e:
                self._send_json({"success": False, "error": str(e)}, 500)

        elif path == "/switch_desktop":
            desktop_id = payload.get("desktop") or payload.get("desktopId")
            current_hint = payload.get("currentDesktopId")
            if desktop_id is None:
                self._send_json({"success": False, "error": "desktop id required"}, 400)
                return
            ok = switch_virtual_desktop(int(desktop_id), current_hint)
            self._send_json({"success": ok})

        elif path == "/clipboard":
            text = payload.get("text", "")
            if not HAS_WIN32:
                self._send_json({"success": False}, 500)
                return
            try:
                win32clipboard.OpenClipboard()
                win32clipboard.EmptyClipboard()
                win32clipboard.SetClipboardData(win32con.CF_UNICODETEXT, text)
                win32clipboard.CloseClipboard()
                self._send_json({"success": True})
            except Exception as e:
                self._send_json({"success": False, "error": str(e)}, 500)

        elif path == "/ocr":
            # OCR stays on the Node/OpenCV side (DesktopVisionEngine) — this
            # endpoint exists for contract completeness but delegates nothing
            # heavy into the Python process to avoid duplicating that engine.
            self._send_json({"results": []})

        elif path == "/send_keys":
            # DesktopBridgeClient.sendKeys()/typeText() documented this as
            # one of the "12 REST Endpoints" but no route ever existed here —
            # every call 404'd and silently fell back to the separate
            # PyAutoGuiEngine subprocess worker (text still got typed, just
            # never through this fast bridge path).
            text = payload.get("text", "")
            interval = float(payload.get("interval", 0.02) or 0.02)
            if not text or not HAS_PYAUTOGUI:
                self._send_json({"success": False}, 400)
                return
            try:
                ensure_target_desktop()
                pyautogui.write(text, interval=interval)
                self._send_json({"success": True})
            except Exception as e:
                self._send_json({"success": False, "error": str(e)}, 500)

        elif path == "/move":
            x, y = payload.get("x"), payload.get("y")
            duration = float(payload.get("duration", 0.2) or 0.2)
            if x is None or y is None or not HAS_PYAUTOGUI:
                self._send_json({"success": False}, 400)
                return
            try:
                ensure_target_desktop()
                pyautogui.moveTo(x, y, duration=duration)
                self._send_json({"success": True})
            except Exception as e:
                self._send_json({"success": False, "error": str(e)}, 500)

        elif path == "/drag":
            from_x, from_y = payload.get("fromX"), payload.get("fromY")
            to_x, to_y = payload.get("toX"), payload.get("toY")
            duration = float(payload.get("duration", 0.4) or 0.4)
            if None in (from_x, from_y, to_x, to_y) or not HAS_PYAUTOGUI:
                self._send_json({"success": False}, 400)
                return
            try:
                ensure_target_desktop()
                pyautogui.moveTo(from_x, from_y)
                pyautogui.dragTo(to_x, to_y, duration=duration)
                self._send_json({"success": True})
            except Exception as e:
                self._send_json({"success": False, "error": str(e)}, 500)

        else:
            self._send_json({"error": "Not Found", "path": path}, 404)


def main():
    server = ThreadingHTTPServer(("127.0.0.1", PORT), BridgeHandler)
    desktop_note = f" (dedicated to virtual desktop {TARGET_DESKTOP})" if TARGET_DESKTOP else ""
    print(f"Desktop Bridge Server listening on 127.0.0.1:{PORT}{desktop_note}", file=sys.stderr)
    server.serve_forever()


if __name__ == "__main__":
    main()
