// Визуальная проверка: скриншоты на разных ширинах и языках + горизонтальный скролл + ошибки консоли.
// Запуск на вашем компьютере (нужен Node.js 18+):
//   npm i -D playwright && npx playwright install chromium
//   node tests/visual-check.mjs https://speakyz.uz/
// Результат: папка qa/shots/ со скриншотами и таблица в консоли.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const url = process.argv[2] || "https://speakyz.uz/";
const widths = [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920];
const langs = ["ru", "en", "uz"];

mkdirSync("qa/shots", { recursive: true });
const browser = await chromium.launch();
const report = [];

for (const lang of langs) {
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    const errors = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript((l) => { try { localStorage.setItem("sz_lang", l); } catch (e) {} }, lang);
    await page.goto(url, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    const overflowPx = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    await page.screenshot({ path: `qa/shots/${lang}-${width}.png`, fullPage: true });
    report.push({ lang, width, horizontalOverflowPx: overflowPx, consoleErrors: errors.length });
    await page.close();
  }
}
await browser.close();
console.table(report);
console.log("Скриншоты сохранены в qa/shots/");
