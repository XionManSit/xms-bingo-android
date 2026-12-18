"""Test the native upgrade preflight without installing any software."""
import runpy
from pathlib import Path
from unittest.mock import patch

module = runpy.run_path(str(Path(__file__).with_name('v155-device-settings.py')))
isolate, offline = module['isolate'], module['offline']
state = {}
def device(*args):
    if args[1] == 'getprop':
        return state.get('emulator', b'1')
    if args[1] == 'service':
        return f'Service {args[-1]}: found\n'.encode()
    if args[1] == 'settings':
        return state.get('mode', b'1')
    if args[-1] == 'status':
        return state.get('wifi', b'Wifi is disabled\n')
    if args[1] == 'dumpsys':
        return b'Active default network: '+state['network'].pop(0)+b'\r\n'
    return b''

offline.__globals__['adb'] = device
for checks in [dict(network=[b'104']),dict(mode=b'0'),dict(wifi=b'Wifi is enabled'),
               dict(network=[b'none\nActive default network: 100']),dict(emulator=b'0')]:
    state = dict({'network':[b'none']}, **checks)
    try:
        (isolate if 'emulator' in checks else offline)()
    except RuntimeError:
        pass
    else:
        raise AssertionError('Incorrect isolation accepted')
with patch('time.sleep'):
    state = {'network':[b'102',b'none',b'101',b'none',b'null']}
    isolate()
    assert not state['network']
print('PASS preflight unit test, 5 denials and 2 transient network retries')
