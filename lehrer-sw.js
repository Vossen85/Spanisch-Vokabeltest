// Minimal network-only service worker for Samsung Internet PWA detection.
// It does not cache files or change the site's responses.
self.addEventListener("install", event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", event => {
  const request=event.request;
  if(request.method!=="GET")return;
  const url=new URL(request.url);
  // GitHub Pages darf für HTML keine ältere Browser-Cache-Fassung wiederverwenden.
  // Auch das Lernzeit-Widget muss auf den Schul-iPads bei einem Update frisch geladen werden.
  // Andere Dateien/Endpunkte bleiben im üblichen Netzbetrieb.
  const alwaysFresh=url.origin===self.location.origin &&
    (url.pathname.endsWith(".html")||url.pathname.endsWith("/")||url.pathname.endsWith("/student-progress-widget.js")||url.pathname.endsWith("/quarter-reports.js")||url.pathname.endsWith("/student-auth.js")||url.pathname.endsWith("/student-quarter-ui.js"));
  event.respondWith(alwaysFresh?fetch(request,{cache:"no-store"}):fetch(request));
});
