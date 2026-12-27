// Shared chronological Brownian motion. The first year is shared with the original scaled
// sample. Each later year adds independent increments to the same history.
let gbBank = null
function gbNormals(state) {
  // A separate seeded stream per path or bridge node. Seeking and drawing
  // more paths consume no randomness from any previously displayed history.
  function uniform() {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296
  }
  let spare = null
  return () => {
    if (spare !== null) {
      const x = spare
      spare = null
      return x
    }
    const r = Math.sqrt(-2 * Math.log(uniform())),
      a = 2 * Math.PI * uniform()
    spare = r * Math.sin(a)
    return r * Math.cos(a)
  }
}
function gbMakeBank(sample) {
  const horizon = gbInputs.years[2],
    visible = sample.paths.length
  const normal = k => gbNormals((sample.seed ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0)
  const curves = sample.paths.map(({ p }, i) => {
    const row = new Float64Array(horizon * n + 1),
      next = normal(i)
    row.set(p)
    for (let j = n + 1; j < row.length; j++) row[j] = row[j - 1] + next() / Math.sqrt(n)
    return row
  })
  // The remaining individual histories are accessed by time or by path.
  // Generate columns by conditional midpoint sampling on demand.
  // Bounded caching keeps mobile memory independent of the number of seeks.
  const count = sample.ends.length - visible
  const years = [new Float64Array(count), Float64Array.from(sample.ends.slice(visible))]
  for (let y = 2; y <= horizon; y++) {
    const next = normal(visible + y * n)
    years.push(years[y - 1].map(x => x + next()))
  }
  const columns = new Map()
  function column(j) {
    if (j % n === 0) return years[j / n]
    if (columns.has(j)) return columns.get(j)
    const half = j & -j,
      left = column(j - half),
      right = column(j + half)
    const next = normal(visible + j),
      sd = Math.sqrt(half / (2 * n)),
      row = new Float64Array(count)
    for (let i = 0; i < count; i++) row[i] = (left[i] + right[i]) * 0.5 + sd * next()
    if (columns.size >= 64) columns.delete(columns.keys().next().value)
    columns.set(j, row)
    return row
  }
  // Jump to one normal within a midpoint stream without computing the
  // other 8,999. Use the same Box–Muller pairs and dyadic midpoint order as
  // column(), so any newly selected path agrees with all previous endpoints.
  function hiddenRow(i) {
    const offset = i - visible,
      skip = Math.imul(offset & ~1, 0x6d2b79f5)
    const row = new Float64Array(horizon * n + 1)
    for (let y = 1; y <= horizon; y++) row[y * n] = years[y][offset]
    for (let h = n / 2; h >= 1; h /= 2) {
      const sd = Math.sqrt(h / (2 * n))
      for (let j = h; j < horizon * n; j += h * 2) {
        const key = sample.seed ^ Math.imul(visible + j + 1, 0x9e3779b1)
        const next = gbNormals((key + skip) >>> 0)
        if (offset & 1) next()
        row[j] = (row[j - h] + row[j + h]) * 0.5 + sd * next()
      }
    }
    return row
  }
  return { sample, curves, column, hiddenRow, selected: new Map() }
}
function gbHistory(T) {
  if (gbBank?.sample !== prefix) gbBank = gbMakeBank(prefix)
  const bank = gbBank
  if (bank.last?.T === T && bank.last.N === N && bank.last.extra === extra) return bank.last
  const j = Math.floor(T * n),
    fraction = T * n - j,
    k = fraction ? j + 1 : j
  // Reveal the final partial increment with its Brownian standard deviation.
  // This interpolates within one grid step and preserves Var(W_T) = T.
  const a = Math.sqrt(fraction),
    root = Math.sqrt(T)
  const z = new Float64Array(ends.length),
    m = Math.min(N, bank.curves.length)
  for (let i = 0; i < m; i++) {
    const p = bank.curves[i]
    z[i] = (p[j] + a * (p[k] - p[j])) / root
  }
  if (N > m) {
    const left = bank.column(j),
      right = bank.column(k)
    for (let i = m; i < Math.min(N, prefixSize); i++) {
      const l = left[i - m]
      z[i] = (l + a * (right[i - m] - l)) / root
    }
  }
  // Beyond 10,000 the studio stores grouped normal draws, not trajectories.
  // They contribute marginal estimates. Girsanov can illustrate a selected
  // group with a conditional bridge pinned to its current endpoint.
  for (let i = prefixSize; i < ends.length; i++) z[i] = ends[i]
  return (bank.last = { T, N, extra, z, curves: bank.curves, lastStep: j })
}
// Color the historical strokes by their local price so a future payoff
// cannot change the appearance of an earlier path segment.
function gbPathInk(c, start, end, at) {
  const gradient = c.createLinearGradient(...start, ...end)
  for (let i = 0; i <= 96; i++) gradient.addColorStop(i / 96, at(i / 96))
  return gradient
}

// When only the horizon changes, the paths occupy the same pixels. Render the
// grid once and reveal it up to the last completed time step. The live tip is
// drawn separately, so it still lands at the exact value used for the payoff.
// Wait for a repeat projection before caching to avoid extra work when other
// inputs move. At most one transparent canvas is kept, shared by all views.
let gbInkCache = null
function gbReveal(c, history, projection, clip, paint) {
  const j = history.lastStep
  const direct = () => paint(c, 0, j, true)
  if (!clip || !c.canvas.width || typeof document.createElement !== 'function') return direct()
  const { width, height } = c.canvas
  const key = [viewKey(), seed, width, height, ...projection].join('|')
  if (gbInkCache?.key !== key || gbInkCache.palette !== lightPalette) {
    gbInkCache = { key, palette: lightPalette }
    return direct()
  }
  if (!gbInkCache.image) {
    const image = document.createElement('canvas')
    image.width = width
    image.height = height
    const ctx = image.getContext('2d')
    if (!ctx) return direct()
    ctx.setTransform(c.getTransform())
    ctx.lineJoin = c.lineJoin
    paint(ctx, 0, history.curves[0].length - 1, false)
    gbInkCache.image = image
  }
  c.save()
  c.beginPath()
  clip(j / n)
  c.clip()
  c.resetTransform()
  c.globalAlpha = 1
  c.drawImage(gbInkCache.image, 0, 0)
  c.restore()
  if (history.T * n > j) paint(c, j, j, true)
}

// The column API is used for first-passage counts. Materializing the whole
// 10,000 x 769 history is unnecessary, even when scrubbing the time slider.
function gbGridColumn(j) {
  if (gbBank?.sample !== prefix) gbBank = gbMakeBank(prefix)
  return gbBank.column(j)
}
function chronologicalPath(i, T, copy = 0) {
  const history = gbHistory(T),
    j = history.lastStep,
    k = Math.ceil(n * T),
    root = Math.sqrt(T)
  const group = i >= prefixSize,
    target = history.z[i] * root
  let row = history.curves[i]
  if (!row) {
    const bucket = group ? Math.floor((ends[i] + 8) * resolution) : 0
    const id = group ? bucket + ':' + copy : i,
      cache = gbBank.selected
    row = cache.get(id)
    if (row) cache.delete(id)
    else if (group) {
      const normal = gbNormals(
        (seed ^ Math.imul(bucket + 1, 0x7feb352d) ^ Math.imul(copy + 1, 0x9e3779b1)) >>> 0
      )
      row = new Float64Array(history.curves[0].length)
      for (let l = 1; l < row.length; l++) row[l] = row[l - 1] + normal() / Math.sqrt(n)
    } else row = gbBank.hiddenRow(i)
    if (cache.size >= 2048) cache.delete(cache.keys().next().value)
    cache.set(id, row)
  }
  if (!group && k === j) return row.subarray(0, k + 1)
  const points = row.slice(0, k + 1)
  if (group) {
    // The group stores its endpoint only. Build a conditional illustration
    // using the same driving noise across horizons. The last partial step has
    // independent noise of variance T-j/n, so Cov(W(t), W(T))=t at earlier ticks.
    const end = row[j] + Math.sqrt(T * n - j) * (row[k] - row[j])
    const correction = (target - end) / (T * n)
    for (let l = 1; l < k; l++) points[l] += l * correction
  }
  points[k] = target
  return points
}

// Genesis uses the actual terminal sample for both its statistics and bars.
function progressSummary(T) {
  const h = gbHistory(T)
  if (h.summary) return h.summary
  let sum = 0,
    squares = 0
  for (let i = 0; i < h.z.length; i++) {
    const z = h.z[i],
      m = extra ? extra.freq[i] : 1
    sum += m * z
    squares += m * z * z
  }
  const mean = sum / N
  return (h.summary = { mean, variance: Math.max(0, squares / N - mean * mean) })
}
function revealGenesis(c, count, x0, y0, tx, ty, bx, by, glow) {
  const T = v.T,
    root = Math.sqrt(T),
    history = gbHistory(T),
    last = history.lastStep
  // Recover the fixed projected time/drift and shock vectors per unit.
  const a = tx / T,
    b = ty / T,
    x = bx / root,
    y = by / root
  const opacity = glow ? Math.min(1, 170 / count) : 1
  const key = [count, glow, ...[x0, y0, a, b, x, y].map(z => Math.round(z * 1e7))]
  const depth = Math.abs(a * y - b * x) / Math.max(1e-8, Math.hypot(x, y))
  const clip =
    depth < 12
      ? null
      : t => {
          c.moveTo(x0 - a - x * 30, y0 - b - y * 30)
          c.lineTo(x0 + a * t - x * 30, y0 + b * t - y * 30)
          c.lineTo(x0 + a * t + x * 30, y0 + b * t + y * 30)
          c.lineTo(x0 - a + x * 30, y0 - b + y * 30)
        }
  c.save()
  gbReveal(c, history, key, clip, (ctx, start, end, tip) => {
    ctx.globalCompositeOperation = glow ? 'lighter' : 'source-over'
    ctx.globalAlpha = opacity
    ctx.lineWidth = 0.85
    for (let i = 0; i < count; i++) {
      const row = history.curves[i]
      ctx.beginPath()
      for (let j = start; j <= end; j++)
        ctx.lineTo(x0 + (a * j) / n + x * row[j], y0 + (b * j) / n + y * row[j])
      if (tip && T * n > last) ctx.lineTo(x0 + tx + bx * history.z[i], y0 + ty + by * history.z[i])
      ctx.strokeStyle =
        count < 30
          ? seriesA
          : glow
            ? i % 3
              ? seriesA + '35'
              : seriesB + '3d'
            : i % 4
              ? seriesA + '47'
              : seriesB + '66'
      ctx.stroke()
    }
  })
  if (glow)
    for (let i = 0; i < count; i++) {
      const z = history.z[i]
      dot(c, [x0 + tx + bx * z, y0 + ty + by * z], seriesA, 1.25)
    }
  c.restore()
}
