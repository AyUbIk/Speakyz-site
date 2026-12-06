#!/usr/bin/env python3
"""Проверка HTML: синтаксис инлайн-скриптов, дубли id, битые локальные ссылки.

Работает на Windows, macOS и Linux (только стандартная библиотека Python 3 и Node.js).
Временный файл создаётся через tempfile, поэтому жёсткий путь /tmp не используется.
JSON-LD и text/template не являются JavaScript и пропускаются.
"""
import collections
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", "src"))
NODE = shutil.which("node")


def check_syntax(body):
    """Возвращает True, если фрагмент JS проходит node --check."""
    fd, tmp = tempfile.mkstemp(suffix=".js", prefix="szchk_")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(body)
        r = subprocess.run([NODE, "--check", tmp], capture_output=True, text=True)
        return r.returncode == 0
    finally:
        os.remove(tmp)


def main():
    if not NODE:
        print("html-check: FAIL — не найден node в PATH (нужен Node.js 18+)")
        return 1
    failed = False
    files = [os.path.join(d, f) for d, _, fs in os.walk(ROOT) for f in fs if f.endswith(".html")]
    for path in sorted(files):
        src = open(path, encoding="utf-8", errors="replace").read()
        rel = os.path.relpath(path, os.path.join(HERE, ".."))
        blocks = re.findall(r"<script(?![^>]*\bsrc=)([^>]*)>(.*?)</script>", src, re.S | re.I)
        for i, (attrs, body) in enumerate(blocks):
            if not body.strip() or re.search(r'type=["\'](application/ld\+json|text/template)', attrs, re.I):
                continue
            if not check_syntax(body):
                failed = True
                print(f"SYNTAX  {rel} inline#{i}")
        ids = re.findall(r'\sid="([^"]+)"', src)
        dup = [k for k, v in collections.Counter(ids).items() if v > 1]
        if dup:
            failed = True
            print(f"DUP-ID  {rel}: {dup[:5]}")
        refs = re.findall(r'(?:src|href)="(?!https?:|//|#|mailto:|tel:|data:|javascript:)([^"?#]+)', src)
        missing = sorted(
            r for r in set(refs)
            if not os.path.exists(os.path.normpath(os.path.join(os.path.dirname(path), r)))
            and not os.path.exists(os.path.join(ROOT, r.lstrip("/")))
        )
        if missing:
            print(f"MISSING {rel}: {missing[:6]} (проверьте вручную: могут быть файлы, которые создаёт build.py)")
    print("html-check:", "FAIL" if failed else "OK")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
