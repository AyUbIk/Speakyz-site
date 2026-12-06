#!/usr/bin/env python3
"""Статическая проверка безопасности и production-конфигурации (только стандартная библиотека).

FAIL (блокирует деплой):
  - ключи/токены в клиентском коде src/ (Gemini, Google, Telegram, Cloudflare, приватные ключи);
  - в src/index.html нет Content-Security-Policy;
  - в src/ остались localhost-адреса вне строк-примеров;
  - в dist/ (если собран) остался шаблонный Worker URL или localhost;
  - в воркере нет заголовков X-Frame-Options / nosniff / HSTS.
WARN (не блокирует, нужно посмотреть): innerHTML со склейкой строк.
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
SRC = os.path.join(ROOT, "src")
DIST = os.path.join(ROOT, "dist")
WORKER = os.path.join(ROOT, "worker", "worker.js")

SECRET_PATTERNS = {
    "Google API key": r"AIza[0-9A-Za-z_\-]{35}",
    "Telegram bot token": r"\b\d{8,10}:[A-Za-z0-9_\-]{35}\b",
    "Private key block": r"-----BEGIN (RSA |EC )?PRIVATE KEY-----",
    "Service account key": r'"private_key"\s*:',
    "Cloudflare token": r"\bcfut_[A-Za-z0-9]{20,}",
    "OpenAI/Anthropic-style key": r"\bsk-[A-Za-z0-9_\-]{20,}",
}

fails, warns = [], []


def read(p):
    return open(p, encoding="utf-8", errors="replace").read()


def walk(d, exts):
    for base, _, files in os.walk(d):
        for f in files:
            if f.endswith(exts):
                yield os.path.join(base, f)


# 1. секреты в клиентском коде
for p in walk(SRC, (".html", ".js", ".json", ".webmanifest", ".txt")):
    text = read(p)
    for name, pat in SECRET_PATTERNS.items():
        for m in re.finditer(pat, text):
            fails.append(f"SECRET  {name}: {os.path.relpath(p, ROOT)} (фрагмент скрыт)")
            break

# 2. CSP в HTML
idx = read(os.path.join(SRC, "index.html"))
if 'http-equiv="Content-Security-Policy"' not in idx:
    fails.append("CSP     в src/index.html нет meta Content-Security-Policy")
elif "object-src 'none'" not in idx or "frame-ancestors 'none'" not in idx:
    warns.append("CSP     в политике нет object-src 'none' или frame-ancestors 'none'")

# 3. localhost в клиентских файлах (кроме шаблонного fallback в build.py и тестов)
for p in walk(SRC, (".html", ".js")):
    for m in re.finditer(r"localhost|127\.0\.0\.1", read(p)):
        fails.append(f"LOCALHOST {os.path.relpath(p, ROOT)}")
        break

# 4. собранный dist/ (если есть)
if os.path.isdir(DIST):
    cfg = os.path.join(DIST, "config.js")
    if os.path.isfile(cfg):
        c = read(cfg)
        env = re.search(r'window\.SZ_ENV = "(\w+)"', c)
        api = re.search(r'window\.SZ_API = "([^"]*)"', c)
        api_val = api.group(1) if api else ""
        if env and env.group(1) == "production" and (not api_val or "ВАШ-АККАУНТ" in api_val):
            fails.append("PROD    dist/config.js: production с нерабочим Worker URL")
    for p in walk(DIST, (".html", ".js", ".xml", ".txt")):
        if re.search(r"localhost|127\.0\.0\.1", read(p)) and "/config.js" not in p:
            fails.append(f"DIST    localhost в production-файле: {os.path.relpath(p, ROOT)}")
            break

# 5. заголовки безопасности в Worker
if os.path.isfile(WORKER):
    w = read(WORKER)
    for h in ("X-Frame-Options", "X-Content-Type-Options", "Strict-Transport-Security", "Referrer-Policy"):
        if h not in w:
            fails.append(f"HEADER  Worker не выставляет {h}")
    if re.search(r'Access-Control-Allow-Origin"\s*,\s*"\*"', w):
        fails.append("CORS    Worker выставляет Access-Control-Allow-Origin: *")

# 6. innerHTML со склейкой (предупреждение)
for p in walk(SRC, (".html", ".js")):
    n = len(re.findall(r"innerHTML\s*=\s*[^;]*\+", read(p)))
    if n:
        warns.append(f"XSS?    {os.path.relpath(p, ROOT)}: {n} innerHTML со склейкой строк, проверьте экранирование")

for w in warns:
    print("WARN ", w)
for f in fails:
    print("FAIL ", f)
print("security-check:", "FAIL" if fails else "OK", f"({len(fails)} блокирующих, {len(warns)} предупреждений)")
sys.exit(1 if fails else 0)
