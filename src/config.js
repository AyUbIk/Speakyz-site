// Адрес вашего Cloudflare Worker (без слэша в конце). Впишите свой адрес после деплоя (см. env-example.txt).
window.SZ_API = "https://speakyz-api.ВАШ-АККАУНТ.workers.dev";
/* метка шаблонного адреса собрана из кодов символов, чтобы литерал не попадал в собранный релиз */
var SZ_TPL = "\u0412\u0410\u0428-\u0410\u041A\u041A\u0410\u0423\u041D\u0422";
window.SZ_API_READY = window.SZ_API.indexOf(SZ_TPL) < 0;
if (!window.SZ_API_READY) {
  /* пока адрес не вписан, запросы к серверу не уходят в никуда: они сразу получают 503 not_configured,
     а интерфейс показывает обычную ошибку «сервис недоступен» вместо бесконечной загрузки */
  window.SZ_API = "";
  console.warn("Speakyz: адрес Worker не задан в src/config.js. Вход, чат, экзаменатор, отзывы и синхронизация временно недоступны.");
  (function () {
    var nativeFetch = window.fetch;
    window.fetch = function (input, init) {
      var url = String((input && input.url) || input || "");
      if (url.indexOf("/api/") === 0) {
        return Promise.resolve(new Response(JSON.stringify({ error: "not_configured" }), {
          status: 503, headers: { "Content-Type": "application/json; charset=utf-8" }
        }));
      }
      return nativeFetch.apply(this, arguments);
    };
    if (navigator.sendBeacon) navigator.sendBeacon = function () { return false; };
  })();
}
/* цены сайта: меняются только здесь. Значения подтверждены владельцем. */
window.SZ_PRICES = { ielts: "900 000", sub: "250 000" };

/* индикатор тестовой среды: появляется только на staging (сборка с SZ_ENV=staging) */
if (window.SZ_ENV === "staging") {
  document.addEventListener("DOMContentLoaded", function () {
    var b = document.createElement("div");
    b.setAttribute("role", "status");
    b.setAttribute("data-sz-staging", "1");
    b.textContent = "STAGING · тестовая версия";
    b.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:2147483000;padding:4px 10px;border-radius:999px;background:#FF3B30;color:#fff;font:600 12px/1.2 system-ui,sans-serif;pointer-events:none;opacity:.92";
    document.body.appendChild(b);
  });
}
