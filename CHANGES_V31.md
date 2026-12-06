# Изменения v31 относительно v30

## Изменённые файлы
- `worker/worker.js`: `originAllowed` и `corsHeaders`. Пустой `ALLOWED_ORIGIN` больше не открывает API. Удалена выдача `*`.
- `worker.js` (корень): заменён копией `worker/worker.js`.
- `src/admin/index.html`: `esc()` для `data-del` и `data-rev`.

## Новые файлы
- `package.json`: скрипты `build`, `check:syntax`, `check:html`, `test:cors`, `test`.
- `tests/cors.test.mjs`: 6 тестов на реальные функции из `worker/worker.js`.
- `tests/html-check.py`: проверка HTML.
- `AUDIT_V31.md`, `SECURITY_V31.md`, `QA_REPORT_V31.md`, `RESPONSIVE_REPORT_V31.md`, `PERFORMANCE_REPORT_V31.md`, `CHANGES_V31.md`, `DEPLOYMENT_V31.md`.

## Не изменено
- Дизайн, тексты, структура интерфейса, Firebase-логика, промокоды, кабинеты, IELTS-модули.
