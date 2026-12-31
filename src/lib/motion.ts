/** Motion preference: the device setting, or TIBYAN's own "Reduce motion" switch. */
export const MOTION_KEY = "tibyan.motion";

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return document.documentElement.classList.contains("reduce-motion") || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function applyMotion(reduce: boolean) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(MOTION_KEY, reduce ? "reduce" : "auto");
  } catch {}
  document.documentElement.classList.toggle("reduce-motion", reduce);
}
