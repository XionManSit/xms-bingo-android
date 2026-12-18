"""Fail closed on Android runtime errors during the upgrade. Do not publish logs."""
from pathlib import Path
import re
import sys

PACKAGE = 'io.github.xionmansit.twa'

def inspect(runtime, exits):
    failures = re.split(r'FATAL EXCEPTION', runtime)[1:]
    for event in failures:
        name = re.search(r'Process:\s*([\w.:_-]+),\s*PID:', event[:1200])
        # Emit only process names, never stack traces, tokens or account data.
        print('Fatal runtime exception in', name[1] if name else 'unknown process')
    bad = re.findall(r'\breason=(\d+)\s+\(([^)]+)\)', exits)
    critical = [code for code,label in bad if code in ('4','5','6') or 'CRASH' in label or 'ANR' in label]
    if PACKAGE not in exits:
        raise RuntimeError('No app-specific exit history available')
    print('Android runtime exceptions',len(failures),'app crash or ANR records',len(critical))
    if failures or critical:
        raise RuntimeError('Review required before sealing the build')
    print('PASS runtime and app exit history during offline upgrade')

if __name__=='__main__':
    inspect(*(Path(arg).read_text(errors='replace') for arg in sys.argv[1:]))
