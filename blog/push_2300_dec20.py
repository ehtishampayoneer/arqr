#!/usr/bin/env python3
"""2026-12-20 23:00 run text push (p249). Small batches only.
Images go via GitHub web upload (browser task).
Skip-if-identical makes re-runs safe.
"""
import json, os, re, subprocess, sys, tempfile
ROOT = "/home/hatch/workspace/arqr-code"
S249 = "how-uae-decor-stores-help-shoppers-choose-right-decorative-tray-size-ar"
BATCHES = [
    ("p249 overrides", ["blog/overrides_p249.py"]),
    ("p249 article page", [f"blog/{S249}/index.html"]),
    ("registry p249", ["blog/apply_overrides.py"]),
    ("sitemap p249", ["blog/sitemap.xml"]),
    ("p249 builder script", ["blog/build_2300_dec20.py"]),
    ("p249 index", ["blog/index.html"]),
    ("p249 push script", ["blog/push_2300_dec20.py"]),
]

def remote_content(path):
    r = subprocess.run(["git", "show", "origin/main:" + path],
                       capture_output=True, text=True, cwd=ROOT)
    return r.stdout if r.returncode == 0 else None

def check_payload(stdout):
    try:
        data = json.loads(stdout)
    except Exception:
        return None
    if not data.get("ok") or data.get("isError"):
        return None
    try:
        text = data["result"]["content"][0]["text"]
    except Exception:
        return None
    if "failed to create tree" in text or "timed out" in text:
        return None
    m = re.search(r'"sha"\s*:\s*"([0-9a-f]{40})"', text)
    return m.group(1)[:7] if m else None

def main():
    for i, (label, paths) in enumerate(BATCHES, 1):
        subprocess.run(["git", "fetch", "origin", "main"],
                       capture_output=True, text=True, cwd=ROOT)
        landed = all(remote_content(p) == open(os.path.join(ROOT, p), encoding="utf-8").read()
                     for p in paths)
        if landed:
            print(f"batch {i} {label}: ALREADY ON REMOTE, skipping", flush=True)
            continue
        total = sum(os.path.getsize(os.path.join(ROOT, p)) for p in paths)
        print(f"batch {i} {label}: {paths} {total} bytes", flush=True)
        with tempfile.NamedTemporaryFile(delete=False) as tf:
            tf.write(b"\x00".join(p.encode() for p in paths) + b"\x00")
            paths_file = tf.name
        try:
            r = subprocess.run(["/opt/hatch/bin/github", "push-files",
                                "--owner", "ehtishampayoneer", "--repo", "arqr",
                                "--branch", "main",
                                "--message", f"blog: {label} (2026-12-20 23:00 run)",
                                "--source-dir", ROOT,
                                "--paths-file", paths_file],
                               capture_output=True, text=True, timeout=5400)
        finally:
            os.unlink(paths_file)
        print(f"batch {i} EXIT {r.returncode}", flush=True)
        print((r.stdout or "")[-1200:], flush=True)
        print((r.stderr or "")[-1200:], flush=True)
        sha = check_payload(r.stdout or "")
        if not sha:
            print(f"batch {i} NO COMMIT SHA, stopping", flush=True)
            return 1
        print(f"batch {i} COMMIT LANDED {sha}", flush=True)
    print("ALL BATCHES DONE", flush=True)
    return 0

if __name__ == "__main__":
    sys.exit(main())
