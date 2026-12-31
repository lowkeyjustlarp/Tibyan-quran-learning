"use client";
import { useEffect } from "react";

/**
 * Registers the offline service worker (public/sw.js). Production builds only:
 * in development a caching worker would serve stale code during hot reload.
 * Render once, e.g. in the root layout or app providers.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch((e) => console.warn("[tibyan] service worker registration failed", e));
    };
    if (document.readyState === "complete") register();
    else {
      window.addEventListener("load", register, { once: true });
      return () => window.removeEventListener("load", register);
    }
  }, []);
  return null;
}
