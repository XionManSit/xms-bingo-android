# V153 hybrid release verification
- Routine commits: browser/engine/Firebase Rules QA, isolated APK build; signed static build on signing workflow changes. No Android virtual device.
- Final only: `v153-final-native-gate.yml` and `v153-final-signed-upgrade-gate.yml` are triggered by a separate commit changing only `tools/v153-final-gate.json`, on the candidate branch. The marker must contain {"nativeQA":true,"targetCostRp":0,"sourceCommit":"<40-character SHA of tested source parent>"}.
- Before creating that marker, verify routine QA on the exact source parent, check remaining free GitHub Actions allowance and confirm no paid capacity. If quota cannot be confirmed, report the blocker rather than trigger a paid run.
- Final native gate: full offline APK runtime, 60 sprite decodes, 21 game screenshots, native match lifecycle. Signed upgrade gate: real published APK identity, certificate, package and in-place install; does not prove web storage migration.
- Do not publish APK/AAB or deploy production Firebase without owner approval. Do not claim Gold Master until all agreed gates pass and remaining security/privacy/data migration blockers are resolved or explicitly accepted.
- If native CI fails, distinguish emulator infrastructure failure from app failure, preserve logs, and retry only failed jobs within the free quota. Do not mark skipped runtime tests as passing.
