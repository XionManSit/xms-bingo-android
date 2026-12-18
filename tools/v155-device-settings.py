"""Verify a real, non-default WebView preference on a fresh offline Android AVD."""
import re
import subprocess
import sys
import time
from pathlib import Path
from xml.etree import ElementTree

PACKAGE = 'io.github.xionmansit.twa'
DUMP = '/sdcard/xms-settings.xml'


def adb(*args):
    return subprocess.check_output(['adb', *args], timeout=25)


def offline():
    mode = adb('shell', 'settings', 'get', 'global', 'airplane_mode_on').strip()
    wifi = adb('shell', 'cmd', 'wifi', 'status')
    network = adb('shell', 'dumpsys', 'connectivity')
    states = re.findall(rb'^\s*Active default network:\s*([^\r\n]+)', network, re.M)
    wifi_off = re.search(rb'^Wifi is disabled\s*$', wifi, re.M | re.I) is not None
    no_network = len(states) == 1 and states[0].strip() in (b'none', b'null')
    if not (mode == b'1' and wifi_off and no_network):
        raise RuntimeError(f'Isolation failed: airplane={mode == b"1"} wifiOff={wifi_off} noNetwork={no_network}')


def isolate():
    # Only for a disposable AVD before the baseline app is installed.
    if not any(adb('shell', 'getprop', prop).strip() == b'1' for prop in ('ro.boot.qemu', 'ro.kernel.qemu')):
        raise RuntimeError('Expected an Android emulator')
    for attempt in range(1, 31):
        try:
            for service in ('phone', 'connectivity', 'wifi'):
                if adb('shell', 'service', 'check', service).strip() != f'Service {service}: found'.encode():
                    raise RuntimeError('Not ready: ' + service)
            adb('shell', 'cmd', 'connectivity', 'airplane-mode', 'enable')
            adb('shell', 'svc', 'wifi', 'disable')
            adb('shell', 'svc', 'data', 'disable')
            time.sleep(2)
            offline()
            time.sleep(1)
            offline()
            print('PASS two consecutive emulator isolation checks before installation', flush=True)
            return
        except (RuntimeError, subprocess.SubprocessError) as exc:
            print('Waiting for isolated AVD', attempt, str(exc)[:140], flush=True)
            time.sleep(2)
    raise RuntimeError('No stable offline state before installation')


def locate(tree, label):
    for node in tree.iter('node'):
        if node.get('package') != PACKAGE:
            continue
        labels = [node.get(attr, '').strip() for attr in ('text', 'content-desc')]
        if not any(re.fullmatch(label, s, re.I) for s in labels):
            continue
        bounds = re.fullmatch(r'\[(\d+),(\d+)\]\[(\d+),(\d+)\]', node.get('bounds', ''))
        if bounds:
            x, y, right, bottom = map(int, bounds.groups())
            if right > x and bottom > y:
                return (x+right)//2, (y+bottom)//2
    return None


def control(label, tap=False):
    deadline = time.monotonic() + 55
    while time.monotonic() < deadline:
        try:
            # Read the dump only if this invocation reports success.
            status = adb('shell', 'uiautomator', 'dump', DUMP)
            if b'dumped to' in status.lower():
                tree = ElementTree.fromstring(adb('exec-out', 'cat', DUMP))
                point = locate(tree, label)
                if point:
                    print('Found control:', label, flush=True)
                    if tap:
                        adb('shell', 'input', 'tap', *map(str, point))
                        time.sleep(0.7)
                    return
        except (ElementTree.ParseError, subprocess.SubprocessError):
            pass
        time.sleep(1)
    raise RuntimeError('Expected foreground control not found: '+label)


def main(stage):
    offline()
    adb('shell', 'am', 'start', '-W', '-n', PACKAGE+'/.MainActivity')
    time.sleep(4)
    if stage == 'before':
        control(r'[^\w]*Menu', tap=True)
        control(r'Tampilan\s*&\s*pengaturan', tap=True)
        control(r'[^\w]*Suara:\s*ON', tap=True)
        control(r'[^\w]*Suara:\s*OFF')
    else:
        # The candidate guest has no settings menu. The non-interactive muted hint
        # reads the same V154 preference on a cold start.
        control(r'Masuk')
        control(r'Daftar')
        control(r'Suara dinonaktifkan')
    offline()
    Path('evidence/settings-'+stage+'.png').write_bytes(adb('exec-out', 'screencap', '-p'))
    print('PASS offline Android sound '+('changed ON to OFF in V154' if stage=='before'
          else 'remained OFF after signed upgrade'))
    adb('shell', 'am', 'force-stop', PACKAGE)


if __name__ == '__main__':
    if sys.argv[1:] == ['isolate']:
        isolate()
    elif sys.argv[1:] in (['before'], ['after']):
        main(sys.argv[1])
    else:
        raise SystemExit('Expected isolate, before or after')
