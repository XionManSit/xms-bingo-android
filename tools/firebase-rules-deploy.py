"""Prepared utility; not invoked by the current workflow.
Run only after emulator tests and explicit release approval.
Requires a private durable backup of the active rules before any write.
"""
import argparse
import hashlib
import json
import os
import pathlib
import urllib.request

URL = "https://gen-lang-client-0952182913-default-rtdb.asia-southeast1.firebasedatabase.app/.settings/rules.json"

def canonical(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode()

def digest(obj):
    return hashlib.sha256(canonical(obj)).hexdigest()

def load(path):
    return json.loads(pathlib.Path(path).read_text())

def request(method="GET", obj=None):
    token = os.environ["ACCESS_TOKEN"]
    req = urllib.request.Request(URL, method=method,
        data=None if obj is None else canonical(obj),
        headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as response:
        return json.load(response)

def audit(obj):
    root = obj.get("rules")
    if not isinstance(root, dict):
        raise ValueError("Missing rules object")
    for key in (".read", ".write"):
        if root.get(key) not in (False, "false"):
            raise ValueError("Root must deny " + key)
    def walk(node, path=""):
        if not isinstance(node, dict):
            return
        if node.get(".write") in (True, "true"):
            raise ValueError("Unconditional write at " + path)
        for k,v in node.items():
            if not k.startswith("."):
                walk(v,path+"/"+k)
    walk(root)

def main():
    p=argparse.ArgumentParser()
    p.add_argument("operation",choices=["audit","deploy","rollback"])
    p.add_argument("candidate")
    p.add_argument("--backup")
    p.add_argument("--expected-active")
    p.add_argument("--expected-target")
    p.add_argument("--approve",default="")
    a=p.parse_args()
    target=load(a.candidate)
    audit(target)
    print("Target SHA256:",digest(target))
    if a.operation=="audit":
        return
    if a.approve!="XMS-RULES-CHANGE-APPROVED":
        raise SystemExit("Explicit approval required")
    if not a.backup or not a.expected_active or not a.expected_target:
        raise SystemExit("Backup and reviewed hashes required")
    active=request()
    if digest(active)!=a.expected_active or digest(target)!=a.expected_target:
        raise SystemExit("Hash mismatch; no write")
    if digest(load(a.backup))!=digest(active):
        raise SystemExit("Private durable backup must match current rules")
    if digest(active)==digest(target):
        print("Already identical; no write")
        return
    # No retry on uncertain PUT. Verify, then require manual recovery on mismatch.
    request("PUT",target)
    if digest(request())!=digest(target):
        raise SystemExit("Verification failed; inspect state and invoke explicit rollback")
    print("Rules verified; no player data endpoint used")

if __name__=="__main__":
    main()
