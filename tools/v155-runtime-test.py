import runpy
from pathlib import Path
module = runpy.run_path(str(Path(__file__).with_name('v155-runtime-gate.py')))
inspect, package = module['inspect'], module['PACKAGE']
log = package + '\nreason=10 (USER REQUESTED)\n'
inspect('', log)
for runtime, exits in [
    ('FATAL EXCEPTION: main\nProcess: '+package+', PID: 1',log),
    ('FATAL EXCEPTION: unclassified',log),
    ('FATAL EXCEPTION: worker\nProcess: system.test, PID: 1',log),
    ('',package+' reason=4 (CRASH)'),
    ('',package+' reason=5 (CRASH NATIVE)'),
    ('',package+' reason=6 (ANR)'),
    ('','No data')
]:
    try:
        inspect(runtime,exits)
    except RuntimeError:
        pass
    else:
        raise AssertionError('Missing rejection')
print('PASS offline gate unit tests including 7 rejections')
