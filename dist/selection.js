// Select on the same standardized endpoints and multiplicities as the histogram.
let displaySeed, ranked, bridgeCache, rankSource
function hybridCount(shown) {
  return Math.round((shown * Number($('mix').value)) / 100)
}
// Each 90 slider ticks adds a decimal place in the upper tail.
function cutoffUnits() {
  if (flight?.percentile != null) return flight.percentile
  const tick = Number($('cutoff').value)
  return tick === 361 ? 100000 : 100000 - (100 - (tick % 90)) * 10 ** (3 - Math.floor(tick / 90))
}
function syncMix() {
  const bars = $('criterion').value === 'bars'
  const name = bars ? 'Peak' : 'Tail'
  const caption = bars ? 'Bar height percentile' : 'Minimum Z(T) percentile'
  $('criterion').options[1].textContent =
    $('weight').value === 'equal' ? 'Bar height under ℙ' : 'Bar height under ℚ'
  $('cutLabel').textContent = caption
  $('cutoff').setAttribute('aria-label', caption)
  $('mix').setAttribute('aria-label', name + ' share')
  const pct = cutoffUnits() / 1000 + '%'
  $('cutPct').textContent = pct
  $('cutoff').setAttribute('aria-valuetext', pct)
  const share = Number($('mix').value)
  $('mixBox').hidden = $('selection').value !== 'hybrid'
  $('randomPct').textContent = 100 - share + '% Random'
  $('topPct').textContent = share + '% ' + name
  $('mix').setAttribute(
    'aria-valuetext',
    share + '% ' + name.toLowerCase() + ', ' + (100 - share) + '% random'
  )
}
// Floyd's algorithm samples distinct individual ranks, including each copy
// in a compressed endpoint group, without allocating an array of N paths.
function drawRanks(size, count, seed) {
  let state = (seed ^ 0x728ac61d) >>> 0
  const picked = new Set()
  for (let j = size - count; j < size; j++) {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    const i = Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * (j + 1))
    picked.add(picked.has(i) ? j : i)
  }
  return [...picked].sort((a, b) => a - b)
}
let hybridCache
// Each individual path inherits its endpoint bar's density. Include all
// ties at the cutoff and expand in whole bars if too few paths remain.
function peakPool(chart, random, need, cut) {
  const { heights, bin } = chart
  const counts = new Uint32Array(heights.length),
    taken = new Uint32Array(heights.length)
  for (let i = 0; i < ends.length; i++) {
    const j = bin[i]
    if (j < 0) continue
    counts[j] += extra ? extra.freq[i] : 1
    if (i < random) taken[j]++
  }
  const order = Array.from(counts.keys())
    .filter(j => counts[j])
    .sort((a, b) => heights[b] - heights[a])
  const target = Math.max(1, Math.ceil((N * (100000 - cut)) / 100000))
  let total = 0,
    size = 0,
    floor = Infinity,
    expanded = false
  const selected = new Set()
  for (const j of order) {
    if (total >= target && heights[j] < floor) {
      if (size >= need) break
      expanded = true
    }
    floor = heights[j]
    selected.add(j)
    total += counts[j]
    size += counts[j] - taken[j]
  }
  // Only off-chart endpoints remain if the requested draw exhausts every bar.
  const outside = size < need || total < target
  if (outside) size = N - random
  return { selected, size, expanded, outside }
}
// The priority of a path depends only on the seeded sample and copy index.
// A broad peak region may cover millions of draws. Reuse the same low
// priorities while the bin heights, time, cutoff and random share change.
// sampleStream.commit() creates a fresh extra object for every new sample.
const peakPriorities = new WeakMap()
function peakCandidates(chart, selected, outside, random, size, need) {
  const threshold = Math.min(1, (2 * need + 32) / size)
  // With at most 1,000 drawn paths, the threshold is below 8192/N for
  // regions covering at least a quarter of the sample. Skip caching when
  // the sample itself is changing or the region is small.
  if (
    !extra ||
    N < 100000 ||
    size < N / 4 ||
    threshold > 8192 / N ||
    counting ||
    flight?.rows?.count?.cycles
  ) {
    return thinPeak(chart, selected, outside, random, threshold)
  }
  let candidates = peakPriorities.get(extra)
  if (!candidates) {
    // Bound retained candidates even if an unusually large number qualify.
    candidates = thinPeak(chart, selected, true, 0, 8192 / N, 16384)
    if (!candidates) return thinPeak(chart, selected, outside, random, threshold)
    peakPriorities.set(extra, candidates)
  }
  return candidates.filter(
    c => c.priority < threshold && c.i >= random && (outside || selected.has(chart.bin[c.i]))
  )
}
function thinPeak(chart, selected, outside, random, threshold, cap = Infinity) {
  const candidates = []
  for (let i = random; i < ends.length; i++) {
    if (!outside && !selected.has(chart.bin[i])) continue
    const m = extra ? extra.freq[i] : 1
    for (let copy = 0; copy < m; copy++) {
      let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(copy + 1, 0x85ebca6b) ^ seed
      h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
      h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
      const priority = ((h ^ (h >>> 16)) >>> 0) / 4294967296
      if (priority < threshold) {
        if (candidates.length >= cap) return null
        candidates.push({ priority, i, copy })
      }
    }
  }
  return candidates
}
// A visible grid can be reused directly. Keep its live tip separate, since
// T may fall between columns. Hidden draws use their own deterministic grid.
function girTrajectory(history, i, copy = 0) {
  if (!history) return paths[i]
  const p = history.curves[i] || chronologicalPath(i, history.T, copy)
  return { p, end: history.z[i] * Math.sqrt(history.T) }
}
function girRandomPaths(history, shown) {
  return history ? Array.from({ length: shown }, (_, i) => girTrajectory(history, i)) : paths
}
// Treat every path as an independent Poisson process with rate Z(T).
// Their merged arrival sequence gives exact draws with replacement. Hold
// the underlying random clocks fixed between frames, so a small change in
// T only changes paths with arrivals near the requested draw cutoff.
function girWeighted(history, weights, shown) {
  const size = weights.length
  const heap = new Uint32Array(size),
    time = new Float64Array(size),
    states = new Uint32Array(size)
  function uniform(i) {
    const x = (states[i] = (states[i] + 0x6d2b79f5) >>> 0)
    let t = Math.imul(x ^ (x >>> 15), 1 | x)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296
  }
  function sink(k) {
    const i = heap[k]
    for (let child = 2 * k + 1; child < size; child = 2 * k + 1) {
      if (child + 1 < size && time[heap[child + 1]] < time[heap[child]]) child++
      if (time[i] <= time[heap[child]]) break
      heap[k] = heap[child]
      k = child
    }
    heap[k] = i
  }
  for (let i = 0; i < size; i++) {
    const id = i < prefixSize ? i : prefixSize + Math.floor((ends[i] + 8) * resolution)
    states[i] = seed ^ 0xb53e5349 ^ Math.imul(id + 1, 0x9e3779b1)
    heap[i] = i
    time[i] = -Math.log(uniform(i)) / weights[i]
  }
  for (let i = (size >> 1) - 1; i >= 0; i--) sink(i)
  const result = [],
    used = new Map()
  for (let k = 0; k < shown; k++) {
    const i = heap[0],
      copy = i < prefixSize ? 0 : Math.floor(uniform(i) * extra.freq[i])
    const key = i + ':' + copy
    if (!used.has(key)) used.set(key, girTrajectory(history, i, copy))
    result.push(used.get(key))
    time[i] -= Math.log(uniform(i)) / weights[i]
    sink(0)
  }
  return result
}
function selectedPaths(kind, shown, tilt, sample, chart, history = null) {
  const note = $('selectionNote')
  const weighted = kind === 'weighted',
    random = weighted ? 0 : shown - hybridCount(shown)
  const cut = cutoffUnits(),
    need = shown - random
  const density = !weighted && chart
  const cacheKey = [seed, N, shown, random, cut, Math.sign(tilt), history?.T].join(':')
  if (random === shown || (!density && tilt === 0) || (!weighted && cut === 0)) {
    put(
      $('eligible'),
      random === shown
        ? 'All paths random'
        : (N - random).toLocaleString('en-US') + ' remaining eligible paths'
    )
    put(note, shown + ' random, ' + (tilt === 0 ? 'equal weights' : 'no filter'))
    return girRandomPaths(history, shown)
  }
  if (weighted && history) {
    put(note, 'Sampling by Z(T) can draw the same path twice.')
    return girWeighted(history, sample.weights, shown)
  }
  if (!density && !weighted && hybridCache?.key === cacheKey) {
    put($('eligible'), hybridCache.pool)
    put(note, hybridCache.note)
    return hybridCache.out
  }
  if (displaySeed !== seed) {
    displaySeed = seed
    bridgeCache = new Map()
  }
  const out = [],
    next = new Map()
  function add(i, copy) {
    if (i < paths.length) {
      out.push(girTrajectory(history, i))
      return
    }
    if (history) {
      const key = i + ':' + copy
      if (!next.has(key)) next.set(key, girTrajectory(history, i, copy))
      out.push(next.get(key))
      return
    }
    const b = ends[i],
      group = i >= prefixSize
    const id = group ? Math.floor((b + 8) * resolution) + prefixSize : i
    const key = id + ':' + copy
    let item = next.get(key) || bridgeCache.get(key)
    if (!item || item.p[n] !== b) {
      // Conditional on B(1)=b, W(t)+t(b-W(1)) has the correct bridge law.
      let state = (seed ^ Math.imul(id + 1, 0x9e3779b1) ^ Math.imul(copy + 1, 0x85ebca6b)) >>> 0
      function u() {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0
        return (state + 0.5) / 4294967296
      }
      const p = new Float64Array(n + 1)
      for (let j = 1; j <= n; j++)
        p[j] = p[j - 1] + Math.sqrt((-2 * Math.log(u())) / n) * Math.cos(2 * Math.PI * u())
      for (let j = 1; j < n; j++) p[j] += (j / n) * (b - p[n])
      p[n] = b
      item = { p }
    }
    next.set(key, item)
    out.push(item)
  }
  for (let i = 0; i < random; i++) out.push(girTrajectory(history, i))
  if (density) {
    const { selected, size, expanded, outside } = peakPool(chart, random, need, cut)
    chart.selected = selected
    // Persistent random priorities keep shared paths visible as the peak moves.
    // Thin candidates before sorting. If too few survive, use the full pool.
    if (flight || history) {
      const candidates = peakCandidates(chart, selected, outside, random, size, need)
      if (candidates.length >= need) {
        candidates.sort((a, b) => a.priority - b.priority)
        for (let j = 0; j < need; j++) add(candidates[j].i, candidates[j].copy)
      }
    }
    const ranks = out.length === shown ? [] : drawRanks(size, need, seed)
    let seen = 0,
      used = 0
    for (let i = random; i < ends.length && used < ranks.length; i++) {
      if (!outside && !selected.has(chart.bin[i])) continue
      const m = extra ? extra.freq[i] : 1
      while (used < need && ranks[used] < seen + m) add(i, ranks[used++] - seen)
      seen += m
    }
    if (!history) bridgeCache = next
    put(
      $('eligible'),
      size.toLocaleString('en-US') +
        ' eligible across ' +
        selected.size +
        (selected.size === 1 ? ' bar' : ' bars') +
        (outside ? ' + outside range' : expanded ? ' (expanded)' : '')
    )
    put(note, random + ' random, ' + need + ' from peak region')
    return out
  }
  // A percentile filter must rank the current endpoints. Merge their sorted
  // prefix with the compressed groups, which are already in ascending order.
  const source = history?.z || prefix.ends,
    values = history?.z || ends
  if (rankSource !== source) {
    rankSource = source
    ranked = Array.from({ length: Math.min(prefixSize, source.length) }, (_, i) => i)
    ranked.sort((i, j) => source[i] - source[j])
  }
  const inc = weighted || tilt < 0 ? 1 : -1
  let j = inc === 1 ? 0 : ranked.length - 1,
    k = inc === 1 ? prefixSize : ends.length - 1
  const startJ = j,
    startK = k
  function nextIndex() {
    while (j >= 0 && j < ranked.length && ranked[j] >= N) j += inc
    const a = ranked[j],
      hasGroup = k >= prefixSize && k < ends.length
    if (hasGroup && (a === undefined || inc * (values[k] - values[a]) < 0)) {
      const i = k
      k += inc
      return i
    }
    j += inc
    return a
  }
  let ranks,
    used = 0,
    seen = 0,
    pool = ''
  if (!weighted) {
    // Rank against the full simulation first, then exclude the random paths.
    const target = Math.max(1, Math.ceil((N * (100000 - cut)) / 100000))
    let total = 0,
      eligible = 0
    while (total < target) {
      const i = nextIndex(),
        m = extra ? extra.freq[i] : 1
      total += m
      if (i >= random) eligible += m
    }
    const size = Math.max(need, eligible)
    pool =
      eligible.toLocaleString('en-US') +
      ' eligible' +
      (eligible < need ? ' expanded to ' + need : ' after random draw')
    put($('eligible'), pool)
    ranks = drawRanks(size, need, seed)
    j = startJ
    k = startK
  }
  const unit = sample.total / shown
  const offset = ((Math.imul(seed ^ 0x95ab23, 2654435761) >>> 0) + 0.5) / 4294967296
  let cumulative = 0
  while (out.length < shown) {
    const i = nextIndex()
    if (i === undefined) break
    if (i < random) continue
    const m = extra ? extra.freq[i] : 1
    if (weighted) {
      // Systematic resampling with a fixed random offset across animation frames.
      const mass = sample.weights[i]
      while (out.length < shown && (out.length + offset) * unit < cumulative + mass) {
        const copy = Math.floor((((out.length + offset) * unit - cumulative) * m) / mass)
        add(i, Math.max(0, Math.min(m - 1, copy)))
      }
      cumulative += mass
    } else {
      while (used < need && ranks[used] < seen + m) add(i, ranks[used++] - seen)
      seen += m
    }
  }
  if (!history) bridgeCache = next
  put(
    note,
    weighted
      ? 'Sampling by Z(T) can draw the same path twice.'
      : random + ' random, ' + (shown - random) + ' tail'
  )
  if (!weighted) hybridCache = { key: cacheKey, out, pool, note: note.textContent }
  return out
}
