// Project a seeded Heston sample onto a one-factor diffusion. The local process
// only sees the fitted surface and a separate bank of normal innovations.
const LocalModel = (() => {
  const mid = 120,
    size = 2 * mid + 1,
    cellsPerSD = 12
  const blend = (a, b, f) => a + (b - a) * f
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi))

  // A separate Box–Muller stream, indexed by (path,step), preserves shocks
  // across parameter changes and when a prefix of the time grid is requested.
  let bank
  function normals(n, steps, seed) {
    const same = bank && bank.seed === seed && bank.steps === steps
    const first = same ? bank.z.length : 0
    if (first >= n * steps) return bank.z
    // Preserve the stream position at the end of the last complete normal
    // pair, so increasing N only needs new draws for the added paths.
    let state = same ? bank.state : (seed ^ 0x6831f2a5) >>> 0
    const z = new Float32Array(Math.max(Math.ceil(n / 256) * 256 * steps, Math.min(10000 * steps, 2 * first)))
    if (same) z.set(bank.z)
    function uniform() {
      // Mix successive Weyl sequence values before mapping to (0,1).
      state = (state + 0x9e3779b9) >>> 0
      let x = Math.imul(state ^ (state >>> 16), 0x21f0aaad)
      x = Math.imul(x ^ (x >>> 15), 0x735a2d97)
      return (((x ^ (x >>> 15)) >>> 0) + 0.5) / 4294967296
    }
    for (let i = first; i < z.length; i += 2) {
      const radius = Math.sqrt(-2 * Math.log(uniform())),
        angle = 2 * Math.PI * uniform()
      z[i] = radius * Math.cos(angle)
      z[i + 1] = radius * Math.sin(angle)
    }
    bank = { seed, steps, z, state }
    return z
  }

  // Linear interpolation within a cell of the binned empirical CDF.
  function rank(count, target) {
    for (let i = 0; i < size; i++) {
      if (count[i] >= target) return i - 0.5 + target / count[i]
      target -= count[i]
    }
    return size - 1
  }

  // Bin each (S_t, V_t) as it is simulated. Retain two sums per bin instead
  // of two full histories per path. Use the same rounded stock prices as
  // Heston so ties and bin boundaries are identical between chapters.
  function collect(p) {
    const times = [0],
      bins = []
    const logSpot = Math.log(p.spot),
      carry = p.rate - p.dividend
    function initialize(steps, dt) {
      for (let j = 1; j <= steps; j++) {
        const t = j === steps ? p.T : j * dt
        const area = HestonModel.meanArea(p, t)
        // Center at the exact expected log stock. sqrt(E[I_t]) is a scale
        // comparable across dates, rather than the log-return SD.
        const center = logSpot + carry * t - 0.5 * area,
          scale = cellsPerSD / Math.sqrt(area)
        times[j] = t
        bins[j] = { center, scale, count: new Float64Array(size), sum: new Float64Array(size) }
      }
    }
    function observe(price, variance, dt) {
      if (!bins.length) initialize(price.length - 1, dt)
      for (let j = 1; j < price.length; j++) {
        const { center, scale, count, sum } = bins[j]
        const x = clamp(mid + (Math.log(price[j]) - center) * scale, 0, size - 1)
        const k = Math.min(size - 2, Math.floor(x)),
          w = x - k
        count[k] += 1 - w
        count[k + 1] += w
        sum[k] += (1 - w) * variance[j]
        sum[k + 1] += w * variance[j]
      }
    }
    const { steps, dt, endS } = HestonModel.simulate(p, observe)
    return { times, bins, steps, dt, endH: endS }
  }

  function calibrate(p, bins, times, deterministic) {
    const grid = []
    // Kernel bandwidth in standardized log-price units, with an N^(-1/5)
    // dependence. A wider kernel in the wings stabilizes sparsely visited levels.
    const width = cellsPerSD * 1.05 * p.N ** -0.2
    // The same kernels apply to every date. Precompute the wing blend
    // once, leaving only weighted sums in the inner regression loop.
    const outer = 2.5 * cellsPerSD
    const kernels = Array.from({ length: outer + 1 }, (_, i) => {
      const wing = clamp((i / cellsPerSD - 1.25) / 1.25, 0, 1)
      const radius = Math.ceil(4 * width * (wing ? 1.6 : 1))
      const weights = new Float64Array(radius + 1)
      for (let j = 0; j <= radius; j++) {
        const narrow = j <= Math.ceil(4 * width) ? Math.exp(-0.5 * (j / width) ** 2) : 0
        weights[j] = blend(narrow, Math.exp(-0.5 * (j / (1.6 * width)) ** 2), wing)
      }
      return weights
    })
    for (let j = 1; j < times.length; j++) {
      const t = times[j],
        { center, scale, count, sum } = bins[j]
      const mean = HestonModel.meanV(p, t),
        sd = Math.sqrt(HestonModel.varianceV(p, t))
      const prev = grid[j - 1],
        alpha = Math.max(1 / j, -Math.expm1(-(t - times[j - 1]) / 0.06))
      const smooth = (old, x) => (prev ? blend(old, x, alpha) : x)
      const lo = smooth(prev?.lo, rank(count, 0.01 * p.N)),
        hi = smooth(prev?.hi, rank(count, 0.99 * p.N))
      const row = { center, scale, mean, sd, lo, hi }
      grid[j] = row
      if (deterministic) continue
      const variance = (row.variance = new Float64Array(size))
      const left = Math.max(0, Math.floor(rank(count, 0.002 * p.N)))
      const right = Math.min(size - 1, Math.ceil(rank(count, 0.998 * p.N)))
      for (let k = left; k <= right; k++) {
        // Gaussian-weighted linear regression on the neighboring bins. The
        // intercept estimates E[V_t|S_t=s]. Fall back to a weighted mean if
        // fitting a slope is ill-conditioned or would give negative variance.
        let n = 0,
          x = 0,
          xx = 0,
          y = 0,
          xy = 0
        const weights = kernels[Math.min(outer, Math.abs(k - mid))]
        const first = Math.max(0, k - weights.length + 1),
          last = Math.min(size - 1, k + weights.length - 1)
        for (let m = first; m <= last; m++) {
          const a = m - k,
            weight = weights[Math.abs(a)]
          const mass = weight * count[m],
            value = weight * sum[m]
          n += mass
          x += mass * a
          xx += mass * a * a
          y += value
          xy += value * a
        }
        const det = n * xx - x * x,
          fit = det > 1e-8 * n * n ? (y * xx - x * xy) / det : -1
        let v = fit >= 0 ? fit : n > 1e-8 ? y / n : mean
        // Smooth the standardized deviation, not the whole level. This avoids
        // lagging the deterministic mean as variance reverts quickly toward θ.
        if (prev) {
          const old = mean + ((prev.variance[k] - prev.mean) * sd) / prev.sd
          v = blend(old, v, alpha)
        }
        variance[k] = Math.max(0, v)
      }
      variance.fill(variance[left], 0, left)
      variance.fill(variance[right], right + 1)
    }
    return grid
  }

  function interpolate(row, logPrice) {
    const x = clamp(mid + (logPrice - row.center) * row.scale, 0, size - 1)
    const k = Math.min(size - 2, Math.floor(x))
    return blend(row.variance[k], row.variance[k + 1], x - k)
  }

  function project(p, times, grid, deterministic) {
    const z = normals(p.N, p.steps, p.seed),
      logs = new Float64Array(p.N).fill(Math.log(p.spot))
    const carry = p.rate - p.dividend
    for (let j = 0; j < times.length - 1; j++) {
      const t = times[j],
        dt = times[j + 1] - t,
        drift = carry * dt
      const exact = deterministic ? HestonModel.meanArea(p, t + dt) - HestonModel.meanArea(p, t) : 0
      for (let i = 0, k = j; i < p.N; i++, k += p.steps) {
        const iv = deterministic ? exact : dt * (j ? interpolate(grid[j], logs[i]) : p.v0)
        logs[i] += drift - 0.5 * iv + Math.sqrt(iv) * z[k]
      }
    }
    for (let i = 0; i < p.N; i++) logs[i] = Math.exp(logs[i])
    return logs
  }

  let lastKey, last
  function solve(params) {
    // Strike, camera, display ranges and other presentation state cannot alter
    // the sample or force another fit. Copy inputs so returned functions remain
    // valid if the caller subsequently changes a control on the same object.
    const {
      N,
      steps,
      T,
      v0,
      theta,
      kappa,
      xi,
      rho,
      spot,
      seed = 637,
      rate = 0,
      dividend = 0,
      progress = false
    } = params
    const p = { N, steps, T, v0, theta, kappa, xi, rho, spot, seed, rate, dividend, progress }
    const key = Object.values(p).join('|')
    if (key === lastKey) return last
    const { steps: used, dt, endH, times, bins } = collect(p)
    const deterministic = xi < 1e-8
    const grid = calibrate(p, bins, times, deterministic)
    const endL = project(p, times, grid, deterministic)
    function at(t, read, start) {
      if (t <= 0) return start
      if (t >= T) return read(grid[used])
      const k = Math.min(used - 1, Math.floor(t / dt))
      const w = (t - times[k]) / (times[k + 1] - times[k])
      return blend(k ? read(grid[k]) : start, read(grid[k + 1]), w)
    }
    function variance(t, s) {
      if (t <= 0) return v0
      if (deterministic) return HestonModel.meanV(p, Math.min(t, T))
      const x = Math.log(Math.max(0, s))
      return at(t, row => interpolate(row, x), v0)
    }
    function support(t) {
      const edge = k => at(t, row => Math.exp(row.center + (row[k] - mid) / row.scale), spot)
      return [edge('lo'), edge('hi')]
    }
    const area = HestonModel.meanArea(p)
    last = {
      times,
      steps: used,
      dt,
      endH,
      endL,
      area,
      sigma: Math.sqrt(area / T),
      support,
      variance,
      local: (t, s) => Math.sqrt(variance(t, s))
    }
    lastKey = key
    return last
  }
  return { solve }
})()
