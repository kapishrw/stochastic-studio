// European calls under the risk-neutral measure. Both estimators use the same variance paths.
const HestonCalls = (() => {
  // Each simulation produces fresh, immutable endpoint arrays. The local
  // volatility comparison alternates between two of them on every strike.
  // Weak keys let both sorted samples survive while the chart needs them.
  const cache = new WeakMap()
  function tails(endS) {
    if (cache.has(endS)) return cache.get(endS)
    const prices = Float64Array.from(endS).sort(),
      n = prices.length
    const excess = new Float64Array(n),
      m2 = new Float64Array(n)
    // For the suffix starting at i, store its mean relative to prices[i] and
    // its centered sum of squares. Merge one observation into the next suffix
    // using Welford's update to preserve precision when payoffs nearly agree.
    for (let i = n - 2; i >= 0; i--) {
      const diff = prices[i + 1] - prices[i] + excess[i + 1]
      excess[i] = diff * ((n - i - 1) / (n - i))
      m2[i] = m2[i + 1] + diff * excess[i]
    }
    const result = { prices, excess, m2 }
    cache.set(endS, result)
    return result
  }

  function curve(p, endS, strikes, sigmaOverride = null) {
    const { T, spot, rate = 0, dividend = 0 } = p
    const area = HestonModel.meanArea(p)
    const sigma = sigmaOverride ?? Math.sqrt(T > 0 ? area / T : p.v0)
    const sd = sigmaOverride == null ? Math.sqrt(area) : sigma * Math.sqrt(T)
    const discount = Math.exp(-rate * T),
      forward = spot * Math.exp((rate - dividend) * T)
    const { prices, excess, m2 } = tails(endS),
      n = prices.length
    const rows = Array.from(strikes, k => {
      // A continuously paid dividend yield replaces spot by its prepaid value.
      const gbm = discount * payoff(forward, sd, k, Math.log(forward), Math.log(k))
      let i = 0,
        hi = n
      while (i < hi) {
        const mid = (i + hi) >>> 1
        if (prices[mid] <= k) i = mid + 1
        else hi = mid
      }
      const hits = n - i,
        positiveMean = hits ? prices[i] - k + excess[i] : 0
      const heston = n ? discount * positiveMean * (hits / n) : null
      // Include all zero payoffs in the sample variance. With no observed
      // exercise we cannot infer precision from an all-zero Monte Carlo sample.
      const ss = hits ? m2[i] + positiveMean ** 2 * hits * (i / n) : 0
      const se = n > 1 && hits ? discount * Math.sqrt(ss / (n * (n - 1))) : null
      return { k, heston, gbm, gap: n ? heston - gbm : null, se, hits }
    })
    return { sigma, rows }
  }
  // Normal upper tails, tabulated once. Simpson integration and a local
  // Taylor expansion avoid two exponentials per (path, strike) while sweeping.
  const step = 1 / 128,
    tail = new Float64Array(1281),
    density = new Float64Array(tail.length)
  const phi = x => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI)
  for (let j = tail.length - 1; j >= 0; j--) {
    density[j] = phi(j * step)
    if (j + 1 < tail.length)
      tail[j] = tail[j + 1] + (step * (density[j] + 4 * phi((j + 0.5) * step) + density[j + 1])) / 6
  }
  function cdf(z) {
    const x = Math.abs(z)
    if (x >= 10) return z > 0 ? 1 : 0
    const j = Math.round(x / step),
      t = j * step,
      h = x - t
    const q = tail[j] - h * density[j] * (1 + h * (-t / 2 + (h * (t * t - 1)) / 6))
    return z < 0 ? q : 1 - q
  }

  // Use the same normal integral for the GBM benchmark and conditional
  // option. For in-the-money calls add the put's time value to intrinsic.
  function payoff(f, s, k, logF, logK) {
    const intrinsic = Math.max(0, f - k)
    if (k <= 0 || s === 0 || f === 0) return intrinsic
    const z = (logF - logK) / s
    return z > 0
      ? intrinsic + Math.max(0, k * cdf(0.5 * s - z) - f * cdf(-0.5 * s - z))
      : Math.max(0, f * cdf(z + 0.5 * s) - k * cdf(z - 0.5 * s))
  }

  // Reuse the conditional laws over the whole strike grid. A change to K
  // only needs a new evaluation at K. Changing the GBM volatility reuses
  // both MC samples and both standard errors.
  let last
  function prepare(d) {
    if (last?.source === d) return last
    const n = d.forward.length
    const logF = new Float64Array(n),
      sd = new Float64Array(n)
    for (let i = 0; i < n; i++) {
      logF[i] = Math.log(d.forward[i])
      sd[i] = Math.sqrt(d.residual[i])
    }
    return (last = { source: d, logF, sd, byStrike: new Map() })
  }
  function conditionalAt(laws, k) {
    const {
      source: { forward },
      sd,
      logF,
      byStrike
    } = laws
    if (byStrike.has(k)) return byStrike.get(k)
    const logK = Math.log(k),
      n = forward.length
    let avg = 0,
      m2 = 0
    for (let i = 0; i < n; i++) {
      const value = payoff(forward[i], sd[i], k, logF[i], logK)
      const delta = value - avg
      avg += delta / (i + 1)
      m2 += delta * (value - avg)
    }
    const result = { avg, se: n > 1 && avg > 0 ? Math.sqrt(m2 / (n * (n - 1))) : null }
    if (byStrike.size >= 1024) byStrike.clear()
    byStrike.set(k, result)
    return result
  }
  function compare(p, d, strikes, sigmaOverride = null) {
    const result = curve(p, d.endS, strikes, sigmaOverride)
    const discount = Math.exp(-(p.rate ?? 0) * p.T),
      laws = prepare(d)
    const fixed = d.residual.every(x => x === 0)
    for (const row of result.rows) {
      if (fixed) {
        // The same deterministic conditional payoff on every paired path.
        row.conditional = row.heston
        row.conditionalSE = row.se
      } else {
        const v = conditionalAt(laws, row.k)
        row.conditional = discount * v.avg
        row.conditionalSE = v.se == null ? null : discount * v.se
      }
      row.conditionalGap = row.conditional - row.gbm
    }
    return result
  }
  return { curve, compare }
})()
