// Браузерный smoke-тест (Playwright). НЕ ЗАПУСКАЛСЯ в среде сборки: написан статически, проверьте на своей машине.
// Установка: npm i -D playwright && npx playwright install chromium
// Запуск:    node tests/browser-smoke.mjs http://localhost:8000
// Сначала соберите сайт (npm run build с SZ_ENV=staging) и поднимите dist/ любым статическим сервером.
import { chromium } from "playwright";

const base = (process.argv[2] || "http://localhost:8000").replace(/\/$/, "");
const routes = ["/", "/courses/", "/ielts/", "/teachers/", "/schedule/", "/shop/", "/test/", "/arena/", "/university/", "/contact/"];
const widths = [320, 390, 768, 1440];
const themes = ["light", "dark"];
const langs = ["ru", "en", "uz"];

const browser = await chromium.launch();
const problems = [];

for (const route of routes) for (const width of widths) for (const theme of themes) for (const lang of langs) {
  // один полный цикл на каждую комбинацию; для скорости не все комбинации — отдельно можно сузить
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  await ctx.addInitScript(([t, l]) => { try { localStorage.setItem("sz_theme", t); localStorage.setItem("sz_lang", l); } catch (e) {} }, [theme, lang]);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message || e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const tag = `${route} w${width} ${theme} ${lang}`;
  try {
    await page.goto(base + route, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(600);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 1) problems.push(`OVERFLOW ${tag}: ${overflow}px`);

    const unnamed = await page.evaluate(() =>
      [...document.querySelectorAll("button, a[href], input, select, textarea")]
        .filter((el) => el.offsetParent !== null)
        .filter((el) => !(el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.textContent.trim() || el.getAttribute("title") || (el.labels && el.labels.length)))
        .map((el) => el.outerHTML.slice(0, 80))
    );
    for (const u of unnamed.slice(0, 5)) problems.push(`NO-NAME ${tag}: ${u}`);

    const dupLabels = await page.evaluate(() => {
      const c = {};
      document.querySelectorAll("[aria-label]").forEach((el) => { const v = el.getAttribute("aria-label"); c[v] = (c[v] || 0) + 1; });
      return Object.entries(c).filter(([, n]) => n > 2).map(([k, n]) => `${k}×${n}`);
    });
    for (const d of dupLabels) problems.push(`DUP-LABEL ${tag}: ${d}`);

    for (const e of errors.slice(0, 3)) problems.push(`CONSOLE ${tag}: ${e.slice(0, 120)}`);
  } catch (e) {
    problems.push(`LOAD ${tag}: ${String(e.message || e).slice(0, 120)}`);
  } finally {
    await ctx.close();
  }
}

await browser.close();
for (const p of problems) console.log(p);
console.log("browser-smoke:", problems.length ? `FAIL (${problems.length})` : "OK");
process.exit(problems.length ? 1 : 0);
