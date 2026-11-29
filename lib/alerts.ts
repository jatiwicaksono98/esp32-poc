export type AlertState = "normal" | "high" | "low"

// After an alert, the temperature must come this far back inside the limit before the
// alert resets, so sensor wobble around a limit (30.1 → 29.9 → 30.1) sends one email, not many.
export const RESET_BUFFER = 0.5

// The state after this reading. The caller emails when it changes to "high" or "low".
// A reading equal to a limit is inside.
export function nextAlertState(state: AlertState, temperature: number, limits: { low: number; high: number }): AlertState {
  if (temperature > limits.high) return "high"
  if (temperature < limits.low) return "low"
  if (state === "high" && temperature > limits.high - RESET_BUFFER) return "high"
  if (state === "low" && temperature < limits.low + RESET_BUFFER) return "low"
  return "normal"
}
