// Chapter 05 terminal laws. Both views use variance (v), not its square root.
const HestonDensity = (() => {
  // Deposit observations onto a padded grid before applying the separable Gaussian.
  // Reflection at zero preserves the mass of paths which reach the variance boundary.
  function joint(endS, endV, sMin, sMax, vMax, n = 48) {
    const N = endS.length,
      grid = new Float64Array(n * n)
    if (!N) return { grid, peak: 0, inside: 0 }
    const dx = (sMax - sMin) / (n - 1),
      dy = vMax / (n - 1)
    const width = Math.max(1.1, ((n - 1) / 6) * Math.max(N, 100) ** (-1 / 6))
    const r = Math.ceil(4 * width),
      pad = r + 1,
      size = n + 2 * pad
    const weights = new Float64Array(2 * r + 1),
      mass = new Float64Array(size * size),
      rows = new Float64Array(size * n)
    let total = 0,
      inside = 0,
      peak = 0
    for (let i = -r; i <= r; i++) total += weights[i + r] = Math.exp(-0.5 * (i / width) ** 2)
    for (let i = 0; i < weights.length; i++) weights[i] /= total

    function deposit(x, y) {
      if (x < 0 || x >= size - 1 || y < 0 || y >= size - 1) return
      const i = Math.floor(x),
        j = Math.floor(y),
        u = x - i,
        w = y - j,
        k = j * size + i
      mass[k] += (1 - u) * (1 - w)
      mass[k + 1] += u * (1 - w)
      mass[k + size] += (1 - u) * w
      mass[k + size + 1] += u * w
    }
    for (let i = 0; i < N; i++) {
      const s = endS[i],
        v = endV[i]
      if (s >= sMin && s <= sMax && v >= 0 && v <= vMax) inside++
      const x = (s - sMin) / dx + pad,
        y = v / dy
      deposit(x, pad + y)
      if (y <= pad) deposit(x, pad - y)
      if (s + sMin <= pad * dx) {
        const mirror = pad - (s + sMin) / dx
        deposit(mirror, pad + y)
        if (y <= pad) deposit(mirror, pad - y)
      }
    }
    for (let j = 0; j < size; j++)
      for (let i = 0; i < n; i++) {
        let value = 0
        const k = j * size + i + 1
        for (let t = 0; t < weights.length; t++) value += weights[t] * mass[k + t]
        rows[j * n + i] = value
      }
    // Retain the original probability scale even as paths cross the plot limits.
    for (let k = 0; k < grid.length; k++) {
      let value = 0
      for (let t = 0; t < weights.length; t++) value += weights[t] * rows[k + (t + 1) * n]
      grid[k] = value / (N * dx * dy)
      if (grid[k] > peak) peak = grid[k]
    }
    return { grid, peak, inside }
  }

  // Lanczos expansion for log Gamma(1+x), x >= 0.
  const c = [
    676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406, 12.507343278686905,
    -0.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7
  ]
  function logGamma1(x) {
    let y = 0.99999999999980993
    for (let j = 0; j < c.length; j++) y += c[j] / (x + j + 1)
    return 0.9189385332046727 + (x + 0.5) * Math.log(x + 7.5) - (x + 7.5) + Math.log(y)
  }
  // Regularized lower gamma P(a,x) with g = exp(-x) x^a / Gamma(1+a).
  // Series on the left, continued fraction for the survival function on the right.
  function lower(a, x, g) {
    if (a === 0) return 1
    if (x < a + 1) {
      let term = 1,
        sum = 1
      for (let i = 1; i < 5000; i++) {
        term *= x / (a + i)
        sum += term
        if (term <= sum * 1e-15) break
      }
      return sum * g
    }
    let b = x + 1 - a,
      d = 1 / b,
      f = d,
      h = 1e300
    for (let i = 1; i < 1000; i++) {
      const u = i * (a - i)
      b += 2
      d = 1 / (u * d + b)
      h = b + u / h
      const ratio = h * d
      f *= ratio
      if (Math.abs(ratio - 1) < 1e-15) break
    }
    return 1 - a * g * f
  }
  // Large noncentrality / very small variance shock scale. Expand about the normal
  // limit with the exact standardized third and fourth CIR cumulants.
  function nearDeterministic(z, alpha, m) {
    const u = alpha + 2 * m,
      g3 = (2 * (alpha + 3 * m)) / u ** 1.5,
      g4 = (6 * (alpha + 4 * m)) / (u * u)
    const t = (z * z) / 2
    const normal =
      z === 0
        ? 0.5
        : 0.5 + 0.5 * Math.sign(z) * lower(0.5, t, Math.sqrt(2 / Math.PI) * Math.abs(z) * Math.exp(-t))
    const correction =
      (g3 / 6) * (z * z - 1) + (g4 / 24) * z * (z * z - 3) + ((g3 * g3) / 72) * z * (z ** 4 - 10 * z * z + 15)
    return normal - (Math.exp(-t) / Math.sqrt(2 * Math.PI)) * correction
  }
  function cir({ T, v0, kappa, theta, xi }, vMax, n = 48) {
    const bins = new Float64Array(n),
      decay = Math.exp(-kappa * T),
      loss = -Math.expm1(-kappa * T)
    const mean = theta * loss + v0 * decay,
      scale = 0.5 * xi * xi * (kappa ? loss / kappa : T)
    const sd = Math.sqrt(scale * (mean + v0 * decay))
    if (sd <= Number.EPSILON * mean || !sd) {
      if (mean <= vMax) bins[Math.min(n - 1, Math.floor((mean / vMax) * n))] = 1
      return bins
    }
    // v_T / scale | J ~ Gamma(alpha + J, 1), J ~ Poisson(m).
    // Start at the Poisson mode. Adjacent shapes need only a recurrence.
    const alpha = (2 * kappa * theta) / (xi * xi),
      m = (v0 * decay) / scale,
      mode = Math.floor(m)
    const shape = alpha + mode,
      large = alpha + m > 200000
    const up = [],
      down = []
    let norm = 1,
      logG
    if (!large) {
      logG = logGamma1(shape)
      for (let w = 1, j = mode; w > 1e-16 && m > 0; ) {
        w *= m / ++j
        norm += w
        up.push(w)
      }
      for (let w = 1, j = mode; w > 1e-16 && j > 0; ) {
        w *= j-- / m
        norm += w
        down.push(w)
      }
    }
    function cdf(v) {
      const z = (v - mean) / sd
      if (z < -12) return 0
      if (z > 12 && large) return 1
      if (large) return nearDeterministic(z, alpha, m)
      const x = v / scale
      if (!Number.isFinite(x)) return 1
      const base = Math.exp(shape * Math.log(x) - x - logG),
        central = lower(shape, x, base)
      let sum = central,
        p = central,
        g = base
      for (let i = 0; i < up.length; i++) {
        p -= g
        sum += p * up[i]
        g *= x / (shape + i + 1)
      }
      p = central
      g = base
      for (let i = 0; i < down.length; i++) {
        g *= (shape - i) / x
        p += g
        sum += p * down[i]
      }
      return sum / norm
    }
    let last = 0
    for (let j = 0; j < n; j++) {
      const prob = Math.max(last, Math.min(1, cdf(vMax * ((j + 1) / n))))
      bins[j] = prob - last
      if (prob === 1) break
      last = prob
    }
    return bins
  }
  return { joint, cir }
})()
