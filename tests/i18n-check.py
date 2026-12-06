#!/usr/bin/env python3
"""Проверка переводов RU/UZ/EN в src/*.html и src/*.js (только стандартная библиотека).

Ищет словари вида {ru:{...}, uz:{...}, en:{...}} и сравнивает их ключи:
  MISSING  — ключ есть в RU, но его нет в UZ или EN;
  EMPTY    — пустая строка в UZ или EN;
  CYR-EN   — кириллица в английском словаре;
  CYR-UZ   — кириллица в узбекском словаре (кроме имён и единиц из белого списка);
  SAME     — UZ или EN совпадает с RU дословно (скорее всего, не переведено).
Выход с кодом 1, если есть MISSING, EMPTY, CYR-EN или CYR-UZ.
"""
import os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src")
CYR = re.compile(r"[\u0400-\u04FF]")
# Слова, которые допустимо оставлять кириллицей в любой локали (названия, символы).
ALLOW = re.compile(r"^(Speakyz|Спикизис)$")
PAIR = re.compile(r'([A-Za-z_][A-Za-z0-9_]*)\s*:\s*"((?:[^"\\]|\\.)*)"')

def block_end(s, start):
    """Индекс закрывающей } для { в позиции start (учитывает строки)."""
    depth, i, q = 0, start, None
    while i < len(s):
        c = s[i]
        if q:
            if c == "\\": i += 2; continue
            if c == q: q = None
        elif c in "\"'`": q = c
        elif c == "{": depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0: return i
        i += 1
    return -1

def locale_blocks(s):
    """Находит объекты, у которых есть дочерние ru/uz/en, и возвращает {locale: {key: value}}."""
    out = []
    for m in re.finditer(r"\{", s):
        start = m.start()
        end = block_end(s, start)
        if end < 0 or end - start > 200000: continue
        body = s[start + 1:end]
        # только прямые дети: ищем "ru:{" "uz:{" "en:{" на верхнем уровне
        if not re.search(r"\bru\s*:\s*\{", body) or not re.search(r"\ben\s*:\s*\{", body): continue
        loc = {}
        for lm in re.finditer(r"\b(ru|uz|en)\s*:\s*\{", body):
            # пропускаем вложенные (глубина > 0)
            pre = body[:lm.start()]
            if pre.count("{") - pre.count("}") != 0: continue
            e = block_end(body, lm.end() - 1)
            if e < 0: continue
            loc[lm.group(1)] = dict(PAIR.findall(body[lm.end():e]))
        if len(loc) == 3: out.append((s[:start].count("\n") + 1, loc))
    return out

problems, checked = [], 0
for d, _, fs in os.walk(ROOT):
    for f in sorted(fs):
        if not f.endswith((".html", ".js")): continue
        path = os.path.join(d, f)
        s = open(path, encoding="utf-8", errors="replace").read()
        for line, loc in locale_blocks(s):
            checked += 1
            ru, uz, en = loc["ru"], loc["uz"], loc["en"]
            for k in ru:
                if k not in uz: problems.append(f"MISSING  {path}:{line} uz.{k}")
                if k not in en: problems.append(f"MISSING  {path}:{line} en.{k}")
            for lang, d_ in (("uz", uz), ("en", en)):
                for k, v in d_.items():
                    # пустая строка допустима только если в RU она тоже пустая (намеренный пробел)
                    if not v.strip() and ru.get(k, "x").strip():
                        problems.append(f"EMPTY    {path}:{line} {lang}.{k}")
                    if lang == "en" and CYR.search(v) and not ALLOW.match(v):
                        problems.append(f"CYR-EN   {path}:{line} en.{k}: {v[:60]}")
                    if lang == "uz" and CYR.search(v) and not ALLOW.match(v):
                        problems.append(f"CYR-UZ   {path}:{line} uz.{k}: {v[:60]}")
                    if lang in ("uz", "en") and k in ru and v and v == ru[k] and CYR.search(v):
                        problems.append(f"SAME     {path}:{line} {lang}.{k}: {v[:60]}")

print(f"i18n-check: проверено словарей: {checked}")
for p in problems: print(p)
bad = [p for p in problems if p.split()[0] in ("MISSING", "EMPTY", "CYR-EN", "CYR-UZ")]
print("i18n-check:", "FAIL" if bad else "OK", f"({len(problems)} замечаний)")
sys.exit(1 if bad else 0)
