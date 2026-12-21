/* GK Training – service worker (verze 0.3)
   - uloží si základ aplikace (index.html, ikony, manifest), aby se aplikace otevřela i bez internetu
   - stránku bere nejdřív ze sítě (aby se nové verze projevily hned), při výpadku z úložiště
   - databáze, přihlášení a ostatní dotazy NIKDY nezachytává (data zůstávají vždy čerstvá a soukromá)
   Při nové verzi aplikace změň číslo ve VERSION – stará úložiště se při aktivaci smažou. */
var VERSION = "gk-0.3";
var SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) {
      return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () {}); }));
    })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf("gk-") === 0 && k !== VERSION; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* nová verze čeká, dokud uživatel neklepne na "Obnovit" (aby se neztratil rozepsaný text) */
self.addEventListener("message", function (e) {
  if (e.data === "skip") self.skipWaiting();
});

function cacheable(url) {
  /* jen vlastní soubory a písma; vše ostatní (Firebase, přihlášení) jde přímo na síť */
  return url.origin === self.location.origin ||
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com";
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (!cacheable(url)) return;

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(VERSION).then(function (c) { c.put("./index.html", copy); });
        return res;
      }).catch(function () {
        return caches.match("./index.html").then(function (hit) {
          return hit || caches.match("./");
        });
      })
    );
    return;
  }

  /* ostatní: z úložiště hned, na pozadí se obnoví */
  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && (res.ok || res.type === "opaque")) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
