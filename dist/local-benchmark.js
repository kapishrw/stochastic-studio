// Deterministic European call prices under continuous-time Heston.
// X = log(S_T / F), F = S₀ exp((r − δ)T).  On the Lewis contour u − i/2,
// E[exp((1/2 + iu)X)] exists even when higher stock moments do not.
const LocalBenchmark = (() => {
  const h = 1 / 8,
    maxTerms = 32768
  let lastKey, lastKernel

  // The zero-variance-shock limit is lognormal with deterministic integrated
  // variance. This positive-term series evaluates the standard normal CDF.
  function cdf(x) {
    if (Math.abs(x) >= 8.3) return x > 0 ? 1 : 0
    let sum = x,
      term = x
    for (let j = 3; j < 400; j += 2) {
      term *= (x * x) / j
      const prev = sum
      sum += term
      if (sum === prev) break
    }
    return 0.5 + (Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI)) * sum
  }

  // Integrate the even real part by the trapezoid rule. Mesh spacing h
  // periodizes exp(-|x|/2) at 2π/h, giving a price alias error at most
  // discount*(F+K)/(exp(π/h)-1). Increase the cutoff until successive
  // frequency blocks have negligible, rapidly decreasing absolute mass.
  function kernel(T, v0, theta, kappa, xi, rho) {
    const key = [T, v0, theta, kappa, xi, rho].join('/')
    if (key === lastKey) return lastKernel
    lastKey = key
    lastKernel = null
    const re = [],
      im = [],
      xi2 = xi * xi,
      br = kappa - 0.5 * rho * xi
    let mass = 0,
      previous = Infinity,
      end = 64
    for (let j = 0; j < maxTerms; j++) {
      const u = j * h,
        w = u * u + 0.25,
        bi = -rho * xi * u
      // b = κ − ρξ(1/2 + iu), d = sqrt(b² + ξ²w) with Re d > 0.
      const x = br * br + xi2 * (0.25 + (1 - rho * rho) * u * u),
        y = 2 * br * bi
      const dr = Math.sqrt((Math.hypot(x, y) + x) / 2),
        di = y / (2 * dr)
      // Compute m = (b − d)/ξ² = −w/(b+d) to avoid cancellation for small ξ.
      const r = br + dr,
        s = bi + di,
        scale = w / (r * r + s * s),
        mr = -r * scale,
        mi = s * scale
      // A = (1 − exp(−dT))/(2d), R = 1 + ξ² m A.
      const z = Math.exp(-dr * T),
        half = Math.sin(0.5 * di * T)
      const er = -Math.expm1(-dr * T) + 2 * z * half * half,
        ei = z * Math.sin(di * T)
      const denom = 2 * (dr * dr + di * di),
        ar = (er * dr + ei * di) / denom,
        ai = (ei * dr - er * di) / denom
      const qr = xi2 * (mr * ar - mi * ai),
        qi = xi2 * (mr * ai + mi * ar)
      const rr = 1 + qr,
        mod2 = rr * rr + qi * qi
      const logMod2 = mod2 < 0.5 ? Math.log(mod2) : Math.log1p(2 * qr + qr * qr + qi * qi)
      // log φ = κθ (mT − 2 log(R)/ξ²) − V₀ w A/R.
      const magnitude = kappa * theta * (mr * T - logMod2 / xi2) - (v0 * w * (ar * rr + ai * qi)) / mod2
      const phase =
        kappa * theta * (mi * T - (2 * Math.atan2(qi, rr)) / xi2) - (v0 * w * (ai * rr - ar * qi)) / mod2
      if (!Number.isFinite(magnitude + phase) || magnitude > 1e-9) return null
      const weight = ((j === 0 ? 0.5 : 1) * h * Math.exp(magnitude)) / (Math.PI * w)
      re.push(weight * Math.cos(phase))
      im.push(weight * Math.sin(phase))
      mass += weight
      if (j + 1 === end) {
        if (mass < 1e-11 && (mass === 0 || mass < 0.3 * previous)) {
          return (lastKernel = { re: Float64Array.from(re), im: Float64Array.from(im) })
        }
        previous = mass
        mass = 0
        end *= 2
      }
    }
    // Perfect correlation and high variance shocks can give a slowly decaying
    // transform. Return no benchmark instead of drawing a truncated curve.
    return null
  }

  function curve(p, strikes) {
    const { spot, T, rate = 0, dividend = 0, v0, theta, kappa, xi, rho } = p
    if (
      ![spot, T, rate, dividend, v0, theta, kappa, xi, rho].every(Number.isFinite) ||
      spot <= 0 ||
      T < 0 ||
      v0 < 0 ||
      theta < 0 ||
      kappa < 0 ||
      xi < 0 ||
      Math.abs(rho) > 1
    )
      return null
    const discount = Math.exp(-rate * T),
      F = spot * Math.exp((rate - dividend) * T)
    const area = kappa === 0 ? v0 * T : theta * T + (v0 - theta) * (-Math.expm1(-kappa * T) / kappa)
    const sd = Math.sqrt(Math.max(area, 0)),
      limit = xi < 1e-12 || !sd
    const grid = limit ? null : kernel(T, v0, theta, kappa, xi, rho)
    if (!limit && !grid) return null
    const prices = []
    for (const k of strikes) {
      if (!Number.isFinite(k)) return null
      const floor = Math.max(F - k, 0)
      if (k <= 0 || !sd) {
        prices.push(discount * floor)
        continue
      }
      const logM = Math.log(F / k)
      let value
      if (limit) {
        const d1 = logM / sd + 0.5 * sd,
          d2 = d1 - sd
        value = F * cdf(d1) - k * cdf(d2)
      } else {
        // Lewis inversion. The kernel is independent of strike and of the
        // simulation grid. A complex rotation advances exp(i u log(F/K)).
        const { re, im } = grid,
          cs = Math.cos(h * logM),
          sn = Math.sin(h * logM)
        let a = 1,
          b = 0,
          integral = 0
        for (let j = 0; j < re.length; j++) {
          integral += a * re[j] - b * im[j]
          const next = a * cs - b * sn
          b = b * cs + a * sn
          a = next
        }
        value = F - Math.sqrt(F * k) * integral
      }
      // Clip roundoff only. A larger no-arbitrage violation invalidates the grid.
      if (!Number.isFinite(value) || value < floor - 1e-6 || value > F + 1e-6) return null
      prices.push(discount * Math.max(floor, Math.min(F, value)))
    }
    return prices
  }
  return { curve }
})()
