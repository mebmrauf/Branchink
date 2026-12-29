// Minimal installability worker for BranchInk Admin.
// Intentionally performs NO caching of admin pages, cookies, or API responses.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
