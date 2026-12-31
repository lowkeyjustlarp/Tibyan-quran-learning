/** Total time for one tutor request. Must stay below the route's `maxDuration` (60 s). */
export const TUTOR_BUDGET_MS = 54_000;

/**
 * How long to wait for the next model. Remaining time is split evenly over the models
 * still to try, so a slow first model can never use up the time its fallbacks need.
 */
export function attemptTimeout(remainingMs: number, modelsLeft: number): number {
  return Math.max(0, Math.floor(remainingMs / Math.max(1, modelsLeft)));
}
