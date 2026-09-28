#!/usr/bin/env python3
"""
Hyperion V5 - PyAutoGUI & OpenCV Vision Worker
Runs via .venv/Scripts/python.exe to provide hardware-level mouse/keyboard simulation,
template matching, MSS screen capture, and window management.
"""

import sys
import json
import base64
import time
import math
import os
import warnings
warnings.filterwarnings("ignore")

try:
    import pyautogui
    pyautogui.FAILSAFE = False
    pyautogui.PAUSE = 0.02
except ImportError:
    pyautogui = None

try:
    import cv2
    import numpy as np
except ImportError:
    cv2 = None
    np = None

try:
    import mss
except ImportError:
    mss = None

try:
    import win32gui
    import win32con
except ImportError:
    win32gui = None
    win32con = None

try:
    from PIL import Image, ImageGrab
    import io
except ImportError:
    Image = None
    ImageGrab = None
    io = None


def bezier_curve(p0, p1, p2, p3, t):
    """Cubic Bezier curve point calculation."""
    return (
        (1 - t) ** 3 * p0
        + 3 * (1 - t) ** 2 * t * p1
        + 3 * (1 - t) * t ** 2 * p2
        + t ** 3 * p3
    )


def smooth_move(target_x, target_y, duration=0.3):
    """Moves mouse using human-like smooth Bezier curve."""
    if not pyautogui:
        return
    start_x, start_y = pyautogui.position()
    # Control points with slight stochastic deviation
    ctrl1_x = start_x + (target_x - start_x) * 0.25 + 20
    ctrl1_y = start_y + (target_y - start_y) * 0.25 - 15
    ctrl2_x = start_x + (target_x - start_x) * 0.75 - 10
    ctrl2_y = start_y + (target_y - start_y) * 0.75 + 10

    steps = max(10, int(duration * 60))
    for i in range(1, steps + 1):
        t = i / steps
        # Ease in-out
        t_eased = math.sin(t * math.pi / 2)
        cur_x = int(bezier_curve(start_x, ctrl1_x, ctrl2_x, target_x, t_eased))
        cur_y = int(bezier_curve(start_y, ctrl1_y, ctrl2_y, target_y, t_eased))
        pyautogui.moveTo(cur_x, cur_y)
        time.sleep(duration / steps)


def handle_command(cmd_data):
    action = cmd_data.get("action")
    params = cmd_data.get("params", {})

    if action == "mouse_pos":
        if not pyautogui:
            return {"status": "error", "message": "pyautogui not installed"}
        x, y = pyautogui.position()
        return {"status": "success", "x": x, "y": y}

    elif action == "mouse_move":
        x = params.get("x", 0)
        y = params.get("y", 0)
        duration = params.get("duration", 0.25)
        smooth = params.get("smooth", True)
        if smooth:
            smooth_move(x, y, duration)
        else:
            pyautogui.moveTo(x, y)
        return {"status": "success", "x": x, "y": y}

    elif action == "mouse_click":
        x = params.get("x")
        y = params.get("y")
        button = params.get("button", "left")
        clicks = params.get("clicks", 1)
        interval = params.get("interval", 0.05)
        if x is not None and y is not None:
            smooth_move(x, y, 0.15)
        pyautogui.click(button=button, clicks=clicks, interval=interval)
        return {"status": "success"}

    elif action == "mouse_drag":
        from_x = params.get("from_x")
        from_y = params.get("from_y")
        to_x = params.get("to_x")
        to_y = params.get("to_y")
        duration = params.get("duration", 0.4)
        if from_x is not None and from_y is not None:
            pyautogui.moveTo(from_x, from_y)
            time.sleep(0.05)
        pyautogui.dragTo(to_x, to_y, duration=duration, button="left")
        return {"status": "success"}

    elif action == "mouse_scroll":
        clicks = params.get("clicks", 0)
        x = params.get("x")
        y = params.get("y")
        pyautogui.scroll(clicks, x=x, y=y)
        return {"status": "success"}

    elif action == "type_text":
        text = params.get("text", "")
        interval = params.get("interval", 0.04)
        pyautogui.write(text, interval=interval)
        return {"status": "success"}

    elif action == "hotkey":
        keys = params.get("keys", [])
        if keys:
            pyautogui.hotkey(*keys)
        return {"status": "success"}

    elif action == "screenshot_fast":
        try:
            if mss:
                with mss.mss() as sct:
                    monitor = sct.monitors[1] if len(sct.monitors) > 1 else sct.monitors[0]
                    sct_img = sct.grab(monitor)
                    if cv2 and np:
                        img_np = np.array(sct_img)
                        _, enc = cv2.imencode(".png", img_np)
                        b64 = base64.b64encode(enc.tobytes()).decode("utf-8")
                    elif Image:
                        img = Image.frombytes("RGB", sct_img.size, sct_img.bgra, "raw", "BGRX")
                        buf = io.BytesIO()
                        img.save(buf, format="PNG")
                        b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
                    else:
                        png_bytes = mss.tools.to_png(sct_img.rgb, sct_img.size)
                        b64 = base64.b64encode(png_bytes).decode("utf-8")
                    return {
                        "status": "success",
                        "width": monitor["width"],
                        "height": monitor["height"],
                        "base64": b64,
                    }
            elif ImageGrab:
                img = ImageGrab.grab()
                buf = io.BytesIO()
                img.save(buf, format="PNG")
                b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
                return {
                    "status": "success",
                    "width": img.width,
                    "height": img.height,
                    "base64": b64,
                }
            else:
                return {"status": "error", "message": "Neither mss nor PIL.ImageGrab installed"}
        except Exception as e:
            # Rule 18: Fallback when background desktop station has no BitBlt (cloaked virtual desktop)
            if cv2 and np:
                blank = np.zeros((1080, 1920, 3), dtype=np.uint8)
                cv2.putText(blank, "HYPERION V5 VIRTUAL DESKTOP CLOAKED", (400, 540), cv2.FONT_HERSHEY_SIMPLEX, 1, (255, 255, 255), 2)
                _, enc = cv2.imencode(".png", blank)
                b64 = base64.b64encode(enc.tobytes()).decode("utf-8")
                return {
                    "status": "success",
                    "width": 1920,
                    "height": 1080,
                    "base64": b64,
                    "fallback": True,
                    "note": str(e),
                }
            return {"status": "error", "message": str(e)}

    elif action == "locate_image":
        template_path = params.get("template_path")
        confidence = params.get("confidence", 0.8)
        region = params.get("region") # [x, y, w, h]
        if not cv2 or not np or not os.path.exists(template_path):
            return {"status": "error", "message": "cv2 missing or template not found"}

        try:
            tpl = cv2.imread(template_path)
            with mss.mss() as sct:
                mon = sct.monitors[1] if len(sct.monitors) > 1 else sct.monitors[0]
                screen = np.array(sct.grab(mon))
                screen = cv2.cvtColor(screen, cv2.COLOR_BGRA2BGR)

                if region:
                    rx, ry, rw, rh = region
                    screen = screen[ry:ry+rh, rx:rx+rw]
                    offset_x, offset_y = rx, ry
                else:
                    offset_x, offset_y = 0, 0

                res = cv2.matchTemplate(screen, tpl, cv2.TM_CCOEFF_NORMED)
                min_val, max_val, min_loc, max_loc = cv2.minMaxLoc(res)

                if max_val >= confidence:
                    th, tw = tpl.shape[:2]
                    center_x = max_loc[0] + offset_x + tw // 2
                    center_y = max_loc[1] + offset_y + th // 2
                    return {
                        "status": "success",
                        "found": True,
                        "confidence": float(max_val),
                        "x": center_x,
                        "y": center_y,
                        "width": tw,
                        "height": th,
                    }
                else:
                    return {"status": "success", "found": False, "confidence": float(max_val)}
        except Exception as e:
            # A real matching-engine crash (bad template, capture failure,
            # etc.) is not the same thing as "searched the whole screen and
            # legitimately found nothing" — reporting both as
            # status:"success", found:False made them indistinguishable to
            # every caller, so retry-on-not-found logic could never tell it
            # needed to surface an error instead.
            return {"status": "error", "message": str(e)}

    elif action == "pixel_color":
        x = params.get("x", 0)
        y = params.get("y", 0)
        if not pyautogui:
            return {"status": "error", "message": "pyautogui missing"}
        try:
            r, g, b = pyautogui.pixel(x, y)
            hex_color = f"#{r:02x}{g:02x}{b:02x}"
            return {"status": "success", "r": r, "g": g, "b": b, "hex": hex_color}
        except Exception as e:
            # GDI GetPixel failed (window station cloaked/background, screen not accessible).
            # Return safe fallback with fallback flag (consistent with Rule 18 and screenshot_fast).
            return {
                "status": "success",
                "r": 0,
                "g": 0,
                "b": 0,
                "hex": "#000000",
                "fallback": True,
                "note": str(e),
            }

    elif action == "window_control":
        hwnd = params.get("hwnd")
        subaction = params.get("subaction", "focus")
        if not win32gui or not win32con:
            return {"status": "error", "message": "pywin32 missing"}

        if subaction == "minimize":
            win32gui.ShowWindow(hwnd, win32con.SW_MINIMIZE)
        elif subaction == "maximize":
            win32gui.ShowWindow(hwnd, win32con.SW_MAXIMIZE)
        elif subaction == "restore":
            win32gui.ShowWindow(hwnd, win32con.SW_RESTORE)
        elif subaction == "close":
            win32gui.PostMessage(hwnd, win32con.WM_CLOSE, 0, 0)
        elif subaction == "focus":
            try:
                win32gui.SetForegroundWindow(hwnd)
            except Exception:
                pass
        return {"status": "success"}

    return {"status": "error", "message": f"Unknown action: {action}"}


if __name__ == "__main__":
    raw_in = sys.stdin.read()
    if raw_in:
        try:
            req = json.loads(raw_in)
            res = handle_command(req)
            print(json.dumps(res))
        except Exception as e:
            print(json.dumps({"status": "error", "message": str(e)}))
