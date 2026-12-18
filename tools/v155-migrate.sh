#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
test "$(git rev-parse 'v15401^{}')" = 86bcf9b13c2b548025a0868a98b3cc2f65aca43d
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
git archive v15401 | tar -xf - -C "$scratch"
ln -s "$PWD/node_modules" "$scratch/node_modules"
node "$scratch/prepare-android.cjs"
npm run prepare:embedded
XMS_V154_WWW="$scratch/www" firebase emulators:exec --project demo-xms-v155 --only auth,firestore,database 'node tools/v155-auth-ui.cjs'
