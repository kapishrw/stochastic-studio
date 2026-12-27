// Chapter 06. X has an absolute diffusion. M and N have proportional exposures.
let numeraire = false,
  nuPrior
const nuNames = ['Measure change', 'Covariance']
const nuSpec = {
  nRho: ['Shock correlation ρ', -1, 1],
  nTau: ['Time horizon τ (years)', 0.01, 3],
  nSm: ['Volatility of M', 0, 0.6],
  nSn: ['Volatility of N', 0, 0.6],
  nSx: ['Diffusion of X', 0, 30],
  nX: ['Current level Xₜ', 50, 150],
  nMu: ['Drift under ℚᴺ', -10, 10]
}
const nuLabels = { nRho: 'ρ', nTau: 'τ', nSm: 'σₘ', nSn: 'σₙ', nSx: 'σₓ', nX: 'Xₜ', nMu: 'μᴺ' }
const nuBase = { nRho: 0.8, nTau: 1, nSm: 0.55, nSn: 0.25, nSx: 25, nX: 100, nMu: 0 }
const nuDefault = () => ({
  progress: true,
  n: 10000,
  seed: 637,
  limit: 52,
  last: 0,
  picks: ['nRho', 'nSn'],
  terminal: true,
  stats: true,
  showN: true,
  showM: true,
  bars: true
})
let nuState = nuDefault()
const nuKeys = () => Object.keys(nuSpec)
const nuParams = () => ({
  progress: nuState.progress,
  n: nuState.n,
  seed: nuState.seed,
  x: v.nX,
  mu: v.nMu,
  tau: v.nTau,
  sx: v.nSx,
  sm: v.nSm,
  sn: v.nSn,
  rho: v.nRho
})
const nuTitle = () =>
  mode
    ? nuState.terminal
      ? 'Change in the expected terminal level'
      : 'Change in drift per year'
    : 'Two measures, one set of shocks'
const nuFormat = (k, value) => (k === 'nSm' || k === 'nSn' ? value.toFixed(3) : fmt(value))
const nuSigned = x => (x > 0.000001 ? '+' : '') + fmt(Math.abs(x) < 0.000001 ? 0 : x)
function nuInit() {
  Object.assign(spec, nuSpec)
  Object.assign(v, nuBase)
  for (const [key, [name]] of Object.entries(nuSpec)) sweepNames[key] = name
  const fixed = held
  const measures = {
    nTau: fixed(1),
    nSm: fixed(0.5),
    nSn: fixed(0.1),
    nSx: fixed(20),
    nMu: fixed(0),
    nX: fixed(100)
  }
  const saddle = { nSm: fixed(0.45), nSx: fixed(20), nTau: fixed(1.5), ...cameraTracks(-24, 25) }
  looks.n0 = [
    'Changing sides',
    'Neon',
    24,
    { ...measures, nRho: [-1, 1, 1, 0.75] },
    52,
    {
      slug: 'changing-sides',
      note: 'As correlation changes sign, the new mean passes through 100. The original paths stay in place.'
    }
  ]
  looks.n1 = [
    'Turning point',
    'Neon',
    30,
    { ...saddle, nSn: [0.07, 0.53, 1, 0.15], nRho: [-0.95, 0.95, 2, 0.88], yaw: [-46, -12, 1, -24] },
    null,
    {
      slug: 'turning-point',
      note: 'The zero crossing moves with the volatility of N. Watch the selected point rise and fall as the two effects combine.'
    }
  ]
  extraSweeps.n0 = [
    {
      id: 'equal-exposure',
      name: 'Equal exposure',
      theme: 'Dusk',
      secs: 22,
      tracks: { ...measures, nSn: fixed(0.3), nSm: [0, 0.6, 1, 0.6], nTau: fixed(2.5), nRho: fixed(0.96) },
      note: 'When both numeraires have the same exposure, every weight becomes one. The two sets of paths coincide.'
    },
    {
      id: 'longer-horizon',
      name: 'Longer horizon',
      theme: 'Tide',
      secs: 25,
      tracks: { ...measures, nTau: [0.02, 3, 1, 0.02], nRho: fixed(0.9) },
      note: 'Watch the same paths extend and rewind. The gap between the means grows with time, while the spread grows with its square root.'
    }
  ]
  extraSweeps.n1 = [
    {
      id: 'saddle',
      name: 'Saddle in motion',
      theme: 'Bloom',
      secs: 32,
      tracks: {
        ...saddle,
        nSm: [0.03, 0.57, 2, 0.55],
        nSn: fixed(0.3),
        nTau: [0.2, 2.6, 1, 2.6],
        nRho: [-0.95, 0.95, 1, 0.95],
        yaw: [-70, 18, 1, -32]
      },
      note: 'Increase the horizon to stretch the saddle. Switch to drift to hold its height steady as the horizon changes.'
    }
  ]
  if (location.hash === '#numeraire') {
    nuState.last = +(gbQuery.get('view') === 'covariance')
    nuState.progress = gbQuery.get('time') !== 'scaling'
  }
}
function nuSample(size, seed = nuState.seed) {
  nuState.n = Math.max(1, Math.min(100000, Math.round(size)))
  nuState.seed = seed
  $('count').value = nuState.n
  for (const b of $('sizes').children) b.setAttribute('aria-pressed', String(+b.dataset.size === nuState.n))
}
function nuCount() {
  stopSweep()
  const run = ++generation
  counting = true
  let t = 0,
    last = performance.now()
  put($('play'), 'Ⅱ Pause')
  function tick(now) {
    if (run !== generation) return
    t = Math.min(1, t + (Math.min(100, now - last) * speed()) / 12000)
    last = now
    nuSample(100 * 1000 ** t)
    if (t === 1) stopSweep()
    else timer = requestAnimationFrame(tick)
    draw()
  }
  timer = requestAnimationFrame(tick)
}
function nuCamera() {
  resetCamera()
  yaw = -0.42
  pitch = 0.43
}
function nuEnter() {
  requestNumber++
  $('building').hidden = true
  const max = $('count').closest('label').querySelector('.muted'),
    cap = $('limitLabel').querySelector('.muted')
  nuPrior = {
    max: max.textContent,
    cap: cap.textContent,
    sizes: [...$('sizes').children],
    guide: $('guide').textContent,
    cam: [yaw, pitch, zoom, panX, panY, panning, limit]
  }
  $('count').max = 100000
  put(max, 'Max 100,000')
  $('limit').max = 160
  put(cap, 'Max 160 pairs')
  $('sizes').replaceChildren(
    ...[100, 1000, 10000, 50000, 100000].map(size => {
      const b = document.createElement('button')
      b.dataset.size = size
      b.textContent = size < 1000 ? size : size / 1000 + 'K'
      b.onclick = () => setSample(size)
      return b
    })
  )
  put($('num'), '06')
  put($('title'), 'Change of numeraire')
  setViewNames(nuNames)
  nuCamera()
  if (nuState.cam) [yaw, pitch, zoom, panX, panY] = nuState.cam
  $('limit').value = limit = nuState.limit
  nuSample(nuState.n)
  nuView(nuState.last, true)
}
function nuLeave() {
  nuCache = undefined
  nuState.limit = limit
  nuState.picks[mode] = $('pick').value
  nuState.cam = [yaw, pitch, zoom, panX, panY]
  ;[yaw, pitch, zoom, panX, panY, panning, limit] = nuPrior.cam
  $('pan').classList.toggle('on', panning)
  $('count').max = 10000000
  $('count').value = N
  $('limit').max = 1000
  $('limit').value = limit
  $('sizes').replaceChildren(...nuPrior.sizes)
  for (const b of $('sizes').children) b.setAttribute('aria-pressed', String(+b.dataset.size === N))
  put($('count').closest('label').querySelector('.muted'), nuPrior.max)
  put($('limitLabel').querySelector('.muted'), nuPrior.cap)
  for (const el of [$('count').closest('label'), $('sizes'), $('seed'), $('limitLabel'), $('sampleRow')])
    el.hidden = false
  $('nuLayers')?.remove()
  $('nuTools').replaceChildren()
  $('showStats').checked = otherStats
  put($('guide'), nuPrior.guide)
  canvas.style.touchAction = ''
  canvas.setAttribute('aria-label', 'Brownian motion visualization')
}
// Numeraire owns its time mode so switching chapters leaves the other
// Brownian views' preference intact. Covariance is an analytical surface.
function nuTimeControls(progress = nuState.progress) {
  nuState.progress = progress
  $('gbTime').hidden = !!mode
  if (mode) return
  $('gbProgress').setAttribute('aria-pressed', String(progress))
  $('gbScaling').setAttribute('aria-pressed', String(!progress))
  put(
    $('gbTimeNote'),
    progress
      ? 'Reveal or rewind the same paths at 256 steps per year.'
      : 'Stretch the same 256 steps across the selected horizon.'
  )
}
function nuSetTime(progress) {
  if (mode || progress === nuState.progress) return
  nuTimeControls(progress)
  sweepEdited()
  queueDraw()
}
function nuView(i, enter = false) {
  stopSweep()
  if (!enter) nuState.picks[mode] = $('pick').value
  mode = nuState.last = i
  pointers.clear()
  syncViewChoice()
  nuTimeControls()
  for (const el of [$('count').closest('label'), $('sizes'), $('seed'), $('limitLabel'), $('sampleRow')])
    el.hidden = !!mode
  $('guide').hidden = $('camera').hidden = $('nuTools').hidden = !mode
  put($('guide'), 'Drag to orbit, shift-drag to pan or scroll to zoom')
  canvas.style.cursor = mode ? (panning ? 'move' : 'grab') : 'default'
  canvas.style.touchAction = mode ? 'none' : 'pan-y'
  $('params').replaceChildren()
  $('pick').replaceChildren()
  for (const [k, [name, min, max]] of Object.entries(nuSpec)) {
    const input = document.createElement('input'),
      lab = document.createElement('label')
    input.id = lab.htmlFor = k
    lab.innerHTML = name + '<output id="o' + k + '"></output>'
    Object.assign(input, {
      type: 'range',
      min,
      max,
      step: k === 'nSm' || k === 'nSn' ? 0.001 : 0.01,
      value: v[k]
    })
    input.oninput = () => {
      stopSweep()
      v[k] = +input.value
      queueDraw()
    }
    $('params').append(lab, input)
    $('pick').add(new Option(name, k))
  }
  if (!mode) $('pick').add(new Option('Simulation paths', 'count'))
  $('pick').value = nuState.picks[i]
  $('nuTools').innerHTML =
    '<div class="gbTimeModes" role="group" aria-label="Surface height"><button>Drift per year</button><button>Mean at T</button></div>'
  const selectHeight = on => {
    nuState.terminal = on
    for (const [j, b] of [...$('nuTools').firstChild.children].entries()) {
      b.setAttribute('aria-pressed', String(!!j === on))
      b.onclick = () => {
        selectHeight(!!j)
        if (flight) flight.fit = nuFrame(flight.rows)
        updateLookInfo()
        queueDraw()
      }
    }
  }
  selectHeight(nuState.terminal)
  for (const l of $('layers').querySelectorAll('label')) l.hidden = !l.contains($('showStats'))
  $('nuLayers')?.remove()
  if (!mode) {
    const host = document.createElement('div')
    host.id = 'nuLayers'
    for (const [k, name] of [
      ['showN', 'ℚᴺ paths'],
      ['showM', 'ℚᴹ paths'],
      ['bars', 'Reweighted bars']
    ]) {
      const l = document.createElement('label'),
        input = document.createElement('input')
      input.type = 'checkbox'
      input.checked = nuState[k]
      input.onchange = () => {
        nuState[k] = input.checked
        queueDraw()
      }
      l.append(input, name)
      host.append(l)
    }
    $('layers').querySelector('label').before(host)
  }
  $('showStats').checked = nuState.stats
  syncDisplay()
  restoreTheme()
  renderComposer()
  syncAction()
  queueDraw()
}
function nuPreset(preset) {
  $('quickSpeed').value = $('speed').value = '1'
  const [, name, , , drawn] = looks[planId]
  Object.assign(v, nuBase)
  nuCamera()
  if (!mode) {
    nuTimeControls(preset.progress ?? true)
    $('limit').value = limit = drawn
    nuSample(10000, 637)
  } else $('nuTools').firstChild.lastChild.click()
  for (const [key, [a, b, , initial]] of Object.entries(preset.tracks)) {
    const value = initial ?? (a + b) / 2
    if (key === 'yaw') yaw = (value * Math.PI) / 180
    else if (key === 'pitch') pitch = (value * Math.PI) / 180
    else v[key] = value
  }
  for (const key of nuKeys()) $(key).value = v[key]
  applyTheme(themes.find(t => t[0] === (preset.theme ?? name)))
}
function nuReset() {
  stopSweep()
  resetSweepPlan(viewKey())
  Object.assign(v, nuBase)
  nuState = nuDefault()
  nuCamera()
  $('speed').value = $('quickSpeed').value = '1'
  $('limit').value = limit = nuState.limit
  nuSample(nuState.n)
  nuView(mode, true)
}
function nuFrame(rows) {
  const range = k => (rows[k] ? [rows[k].lo, rows[k].hi] : [v[k], v[k]])
  const [x0, x1] = range('nX'),
    [m0, m1] = range('nMu'),
    [, s1] = range('nSx'),
    [a, b] = range('nSn')
  const horizon = range('nTau')[1],
    r = range('nRho'),
    sm = range('nSm')
  const shifts = r.flatMap(y => sm.flatMap(m => [a, b].map(n => s1 * y * (m - n))))
  const low = x0 + Math.min(0, m0 + Math.min(0, ...shifts)) * horizon,
    high = x1 + Math.max(0, m1 + Math.max(0, ...shifts)) * horizon
  const spread = Math.max(2, 3.05 * s1 * Math.sqrt(horizon))
  const zMax = Math.max(1, s1 * Math.max(b, 0.6 - a) * (nuState.terminal ? horizon : 1))
  return { low: low - spread, high: high + spread, horizon, zMax }
}
// The terminal curves are exact normal densities; bars use all the original draws.
function nuPaths(c, w, h, p, d, f) {
  if (w < 100 || h < 92) return
  const [t0, t1] = plotBounds('time', 0, f.horizon),
    [y0, y1] = plotBounds('state', f.low, f.high)
  const compact = w < 520,
    pad = compact ? 39 : 55,
    cut = w * (compact ? 0.68 : 0.7),
    right = w - 17,
    top = 36,
    base = h - 34
  const X = t => pad + ((cut - pad) * (t - t0)) / (t1 - t0),
    Y = x => base - ((base - top) * (x - y0)) / (y1 - y0)
  const sd = p.sx * Math.sqrt(p.tau),
    binCount = Math.max(16, Math.min(58, Math.floor((base - top) / 7)))
  const dy = (y1 - y0) / binCount,
    weights = new Float64Array(binCount)
  for (let j = 0; j < p.n; j++) {
    const k = Math.floor((d.endN[j] - y0) / dy)
    if (k >= 0 && k < binCount) weights[k] += d.weights[j] / p.n
  }
  const peak = Math.max(...weights, sd ? (pdf(0) * dy) / sd : 1)
  const R = mass => cut + ((right - cut) * 0.95 * mass) / peak
  c.save()
  c.lineJoin = 'round'
  c.font = (compact ? '11' : '12') + 'px monospace'
  c.textAlign = 'right'
  const ticks = h < 220 ? 3 : 6
  for (let j = 0; j <= ticks; j++) {
    const a = y0 + ((y1 - y0) * j) / ticks,
      y = Y(a)
    line(
      c,
      [
        [pad, y],
        [right, y]
      ],
      '#29375088'
    )
    label(c, pad - 7, y + 4, tickNumber(a), '#a5cce6')
  }
  c.textAlign = 'center'
  const nt = compact ? 3 : t0 === 0 && t1 === 3 ? 6 : 5
  for (let j = 0; j <= nt; j++) {
    const t = t0 + ((t1 - t0) * j) / nt,
      x = X(t)
    line(
      c,
      [
        [x, base],
        [x, top]
      ],
      j === nt ? '#637896' : '#27365277'
    )
    label(c, x, base + 17, tickNumber(t), '#ecd49c')
  }
  c.font = '500 ' + (compact ? '11' : '13') + 'px system-ui'
  label(c, (pad + cut) / 2, 19, compact ? 'X over time' : 'X over time from t', '#d2e3ff')
  label(c, (cut + right) / 2, 19, compact ? 'Density' : 'Density at T', '#d2e3ff')
  // The density stays in its own panel as the path endpoint moves.
  if (p.tau >= t0 && p.tau <= t1) {
    const tip = X(p.tau),
      color = '#ffcf78'
    c.setLineDash([3, 4])
    line(
      c,
      [
        [tip, top],
        [tip, base]
      ],
      '#ffcf7899',
      1
    )
    c.setLineDash([])
    dot(c, [tip, base], color, 3)
    c.textAlign = tip < (pad + cut) / 2 ? 'left' : 'right'
    label(c, tip + (c.textAlign === 'left' ? 6 : -6), top + 11, 'τ = ' + nuFormat('nTau', p.tau), color)
    c.textAlign = 'center'
  }
  c.save()
  c.beginPath()
  c.rect(pad, top, cut - pad, base - top)
  c.clip()
  const subset = d.paths.slice(0, limit)
  for (const [what, color, show] of [
    ['xn', seriesA, nuState.showN],
    ['xm', seriesB, nuState.showM]
  ]) {
    if (!show) continue
    c.globalAlpha = Math.min(0.72, 2.25 / Math.sqrt(subset.length))
    for (const path of subset) {
      const u = path[what]
      c.beginPath()
      for (let j = 0; j < u.length; j++) c.lineTo(X(d.times[j]), Y(u[j]))
      c.strokeStyle = color
      c.lineWidth = 1.05
      c.stroke()
    }
  }
  c.globalAlpha = 1
  for (const [m, color] of [
    [d.exactM, seriesB],
    [d.exactN, seriesA]
  ]) {
    const end = [X(p.tau), Y(m)]
    c.shadowColor = color
    c.shadowBlur = 8
    if (color === seriesA) c.setLineDash([6, 4])
    line(c, [[X(0), Y(p.x)], end], color, 2.5)
    c.setLineDash([])
    c.shadowBlur = 0
  }
  c.restore()
  for (const [t, y] of [
    [0, p.x],
    [p.tau, d.exactN],
    [p.tau, d.exactM]
  ]) {
    if (t < t0 || t > t1 || y < y0 || y > y1) continue
    dot(c, [X(t), Y(y)], '#090d1b', 5)
    dot(c, [X(t), Y(y)], '#fff', 3.2)
  }
  c.save()
  c.beginPath()
  c.rect(cut, top, right - cut, base - top)
  c.clip()
  if (nuState.bars) {
    c.fillStyle = accent + '65'
    for (let i = 0; i < binCount; i++) {
      const y = Y(y0 + (i + 1) * dy)
      c.fillRect(cut, y + 0.6, R(weights[i]) - cut, (base - top) / binCount - 1)
    }
  }
  for (const [mean, color] of [
    [d.exactM, seriesB],
    [d.exactN, seriesA]
  ]) {
    if (color === seriesA) c.setLineDash([5, 4])
    c.shadowColor = color
    c.shadowBlur = 7
    if (sd === 0)
      line(
        c,
        [
          [cut, Y(mean)],
          [right, Y(mean)]
        ],
        color,
        2
      )
    else {
      const curve = Array.from({ length: 201 }, (_, i) => {
        const z = (i - 100) / 19
        return [R((pdf(z) * dy) / sd), Y(mean + sd * z)]
      })
      line(c, curve, color, 2.2)
    }
    c.shadowBlur = 0
    c.setLineDash([])
  }
  c.restore()
  c.font = (compact ? '10' : '12') + 'px system-ui'
  label(c, (pad + cut) / 2, h - 2, 'Elapsed time (years)', '#ecd49c')
  label(c, (cut + right) / 2, h - 5, sd ? '' : 'Point mass', '#d1e2ff')
  c.restore()
}
// Seed, model inputs and path count determine the sample. Theme changes,
// plot bounds, toggling bars or resizing the panel only require a redraw.
let nuCache
function nuSimulation(p, draw) {
  if (!nuCache || nuCache.draw !== draw || Object.keys(p).some(key => p[key] !== nuCache.params[key])) {
    const sample = NumeraireModel.simulate(p, { draw, cloud: false })
    nuCache = { params: { ...p }, draw, sample }
  }
  return nuCache.sample
}
function nuDraw(c, w, h) {
  const p = nuParams(),
    d = mode ? NumeraireModel.theory(p) : nuSimulation(p, nuState.showN || nuState.showM ? limit : 0),
    k = $('pick').value
  const range =
    (timer || pausedSweep) && !flight && nuSpec[k] ? { [k]: { lo: nuSpec[k][1], hi: nuSpec[k][2] } } : {}
  // Keep both axes stationary when scrubbing the main slider. A custom
  // sweep instead frames its own maximum and can crop it via Plot range.
  if (!mode && !flight) range.nTau = { lo: 0, hi: nuSpec.nTau[2] }
  const f = flight?.fit || nuFrame(range)
  for (const id of nuKeys()) put($('o' + id), nuFormat(id, v[id]))
  put(
    $('step'),
    k === 'count'
      ? '100 to 100,000 paths on a logarithmic scale.'
      : nuSpec[k].slice(1, 3).join(' to ') + ' with other parameters held fixed.'
  )
  put(
    $('live'),
    flight
      ? flightLabel()
      : 'λ = ' + d.lambda.toFixed(3) + '    Δμ = ' + nuSigned(d.shift) + '    ΔE = ' + nuSigned(d.cov)
  )
  const key = ['#fff', 'Selected point']
  let summary =
    'Drift under ℚᴹ   ' +
    fmt(p.mu) +
    ' ' +
    (d.shift < 0 ? '−' : '+') +
    ' ' +
    fmt(Math.abs(d.shift)) +
    ' ≈ ' +
    fmt(d.muM) +
    '\nChange in mean   ' +
    nuSigned(d.cov)
  if (mode) {
    nuSurface(c, w, h, p, nuState.terminal, flight || timer || pausedSweep ? f.zMax : Math.max(11, f.zMax))
    legend([seriesA, 'Decrease'], [seriesB, 'Increase'], key)
    stats(
      ['Drift under ℚᴺ', fmt(p.mu), seriesA],
      ['Drift under ℚᴹ', fmt(d.muM), seriesB],
      ['Mean at T under ℚᴺ', fmt(d.exactN), seriesA],
      ['Mean at T under ℚᴹ', fmt(d.exactM), seriesB]
    )
    put($('sample'), 'Analytical surface')
  } else {
    nuPaths(c, w, h, p, d, f)
    legend(
      [seriesA, 'ℚᴺ mean and density'],
      [seriesB, 'ℚᴹ mean and density'],
      ...(nuState.bars ? [[accent, 'Reweighted ℚᴺ']] : [])
    )
    put(
      $('sample'),
      Math.min(p.n, limit) +
        (Math.min(p.n, limit) === 1 ? ' pair' : ' pairs') +
        ' drawn from ' +
        p.n.toLocaleString('en-US') +
        (p.n === 1 ? ' simulation' : ' simulations')
    )
    stats(
      ['ℚᴺ baseline', fmt(d.meanN), seriesA],
      ['ℚᴹ direct', fmt(d.meanM), seriesB],
      ['ℚᴹ reweighted', fmt(d.weighted), accent],
      ['ℚᴹ exact', fmt(d.exactM)]
    )
    summary += '\nMean weight   ' + d.avgL.toFixed(4) + '\nSample covariance   ' + nuSigned(d.sampleCov)
    if (p.n > 1) summary += '\nStandard error\nDirect   ' + fmt(d.seM) + '    Weighted   ' + fmt(d.seW)
  }
  put($('nuSummary'), summary)
  canvas.setAttribute(
    'aria-label',
    nuTitle() + '. Mean under N ' + fmt(d.exactN) + ', mean under M ' + fmt(d.exactM)
  )
}
