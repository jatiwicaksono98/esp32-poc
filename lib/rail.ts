// Scale for the range rail: the limits plus 5 °C of headroom either side.
export function railScale(low: number, high: number) {
  const min = low - 5
  const max = high + 5
  const pct = (t: number) => Math.min(100, Math.max(0, ((t - min) / (max - min)) * 100))
  return { min, max, pct }
}
