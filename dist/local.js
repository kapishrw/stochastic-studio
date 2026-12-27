// Chapter 07. Keep the simulation controls independent of the Heston chapter.
// A shared probe follows one stock level through the surface, tails and calls.
const lvNames = ['Local volatility surface', 'Marginal distributions', 'Call pricing']
const lvSpec = {
  lT: hSpec.hT,
  lRho: hSpec.hRho,
  lProbe: ['Stock price s', 20, 260],
  lv0: hSpec.hv0,
  lTheta: hSpec.hTheta,
  lKappa: hSpec.hKappa,
  lXi: hSpec.hXi,
  lSpot: hSpec.hSpot,
  lRate: hSpec.hRate,
  lQ: hSpec.hQ
}
const lvBase = {
  lT: 2.4,
  lRho: -0.72,
  lProbe: 100,
  lv0: 0.0625,
  lTheta: 0.04,
  lKappa: 2,
  lXi: 0.42,
  lSpot: 100,
  lRate: 0.04,
  lQ: 0.01
}
const lvLabels = {
  lT: 'T',
  lRho: 'ρ',
  lProbe: 's',
  lv0: 'V₀',
  lTheta: 'θ',
  lKappa: 'κ',
  lXi: 'ξ',
  lSpot: 'S₀',
  lRate: 'r',
  lQ: 'δ'
}
const lvDefault = () => ({
  n: 4000,
  steps: 120,
  seed: 637,
  progress: true,
  last: 0,
  stats: true,
  picks: ['lRho', 'lRho', 'lProbe'],
  plane: false,
  mesh: true,
  terminal: true,
  showH: true,
  showL: true,
  showG: true,
  gap: true,
  bands: false,
  fourier: false,
  vsH: false
})
let lvState = lvDefault(),
  lvPrior
const lvKeys = () => Object.keys(lvSpec)
const lvPercent = k => k === 'lRate' || k === 'lQ'
const lvFormat = (k, x) =>
  lvPercent(k)
    ? axisNumber(100 * x) + '%'
    : k === 'lv0' || k === 'lTheta'
      ? x.toFixed(4)
      : k === 'lProbe' || k === 'lSpot'
        ? fmt(x)
        : axisNumber(x)
const lvParams = (values = v) => ({
  T: values.lT,
  spot: values.lSpot,
  v0: values.lv0,
  theta: values.lTheta,
  kappa: values.lKappa,
  xi: values.lXi,
  rho: values.lRho,
  rate: values.lRate,
  dividend: values.lQ,
  N: lvState.n,
  steps: lvState.steps,
  seed: lvState.seed,
  progress: lvState.progress
})
const lvTitle = () =>
  [
    'Local volatility by time and stock price',
    'Distribution of the terminal stock price',
    'European call prices by strike'
  ][mode]
function lvInit() {
  canvas.addEventListener('click', lvSelectPrice)
  Object.assign(spec, lvSpec)
  Object.assign(v, lvBase)
  for (const [k, [name]] of Object.entries(lvSpec)) sweepNames[k] = name
  const camera = cameraTracks(-29, 10)
  const skew = { lT: held(1.5), lRho: [-0.92, 0.92, 1, -0.92], lXi: held(0.51) }
  looks.l0 = [
    'Skew reversal',
    'Neon',
    26,
    { ...skew, ...camera },
    null,
    {
      slug: 'skew-reversal',
      note: 'Start with high volatility on the low-price side. As ρ changes sign, watch the high side of the surface move across the price axis.'
    }
  ]
  extraSweeps.l0 = [
    {
      id: 'unfolding',
      name: 'Unfolding surface',
      theme: 'Aurora',
      secs: 30,
      progress: true,
      tracks: {
        lT: [0.05, 2.7, 1, 0.05],
        lRho: held(-0.82),
        lXi: held(0.46),
        lKappa: held(1.7),
        pitch: held(9),
        yaw: [-40, -14, 1, -40]
      },
      note: 'Follow the white edge as time advances. The range of observed prices widens from a single point at spot.'
    },
    {
      id: 'flat-to-skew',
      name: 'From plane to skew',
      theme: 'Dusk',
      secs: 24,
      plane: true,
      tracks: {
        ...camera,
        lT: held(1.45),
        lRho: held(-0.82),
        lXi: [0, 0.62, 1, 0],
        lv0: held(0.06),
        lTheta: held(0.06)
      },
      note: 'Begin with constant variance. Increase ξ to pull the fitted surface away from the flat GBM plane.'
    }
  ]
  looks.l1 = [
    'Shifting tails',
    'Neon',
    28,
    skew,
    null,
    {
      slug: 'shifting-tails',
      note: 'Reversing ρ shifts the Heston and projected curves together. The GBM distribution stays fixed.'
    }
  ]
  extraSweeps.l1 = [
    {
      id: 'price-slice',
      name: 'Across the distribution',
      theme: 'Bloom',
      secs: 20,
      tracks: { lProbe: [60, 155, 1, 60], lT: held(1.25), lRho: held(-0.79), lXi: held(0.55) },
      note: 'Move the threshold from left to right. The probabilities count all outcomes to its right, including those beyond the plot.'
    },
    {
      id: 'spreading',
      name: 'Spreading tails',
      theme: 'Prism',
      secs: 28,
      tracks: { lT: [0.25, 2.7, 1, 0.25], lXi: held(0.48), lRho: held(-0.77) },
      note: 'Follow all three distributions from three months to nearly three years. Compare the peak and the two tails.'
    }
  ]
  looks.l2 = [
    'Across strikes',
    'Neon',
    24,
    { lProbe: [62, 157, 1, 62], lT: held(1.4), lRho: held(-0.8), lXi: held(0.5) },
    null,
    {
      slug: 'across-strikes',
      note: 'Slide the strike through a fixed set of terminal prices. The lower panel magnifies the gap to the same constant-volatility benchmark.'
    }
  ]
  extraSweeps.l2 = [
    {
      id: 'widening-gap',
      name: 'Widening gap',
      theme: 'Neon',
      secs: 24,
      progress: true,
      fourier: true,
      vsH: true,
      tracks: {
        ...Object.fromEntries(Object.entries(lvBase).map(([key, x]) => [key, held(x)])),
        lProbe: [100, 140, 1, 100],
        count: held(10000)
      },
      plot: { strike: { unit: 'absolute', lo: 95, hi: 145 }, call: { unit: 'absolute', lo: 0, hi: 20 } },
      note: 'Follow the gold GBM curve from K = 100 to 140. Its premium over Heston grows from about 0.40 to 1.95. The pink curve shows the local volatility estimate against the same benchmark.'
    },
    {
      id: 'price-skew',
      name: 'Reversing the skew',
      theme: 'Solar',
      secs: 28,
      tracks: { ...skew, lProbe: held(115) },
      note: 'Hold the strike at 115. Watch how the right tail changes the option value as correlation reverses.'
    },
    {
      id: 'constant-limit',
      name: 'The constant volatility limit',
      theme: 'Tide',
      secs: 22,
      tracks: {
        lT: held(1.5),
        lXi: [0, 0.64, 1, 0.64],
        lv0: held(0.05),
        lTheta: held(0.05),
        lRho: held(-0.74)
      },
      note: 'At ξ = 0 all three models have the same law. Small price gaps can remain because the simulations use different draws.'
    }
  ]
  if (['#local-vol', '#local-volatility', '#localvol', '#lv'].includes(location.hash)) {
    lvState.last = { marginals: 1, distribution: 1, calls: 2, pricing: 2 }[gbQuery.get('view')] || 0
    lvState.progress = gbQuery.get('time') !== 'scaling'
  }
  $('lvSteps').onchange = () => lvSetTime(lvState.progress, +$('lvSteps').value)
}
function lvCamera() {
  resetCamera()
  yaw = (-29 * Math.PI) / 180
  pitch = (10 * Math.PI) / 180
}
function lvTimeControls(progress = lvState.progress, steps = lvState.steps) {
  lvState.progress = progress
  lvState.steps = steps
  $('lvSteps').value = steps
  $('gbTime').hidden = $('lvGrid').hidden = false
  $('gbProgress').setAttribute('aria-pressed', String(progress))
  $('gbScaling').setAttribute('aria-pressed', String(!progress))
  put($('lvGridLabel'), progress ? 'Steps over 3 years' : 'Steps over T')
  put(
    $('gbTimeNote'),
    progress
      ? 'Reveal the same history at ' + steps / 3 + ' steps per year, with a partial step at T if needed.'
      : 'Stretch the same ' + steps + ' steps over the chosen horizon.'
  )
}
function lvSetTime(progress, steps = lvState.steps) {
  if (progress === lvState.progress && steps === lvState.steps) return
  stopSweep()
  lvTimeControls(progress, steps)
  sweepEdited()
  queueDraw()
}
function lvSample(size, seed = lvState.seed) {
  lvState.n = Math.min(10000, Math.max(500, Math.round(size)))
  lvState.seed = seed
  $('count').value = lvState.n
  for (const b of $('sizes').children) b.setAttribute('aria-pressed', String(+b.dataset.size === lvState.n))
}
function lvCount() {
  stopSweep()
  const run = ++generation
  counting = true
  put($('play'), 'Ⅱ Pause')
  let elapsed = 0,
    last = performance.now()
  function tick(now) {
    if (run !== generation) return
    elapsed += Math.min(150, now - last) * speed()
    last = now
    lvSample(500 * 20 ** Math.min(1, elapsed / 14000))
    if (elapsed >= 14000) stopSweep()
    else timer = requestAnimationFrame(tick)
    draw()
  }
  timer = requestAnimationFrame(tick)
}
function lvEnter() {
  requestNumber++
  $('building').hidden = true
  const input = $('count'),
    cap = input.closest('label').querySelector('.muted')
  lvPrior = {
    min: input.min,
    max: input.max,
    caption: cap.textContent,
    sizes: [...$('sizes').children],
    guide: $('guide').textContent,
    cam: [yaw, pitch, zoom, panX, panY, panning],
    hint: $('hint').textContent
  }
  input.min = 500
  input.max = 10000
  put(cap, '500–10,000 each')
  $('sizes').replaceChildren(
    ...[500, 1000, 2000, 4000, 6000, 8000, 10000].map(n => {
      const b = document.createElement('button')
      b.dataset.size = n
      b.textContent = n < 1000 ? n : n / 1000 + 'K'
      b.onclick = () => setSample(n)
      return b
    })
  )
  put($('num'), '07')
  put($('title'), 'Local volatility')
  put($('hint'), '')
  $('limitLabel').hidden = true
  setViewNames(lvNames)
  lvCamera()
  if (lvState.cam) [yaw, pitch, zoom, panX, panY] = lvState.cam
  lvSample(lvState.n)
  lvView(lvState.last, true)
}
function lvLeave() {
  lvState.picks[mode] = $('pick').value
  lvState.cam = [yaw, pitch, zoom, panX, panY]
  ;[yaw, pitch, zoom, panX, panY, panning] = lvPrior.cam
  $('pan').classList.toggle('on', panning)
  const input = $('count')
  input.min = lvPrior.min
  input.max = lvPrior.max
  input.value = N
  put(input.closest('label').querySelector('.muted'), lvPrior.caption)
  $('sizes').replaceChildren(...lvPrior.sizes)
  for (const b of $('sizes').children) b.setAttribute('aria-pressed', String(+b.dataset.size === N))
  $('lvGrid').hidden = true
  $('limitLabel').hidden = false
  $('lvLayers')?.remove()
  $('showStats').checked = otherStats
  put($('guide'), lvPrior.guide)
  put($('hint'), lvPrior.hint)
  canvas.style.touchAction = ''
  canvas.removeAttribute('aria-label')
  lastLegend = ''
  currentStats = null
}
function lvView(i, enter = false) {
  stopSweep()
  if (!enter) lvState.picks[mode] = $('pick').value
  mode = lvState.last = i
  pointers.clear()
  syncViewChoice()
  lvTimeControls()
  $('guide').hidden = $('camera').hidden = !!mode
  put($('guide'), 'Drag to orbit, shift-drag to pan or scroll to zoom')
  canvas.style.cursor = mode ? 'crosshair' : panning ? 'move' : 'grab'
  canvas.style.touchAction = mode ? 'pan-y' : 'none'
  $('params').replaceChildren()
  $('pick').replaceChildren()
  if (mode === 2) lvPricingControls()
  lvLabels.lProbe = mode === 2 ? 'K' : 's'
  sweepNames.lProbe = lvSpec.lProbe[0] = ['Stock price s', 'Price threshold s', 'Strike K'][mode]
  for (const [k, [name, min, max]] of Object.entries(lvSpec)) {
    const input = document.createElement('input'),
      lab = document.createElement('label')
    input.id = lab.htmlFor = k
    lab.innerHTML = name + (lvPercent(k) ? ' (%)' : '') + '<output id="o' + k + '"></output>'
    Object.assign(input, {
      type: 'range',
      min,
      max,
      step: lvPercent(k)
        ? 0.001
        : k === 'lv0' || k === 'lTheta'
          ? 0.0005
          : k === 'lProbe' || k === 'lSpot'
            ? 0.25
            : 0.001,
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
  $('pick').add(new Option('Simulation paths N', 'count'))
  $('pick').value = lvState.picks[i]
  lvLayers()
  $('showStats').checked = lvState.stats
  syncDisplay()
  restoreTheme()
  renderComposer()
  syncAction()
  queueDraw()
}
// Both choices belong only to the call view. Personal sweeps save them
// independently so existing comparisons keep their MC and GBM defaults.
function lvPricingControls() {
  for (const [k, title, choices] of [
    ['fourier', 'Heston price', ['Monte Carlo', 'Fourier']],
    ['vsH', 'Gap relative to', ['GBM', 'Heston']]
  ]) {
    const label = document.createElement('label'),
      select = document.createElement('select')
    label.className = 'lvChoice'
    label.textContent = title
    select.id = 'lv-' + k
    for (const name of choices) select.add(new Option(name))
    select.selectedIndex = +lvState[k]
    select.onchange = () => {
      lvState[k] = !!select.selectedIndex
      if (flight) flight.fit = lvFrame(flight.rows)
      lvLayers()
      sweepEdited()
      renderPlotRanges()
      queueDraw()
    }
    label.append(select)
    $('params').append(label)
  }
}
function lvRestorePricing(settings) {
  if (mode !== 2) return
  for (const k of ['fourier', 'vsH']) {
    lvState[k] = !!settings[k]
    $('lv-' + k).selectedIndex = +lvState[k]
  }
  lvLayers()
}
function lvLayers() {
  $('lvLayers')?.remove()
  for (const l of $('layers').querySelectorAll('label')) l.hidden = !l.contains($('showStats'))
  const host = document.createElement('div')
  host.id = 'lvLayers'
  const rows = mode
    ? [
        ['showH', 'Heston'],
        ['showL', 'Local volatility'],
        ['showG', 'Matched GBM'],
        ['gap', mode === 2 && lvState.vsH ? 'Gap to Heston' : 'Gap to GBM'],
        ...(mode === 2 ? [['bands', '95% MC bands']] : [])
      ]
    : [
        ['terminal', 'Slice at T'],
        ['mesh', 'Mesh'],
        ['plane', 'Matched GBM plane']
      ]
  for (const [key, name] of rows) {
    const l = document.createElement('label'),
      input = document.createElement('input')
    input.dataset.layer = key
    input.type = 'checkbox'
    input.checked = lvState[key]
    input.onchange = () => {
      lvState[key] = input.checked
      syncLayerAvailability()
      if (key === 'bands') updatePlotRanges()
      queueDraw()
    }
    l.append(input, name)
    host.append(l)
  }
  function syncLayerAvailability() {
    if (!mode) return
    const visible = ['showH', 'showL', 'showG'].filter(k => lvState[k])
    for (const input of host.querySelectorAll('input')) {
      const key = input.dataset.layer
      const canCompare = lvState.showL || (mode === 2 && lvState.vsH ? lvState.showG : lvState.showH)
      const canBand = lvState.showL || (lvState.showH && !lvState.fourier)
      input.disabled =
        (visible.length === 1 && visible[0] === key) ||
        (key === 'gap' && !canCompare) ||
        (key === 'bands' && !canBand)
      input.closest('label').title = input.disabled
        ? key === 'bands'
          ? 'Show a Monte Carlo curve to see its interval.'
          : 'Show another curve to enable this control.'
        : ''
    }
  }
  syncLayerAvailability()
  $('layers').querySelector('label').before(host)
}
function lvPreset(preset) {
  $('quickSpeed').value = $('speed').value = '1'
  Object.assign(v, lvBase)
  Object.assign(lvState, {
    showH: true,
    showL: true,
    showG: true,
    gap: true,
    terminal: true,
    mesh: true,
    plane: !!preset.plane
  })
  lvTimeControls(preset.progress ?? true, 120)
  lvSample(preset.tracks.count?.[0] ?? (mode ? 4000 : 2000), 637)
  lvCamera()
  if (mode) canvas.style.cursor = 'crosshair'
  for (const [k, [a, b, , initial]] of Object.entries(preset.tracks)) {
    const value = initial ?? (a + b) / 2
    if (k === 'yaw') yaw = (value * Math.PI) / 180
    else if (k === 'pitch') pitch = (value * Math.PI) / 180
    else if (k !== 'count') v[k] = value
  }
  for (const k of lvKeys()) $(k).value = v[k]
  if (mode === 2) lvRestorePricing(preset)
  else lvLayers()
  applyTheme(themes.find(t => t[0] === (preset.theme ?? looks[planId][1])))
}
function lvReset() {
  stopSweep()
  resetSweepPlan(viewKey())
  Object.assign(v, lvBase)
  lvState = lvDefault()
  lvCamera()
  $('speed').value = $('quickSpeed').value = '1'
  lvSample(lvState.n)
  lvView(mode, true)
}
function lvAxes() {
  if (!mode)
    return [
      { key: 'time', label: 'Time t (years)', min: 0 },
      { key: 'stock', label: 'Stock price s', min: 0 },
      { key: 'volatility', label: 'Local volatility (%)', min: 0 }
    ]
  return mode === 1
    ? [
        { key: 'stock', label: 'Terminal price', min: 0 },
        { key: 'density', label: 'Probability density', min: 0 },
        { key: 'gap', label: 'Density minus GBM' }
      ]
    : [
        { key: 'strike', label: 'Strike K', positive: true },
        { key: 'call', label: 'Call price', min: 0 },
        { key: 'gap', label: lvState.vsH ? 'Call price minus Heston' : 'Call price minus GBM' }
      ]
}
// Estimate the bounding box once for the entire motion. Only this preview
// uses a small sample. The actual plots and statistics always use all N paths.
let lvFrameCache
function lvFrame(rows = {}, current = null) {
  const moving = Object.entries(rows).filter(([k, r]) => lvSpec[k] && k !== 'lProbe' && r.hi !== r.lo)
  const base = { ...v }
  for (const [k, r] of Object.entries(rows)) if (lvSpec[k] && r.lo === r.hi) base[k] = r.lo
  const signature = JSON.stringify([
    mode,
    lvState.fourier,
    lvState.vsH,
    lvKeys().map(k => rows[k] || (k === 'lProbe' ? null : v[k])),
    lvState.n,
    lvState.steps,
    lvState.seed,
    lvState.progress
  ])
  if (!current && lvFrameCache?.key === signature) return lvFrameCache.fit
  const horizon = rows.lT?.hi ?? base.lT
  let lo = Infinity,
    hi = -Infinity,
    minVol = Infinity,
    maxVol = 0,
    peak = 0,
    delta = 0,
    band = 0,
    down = 0,
    up = 0
  const samples = moving.length ? Math.min(12, 4 * Math.max(...moving.map(([, r]) => r.cycles || 1))) : 0
  const points = samples
    ? [...new Set([0, ...sweepTurns(rows), ...Array.from({ length: samples }, (_, i) => i / samples)])].slice(
        0,
        22
      )
    : [0]
  const previews = []
  for (const u of points) {
    const values = { ...base }
    for (const [k, r] of moving) values[k] = sweepPosition(r, u)
    const p = lvParams(values)
    if (samples) {
      p.N = 800
      p.steps = 60
    } else if (rows.count?.lo === rows.count?.hi && rows.count) p.N = rows.count.lo
    const d = current || LocalModel.solve(p)
    if (!mode) {
      minVol = Math.min(minVol, d.sigma)
      maxVol = Math.max(maxVol, d.sigma)
      for (const t of d.times) {
        const [a, b] = d.support(t)
        lo = Math.min(lo, a)
        hi = Math.max(hi, b)
        for (let i = 0; i <= 14; i++) {
          const z = d.local(t, a * (b / a) ** (i / 14))
          minVol = Math.min(minVol, z)
          maxVol = Math.max(maxVol, z)
        }
      }
    } else {
      const mean = HestonModel.meanS(p),
        sd = Math.sqrt(d.area)
      const width = Math.min(1.7, sd * (mode === 1 ? 3.45 : 2.15))
      lo = Math.min(lo, mean * Math.exp(-width - 0.5 * d.area), p.spot)
      hi = Math.max(hi, mean * Math.exp(width - 0.5 * d.area), p.spot)
      previews.push([p, d])
    }
  }
  const pricePad = 0.058 * (hi - lo)
  // Use legible axis endpoints without rounding away narrow distributions.
  const stock = [Math.max(0.01, lo - pricePad), hi + pricePad]
  const tidy = (range, step) => [Math.floor(range[0] / step) * step, Math.ceil(range[1] / step) * step]
  const extra = Math.max(0.018, (maxVol - minVol) * (samples ? 0.22 : 0.1))
  let fit = {
    horizon,
    time: [0, horizon],
    stock: tidy(stock, hi - lo > 50 ? 5 : 1),
    volatility: tidy([Math.max(0, minVol - extra) * 100, (maxVol + extra) * 100], 2)
  }
  if (mode) {
    if (rows.lProbe) {
      stock[0] = Math.max(0.01, Math.min(stock[0], rows.lProbe.lo - pricePad))
      stock[1] = Math.max(stock[1], rows.lProbe.hi + pricePad)
    }
    const span = stock[1] - stock[0]
    const increment = span >= 135 ? 10 : span >= 66 ? 5 : span >= 18 ? 2 : 0.5
    stock[0] = Math.max(mode === 2 ? 0.01 : 0, Math.floor(stock[0] / increment) * increment)
    stock[1] = Math.ceil(stock[1] / increment) * increment
    for (const [p, d] of previews) {
      const chart = lvCurves(p, d, stock, 156, mode === 2, lvState)
      if (mode === 2 && lvState.vsH) {
        up = Math.max(up, ...chart.dg, ...chart.dl)
        down = Math.min(down, ...chart.dg, ...chart.dl)
      }
      peak = Math.max(peak, chart.peak)
      delta = Math.max(delta, chart.delta)
      band = Math.max(band, chart.uncertainty)
    }
    const range = delta * (samples ? 1.32 : 1.15)
    const bandExtent = Math.max(range, band * 1.08)
    // Keep zero visible even when the two comparisons lie on the same side.
    const unit = 10 ** Math.floor(Math.log10(range)) / 4
    const gap =
      mode === 2 && lvState.vsH
        ? tidy([Math.min(-0.25 * range, down * 1.15), Math.max(0.25 * range, up * 1.15)], unit)
        : [-range, range]
    fit = {
      horizon,
      stock,
      strike: stock,
      density: [0, peak * (samples ? 1.28 : 1.1)],
      call: [0, peak * 1.08],
      gap,
      bandRange: [-bandExtent, bandExtent]
    }
  }
  if (!current) lvFrameCache = { key: signature, fit }
  return fit
}
let lvStill, lvUniform
function lvFit(d, k) {
  if (flight) return flight.fit
  if ((timer || pausedSweep) && k !== 'count') {
    const [, lo, hi] = lvSpec[k]
    const id = [
      mode,
      k,
      lvState.vsH,
      lvState.fourier,
      lvState.n,
      lvState.seed,
      lvState.steps,
      lvState.progress,
      ...lvKeys()
        .filter(x => x !== k)
        .map(x => v[x])
    ].join('/')
    if (lvUniform?.id !== id) lvUniform = { id, fit: lvFrame({ [k]: { lo, hi, cycles: 1, phase: Math.PI } }) }
    return lvUniform.fit
  }
  if (
    lvStill?.source !== d ||
    lvStill.mode !== mode ||
    lvStill.vsH !== lvState.vsH ||
    lvStill.fourier !== lvState.fourier
  ) {
    const fit = lvFrame({}, d)
    if (!mode) fit.time = [0, 3]
    lvStill = { source: d, mode, fit, vsH: lvState.vsH, fourier: lvState.fourier }
  }
  return lvStill.fit
}
function lvDraw(c, w, h) {
  const p = lvParams(),
    d = LocalModel.solve(p),
    probe = v.lProbe
  const k = $('pick').value,
    fit = lvFit(d, k)
  for (const id of lvKeys()) put($('o' + id), lvFormat(id, v[id]))
  put(
    $('step'),
    k === 'count'
      ? '500 to 10,000 paths per model on a logarithmic scale.'
      : lvSpec[k]
          .slice(1)
          .map(x => lvFormat(k, x))
          .join(' to ') + ' with other inputs held fixed.'
  )
  put(
    $('live'),
    flight
      ? flightLabel()
      : 'T = ' +
          axisNumber(p.T) +
          ' y    ρ = ' +
          axisNumber(p.rho) +
          '    ' +
          lvLabels.lProbe +
          ' = ' +
          fmt(probe)
  )
  put($('sample'), d.steps + ' step' + (d.steps === 1 ? '' : 's') + ' per path')
  if (mode) {
    lvChart(c, w, h, p, d, fit, probe, mode === 2)
  } else {
    const bounds = {
      time: plotBounds('time', ...fit.time),
      stock: plotBounds('stock', ...fit.stock),
      vol: plotBounds('volatility', ...fit.volatility).map(x => x / 100)
    }
    lvSurface(c, w, h, p, d, bounds, { ...lvState, probe })
    const [a, b] = d.support(p.T),
      inside = a <= probe && probe <= b
    const [aVol, bVol] = bounds.vol.map(x => axisNumber(100 * x) + '%')
    const colors = lightPalette.filter((_, i) => i % 10 === 0).join(',')
    const html =
      '<span class="lvScale">Local volatility ' +
      aVol +
      '<em style="background:linear-gradient(90deg,' +
      colors +
      ')"></em>' +
      bVol +
      '</span>' +
      (lvState.terminal ? '<span><i style="--c:#ffffff"></i>Slice at T</span>' : '') +
      (lvState.plane ? '<span><i style="--c:#69efc4"></i>Matched GBM</span>' : '')
    if (lastLegend !== html) {
      lastLegend = html
      $('key').innerHTML = html
    }
    stats(
      ['Stock price s', fmt(probe), accent],
      ['Local volatility at T', inside ? pct(d.local(p.T, probe)) : 'Outside fan', seriesB],
      ['Matched GBM volatility', pct(d.sigma), '#69efc4'],
      ['Price range at T (P1–P99)', fmt(a) + '–' + fmt(b), seriesA]
    )
    canvas.setAttribute(
      'aria-label',
      lvTitle() +
        '. Matched GBM volatility ' +
        pct(d.sigma) +
        '. ' +
        (inside
          ? 'Local volatility at ' + fmt(probe) + ' is ' + pct(d.local(p.T, probe))
          : 'Selected price lies outside the displayed fan.')
    )
  }
}
