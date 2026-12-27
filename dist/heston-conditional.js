// The fitted law belongs to the paired terminal sample, not the viewport.
// Both conditioning directions use the same joint estimate.
const HestonConditional = (() => {
  const size = 81,
    last = size - 1,
    cache = new WeakMap()
  const mix = (a, b, t) => a + (b - a) * t
  function axis(values, variance) {
    const order = Uint32Array.from(values, (_, i) => i).sort((a, b) => values[a] - values[b])
    const n = order.length
    function quantile(p) {
      if (!n || !Number.isFinite(p) || p < 0 || p > 100) return null
      const t = ((n - 1) * p) / 100,
        i = Math.floor(t)
      return mix(values[order[i]], values[order[Math.min(n - 1, i + 1)]], t - i)
    }
    const lo = quantile(1) ?? 0,
      hi = quantile(99) ?? 0
    const min = quantile(0) ?? 0,
      max = quantile(100) ?? 0
    const fixed = max === min,
      span = hi - lo || max - min || Math.max(0.25 * max, 1e-4)
    // Pad the central 98% rather than setting the resolution by the single
    // most extreme path. Use a shifted V axis only when far from its boundary.
    // The artificial origin must be more than four kernel widths below all V.
    const upper = hi + 0.28 * span
    const lower = Math.max(
      0,
      variance ? Math.min(lo - 0.28 * span, min - 0.56 * (upper - min)) : lo - 0.28 * span
    )
    const dx = (upper - lower) / last
    const x = Float64Array.from({ length: size }, (_, i) => lower + i * dx)
    return { values, order, n, lo, hi, min, max, fixed, quantile, lower, upper, x, dx }
  }
  function empty(level, count = null) {
    return {
      level,
      count,
      pdf: null,
      mean: null,
      sd: null,
      q10: null,
      q50: null,
      q90: null,
      peak: 0,
      marginal: null
    }
  }
  function integral(a, dx) {
    let sum = (a[0] + a[last]) / 2
    for (let i = 1; i < last; i++) sum += a[i]
    return sum * dx
  }
  // Each segment of the plotted PDF is linear. Integrate its mass and
  // moments, and invert that segment's quadratic CDF for the quantiles.
  function summarize(axis, pdf, level, count = null, marginal = null) {
    const { x, dx } = axis
    const norm = integral(pdf, dx)
    if (!(norm > 0 && Number.isFinite(norm))) return null
    let peak = 0,
      mean = 0,
      second = 0,
      cdf = 0,
      k = 0
    const q = [0.1, 0.5, 0.9]
    for (let i = 0; i < size; i++) {
      pdf[i] /= norm
      peak = Math.max(peak, pdf[i])
      if (!i) continue
      const a = pdf[i - 1],
        b = pdf[i],
        mass = ((a + b) * dx) / 2
      // Work in grid units around the left edge to retain precision at low ξ.
      const u = i - 1,
        m1 = (dx * (a + 2 * b)) / 6
      mean += u * mass + m1
      second += u * u * mass + 2 * u * m1 + (dx * (a + 3 * b)) / 12
      while (k < 3 && mass > 0 && q[k] <= cdf + mass) {
        const target = Math.max(0, (q[k] - cdf) / dx)
        const denom = a + Math.sqrt(Math.max(0, a * a + 2 * (b - a) * target))
        q[k++] = x[u] + dx * (denom ? (2 * target) / denom : 0)
      }
      cdf += mass
    }
    return {
      level,
      pdf,
      mean: x[0] + dx * mean,
      sd: dx * Math.sqrt(Math.max(0, second - mean * mean)),
      q10: q[0],
      q50: q[1],
      q90: q[2],
      peak,
      marginal,
      count
    }
  }
  function point(value, level, count = null) {
    return { ...empty(level, count), mean: value, sd: 0, q10: value, q50: value, q90: value }
  }
  // Match joint()'s linear deposition and Gaussian bandwidth, but only on
  // the outcome axis. Band endpoints are empirical ranks, not KDE quantiles.
  function group(outcome, condition, p1, p2) {
    const { n, order, values } = condition
    const start = (n * p1) / 100,
      end = (n * p2) / 100,
      count = end - start
    if (!n || !(0 <= p1 && p1 < p2 && p2 <= 100)) return null
    if (outcome.fixed) return point(outcome.min, null, count)
    const width = Math.max(1.1, (last / 6) * Math.max(n, 100) ** (-1 / 6))
    const r = Math.ceil(4 * width),
      pad = r + 1
    const bins = new Float64Array(size + 2 * pad),
      pdf = new Float64Array(size)
    function add(u, w) {
      const i = Math.floor(u)
      if (i < 0 || i + 1 >= bins.length) return
      bins[i] += (1 - (u - i)) * w
      bins[i + 1] += (u - i) * w
    }
    for (let i = 0; i < end; ) {
      let j = i + 1
      while (j < n && values[order[j]] === values[order[i]]) j++
      // Fractional ranks include exactly the selected probability mass.
      // Split ties equally, especially for many zero QE variance endpoints.
      const weight = (Math.min(j, end) - Math.max(i, start)) / (j - i)
      if (weight > 0)
        for (let k = i; k < j; k++) {
          const value = outcome.values[order[k]]
          add(pad + (value - outcome.lower) / outcome.dx, weight)
          add(pad - (value + outcome.lower) / outcome.dx, weight)
        }
      i = j
    }
    for (let t = -r; t <= r; t++) {
      const w = Math.exp(-0.5 * (t / width) ** 2)
      for (let i = 0; i < size; i++) pdf[i] += w * bins[i + pad + t]
    }
    return summarize(outcome, pdf, null, count)
  }
  // Integrate the linear segments used to draw the density. A crop affects
  // neither the normalization nor the probability of the requested interval.
  function area(x, row, a, b) {
    if (!row || row.mean === null || !(a < b)) return null
    if (!row.pdf) return +(row.mean > a && row.mean < b)
    let mass = 0
    for (let i = 1; i < x.length; i++) {
      const l = Math.max(x[i - 1], a),
        r = Math.min(x[i], b)
      if (r <= l) continue
      const y = u => mix(row.pdf[i - 1], row.pdf[i], (u - x[i - 1]) / (x[i] - x[i - 1]))
      mass += (r - l) * (y(l) + y(r)) * 0.5
    }
    return Math.min(1, Math.max(0, mass))
  }
  function fit(d) {
    const s = axis(d.endS, false),
      v = axis(d.endV, true)
    const shifted = v.lower ? Float64Array.from(v.values, u => u - v.lower) : v.values
    const joint =
      s.n >= 20 && !s.fixed && !v.fixed
        ? HestonDensity.joint(s.values, shifted, s.lower, s.upper, v.upper - v.lower, size).grid
        : null
    return { s, v, joint }
  }
  function project(fit, reverse) {
    const outcome = reverse ? fit.v : fit.s,
      condition = reverse ? fit.s : fit.v
    const { x, dx } = outcome,
      { lo, hi, n, quantile } = condition
    const rows = [],
      bands = new Map()
    const status =
      n < 20
        ? 'sparse'
        : outcome.fixed
          ? 'fixed-outcome'
          : condition.fixed
            ? 'fixed-condition'
            : !(hi > lo)
              ? 'sparse'
              : 'ok'
    const joint = fit.joint
    const at = (i, j) => joint[reverse ? i * size + j : j * size + i]
    const marginal = new Float64Array(size)
    let threshold = 0
    if (joint) {
      for (let j = 0; j < size; j++) {
        let sum = 0.5 * (at(0, j) + at(last, j))
        for (let i = 1; i < last; i++) sum += at(i, j)
        marginal[j] = sum * dx
      }
      threshold = 0.005 * Math.max(...marginal)
    }
    const unconditional = group(outcome, condition, 0, 100) || empty(null, n)
    function band(p1, p2) {
      if (n < 20) return null
      if (p1 === 0 && p2 === 100) return unconditional
      const key = p1 + '|' + p2
      if (!bands.has(key)) {
        if (bands.size >= 12) bands.clear()
        bands.set(key, group(outcome, condition, p1, p2))
      }
      return bands.get(key)
    }
    // A raw interval selects whole pairs, including all tied values strictly
    // between its endpoints. Only the displayed density uses smoothing.
    function interval(a, b, c, d) {
      let first = 0,
        last = 0,
        hits = 0
      for (let i = 0; i < n; i++) {
        const y = condition.values[i],
          z = outcome.values[i]
        if (y <= a) first++
        if (y < b) last++
        if (y > a && y < b && z > c && z < d) hits++
      }
      const count = Math.max(0, last - first)
      const row = count >= 20 ? group(outcome, condition, (100 * first) / n, (100 * last) / n) : null
      return { row, count, hits }
    }
    function slice(level) {
      if (!Number.isFinite(level) || level < lo || level > hi || status === 'sparse') return null
      if (status === 'fixed-outcome') return point(outcome.min, level)
      if (status === 'fixed-condition') return { ...unconditional, level }
      const t = Math.max(0, Math.min(last, (level - condition.lower) / condition.dx))
      const j = Math.min(last - 1, Math.floor(t)),
        fraction = t - j
      const m = mix(marginal[j], marginal[j + 1], fraction)
      if (!m || m < threshold) return null
      // Interpolate the joint density first. Mixing *normalized* curves here
      // would incorrectly assign equal importance to unequally likely slices.
      const pdf = new Float64Array(size)
      for (let i = 0; i < size; i++) pdf[i] = mix(at(i, j), at(i, j + 1), fraction)
      return summarize(outcome, pdf, level, null, m)
    }
    let peak = 0
    if (status === 'ok')
      for (let j = 0; j <= 48; j++) {
        const level = j === 48 ? hi : mix(lo, hi, j / 48)
        const row = slice(level) || empty(level)
        rows.push(row)
        peak = Math.max(peak, row.peak)
      }
    return {
      x,
      rows,
      peak,
      lo,
      hi,
      n,
      status,
      quantile,
      interval,
      percentile: p => slice(quantile(p)),
      slice,
      band,
      unconditional
    }
  }
  function build(d, reverse = false) {
    // Simulations return a fresh object on a model change. Angle and slice
    // adjustments reuse this fit and never consume another random number.
    if (!cache.has(d)) cache.set(d, fit(d))
    const data = cache.get(d),
      key = reverse ? 'variance' : 'price'
    return (data[key] ??= project(data, reverse))
  }
  return { build, area }
})()
