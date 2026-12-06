# Развёртывание Speakyz v31

## 1. Что нужно от владельца (не записывается в файлы)
- Адрес Cloudflare Worker (ваш аккаунт) — вписать в `src/config.js` вместо `ВАШ-АККАУНТ`.
- `ALLOWED_ORIGIN` в Cloudflare Worker: `https://ayubik.github.io,https://speakyz.uz,https://www.speakyz.uz`. Без этого браузерные запросы к API отклоняются.
- Секреты: `GEMINI_API_KEY`, `FIREBASE_SERVICE_ACCOUNT`, `TEACHER_KEYS`, `FIREBASE_WEB_API_KEY`, `IP_SALT`, при необходимости `BOT_KEY`, `TG_BOT_TOKEN`, `STATS_KEY`.
- Проверить актуальные ID моделей Gemini (см. AUDIT B5).
- Подтвердить правила Firestore в Firebase Console (см. AUDIT B3).
- Рекомендуется включить Cloudflare Rate Limiting для `/api/*` (см. AUDIT B1).

## 2. Проверка перед публикацией
1. `npm run test` — должно пройти без ошибок.
2. Открыть `dist/` локально и проверить вход, чат, книги.
3. Убедиться, что в консоли нет `not_configured`, если адрес Worker уже вписан.

## 3. Публикация
1. Загрузить содержимое папки в репозиторий GitHub (ветка `main`).
2. GitHub Actions (`.github/workflows/deploy.yml`) соберёт и опубликует сайт.
3. Обновить Worker: вставить `worker/worker.js` в редактор Cloudflare Worker и сохранить.

## 4. Откат
Вернуть предыдущую версию `worker/worker.js` из `speakyz-site-v30.zip` и заново опубликовать.
