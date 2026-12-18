#!/usr/bin/env bash
# Two independent processes, disposable private synthetic data and checksums.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
start=$SECONDS
emulate=(firebase emulators:exec --project demo-xms-v155 --only auth,firestore,database)
sha256sum firebase.json database.rules.json firestore.rules functions/{integrity,slots,ranked,board-core155,index,xms-spin155}.js > "$scratch/files"
"${emulate[@]}" --export-on-exit="$scratch/export" 'node tools/v155-restore.cjs seed'
echo "Seed and export $((SECONDS-start)) s"
(cd "$scratch" && find export -type f -print0 | sort -z | xargs -0 sha256sum > checks && sha256sum -c checks --quiet)
sha256sum -c "$scratch/files" --quiet
start=$SECONDS
"${emulate[@]}" --import="$scratch/export" 'node tools/v155-restore.cjs verify'
echo "Import, verification and shutdown $((SECONDS-start)) s"
