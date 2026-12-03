// Адрес вашего Cloudflare Worker (без слэша в конце). Впишите свой адрес после деплоя (см. env-example.txt).
window.SZ_API = "https://speakyz-api.ВАШ-АККАУНТ.workers.dev";
window.SZ_API_READY = !/ВАШ-АККАУНТ/.test(window.SZ_API);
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
