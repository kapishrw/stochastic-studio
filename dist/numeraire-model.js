// Qᴺ → Qᴹ for an arithmetic process X. The numeraires' loadings are
// proportional, while sx is the absolute diffusion coefficient of X.
const NumeraireModel = (() => {
  const steps = 256,
    drawCap = 160,
    cloudCap = 2000,
    maxN = 100000
  function theory({ tau, x, mu, sx, sm, sn, rho }) {
    const lambda = sm - sn
    // Canonicalize −0 for the signed drift and covariance readouts.
    const shift = rho * sx * lambda + 0
    const cov = shift * tau + 0
    return { lambda, shift, muM: mu + shift, exactN: x + mu * tau, exactM: x + (mu + shift) * tau, cov }
  }

  // Each grid column stores pairs (B, U). B drives X under Qᴺ and U is
  // independent. W = ρB + √(1−ρ²)U drives the change-of-measure weight.
  // This keeps every original X path unchanged when ρ alone moves.
  function uniformStream(seed) {
    let state = seed >>> 0
    return () => {
      state = (state + 0x6d2b79f5) >>> 0
      let a = Math.imul(state ^ (state >>> 15), 1 | state)
      a ^= a + Math.imul(a ^ (a >>> 7), 61 | a)
      return (((a ^ (a >>> 14)) >>> 0) + 0.5) / 4294967296
    }
  }

  // Keep the original seeded one-year endpoints, including the old sum
  // of 96 normals for the first 160 pairs. Both modes meet at one year.
  function fillYearOne(row, uniform, first) {
    for (let i = first; i < row.length / 2; i++) {
      const k = i < drawCap ? 96 : 1
      for (let j = 0; j < k; j++) {
        const r = Math.sqrt((-2 * Math.log(uniform())) / k),
          angle = 2 * Math.PI * uniform()
        row[2 * i] += r * Math.cos(angle)
        row[2 * i + 1] += r * Math.sin(angle)
      }
    }
  }

  // Extend year by year, then fill grid midpoints conditionally on their
  // neighbors. A seeded stream per date makes seeking order-independent.
  // Keep the full grid only for drawable paths. Other simulations need
  // just two adjacent dates per frame, with a bounded cache for the tree.
  function grid(seed, one, start, count) {
    const size = 2 * count,
      columns = new Map([
        [0, new Float64Array(size)],
        [steps, one.subarray(2 * start, 2 * start + size)]
      ])
    function column(j) {
      if (columns.has(j)) return columns.get(j)
      const annual = j % steps === 0,
        half = annual ? steps : j & -j
      const left = column(j - half),
        right = annual ? null : column(j + half)
      const sd = annual ? 1 : Math.sqrt(half / (2 * steps))
      const uniform = uniformStream((seed ^ Math.imul(j, 0x9e3779b1)) + Math.imul(2 * start, 0x6d2b79f5))
      const row = new Float64Array(size)
      for (let i = 0; i < size; i += 2) {
        const r = Math.sqrt(-2 * Math.log(uniform())) * sd,
          angle = 2 * Math.PI * uniform()
        row[i] = (annual ? left[i] : (left[i] + right[i]) * 0.5) + r * Math.cos(angle)
        row[i + 1] = (annual ? left[i + 1] : (left[i + 1] + right[i + 1]) * 0.5) + r * Math.sin(angle)
      }
      if (start && columns.size >= 24) {
        for (const key of columns.keys())
          if (key % steps) {
            columns.delete(key)
            break
          }
      }
      columns.set(j, row)
      return row
    }
    return column
  }
  let bank
  function draws(n, seed) {
    if (!bank || bank.seed !== seed) {
      const one = new Float64Array(2 * drawCap)
      const uniform = uniformStream(seed)
      fillYearOne(one, uniform, 0)
      bank = { seed, uniform, one, visible: grid(seed, one, 0, drawCap), size: drawCap }
    }
    if (n > bank.size) {
      // Grow geometrically. Continue the existing stream at the first new pair
      // so resampling a small data set need not generate 100,000 endpoints.
      const size = Math.min(maxN, 2 ** Math.ceil(Math.log2(n)))
      const next = new Float64Array(2 * size)
      next.set(bank.one)
      fillYearOne(next, bank.uniform, bank.size)
      bank.one = next
      bank.size = size
      bank.extra = grid(seed, bank.one, drawCap, bank.size - drawCap)
    }
    return bank
  }

  function simulate(p, { draw = drawCap, cloud = true } = {}) {
    const { n, seed, tau, x, mu, sx, rho, progress = true } = p
    if (!Number.isFinite(tau) || tau < 0 || tau > 3)
      throw new RangeError('Expected a horizon of 0 to 3 years')
    if (!Number.isInteger(n) || n < 1 || n > maxN) throw new RangeError('Expected 1 to 100,000 simulations')
    const model = theory(p)
    const { lambda, muM, exactN, exactM } = model
    const normals = draws(n, seed)
    // In progression each completed step is 1/256 year. Interpolate only
    // the last increment, matching its variance to the elapsed fraction.
    const step = progress ? tau * steps : steps,
      last = Math.ceil(step),
      full = Math.floor(step)
    const a = Math.sqrt(step - full),
      scale = progress ? 1 : Math.sqrt(tau)
    const q = Math.sqrt(Math.max(0, 1 - rho * rho)),
      correction = 0.5 * lambda * lambda * tau
    const times = Float64Array.from({ length: last + 1 }, (_, j) =>
      j === last ? tau : progress ? j / steps : (j * tau) / steps
    )
    const visible = Math.min(n, drawCap, draw)
    let left = normals.visible(full),
      right = normals.visible(last)
    const points = [],
      paths = [],
      endN = new Float64Array(n),
      weights = new Float64Array(n)
    let meanN = 0,
      meanM = 0,
      weighted = 0,
      avgL = 0,
      m2N = 0,
      m2M = 0,
      m2W = 0,
      cross = 0,
      sumL2 = 0
    for (let i = 0; i < n; i++) {
      if (i === drawCap) {
        left = normals.extra(full)
        right = normals.extra(last)
      }
      const k = 2 * (i < drawCap ? i : i - drawCap)
      const b = scale * (left[k] + a * (right[k] - left[k]))
      const u = scale * (left[k + 1] + a * (right[k + 1] - left[k + 1]))
      const w = rho * b + q * u
      const xn = exactN + sx * b,
        xm = exactM + sx * b
      // L = Z_T/Z_t. Average L X_T directly, without dividing by sample mean L.
      const L = Math.exp(lambda * w - correction),
        lx = L * xn
      endN[i] = xn
      weights[i] = L
      const count = i + 1,
        dn = xn - meanN,
        dm = xm - meanM,
        dw = lx - weighted
      meanN += dn / count
      meanM += dm / count
      weighted += dw / count
      avgL += (L - avgL) / count
      m2N += dn * (xn - meanN)
      m2M += dm * (xm - meanM)
      m2W += dw * (lx - weighted)
      cross += dn * (L - avgL)
      sumL2 += L * L
      if (cloud && i < cloudCap) points.push({ xn, xm, L })
      if (i < visible) {
        const path = { xn: new Float64Array(last + 1), xm: new Float64Array(last + 1) }
        path.xn[last] = xn
        path.xm[last] = xm
        paths.push(path)
      }
    }
    for (let j = 0; visible && j < last; j++) {
      const column = normals.visible(j),
        t = times[j]
      for (let i = 0; i < visible; i++) {
        const noise = sx * (scale * column[2 * i])
        paths[i].xn[j] = x + mu * t + noise
        paths[i].xm[j] = x + muM * t + noise
      }
    }
    // With common normals every direct Qᴹ draw differs by the same amount
    // cov = (μᴹ−μᴺ)τ. Thus the two sample means have identical standard errors.
    const se = m2 => (n > 1 ? Math.sqrt(Math.max(0, m2) / (n * (n - 1))) : 0)
    return {
      ...model,
      meanN,
      meanM,
      weighted,
      avgL,
      seN: se(m2N),
      seM: se(m2M),
      seW: se(m2W),
      sampleCov: cross / n,
      ess: Math.min(n, (n * avgL) ** 2 / sumL2),
      points,
      paths,
      times,
      endN,
      weights
    }
  }
  return { theory, simulate }
})()
if (typeof module !== 'undefined' && module.exports) module.exports = NumeraireModel
