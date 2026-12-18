#!/usr/bin/env python3
"""Verify APK identity and signatures before installing an upgrade in QA."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

PACKAGE = 'io.github.xionmansit.twa'
SIGNER = '2d5838f43914a65b983e7938fd5ac67f023ef6339289d9fe9e151cae1d087c87'
BASELINES = {
    15401: ('1.54.0', 'f9725d152af8f4cdc8b5f237e5232313114e692f912b45f815daa80623086719'),
    15501: ('1.55.0', 'f41540a7c4afe372ae55392ea172974bfbe4632045c29d064a3089ecc5c07959'),
}
METADATA = Path(__file__).resolve().parents[1] / '.xms-release.json'


def run(tool, arguments):
    return subprocess.run([str(tool), *map(str, arguments)], check=True,
                          capture_output=True, text=True).stdout


def read_identity(apk, tools):
    package = run(tools / 'aapt', ['dump', 'badging', apk])
    match = re.search(r"^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", package, re.M)
    if match is None:
        raise ValueError('APK package identity is missing')
    signed = run(tools / 'apksigner', ['verify', '--verbose', '--print-certs', apk])
    signers = re.findall(r'^Signer #\d+ certificate SHA-256 digest: ([a-fA-F0-9]{64})$', signed, re.M)
    if len(signers) != 1:
        raise ValueError('Expected exactly one verified APK signer')
    if match[1] != PACKAGE or re.search(r'^application-debuggable$', package, re.M):
        raise ValueError('Upgrade requires the original non-debug package')
    if signers[0].lower() != SIGNER:
        raise ValueError('APK signer does not match the original certificate')
    with apk.open('rb') as artifact:
        digest = hashlib.file_digest(artifact, 'sha256').hexdigest()
    return int(match[2]), match[3], digest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--build-tools', type=Path, required=True)
    parser.add_argument('baseline', type=Path)
    parser.add_argument('candidate', type=Path, nargs='?')
    args = parser.parse_args()
    try:
        baseline_code, baseline_name, baseline_hash = read_identity(args.baseline, args.build_tools)
        if BASELINES.get(baseline_code) != (baseline_name, baseline_hash):
            raise ValueError('Baseline version and SHA-256 do not match a pinned release artifact')
        print(f'PASS pinned baseline {baseline_name} ({baseline_code}), original package and signer, SHA-256 {baseline_hash}')
        if args.candidate is None:
            return
        candidate_code, candidate_name, candidate_hash = read_identity(args.candidate, args.build_tools)
        version = json.loads(METADATA.read_text())
        if candidate_name != version['versionName'] or candidate_code != version['versionCode']:
            raise ValueError('Candidate version does not match repository metadata')
        if candidate_code <= baseline_code:
            raise ValueError('Candidate versionCode must exceed baseline')
        print(f'PASS upgrade preflight {candidate_name} ({candidate_code}), original package and signer, SHA-256 {candidate_hash}')
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        parser.exit(1, f'Upgrade preflight failed: {error}\n')


if __name__ == '__main__':
    main()
