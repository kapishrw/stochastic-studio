// Seeded Heston simulation. State is private to this script, including the common
// random numbers used when a sweep revisits the same (path, step) pair.
const HestonModel = (() => {
  // Acklam's inverse normal approximation. Using a single uniform quantile for
  // both QE branches avoids resampling a path when its variance crosses branches.
  function normal(p) {
    if (p < 0.02425 || p > 0.97575) {
      const t = Math.sqrt(-2 * Math.log(Math.min(p, 1 - p)))
      const z =
        (((((-0.007784894002430293 * t - 0.3223964580411365) * t - 2.400758277161838) * t -
          2.549732539343734) *
          t +
          4.374664141464968) *
          t +
          2.938163982698783) /
        ((((0.007784695709041462 * t + 0.3224671290700398) * t + 2.445134137142996) * t + 3.754408661907416) *
          t +
          1)
      return p < 0.5 ? z : -z
    }
    const q = p - 0.5,
      t = q * q
    return (
      (q *
        (((((-39.69683028665376 * t + 220.9460984245205) * t - 275.9285104469687) * t + 138.357751867269) *
          t -
          30.66479806614716) *
          t +
          2.506628277459239)) /
      (((((-54.47609879822406 * t + 161.5858368580409) * t - 155.6989798598866) * t + 66.80131188771972) * t -
        13.28068155288572) *
        t +
        1)
    )
  }

  let cache
  function shocks(n, steps, seed, calls) {
    const same = cache && cache.seed === seed && cache.calls === calls && cache.stride === steps
    if (!same || cache.rows < n) {
      // Grow geometrically up to the Studio's sample limit. Preserve the
      // existing rows when a count sweep asks for a slightly larger prefix.
      const first = same ? cache.rows : 0
      const rows = Math.max(n, Math.min(10000, Math.max(Math.ceil(n / 256) * 256, 2 * first))),
        cells = rows * steps
      const zv = new Float32Array(cells),
        zp = new Float32Array(calls ? rows : cells),
        tail = new Float32Array(cells)
      if (same) {
        zv.set(cache.zv)
        zp.set(cache.zp)
        tail.set(cache.tail)
      }
      // Independent streams for each row keep every path stable across draw caps,
      // sample sizes, and changes in the number of time increments.
      let state
      function uniform() {
        state = (state + 0x6d2b79f5) >>> 0
        let t = Math.imul(state ^ (state >>> 15), 1 | state)
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
        return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296
      }
      for (let i = first, k = first * steps; i < rows; i++) {
        state = (seed ^ Math.imul(i, 0x9e3779b9)) >>> 0
        for (let j = 0; j < steps; j++, k++) {
          const u = uniform()
          zv[k] = normal(u)
          // The two views consume the same variance stream. Call pricing
          // needs just one independent stock draw for the entire path.
          if (!calls) zp[k] = normal(uniform())
          else if (!j) zp[i] = normal(uniform())
          else state = (state + 0x6d2b79f5) >>> 0
          tail[k] = 1 - u
        }
      }
      cache = { seed, stride: steps, rows, zv, zp, tail, calls }
    }
    return cache
  }

  // Risk-neutral reference quantities, shared by the equations, curves and statistics.
  const meanV = (p, t = p.T) => p.theta + (p.v0 - p.theta) * Math.exp(-p.kappa * t)
  // Cross-sectional Var(V_t) for a fixed V_0. Use expm1 near the common starting point.
  function varianceV(p, t = p.T) {
    const loss = -Math.expm1(-p.kappa * t)
    return ((p.xi * p.xi * loss) / p.kappa) * (p.v0 * Math.exp(-p.kappa * t) + (p.theta * loss) / 2)
  }
  const meanS = (p, t = p.T) => p.spot * Math.exp((p.rate - p.dividend) * t)
  const meanArea = (p, t = p.T) => p.theta * t + ((p.v0 - p.theta) * -Math.expm1(-p.kappa * t)) / p.kappa
  const diffusion = (xi, V) => xi * Math.sqrt(V)
  const independentWeight = rho => Math.sqrt(Math.max(0, 1 - rho * rho))
  // The local volatility fit can consume each completed history immediately.
  // The observer borrows a single scratch row, overwritten on the next path.
  function simulate(
    {
      N,
      draw,
      steps: grid,
      seed,
      T,
      v0,
      kappa,
      theta,
      xi,
      rho,
      spot,
      rate = 0,
      dividend = 0,
      progress = false,
      trace = -1,
      calls = false
    },
    observePath
  ) {
    if (observePath && calls) throw new Error('Terminal calls have no price history')
    if (observePath) draw = 1
    draw = calls ? 0 : Math.min(draw, N)
    const dt = (progress ? 3 : T) / grid
    const steps = progress ? Math.max(1, Math.ceil(T / dt - 1e-12)) : grid
    const price = new Float64Array(draw * (steps + 1)),
      variance = new Float64Array(price.length)
    const endS = new Float64Array(N),
      endV = new Float64Array(N)
    const { zv, zp, tail } = shocks(N, grid, seed, calls)
    const forward = calls ? new Float64Array(N) : null,
      residual = calls ? new Float64Array(N) : null
    const q = independentWeight(rho)
    const deterministic = xi < 1e-8
    if (calls && deterministic) {
      // In this limit there is only one variance history. Its integrated
      // variance is known exactly, including in time progression mode.
      const p = { T, spot, rate, dividend, kappa, theta, v0 }
      const F = meanS(p),
        area = meanArea(p),
        sd = Math.sqrt(area)
      forward.fill(F)
      residual.fill(area)
      endV.fill(meanV(p))
      for (let i = 0; i < N; i++) endS[i] = F * Math.exp(sd * zp[i] - 0.5 * area)
      return { price, variance, endS, endV, steps, dt, forward, residual }
    }
    function interval(h) {
      const loss = -Math.expm1(-kappa * h),
        base = theta * loss
      return {
        h,
        carry: (rate - dividend) * h,
        decay: 1 - loss,
        base,
        clock: loss / kappa,
        dispersion: (xi * xi * loss) / kappa,
        residual: q * q * h * 0.5,
        A: deterministic ? 0 : (rho * (1 + kappa * h * 0.5)) / xi - rho * rho * h * 0.25
      }
    }
    const full = interval(dt)
    const final = progress && Math.abs(T - steps * dt) > 1e-12 ? interval(T - (steps - 1) * dt) : full
    // A selected cloud point may be outside the prefix. Use the final display
    // slot for that history while keeping every endpoint in simulation order.
    const pinned = trace >= draw && trace < N && draw > 0
    for (let i = 0; i < N; i++) {
      const slot = observePath ? 0 : pinned && i === trace ? draw - 1 : i
      let x = v0,
        logReturn = 0,
        logVariance = 0,
        k = i * grid,
        out = slot * (steps + 1)
      if (slot < draw) {
        price[out] = spot
        variance[out] = x
      }
      for (let j = 1; j <= steps; j++, k++) {
        const c = j === steps ? final : full
        const m = x * c.decay + c.base
        if (deterministic) {
          // Exact integrated variance for the deterministic mean-reverting limit.
          const iv = theta * c.h + (x - theta) * c.clock
          logReturn += c.carry - iv * 0.5 + Math.sqrt(iv) * (rho * zv[k] + q * zp[k])
          x = m
        } else {
          // Andersen QE-M, equal weights on the two ends of the interval.
          // Conditional variance s² = (m - base/2) ξ² (1-exp(-κh))/κ.
          const scale = (c.dispersion * (m - 0.5 * c.base)) / m,
            psi = scale / m,
            A = c.A
          let next, logM
          if (psi < 1.5) {
            // Equivalent to a(b+Z)² without dividing by a near-zero ψ.
            const a = (0.5 * scale) / (1 + Math.sqrt(1 - 0.5 * psi)),
              center = m - a
            const z = Math.sqrt(center) + Math.sqrt(a) * zv[k]
            next = z * z
            logM = (A * center) / (1 - 2 * A * a) - 0.5 * Math.log1p(-2 * A * a)
          } else {
            // Atom at zero with an exponential tail of mean d when positive.
            const d = 0.5 * (m + scale),
              mass = m / d
            next = tail[k] >= mass ? 0 : d * Math.log(mass / tail[k])
            logM = Math.log1p((A * m) / (1 - A * d))
          }
          // logM = log E[exp(A V_next) | V]. Subtracting it and the
          // conditional normal correction preserves expected forward prices.
          const iv = c.residual * (x + next)
          if (calls) {
            // Conditional on the variance grid the independent log shocks
            // are Gaussian. Sum their variances and the QE-M log forwards.
            logReturn += c.carry + A * next - logM
            logVariance += iv
          } else logReturn += c.carry + A * next - logM - 0.5 * iv + Math.sqrt(iv) * zp[k]
          x = next
        }
        if (slot < draw) {
          out++
          price[out] = spot * Math.exp(logReturn)
          variance[out] = x
        }
      }
      if (observePath) observePath(price, variance, dt)
      endV[i] = x
      if (calls) {
        forward[i] = spot * Math.exp(logReturn)
        residual[i] = logVariance
        endS[i] = forward[i] * Math.exp(Math.sqrt(logVariance) * zp[i] - 0.5 * logVariance)
      } else endS[i] = spot * Math.exp(logReturn)
    }
    if (observePath) return { endS, endV, steps, dt }
    if (calls) return { price, variance, endS, endV, steps, dt, forward, residual }
    return { price, variance, endS, endV, steps, dt }
  }
  return { simulate, meanV, varianceV, meanS, meanArea, diffusion, independentWeight }
})()
