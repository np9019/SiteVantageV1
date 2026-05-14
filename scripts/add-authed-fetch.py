#!/usr/bin/env python3
"""Replace bare `fetch('/api/...')` calls in src/pages/*.tsx with `authedFetch(...)`.

Adds:
  - `import { useAuthedFetch } from '../lib/api';` (after the last existing
    import from a sibling module)
  - `const authedFetch = useAuthedFetch();` at the top of the default-exported
    component function, immediately after any existing useState/useAuth hooks.

This is a careful, idempotent transformation — running it twice is a no-op.
"""
import re
import sys
from pathlib import Path

API_FETCH_RE = re.compile(r"\bfetch\((\s*[`'\"]/api/)")

def already_done(text: str) -> bool:
    return "useAuthedFetch" in text

def insert_import(text: str) -> str:
    # Find the last import statement and insert ours after it.
    matches = list(re.finditer(r"^import .*?;\s*$", text, flags=re.MULTILINE))
    if not matches:
        return text
    last = matches[-1]
    new_import = "import { useAuthedFetch } from '../lib/api';"
    return text[: last.end()] + "\n" + new_import + text[last.end() :]

def insert_hook(text: str) -> str:
    # Insert `const authedFetch = useAuthedFetch();` at the top of the default
    # export component. Strategy: find the first `export default function X(` or
    # `function X(...) {` line, then after the opening `{` of that function
    # insert our hook call.
    pattern = re.compile(
        r"(export\s+default\s+function\s+\w+\s*\([^)]*\)\s*(?::\s*[^{]+)?\s*\{)"
    )
    m = pattern.search(text)
    if not m:
        # Try `function Name(...)` followed later by `export default Name`.
        pattern2 = re.compile(r"(function\s+\w+\s*\([^)]*\)\s*\{)")
        m = pattern2.search(text)
        if not m:
            return text

    # Insert immediately after the opening `{`. Match the file's indent (2 spaces).
    insertion = "\n  const authedFetch = useAuthedFetch();"
    return text[: m.end()] + insertion + text[m.end() :]

def transform(path: Path) -> bool:
    text = path.read_text()
    if already_done(text):
        return False
    if not API_FETCH_RE.search(text):
        return False

    new_text = insert_import(text)
    new_text = insert_hook(new_text)
    # Replace bare fetch('/api/...') with authedFetch('/api/...').
    new_text = API_FETCH_RE.sub(lambda m: "authedFetch(" + m.group(1), new_text)

    path.write_text(new_text)
    return True

if __name__ == "__main__":
    base = Path(sys.argv[1] if len(sys.argv) > 1 else "src/pages")
    changed = 0
    for p in base.rglob("*.tsx"):
        if transform(p):
            print(f"  patched {p}")
            changed += 1
    print(f"Done: {changed} files patched")
