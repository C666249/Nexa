"""Only for a disposable, clean GitHub Actions emulator. Exercise the published APKs."""
import os
import re
import subprocess
import time
import xml.etree.ElementTree as ET

pkg = "com.nexa.app"
marker = "NexaCheck155"
assert os.environ.get("GITHUB_ACTIONS") == "true"


def adb(*args):
    return subprocess.check_output(["adb", "-s", "emulator-5554", *args], text=True, timeout=100)


def shell(*args):
    return adb("shell", *args)


def screen():
    shell("uiautomator", "dump", "/sdcard/nexa155.xml")
    root = ET.fromstring(shell("cat", "/sdcard/nexa155.xml"))
    return list(root.iter("node"))


def labels(nodes):
    return [(n.get("text") or n.get("content-desc")) for n in nodes]


def tap(node):
    x, y, r, b = map(int, re.findall(r"\d+", node.get("bounds")))
    shell("input", "tap", str((x + r) // 2), str((y + b) // 2))
    time.sleep(1)


def find(label):
    for _ in range(3):
        nodes = screen()
        for n in nodes:
            if label in (n.get("text"), n.get("content-desc")):
                return n
    raise AssertionError((label, labels(nodes)))


assert "Nexa155CI" in adb("emu", "avd", "name")
assert pkg not in shell("pm", "list", "packages", pkg)
first = None
for apk, name in [("153", "1.0.153"), ("154", "1.0.154"), ("155", "1.0.155-rc.1"),
                  ("restore", "1.0.153-restore155"), ("155", "1.0.155-rc.1")]:
    print("Installing", name, flush=True)
    assert "Success" in adb("install", "-g", "-r", apk + ".apk")
    summary = shell("dumpsys", "package", pkg)
    assert "versionName=" + name + "\n" in summary
    stamp = re.search(r"firstInstallTime=(.+)", summary)[1]
    if not first:
        first = stamp
    assert stamp == first
    assert "Status: ok" in shell("am", "start", "-W", "-n", pkg + "/.MainActivity")
    time.sleep(4)
    nodes = screen()
    assert any(n.get("class") == "android.webkit.WebView" for n in nodes), labels(nodes)
    if apk == "153":
        for n in nodes:
            if "跳过" in (n.get("text") or n.get("content-desc") or ""):
                tap(n)
                break
    tap(find("Todo"))
    if apk == "153":
        tap(find("添加待办"))
        shell("input", "text", marker)
        shell("input", "keyevent", "KEYCODE_ENTER")
        time.sleep(2)
    find(marker)
    assert shell("pidof", pkg).strip()
    print("OK WebView and persisted todo", name, "original install", stamp, flush=True)
