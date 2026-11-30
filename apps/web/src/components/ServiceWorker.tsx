"use client";

import { useEffect } from "react";

/**
 * Enregistre `public/sw.js` (page hors ligne et cache des fichiers du build), en production seulement :
 * en développement, un cache entre le navigateur et le rechargement à chaud ne ferait que gêner.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    // Une adresse par build : le navigateur installe la nouvelle version à la première visite après une mise en production.
    const version = encodeURIComponent(process.env.NEXT_PUBLIC_RELEASED_AT ?? "");
    navigator.serviceWorker.register(`/sw.js?v=${version}`).catch(() => {});
  }, []);
  return null;
}
