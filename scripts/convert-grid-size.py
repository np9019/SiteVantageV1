#!/usr/bin/env python3
"""Convert MUI Grid2 v7 `size={...}` syntax to v5 `xs={...} sm={...}` syntax."""
import re
import sys
from pathlib import Path

# size={{ xs: 12, sm: 6, md: 4, lg: 3 }}  →  xs={12} sm={6} md={4} lg={3}
OBJECT_RE = re.compile(r"size=\{\{\s*([^{}]+?)\s*\}\}")
# size={12}  →  xs={12}
NUMBER_RE = re.compile(r"size=\{(\d+)\}")

def convert_object_value(match: re.Match) -> str:
    inner = match.group(1)
    # split on commas not inside braces (no nested objects expected here)
    parts = [p.strip() for p in inner.split(",") if p.strip()]
    pairs = []
    for p in parts:
        # "xs: 12" or "xs:12"
        if ":" not in p:
            continue
        key, value = [x.strip() for x in p.split(":", 1)]
        pairs.append(f"{key}={{{value}}}")
    return " ".join(pairs)

def convert_number_value(match: re.Match) -> str:
    return f"xs={{{match.group(1)}}}"

def convert_file(path: Path) -> int:
    text = path.read_text()
    new_text = OBJECT_RE.sub(convert_object_value, text)
    new_text = NUMBER_RE.sub(convert_number_value, new_text)
    if new_text != text:
        path.write_text(new_text)
        return 1
    return 0

if __name__ == "__main__":
    base = Path(sys.argv[1] if len(sys.argv) > 1 else "src/pages")
    files = list(base.rglob("*.tsx"))
    changed = sum(convert_file(p) for p in files)
    print(f"Converted {changed}/{len(files)} files")
