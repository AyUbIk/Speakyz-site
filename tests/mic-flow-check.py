#!/usr/bin/env python3
"""Статическая проверка порядка микрофона в Speaking-практике (src/practice.js).

Гарантирует, что таймер и метка записи не могут запуститься раньше разрешения микрофона,
и что кнопка «таймер без записи» есть во всех трёх языках. Поведение в браузере не проверяет:
для этого нужен tests/browser-smoke.mjs и ручная проверка на iOS/Android.
"""
import os, re, sys

path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "practice.js")
s = open(path, encoding="utf-8").read()
errors = []

m = re.search(r"function talkPhase\(\)\{(.*?)\n  go\.onclick=", s, re.S)
if not m:
    errors.append("не найдена функция talkPhase")
else:
    body = m.group(1)
    start = body.find("rec.start(")
    timer = body.find("countdown(", start if start >= 0 else 0)
    if start < 0:
        errors.append("talkPhase не вызывает rec.start")
    elif body.find("countdown(") < start:
        errors.append("таймер в talkPhase запускается раньше разрешения микрофона")
    if "lab.textContent=d.rec" in body[:start] if start > 0 else False:
        errors.append("метка «Запись» ставится до разрешения микрофона")
    if "countdown(" in body[:start] if start > 0 else False:
        errors.append("countdown вызван до rec.start")

n = len(re.findall(r"\btimerOnly\s*:", s))
if n < 3:
    errors.append(f"кнопка «таймер без записи» объявлена в {n} из 3 языков")

for e in errors:
    print("FAIL", e)
print("mic-flow-check:", "FAIL" if errors else "OK")
sys.exit(1 if errors else 0)
