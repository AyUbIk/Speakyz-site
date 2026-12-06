// Единая команда проверки: npm run full-check
// Работает одинаково на Windows, macOS и Linux (без shell-специфичного синтаксиса).
// Шаги, которые требуют браузера (Playwright), запускаются только при SZ_BROWSER=1.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const py = process.platform === "win32" ? "python" : "python3";

// Сборка для проверки — staging, чтобы не требовать боевой Worker URL на машине разработчика.
const buildEnv = { SZ_ENV: "staging", SITE_URL: "https://staging.example.test", SZ_WORKER_URL: "" };

const steps = [
  ["syntax", "node", ["--check", "worker/worker.js"]],
  ["syntax", "node", ["--check", "src/config.js"]],
  ["syntax", "node", ["--check", "src/sw.js"]],
  ["unit", "node", ["--test", "tests/cors.test.mjs"]],
  ["i18n", py, ["tests/i18n-check.py"]],
  ["html", py, ["tests/html-check.py"]],
  ["build", py, ["scripts/build.py"], { env: buildEnv }],
  ["security", py, ["tests/security-check.py"]],
  ["mic", py, ["tests/mic-flow-check.py"]],
];

if (process.env.SZ_BROWSER === "1") {
  steps.push(
    ["visual", "node", ["tests/visual-check.mjs"]],
    ["e2e+a11y+mobile", "node", ["tests/browser-smoke.mjs"]],
  );
}

let failed = 0;
for (const [name, cmd, args, opt = {}] of steps) {
  if (opt.skip) continue;
  process.stdout.write(`\n== ${name}: ${cmd} ${args.join(" ")}\n`);
  const r = spawnSync(cmd, args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...(opt.env || {}) },
    shell: false,
  });
  if (r.status !== 0) {
    failed++;
    process.stdout.write(`!! ШАГ ПРОВАЛЕН: ${name}\n`);
    break; // первый провал останавливает проверку, как и в CI
  }
}
process.stdout.write(failed ? "\nfull-check: FAIL\n" : "\nfull-check: OK\n");
process.exit(failed ? 1 : 0);
