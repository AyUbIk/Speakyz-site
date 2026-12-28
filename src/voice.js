/* One voice for the whole site. The server makes the audio (same voice on every device) and the browser plays it.
   Phones block audio that starts after a network request unless the element was unlocked by a tap, so the site
   uses ONE persistent <audio> element: szUnlock() plays a silent clip inside a tap, and every later phrase reuses
   that element. If the server voice is unavailable nothing else is played. */
(function () {
  var cache = {}, unlocked = false, queue = Promise.resolve();
  var SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=";
  var A = new Audio();
  A.preload = "auto";
  A.setAttribute("playsinline", "");
  function base() { return window.SZ_API || ""; }
  /* запасной голос: если сервер не отдал аудио (нет адреса Worker, сеть, лимит), говорит встроенный голос браузера */
  function browserSpeak(text) {
    return new Promise(function (res) {
      try {
        var sy = window.speechSynthesis;
        if (!sy || !window.SpeechSynthesisUtterance) { res(); return; }
        var u = new SpeechSynthesisUtterance(text);
        u.lang = /[А-Яа-яЁё]/.test(text) ? "ru-RU" : "en-GB"; u.rate = 0.95;
        var vs = (sy.getVoices() || []).filter(function (x) { return (u.lang === "ru-RU" ? /^ru/i : /^en/i).test(x.lang); });
        var pick = vs.find(function (x) { return /en[-_]GB/i.test(x.lang); }) || vs[0];
        if (pick) u.voice = pick;
        var done = false, fin = function () { if (!done) { done = true; res(); } };
        u.onend = fin; u.onerror = fin;
        setTimeout(fin, Math.min(20000, text.length * 110 + 3000));
        sy.cancel(); sy.speak(u);
      } catch (e) { res(); }
    });
  }
  function playUrl(url) {
    return new Promise(function (res) {
      /* таймаут: если событие ended не придёт, очередь озвучки не зависнет */
      var t = setTimeout(function () { res(); }, 30000);
      var done = function () { clearTimeout(t); res(); };
      A.onended = done;
      A.onerror = done;
      A.src = url;
      var p = A.play();
      if (p && p.catch) p.catch(function () { res(); });
    });
  }
  /* длинный текст режется по предложениям: каждая часть короткая, и звучит весь текст, а не первые 300 знаков */
  function chunkText(t, max) {
    var out = [], s = String(t).replace(/\s+/g, " ").trim();
    while (s.length > max) {
      var cut = s.lastIndexOf(". ", max);
      if (cut < max * 0.4) cut = s.lastIndexOf(" ", max);
      if (cut <= 0) cut = max;
      out.push(s.slice(0, cut + 1).trim());
      s = s.slice(cut + 1).trim();
    }
    if (s) out.push(s);
    return out;
  }
  var gen = 0;
  /* аудио запрашивается заранее: пока звучит первая фраза, следующие уже готовятся */
  function getUrl(text) {
    if (!cache[text]) {
      cache[text] = fetch(base() + "/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: text }) })
        .then(function (r) { if (!r.ok) throw new Error("tts"); return r.blob(); })
        .then(function (b) { return URL.createObjectURL(b); });
      cache[text].catch(function () { delete cache[text]; });
    }
    return cache[text];
  }
  function splitFirst(t) {
    var s = String(t).replace(/\s+/g, " ").trim(), m = /^(.{12,140}?[.!?])\s+(.+)$/.exec(s);
    return m ? [m[1]].concat(chunkText(m[2], 220)) : chunkText(s, 220);
  }
  window.szSpeak = function (text, opts) {
    text = String(text || "").trim();
    if (!text) return Promise.resolve();
    var parts = splitFirst(text), last = Promise.resolve();
    window.szStop();
    parts.forEach(function (part) { getUrl(part.slice(0, 300)); });
    parts.forEach(function (part) { last = window.szSpeakOne(part, opts, true); });
    return last;
  };
  window.szSpeakOne = function (text, opts, noStop) {
    text = String(text || "").trim().slice(0, 300);
    if (!text) return Promise.resolve();
    if (!noStop) window.szStop();
    var mine = gen;
    /* phrases play one after another, never on top of each other */
    queue = queue.then(function () {
      if (mine !== gen) return;
      return getUrl(text).then(function (url) { if (mine === gen) return playUrl(url); })
        .catch(function () { if (mine === gen) return browserSpeak(text); });
    });
    return queue;
  };
  /* убирает сигнал «рации» после фраз */
  try {
    var os = window.OscillatorNode && OscillatorNode.prototype.start;
    if (os) OscillatorNode.prototype.start = function () { if (this.type === "square") return; return os.apply(this, arguments); };
  } catch (e) {}
  window.szStop = function () {
    gen++;
    try { A.pause(); A.onended = null; A.onerror = null; } catch (e) {}
    try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {}
  };
  /* call inside a user tap (button click / tap handler): unlocks the audio element for the whole visit */
  window.szUnlock = function () {
    if (unlocked) return;
    unlocked = true;
    try {
      A.src = SILENT;
      var p = A.play();
      if (p && p.catch) p.catch(function () { unlocked = false; });
    } catch (e) { unlocked = false; }
  };
}());
