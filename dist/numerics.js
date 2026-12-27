// Shared formatting and standard normal functions for all chapters.
const fmt = x => x.toFixed(2),
  pct = x => fmt(100 * x) + '%',
  pdf = z => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)
// Upper tail for z >= 0. Evaluate small probabilities directly instead of
// subtracting nearly equal numbers in the lower tail of the CDF.
function Q(z) {
  let t = 1 / (1 + 0.2316419 * z)
  return (
    pdf(z) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  )
}
const normalCDF = x => (x < 0 ? Q(-x) : 1 - Q(x))
