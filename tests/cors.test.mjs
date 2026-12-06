// Тест CORS-логики Worker. Берём реальные функции из worker/worker.js, а не копию.
// Запуск: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../worker/worker.js", import.meta.url), "utf8");
const grab = (name) => {
  const start = src.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `function ${name} not found in worker.js`);
  let depth = 0, i = src.indexOf("{", start);
  for (; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}") { depth--; if (depth === 0) { i++; break; } }
  }
  return src.slice(start, i);
};
const code = ["allowedOrigins", "originAllowed", "corsHeaders"].map(grab).join("\n");
const { allowedOrigins, originAllowed, corsHeaders } = new Function(code + "\nreturn { allowedOrigins, originAllowed, corsHeaders };")();

const PROD = { ALLOWED_ORIGIN: "https://speakyz.uz,https://ayubik.github.io" };

test("production: listed origin is allowed and echoed back exactly", () => {
  assert.equal(originAllowed("https://speakyz.uz", PROD), true);
  assert.equal(corsHeaders("https://speakyz.uz", PROD)["Access-Control-Allow-Origin"], "https://speakyz.uz");
});

test("production: trailing slash in Origin is tolerated", () => {
  assert.equal(originAllowed("https://speakyz.uz/", PROD), true);
});

test("production: unknown origin is rejected and gets no ACAO header", () => {
  assert.equal(originAllowed("https://evil.example", PROD), false);
  assert.equal(corsHeaders("https://evil.example", PROD)["Access-Control-Allow-Origin"], undefined);
});

test("REGRESSION: empty ALLOWED_ORIGIN no longer opens the API to any origin", () => {
  const open = {};
  assert.equal(originAllowed("https://evil.example", open), false);
  assert.equal(corsHeaders("https://evil.example", open)["Access-Control-Allow-Origin"], undefined);
  assert.notEqual(corsHeaders("https://evil.example", open)["Access-Control-Allow-Origin"], "*");
});

test("server-side requests without Origin are not affected", () => {
  assert.equal(originAllowed(null, {}), true);
  assert.equal(originAllowed(null, PROD), true);
});

test("Vary: Origin is always set so caches do not mix responses", () => {
  assert.equal(corsHeaders(null, PROD).Vary, "Origin");
});
