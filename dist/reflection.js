// In progression a barrier is tested against the same chronological grid as
// the drawn path. Conditional on adjacent values a,b, the one-sided bridge
// extremes are (a+b ± sqrt((b-a)^2 - 2 Δt log(U))) / 2. Reuse the uniform
// for the two marginal laws, as in Scaling. Each test uses just one side.
let reflectionBank = null
function reflectionExcursion(i, j, d) {
  // A separate, seekable draw for each interval. The sample index and grid
  // index stay fixed when the user changes T, N, the camera or the barrier.
  let z = seed ^ 0xd7bd6371 ^ Math.imul(j * prefixSize + i + 1, 0x9e3779b1)
  z = Math.imul(z ^ (z >>> 16), 0x7feb352d)
  z = Math.imul(z ^ (z >>> 15), 0x846ca68b)
  const u = (((z ^ (z >>> 16)) >>> 0) + 0.5) / 4294967296
  return Math.sqrt(d * d - (2 * Math.log(u)) / n)
}
function reflectionRecords(p, i) {
  const upper = [],
    lower = []
  let top = 0,
    bottom = 0
  // For drawable paths only record-breaking extrema can give a first hit.
  // This makes changing the barrier inexpensive even as T approaches 3.
  for (let j = 1; j < p.length; j++) {
    let hi, lo
    if (j <= n) {
      hi = prefix.paths[i].h[j]
      lo = prefix.paths[i].l[j]
    } else {
      const a = p[j - 1],
        b = p[j]
      hi = (a + b + reflectionExcursion(i, j, b - a)) * 0.5
      lo = a + b - hi
    }
    if (hi > top) {
      top = hi
      upper.push({ j, value: hi })
    }
    if (lo < bottom) {
      bottom = lo
      lower.push({ j, value: lo })
    }
  }
  return { p, upper, lower }
}
function reflectionFirst(rec, x) {
  if (x === 0) return 0
  const list = x < 0 ? rec.lower : rec.upper,
    sign = x < 0 ? -1 : 1
  let lo = 0,
    hi = list.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (sign * (list[mid].value - x) >= 0) hi = mid
    else lo = mid + 1
  }
  if (lo === list.length) return Infinity
  const { value, j } = list[lo],
    start = rec.p[j - 1]
  // The same sqrt(f) interpolation used for an off-grid endpoint also
  // reveals the bridge excursion. Solve for its first contact fraction f.
  return (j - 1 + ((x - start) / (value - start)) ** 2) / n
}
// Cache the 9,000 non-drawn histories in small blocks. A checkpoint stores
// both running extrema, so rewinding never means regenerating from year zero.
const reflectionStride = 16
function reflectionAdvance(out, prev, j) {
  const a = gbGridColumn(j - 1),
    b = gbGridColumn(j)
  const size = a.length,
    offset = prefixSize - size
  for (let i = 0; i < size; i++) {
    const d = reflectionExcursion(i + offset, j, b[i] - a[i]),
      sum = a[i] + b[i]
    out[i] = Math.max(prev[i], (sum + d) * 0.5)
    out[i + size] = Math.min(prev[i + size], (sum - d) * 0.5)
  }
}
function reflectionCheckpoint(bank) {
  const snaps = bank.checkpoints,
    start = (snaps.length - 1) * reflectionStride
  const out = snaps[snaps.length - 1].slice()
  for (let j = start + 1; j <= start + reflectionStride; j++) reflectionAdvance(out, out, j)
  snaps.push(out)
}
function reflectionBounds(bank, step) {
  const block = Math.floor(step / reflectionStride)
  while (bank.checkpoints.length <= block) reflectionCheckpoint(bank)
  if (bank.block !== block) {
    bank.block = block
    bank.rows[0] = bank.checkpoints[block]
    bank.ready = 0
  }
  while (bank.ready < step % reflectionStride) {
    const k = ++bank.ready,
      prev = bank.rows[k - 1]
    const out = (bank.rows[k] ??= new Float64Array(prev.length))
    reflectionAdvance(out, prev, block * reflectionStride + k)
  }
  return bank.rows[step % reflectionStride]
}
function warmReflection(bank) {
  // On a cold seek let the paths draw first. Prepare one block per task
  // until the requested hit count is ready. Use idle time to look ahead.
  if (bank.pending || typeof window === 'undefined') return
  const completed = () => (bank.checkpoints.length - 1) * reflectionStride
  if (completed() >= n * spec.T[2]) return
  function chunk(deadline) {
    bank.pending = false
    if (bank !== reflectionBank || bank.sample !== prefix || !ref || !gbProgress) return
    if (completed() < n * spec.T[2] && (!deadline || deadline.timeRemaining() > 7)) reflectionCheckpoint(bank)
    if (bank.last?.hit === null && completed() >= bank.requested) {
      bank.last = null
      queueDraw()
    }
    warmReflection(bank)
  }
  if (completed() < bank.requested) {
    bank.pending = true
    setTimeout(chunk, 0)
  } else if (typeof requestIdleCallback === 'function') {
    bank.pending = true
    requestIdleCallback(chunk, { timeout: 50 })
  }
}
function reflectionHistory(T, x) {
  const history = gbHistory(T)
  if (reflectionBank?.sample !== prefix) {
    const count = prefixSize - history.curves.length
    reflectionBank = { sample: prefix, records: [], checkpoints: [new Float64Array(2 * count)], rows: [] }
  }
  const bank = reflectionBank
  if (bank.last?.history === history && bank.last.x === x) {
    if (bank.last.hit === null) warmReflection(bank)
    return bank.last
  }
  const m = Math.min(N, history.curves.length),
    count = Math.min(N, prefixSize)
  const first = new Float64Array(m),
    sign = x < 0 ? -1 : 1,
    root = Math.sqrt(T)
  let hit = 0,
    above = 0
  for (let i = 0; i < m; i++) {
    const path = (bank.records[i] ??= reflectionRecords(history.curves[i], i))
    first[i] = reflectionFirst(path, x)
    hit += first[i] <= T
  }
  for (let i = 0; i < count; i++) above += sign * (root * history.z[i] - x) >= 0
  if (count > m && x === 0) hit += count - m
  else if (count > m) {
    const j = history.lastStep,
      f = T * n - j
    bank.requested = j - (j % reflectionStride)
    if (typeof window !== 'undefined' && bank.requested > bank.checkpoints.length * reflectionStride) {
      bank.last = { history, first, hit: null, above, x, T }
      warmReflection(bank)
      return bank.last
    }
    const bounds = reflectionBounds(bank, j)
    const offset = x < 0 ? bounds.length / 2 : 0
    const a = f ? gbGridColumn(j) : null,
      b = f ? gbGridColumn(j + 1) : null,
      k = 0.5 * Math.sqrt(f)
    for (let i = m; i < count; i++) {
      const r = i - m
      if (sign * (bounds[offset + r] - x) >= 0) {
        hit++
        continue
      }
      if (f) {
        const d = b[r] - a[r]
        hit += sign * (a[r] - x) + k * (sign * d + reflectionExcursion(i, j + 1, d)) >= 0
      }
    }
    warmReflection(bank)
  }
  return (bank.last = { history, first, hit, above, x, T })
}
// Single path selects an illustration from the already simulated sample.
// In Time progression use the end of a sweep to choose a returning path,
// so rewinding before the hit never replaces the selected history.
let reflectionChoice = null
function reflectionFocus(data, horizon) {
  const { T, x } = v,
    side = x < 0 ? -1 : 1,
    prior = reflectionChoice
  const at = data && (flight || movingInput('T')) ? horizon : T
  const same = prior && prior.sample === prefix && prior.progress === !!data
  const sweepX = barrierAnim !== null || flight?.rows.x?.lo < flight?.rows.x?.hi
  const keep =
    same &&
    prior.index >= 0 &&
    prior.index < paths.length &&
    (sweepX || (prior.x === x && (prior.at === at || (data && !flight))))
  if (!same || prior.at !== at || prior.x !== x || prior.size !== paths.length) {
    const returns = [],
      j = Math.floor(n * at),
      f = Math.sqrt(n * at - j),
      root = Math.sqrt(T)
    let best = -Infinity,
      index = -1
    for (let i = 0; i < paths.length; i++) {
      if (!data) {
        if (side * root * (side > 0 ? maxima[i] : minima[i]) >= side * x && side * (root * ends[i] - x) < 0)
          returns.push(i)
        continue
      }
      const hit = data.first[i]
      if (hit > at) continue
      const p = data.history.curves[i],
        end = p[j] + (f ? f * (p[j + 1] - p[j]) : 0)
      const returned = side * (x - end) > 0
      if (returned) returns.push(i)
      // Prefer an early visit followed by a return by the one-year mark.
      const mid = side * (x - p[Math.min(j, n)]) > 0,
        score = 2 * returned + mid - hit / at
      if (score > best) {
        best = score
        index = i
      }
      if (returned && mid && hit < at * 0.28) best = Infinity
    }
    if (keep) index = prior.index
    else if (!data) index = returns[0] ?? (sweepX ? 0 : -1)
    else if (index < 0) index = 0
    reflectionChoice = { sample: prefix, progress: !!data, x, at, size: paths.length, index, returns }
  }
  const { index, returns } = reflectionChoice
  lockedPath = paths[index] ?? null
  const button = $('nextPath')
  const disabled = !returns.length || (returns.length === 1 && returns[0] === index)
  if (button.disabled !== disabled) button.disabled = disabled
  const title = disabled
    ? 'No other returning path in the drawn sample. Use Resample for a new sample.'
    : 'Show another path that hits the barrier and returns by T = ' + axisNumber(at)
  if (button.title !== title) button.title = title
  let text = 'No returning path'
  if (index >= 0) {
    const hit = data
      ? data.first[index] <= T
      : side * Math.sqrt(T) * (side > 0 ? maxima[index] : minima[index]) >= side * x
    const end = Math.sqrt(T) * (data ? data.history.z[index] : ends[index])
    text =
      'Path ' +
      (index + 1) +
      (!hit ? ' has no hit yet' : side * (x - end) > 0 ? ' hit and returned' : ' hit the barrier')
  }
  put($('reflectionStatus'), text)
  return index
}
function nextReflectionPath() {
  if (!ref || !mode || !reflectionChoice?.returns.length) return
  const { returns, index } = reflectionChoice
  reflectionChoice.index = returns.find(i => i > index) ?? returns[0]
  draw()
}
function paintReflectionHistory(c, w, h, X, Y, R, horizon) {
  const { T, x } = v,
    data = reflectionHistory(T, x)
  const { first, history } = data,
    root = Math.sqrt(T),
    sign = x < 0 ? -1 : 1
  const start = mode ? reflectionFocus(data, horizon) : 0,
    end = mode ? start + 1 : Math.min(limit, first.length)
  const scale = (X(1) - X(0)) / T,
    x0 = X(0),
    y0 = Y(x)
  const A = (theta * Math.PI) / 180,
    dx = (Math.sin(A) * w * 0.095) / R,
    dy = (Math.sin(A) * h * 0.07) / R - (Math.cos(A) * (h - 52)) / (2 * R)
  const dots = []
  c.save()
  c.lineJoin = 'round'
  c.lineWidth = mode ? 2 : 1
  for (let i = start; i < end; i++) {
    const p = history.curves[i],
      price = history.z[i] * root
    const hit = first[i] <= T,
      returned = hit && sign * (price - x) < 0,
      rotate = returned && theta !== 0
    const boundary = hit ? Math.ceil(first[i] * n) : Infinity,
      tx = x0 + first[i] * scale
    const color = (returned ? seriesA : hit ? seriesB : grey) + (mode ? 'ff' : hit ? 'a0' : '32')
    if (hit) dots.push(tx)
    if (mode && rotate) {
      c.strokeStyle = seriesA + '52'
      c.beginPath()
      c.moveTo(tx, y0)
      for (let j = boundary; j <= history.lastStep; j++) c.lineTo(x0 + (j * scale) / n, Y(p[j]))
      c.lineTo(X(1), Y(price))
      c.stroke()
    }
    c.strokeStyle = color
    c.beginPath()
    c.moveTo(x0, Y(0))
    for (let j = 1; j <= history.lastStep; j++) {
      if (j === boundary) c.lineTo(tx, y0)
      const u = x0 + (j * scale) / n
      if (rotate && j >= boundary) c.lineTo(u + dx * (p[j] - x), y0 + dy * (p[j] - x))
      else c.lineTo(u, Y(p[j]))
    }
    if (hit && boundary > history.lastStep) c.lineTo(tx, y0)
    const u = X(1) + (rotate ? dx * (price - x) : 0),
      y = rotate ? y0 + dy * (price - x) : Y(price)
    c.lineTo(u, y)
    c.stroke()
    if (mode || returned) dot(c, [u, y], returned ? seriesA : hit ? seriesB : grey, mode ? 4 : 2)
  }
  c.restore()
  overlays(c, (t, y) => [X(t), Y(y)], 0, root)
  for (const tx of dots) dot(c, [tx, y0], accent, mode ? 4 : 1.7)
}
