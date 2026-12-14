"""Build a local Decky ZIP from the compiled PS5Gamescope plugin."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parent.parent
version = json.loads((root / "package.json").read_text())["version"]
plugin = json.loads((root / "plugin.json").read_text())["name"]
output = root / "out" / f"{plugin}-v{version}.zip"
output.parent.mkdir(exist_ok=True)

files = [root / name for name in (
    "main.py", "plugin.json", "package.json", "README.md", "dist/index.js",
    "py_modules/theme_network.py",
)]
for folder in ("defaults", "third-party"):
    files.extend(path for path in (root / folder).rglob("*") if path.is_file())
for path in files:
    if not path.is_file():
        raise SystemExit(f"Missing {path.relative_to(root)}. Run npm run build before packaging.")

with ZipFile(output, "w", ZIP_DEFLATED, compresslevel=6) as archive:
    for path in files:
        archive.write(path, f"{plugin}/{path.relative_to(root).as_posix()}")

with ZipFile(output) as archive:
    if archive.testzip() is not None:
        raise SystemExit("PS5Gamescope archive failed integrity verification.")

print(output)
