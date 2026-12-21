#!/usr/bin/env python3
"""Build a deterministic development or production Chrome extension ZIP."""
import argparse
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "extensions/dallas-exam-monitor"


def build(store=False):
    manifest = json.loads((SOURCE / "manifest.json").read_text())
    if store:
        manifest["host_permissions"] = ["https://games.dallascenter.cc/*"]
        for script in manifest["content_scripts"]:
            script["matches"] = ["https://games.dallascenter.cc/test*"]
    output = ROOT / (f"docs/exam-monitor-store/dallas-exam-monitor-{manifest['version']}.zip" if store
                     else "frontend/public/downloads/dallas-exam-monitor.zip")
    output.parent.mkdir(parents=True, exist_ok=True)
    files = [SOURCE / name for name in ("background.js", "content.js", "tab-details.js")]
    files += sorted((SOURCE / "icons").glob("*.png"))
    if len(files) != 7:
        raise RuntimeError("Expected three runtime files and four extension icons")
    entries = {"manifest.json": (json.dumps(manifest, indent=2) + "\n").encode()}
    entries.update({path.relative_to(SOURCE).as_posix(): path.read_bytes() for path in files})
    with ZipFile(output, "w", compression=ZIP_DEFLATED) as archive:
        for name, contents in sorted(entries.items()):
            info = ZipInfo(name, date_time=(2026, 12, 11, 0, 0, 0))
            info.compress_type = ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            archive.writestr(info, contents)
    return output


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--store", action="store_true", help="Production origin only; ready for store upload")
    args = parser.parse_args()
    print(build(args.store))
