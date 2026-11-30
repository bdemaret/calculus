/*
 * Service worker de Calculus : rend le site installable et affiche une page propre sans réseau.
 * Volontairement minimal : les pages et l'API passent toujours par le réseau (le serveur décide,
 * les données doivent être à jour). Seuls sont gardés :
 *  - la page hors ligne de chaque langue et ses fichiers, téléchargés à l'installation ;
 *  - les fichiers du build (`/_next/static`, noms hachés donc immuables), les icônes et les polices.
 * La version vient de l'adresse d'enregistrement (`?v=` heure du build, voir `ServiceWorker.tsx`) : chaque mise
 * en production réinstalle le service worker, retélécharge la page hors ligne et efface les caches précédents.
 */
const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const OFFLINE_CACHE = `offline-${VERSION}`;
const STATIC_CACHE = `static-${VERSION}`;
const LOCALES = ["fr", "en"];
const DEFAULT_LOCALE = "fr";
const STATIC_LIMIT = 120;

/** Page hors ligne et les fichiers du build qu'elle cite (styles, scripts), pour qu'elle s'affiche entière sans réseau. */
async function cacheOfflinePages() {
  const cache = await caches.open(OFFLINE_CACHE);
  const assets = new Set();
  for (const locale of LOCALES) {
    const url = `/${locale}/offline`;
    const response = await fetch(url, { cache: "reload" });
    if (!response.ok) throw new Error(`${url} : ${response.status}`);
    const html = await response.clone().text();
    for (const match of html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)) assets.add(match[0]);
    await cache.put(url, response);
  }
  await cache.addAll([...assets]);
}

self.addEventListener("install", (event) => {
  event.waitUntil(cacheOfflinePages().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== OFFLINE_CACHE && k !== STATIC_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Garde les fichiers du build les plus récents : les anciens déploiements ne s'accumulent pas. */
async function trim(cache) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - STATIC_LIMIT)).map((k) => cache.delete(k)));
}

function isStatic(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/");
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigation : toujours le réseau, la page hors ligne de la bonne langue seulement en cas d'échec.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const locale = LOCALES.find((l) => url.pathname === `/${l}` || url.pathname.startsWith(`/${l}/`)) ?? DEFAULT_LOCALE;
        return (await caches.match(`/${locale}/offline`)) ?? Response.error();
      }),
    );
    return;
  }

  // Fichiers immuables : le cache d'abord, sinon le réseau (et on garde la copie).
  if (isStatic(url)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        // Cherche dans tous les caches : les fichiers de la page hors ligne sont dans OFFLINE_CACHE, jamais élagué.
        const cached = await caches.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) {
          await cache.put(request, response.clone());
          void trim(cache);
        }
        return response;
      }),
    );
  }
});
