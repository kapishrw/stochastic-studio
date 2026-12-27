// Chapter 05. All views share model inputs and the seeded variance paths.
// Keep Heston's path budget and random stream separate from the Brownian bridge bank.
let heston = false,
  hPrior,
  hHit = null,
  hLast = 2
const hViews = [
  'Variance',
  'Paired paths',
  'Sculpture',
  'Joint density',
  'Conditional distributions',
  'Call pricing'
]
// Keep hQ as the stored key for existing scenes. The dividend yield is δ.
const hLabels = {
  hStrike: 'K',
  hSigma: 'σ',
  hPct: 'Percentile',
  hT: 'T',
  hv0: 'V₀',
  hTheta: 'θ',
  hKappa: 'κ',
  hXi: 'ξ',
  hRho: 'ρ',
  hSpot: 'S₀',
  hRate: 'r',
  hQ: 'δ'
}
const hSpec = {
  hPct: ['Conditioning percentile', 1, 99],
  hStrike: ['Strike K', 25, 240],
  hSigma: ['GBM volatility σ', 0.01, 1],
  hRho: ['Shock correlation ρ', -1, 1],
  hT: ['Horizon T (years)', 0.02, 3],
  hv0: ['Initial variance V₀', 0.001, 0.25],
  hTheta: ['Long-run variance θ', 0.005, 0.25],
  hKappa: ['Reversion speed κ', 0.2, 8],
  hXi: ['Variance shock scale ξ', 0, 1.2],
  hSpot: ['Spot S₀', 50, 160],
  hRate: ['Risk-free rate r', -0.03, 0.15],
  hQ: ['Dividend yield δ', 0, 0.1]
}
const hBase = {
  hPct: 50,
  hStrike: 100,
  hSigma: 0.2,
  hT: 1.4,
  hv0: 0.0625,
  hTheta: 0.04,
  hKappa: 2,
  hXi: 0.42,
  hRho: -0.72,
  hSpot: 100,
  hRate: 0.04,
  hQ: 0.01
}
const hInitial = () => ({
  N: 1500,
  seed: 637,
  steps: 120,
  limit: 150,
  progress: false,
  stats: true,
  kind: ['paths', 'pair', 'joint', 'mesh', 'conditional', 'calls'],
  callManual: false,
  callBand: true,
  callConditionalBand: true,
  reverse: false,
  groups: false,
  levelMode: false,
  fixedV: null,
  interval: false,
  probability: false,
  sLo: 90,
  sHi: 100,
  vLo: 0.02,
  vHi: 0.04,
  fixedS: null,
  cutMean: true,
  cutMarginal: true,
  cutBand: true,
  highlight: true,
  bins: false,
  vol: false,
  mean: true,
  band1: false,
  level: true,
  projections: [false, false, false],
  contours: true,
  margins: true,
  cloud: false,
  focus: -1,
  cameras: [],
  picks: ['hXi', 'hRho', 'hRho', 'hRho', 'hPct', 'hStrike'],
  fullRange: false
})
let hState = hInitial(),
  hResult,
  hResultKey = ''
const hKeys = () =>
  Object.keys(hSpec).filter(k =>
    k === 'hStrike'
      ? mode === 5
      : k === 'hSigma'
        ? mode === 5 && hState.callManual
        : k === 'hPct'
          ? mode === 4 &&
            !hState.levelMode &&
            hKind() !== 'compare' &&
            !(hKind() === 'slice' && hState.interval)
          : mode !== 0 || ['hT', 'hv0', 'hTheta', 'hKappa', 'hXi'].includes(k)
  )
const hKind = () => hState.kind[mode]
const h3d = () => ['paths', 'surface', 'joint', 'mesh', 'conditional'].includes(hKind())
const hHideDraw = () => mode >= 4 || ['surface', 'mesh', 'cloud'].includes(hKind())
// The stored 'hist' kind identifies 2D paths. Bins are a separate display choice.
const hTitle = () =>
  mode === 5
    ? 'European call prices by strike'
    : mode === 4
      ? hState.reverse
        ? 'Variance given price'
        : 'Price given variance'
      : {
          paths: hState.vol ? 'Instantaneous volatility' : 'Mean-reverting variance',
          hist: hState.vol ? '2D volatility paths' : '2D variance paths',
          surface:
            v.hXi === 0
              ? hState.vol
                ? 'Deterministic volatility'
                : 'Deterministic variance'
              : hState.vol
                ? 'Volatility density over time'
                : 'Variance density over time',
          pair: hState.vol ? 'Price and volatility' : 'Price and variance',
          joint: hState.vol ? 'Time, price and volatility' : 'Time, price and variance',
          mesh:
            v.hXi === 0 ? 'Terminal price at deterministic variance' : 'Joint density of price and variance',
          cloud: 'Terminal price and variance'
        }[hKind()]
const hPalette = () =>
  mode === 5
    ? 'Terminal MC draws one stock shock per path. Conditional MC averages over it. The dashed benchmark uses constant volatility.'
    : mode === 4
      ? h3d()
        ? 'Color follows conditional density.'
        : 'Color identifies each conditional curve.'
      : hKind() === 'mesh' || hKind() === 'surface'
        ? 'Color follows the height of the density surface.'
        : 'Color follows instantaneous volatility, from low to high.'
// Match the sample, time scale and camera within each P90/P10 pair.
// Keep the outcome axis nearly horizontal so the white profile stays legible.
function hCorrelationPair(given, orbit, elevation, theme) {
  const reverse = given === 'price'
  const fixed = x => [x, x, 1, x]
  return [90, 10].map(pct => {
    const high = pct === 90
    const note = reverse
      ? 'Follow variance at the ' +
        (high ? '90th' : '10th') +
        ' price percentile. As ρ rises, watch the white curve shift toward ' +
        (high ? 'higher' : 'lower') +
        ' variance. The price at this rank can move.'
      : 'Hold variance at P' +
        pct +
        ' as ρ rises from −0.95 to +0.95. Watch the white price curve move ' +
        (high ? 'right' : 'left') +
        ' and the gold mean curve change slope.'
    return {
      id: (high ? 'high-' : 'low-') + given,
      name: 'P' + pct + ' ' + given + ', vary ρ',
      kind: 'conditional',
      reverse,
      theme,
      secs: 24,
      progress: false,
      note,
      tracks: {
        hPct: fixed(pct),
        hRho: [-0.95, 0.95, 1, -0.95],
        hT: fixed(0.75),
        hv0: fixed(0.09),
        hTheta: fixed(0.09),
        hKappa: fixed(1.4),
        hXi: fixed(0.32),
        ...cameraTracks(orbit, elevation)
      }
    }
  })
}
function hInit() {
  Object.assign(spec, hSpec)
  Object.assign(v, hBase)
  for (const [k, s] of Object.entries(hSpec)) sweepNames[k] = s[0]
  Object.assign(looks, {
    // Half a loop swaps the initial variance but repeats T, κ and the
    // camera exactly. The two approaches share the same shocks and scale.
    h0: [
      'Return to equilibrium',
      'Aurora',
      40,
      {
        hT: [1.5, 2.5, 2, 2.5],
        hv0: [0.01, 0.23, 1, 0.23],
        hTheta: [0.12, 0.12, 1, 0.12],
        hKappa: [2, 4.5, 2, 2],
        hXi: [0.08, 0.08, 1, 0.08],
        yaw: [-28, -12, 2, -15]
      },
      120,
      {
        slug: 'return-to-equilibrium',
        theme: 'Neon',
        pitch: 0.19,
        limit: 62,
        note: 'Mean variance falls toward θ = 0.12 at the start. Halfway through, it rises toward the same level.'
      }
    ],
    h1: ['Leverage reversal', 'Pulse', 22, { hRho: [-1, 1, 1, -0.9] }, 75],
    h2: ['Leverage orbit', 'Neon', 28, { hRho: [-1, 1, 2, -0.72], yaw: [-65, 28, 1, -30] }, 150],
    h3: ['Turning ridge', 'Prism', 25, { hRho: [-0.98, 0.98, 1, -0.88], hXi: [0.16, 0.48, 2, 0.32] }, 150],
    h5: [
      'Across strikes',
      'Neon',
      26,
      { hStrike: [65, 145, 1, 100], hRho: [-0.82, -0.82, 1, -0.82], hXi: [0.62, 0.62, 1, 0.62] },
      150,
      {
        slug: 'across-strikes',
        kind: 'calls',
        note: 'Move the strike from in the money to out of the money. Compare both 95% bands as fewer calls finish in the money.'
      }
    ],
    h4: [
      'Ribbon of light',
      'Neon',
      24,
      {
        hPct: [3, 97, 1, 50],
        hRho: [-0.84, -0.84, 1, -0.84],
        yaw: [-33, -33, 1, -33],
        pitch: [25, 25, 1, 25]
      },
      150,
      {
        slug: 'ribbon-of-light',
        kind: 'conditional',
        note: 'Follow the white price curve from low to high variance. The gold line traces its mean.'
      }
    ]
  })
  Object.assign(alternatives, {
    h0: ['Feller boundary', 20, { hXi: [0.08, 0.72, 1, 0.15] }],
    h1: ['A year unfolds', 20, { hT: [0.02, 1, 1, 0.02] }],
    h2: ['Volatility bloom', 26, { hXi: [0.03, 0.7, 1, 0.12], hT: [0.4, 2.5, 1, 1.4] }],
    h3: ['Correlation only', 20, { hRho: [-1, 1, 1, -1] }],
    h5: [
      'Reverse the skew',
      24,
      { hStrike: [110, 110, 1, 110], hRho: [-0.9, 0.9, 1, -0.9], hXi: [0.65, 0.65, 1, 0.65] },
      {
        slug: 'reverse-skew',
        kind: 'calls',
        theme: 'Bloom',
        note: 'As correlation reverses, follow the right tail. The matched GBM curve stays fixed.'
      }
    ],
    h4: [
      'Turning veil',
      32,
      {
        hRho: [-0.93, 0.93, 1, -0.93],
        hPct: [10, 90, 2, 10],
        yaw: [-47, -18, 1, -35],
        pitch: [22, 22, 1, 22]
      },
      {
        slug: 'turning-veil',
        kind: 'conditional',
        reverse: true,
        theme: 'Pulse',
        note: 'Follow variance at a moving price percentile as correlation reverses. Watch the high end of the ridge switch sides.'
      }
    ]
  })
  if (typeof extraSweeps !== 'undefined')
    extraSweeps.h4 = [
      ...hCorrelationPair('variance', -13, 17, 'Neon'),
      ...hCorrelationPair('price', -73, 17, 'Pulse'),
      {
        id: 'shifting-odds',
        name: 'Shifting odds',
        secs: 20,
        kind: 'slice',
        theme: 'Aurora',
        tracks: { hPct: [4, 96, 1, 10], hRho: [-0.87, -0.87, 1, -0.87] },
        note: 'As terminal variance rises, the price distribution slides against the dashed marginal. The shaded region contains its middle 80%.'
      },
      {
        id: 'crossing-means',
        name: 'Crossing means',
        secs: 28,
        kind: 'compare',
        theme: 'Neon',
        tracks: { hRho: [-0.94, 0.94, 1, -0.94] },
        note: 'Compare price at three variance percentiles. Watch their means converge near zero correlation and then trade places.'
      },
      {
        id: 'tail-lenses',
        name: 'Tail lenses',
        secs: 30,
        kind: 'compare',
        groups: true,
        reverse: true,
        theme: 'Dusk',
        tracks: { hRho: [-0.9, 0.9, 1, -0.84], hT: [0.3, 2, 2, 1.4] },
        progress: false,
        note: 'Compare variance for low, middle and high price groups as correlation and horizon change.'
      }
    ]
  if (typeof extraSweeps !== 'undefined')
    extraSweeps.h5 = [
      {
        name: 'Compare pricing bands',
        id: 'compare-bands',
        kind: 'calls',
        theme: 'Neon',
        secs: 28,
        progress: false,
        tracks: {
          hRho: [-1, 1, 1, 0],
          hStrike: [100, 100, 1, 100],
          hSpot: [100, 100, 1, 100],
          hXi: [0.42, 0.42, 1, 0.42],
          hv0: [0.0625, 0.0625, 1, 0.0625],
          hTheta: [0.04, 0.04, 1, 0.04],
          hKappa: [2, 2, 1, 2],
          hT: [1.4, 1.4, 1, 1.4]
        },
        note: 'Follow the two bands as ρ moves from −1 to +1. They meet at both ends. Near zero, averaging over the stock shock removes much of the noise.'
      },
      {
        name: 'From constant variance',
        id: 'constant-variance',
        kind: 'calls',
        theme: 'Dusk',
        secs: 26,
        tracks: {
          hXi: [0, 0.82, 1, 0],
          hv0: [0.0625, 0.0625, 1, 0.0625],
          hTheta: [0.0625, 0.0625, 1, 0.0625],
          hRho: [-0.8, -0.8, 1, -0.8],
          hStrike: [100, 100, 1, 100]
        },
        note: 'Start with constant 25% volatility. Raise the variance shock scale and see the difference from GBM emerge from sampling noise.'
      }
    ]
  const view = gbQuery.get('view')
  hLast =
    {
      variance: 0,
      paired: 1,
      sculpture: 2,
      'joint-density': 3,
      joint: 3,
      correlation: 3,
      conditional: 4,
      conditionals: 4,
      calls: 5,
      'call-pricing': 5,
      pricing: 5
    }[view] ?? 2
  if (location.hash === '#heston') {
    hState.progress = gbProgress
    if (hLast === 4) {
      const plot = gbQuery.get('plot')
      if (['slice', 'compare'].includes(plot)) hState.kind[4] = plot
      hState.reverse = gbQuery.get('given') === 'price'
      hState.groups = gbQuery.get('groups') === '1'
      hState.interval = gbQuery.get('range') === '1' && plot === 'slice'
      hState.probability = gbQuery.get('probability') === '1'
      if (!hState.interval && gbQuery.has('level')) {
        const x = Number(gbQuery.get('level'))
        if (Number.isFinite(x) && x >= 0) {
          hState.levelMode = true
          hState[hState.reverse ? 'fixedS' : 'fixedV'] = x
        }
      }
      const cut = Number(gbQuery.get('percentile'))
      if (cut >= 1 && cut <= 99) v.hPct = cut
    }
    if (hLast === 0) {
      if (gbQuery.get('plot') === '2d') hState.kind[0] = 'hist'
      if (gbQuery.get('plot') === 'density') hState.kind[0] = 'surface'
      hState.vol = gbQuery.get('unit') === 'volatility'
      if (hState.kind[0] === 'hist' && !hState.vol && gbQuery.get('band') === '1') {
        hState.band1 = true
        hState.picks[0] = 'hKappa'
      }
    }
  }
  $('lesson').addEventListener('toggle', () => {
    if (heston && $('lesson').open) queueDraw()
  })
  $('hSteps').onchange = () => {
    stopSweep()
    hState.steps = +$('hSteps').value
    hTimeControls()
    queueDraw()
  }
  $('hPlay').onclick = () => $(activeAction()).onclick()
  // Click or tap without a camera drag to pin the same path across all views.
  let start
  canvas.addEventListener('pointerdown', e => {
    if (!heston) return
    start = start ? null : [e.clientX, e.clientY, e.pointerId]
  })
  canvas.addEventListener('pointermove', e => {
    if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5) start = null
  })
  canvas.addEventListener('pointercancel', () => (start = null))
  canvas.addEventListener('pointerup', e => {
    const tap = start && start[2] === e.pointerId
    start = null
    if (!tap || !heston || !hHit) return
    const i = hHit(e.offsetX, e.offsetY)
    hFocus(i === hState.focus ? -1 : i)
  })
}
function hEnter() {
  if (!$('building').hidden) {
    requestNumber++
    $('building').hidden = true
  }
  const max = $('count').closest('label').querySelector('.muted')
  hPrior = {
    cam: [yaw, pitch, zoom, panX, panY, panning],
    limit,
    progress: gbProgress,
    sizes: [...$('sizes').children],
    max: max.textContent,
    guide: $('guide').textContent
  }
  $('count').max = 10000
  put(max, 'Max 10,000')
  $('sizes').replaceChildren(
    ...[500, 1500, 3000, 5000, 10000].map(n => {
      const b = document.createElement('button')
      b.dataset.size = n
      b.textContent = n < 1000 ? n : n / 1000 + 'K'
      b.onclick = () => setSample(n)
      return b
    })
  )
  $('gbTools').hidden = true
  $('gbScenes').hidden = false
  $('gbSave').onclick = hSave
  put($('gbStatus'), '')
  $('gbName').value = ''
  hList()
  put($('num'), '05')
  put($('title'), 'Heston stochastic volatility')
  setViewNames(hViews)
  hRestore()
  hView(hLast, true)
}
function hRestore() {
  gbProgress = hState.progress
  $('limit').value = limit = hState.limit
  $('hSteps').value = hState.steps
  hSample(hState.N)
}
function hLeave() {
  $('hCoordinates').hidden = true
  delete $('hCoordinates').dataset.key
  canvas.removeAttribute('aria-describedby')
  hRemember()
  hState.limit = limit
  hState.progress = gbProgress
  ;[yaw, pitch, zoom, panX, panY, panning] = hPrior.cam
  $('pan').classList.toggle('on', panning)
  $('limit').value = limit = hPrior.limit
  gbProgress = hPrior.progress
  $('sizes').replaceChildren(...hPrior.sizes)
  $('count').max = 10000000
  put($('count').closest('label').querySelector('.muted'), hPrior.max)
  $('count').value = N
  $('hTools').replaceChildren()
  $('hLayers')?.remove()
  $('gbSave').onclick = gbSave
  $('gbName').value = ''
  put($('gbStatus'), '')
  gbList()
  canvas.style.touchAction = ''
  put($('guide'), hPrior.guide)
  canvas.setAttribute('aria-label', 'Brownian motion visualization')
  $('showStats').checked = otherStats
  hHit = null
}
function hSample(size, nextSeed = hState.seed) {
  hState.N = Math.min(10000, Math.max(1, Math.round(size)))
  hState.seed = nextSeed
  $('count').value = hState.N
  for (const b of $('sizes').children) b.setAttribute('aria-pressed', String(+b.dataset.size === hState.N))
}
function hSweepCount() {
  stopSweep()
  const run = ++generation
  counting = true
  let last = performance.now(),
    n = hState.N >= 10000 ? 100 : hState.N
  put($('play'), 'Ⅱ Pause')
  function tick(now) {
    if (run !== generation) return
    n = Math.min(10000, n * Math.pow(10, (Math.min(100, now - last) * speed()) / 4000))
    last = now
    hSample(n)
    if (n >= 10000) stopSweep()
    else timer = requestAnimationFrame(tick)
    draw()
  }
  timer = requestAnimationFrame(tick)
}
function hRemember() {
  hState.cameras[mode] = [yaw, pitch, zoom, panX, panY]
  hState.picks[mode] = $('pick').value
}
function hCamera() {
  resetCamera()
  yaw = mode === 4 ? -0.58 : mode === 3 ? -0.69 : mode === 0 ? -0.43 : -0.55
  pitch = mode === 4 ? 0.44 : mode === 3 ? 0.56 : mode === 0 ? 0.43 : 0.38
}
function hView(i, enter = false) {
  stopSweep()
  if (!enter) hRemember()
  mode = hLast = i
  hHit = null
  pointers.clear()
  hCamera()
  if (hState.cameras[i]) [yaw, pitch, zoom, panX, panY] = hState.cameras[i]
  syncViewChoice()
  $('count').closest('label').hidden = $('sizes').hidden = $('seed').hidden = false
  for (const el of $('layers').querySelectorAll('label')) el.hidden = !el.contains($('showStats'))
  $('showStats').checked = hState.stats
  syncDisplay()
  $('hTools').replaceChildren()
  $('params').replaceChildren()
  $('pick').replaceChildren()
  const keys = hKeys()
  for (const k of keys) {
    const [name, min, max] = spec[k],
      input = document.createElement('input'),
      lab = document.createElement('label')
    lab.htmlFor = input.id = k
    lab.innerHTML = name + '<output id="o' + k + '"></output>'
    Object.assign(input, {
      type: 'range',
      min,
      max,
      step: k === 'hPct' ? 0.1 : k === 'hv0' || k === 'hTheta' ? 0.0005 : 0.001,
      value: v[k]
    })
    input.oninput = () => {
      stopSweep()
      v[k] = +input.value
      if (k === 'hPct') updateLookInfo()
      queueDraw()
    }
    $('params').append(lab, input)
    $('pick').add(new Option(name, k))
    if (k === 'hXi' || k === 'hv0') {
      const note = document.createElement('div')
      note.className = 'hContext'
      note.id = k + 'Note'
      input.setAttribute('aria-describedby', note.id)
      input.after(note)
    }
  }
  $('pick').add(new Option('Simulation paths N', 'count'))
  if (!keys.includes(hState.picks[i]) && hState.picks[i] !== 'count')
    hState.picks[i] = mode === 5 ? 'hStrike' : 'hRho'
  $('pick').value = hState.picks[i]
  const types =
    mode === 0
      ? [
          ['paths', '3D path sculpture'],
          ['hist', '2D Paths'],
          ['surface', 'CIR density surface']
        ]
      : mode === 4
        ? [
            ['conditional', '3D surface'],
            ['slice', '2D slice'],
            ['compare', 'Compare']
          ]
        : mode === 3
          ? [
              ['mesh', 'Density surface'],
              ['cloud', 'Cloud + contours']
            ]
          : null
  if (types) {
    const list = document.createElement('select')
    list.id = 'hKind'
    list.setAttribute('aria-label', 'Representation')
    for (const [value, name] of types) list.add(new Option(name, value))
    list.value = hKind()
    list.onchange = () => hRepresentation(list.value)
    $('hTools').prepend(list)
  }
  if (mode === 4) hConditionControls()
  if (mode === 5) hCallControls()
  if (mode < 3) {
    const group = document.createElement('div')
    group.className = 'gbTimeModes hUnit'
    for (const [j, name] of ['Variance', 'Volatility'].entries()) {
      const b = document.createElement('button')
      b.textContent = name
      b.setAttribute('aria-pressed', String(!!j === hState.vol))
      b.onclick = () => {
        hState.vol = !!j
        for (const el of group.children) el.setAttribute('aria-pressed', String(el === b))
        hLayers()
        hLesson()
        renderPlotRanges()
        if (flight) flight.plot = activePlotRanges()
        queueDraw()
      }
      group.append(b)
    }
    $('hTools').append(group)
  }
  const lab = document.createElement('label')
  lab.htmlFor = 'hPath'
  lab.innerHTML =
    '<span>Trace path</span><input id="hPath" type="number" min="1" placeholder="All" step="1"><button type="button" id="hClear">Clear</button>'
  $('hTools').append(lab)
  $('hPath').onchange = e => {
    const n = Math.min(+$('hPath').max, Math.trunc(+e.target.value))
    hFocus(n > 0 ? n - 1 : -1)
    hUpdateFocus()
  }
  $('hPath').onkeydown = e => {
    if (e.key === 'Enter') e.target.blur()
  }
  $('hClear').onclick = () => hFocus(-1)
  hRepresentationControls()
  hTimeControls()
  restoreTheme()
  renderComposer()
  syncAction()
  queueDraw()
}
// A different projection of the same sample leaves the clock, view state,
// live sliders, saved sweep selection and camera (including orbit offset) intact.
function hRepresentation(kind) {
  if (hKind() === kind) return
  if (mode === 4) return hChangeCondition({ kind })
  hState.kind[mode] = kind
  hHit = null
  pointers.clear()
  hRepresentationControls()
  updatePalettePreview()
  const hint = $('composerHint').textContent
  fillTracks(sweepKeys(), sweepPlans.get(planId))
  put($('composerHint'), hint)
  renderPlotRanges()
  if (flight) flight.plot = activePlotRanges()
  queueDraw()
}
function hRepresentationControls() {
  $('hPath').closest('label').hidden = mode >= 4 || hKind() === 'surface'
  $('camera').hidden = !h3d()
  $('guide').hidden = mode >= 4 && !h3d()
  put(
    $('guide'),
    h3d()
      ? 'Drag to orbit, pinch or scroll to zoom' + (hHideDraw() ? '' : ' and tap a path to trace it')
      : hKind() === 'cloud'
        ? 'Tap a point to trace its path'
        : 'Tap a path to trace it across views'
  )
  $('limitLabel').hidden = hHideDraw()
  canvas.style.cursor = h3d() ? 'grab' : mode === 5 ? 'default' : 'crosshair'
  canvas.style.touchAction = h3d() ? 'none' : 'pan-y'
  hLayers()
  hLesson()
}
function hFocus(i) {
  hState.focus = i
  hUpdateFocus()
  queueDraw()
}
function hUpdateFocus() {
  const box = $('hPath')
  if (!box) return
  box.max = hState.N
  if (document.activeElement !== box)
    box.value = hState.focus < 0 || hState.focus >= hState.N ? '' : hState.focus + 1
  $('hClear').disabled = hState.focus < 0
}
function hLayers() {
  $('hLayers')?.remove()
  const wrap = document.createElement('div')
  wrap.id = 'hLayers'
  const option = (key, name, source = hState) => {
    const l = document.createElement('label'),
      el = document.createElement('input')
    el.type = 'checkbox'
    el.id = 'hLayer-' + key
    el.checked = source[key]
    el.onchange = () => {
      source[key] = el.checked
      if (key === 'bins') hLesson()
      if (mode === 4) updateLookInfo()
      queueDraw()
    }
    l.append(el, name)
    wrap.append(l)
  }
  if (mode < 2) {
    option(
      'mean',
      hState.vol
        ? mode
          ? 'Mean price and RMS volatility'
          : 'RMS volatility'
        : mode
          ? 'Mean price and variance'
          : 'Mean variance'
    )
    if (hKind() === 'hist' && !hState.vol) option('band1', '±1 SD')
    option('level', hState.vol ? 'Long-run RMS volatility √θ' : 'Long-run variance θ')
  }
  if (mode === 2) {
    for (const [j, name] of [
      'Time × price',
      'Time × ' + (hState.vol ? 'volatility' : 'variance'),
      'Price × ' + (hState.vol ? 'volatility' : 'variance')
    ].entries())
      option(j, name, hState.projections)
  }
  if (mode === 3) {
    option('contours', 'Contours')
    if (hKind() === 'mesh') option('cloud', 'Cloud')
    else option('margins', 'Marginals')
  }
  if (hKind() === 'hist') option('bins', 'Terminal bins')
  if (mode === 4) {
    if (h3d()) option('highlight', 'Highlight slice')
    else option('cutMarginal', 'Marginal')
    option('cutMean', 'Mean')
    if (hKind() === 'slice' && !hState.probability) option('cutBand', 'Middle 80%')
  }
  if (mode === 5) {
    option('callBand', 'Terminal 95% band')
    option('callConditionalBand', 'Conditional 95% band')
  }
  if (mode < 4 && hKind() !== 'surface') option('fullRange', 'Fit tails')
  const hint = document.createElement('span')
  hint.id = 'hLayerHint'
  hint.className = 'layerHint'
  hint.setAttribute('role', 'status')
  wrap.append(hint)
  $('showStats').closest('label').before(wrap)
}
// Mark controls that cannot change the current plot, retaining the user's
// choices for when the sweep leaves a boundary or an axis returns to Auto.
function hLayerStatus(p, f) {
  const hints = []
  function reflectOption(key, disabled, forced = false) {
    const box = $('hLayer-' + key)
    if (!box) return
    box.disabled = disabled
    box.checked = disabled ? forced : !!hState[key]
  }
  if (hKind() === 'hist' && hState.bins && (p.T < f.tMin || p.T > f.tMax)) {
    hints.push('Terminal bins appear when T is inside the time range.')
  }
  if (hKind() === 'hist' && !hState.vol && hState.band1 && p.xi === 0) {
    hints.push('At ξ = 0 the band has zero width. All variance paths follow the mean.')
  }
  if (mode === 3) {
    const flat = p.xi === 0
    reflectOption('contours', flat)
    reflectOption('cloud', flat, true)
    if (flat) hints.push('At ξ = 0, terminal variance is fixed. The plot shows points without contours.')
  }
  if (hKind() !== 'surface') {
    const state = mode < 3 && hState.vol ? 'volatility' : 'variance'
    const fixedState = plotCustom(state),
      fixedPrice = mode !== 0 && plotCustom('price')
    const locked = fixedState && (mode === 0 || fixedPrice)
    reflectOption('fullRange', locked)
    if (locked)
      hints.push(
        'Plot range fixes ' + (mode === 0 ? state : 'both axes') + '. Switch an axis to Auto to fit tails.'
      )
    else if (hState.fullRange) {
      if (fixedState || fixedPrice)
        hints.push(
          'Fitting ' +
            (fixedPrice ? state : 'price') +
            ' only. Plot range fixes ' +
            (fixedPrice ? 'price' : state) +
            '.'
        )
      else if (!f.tailsExpanded) hints.push('All tails already fit the current axes.')
      else hints.push(mode === 3 ? 'All terminal points fit.' : 'Axes fit all endpoints and drawn paths.')
    }
  }
  put($('hLayerHint'), hints.join(' '))
}
function hTimeControls() {
  $('gbTime').hidden = false
  $('gbProgress').setAttribute('aria-pressed', String(gbProgress))
  $('gbScaling').setAttribute('aria-pressed', String(!gbProgress))
  put(
    $('gbTimeNote'),
    gbProgress
      ? 'Reveal the same history on a fixed three-year grid.'
      : 'Reuse the same shocks over a shorter or longer horizon.'
  )
  put($('hGridLabel'), gbProgress ? 'Steps in 3 years' : 'Steps up to T')
}
function hPreset({
  tracks,
  initial,
  limit: drawn,
  pitch: elevation,
  kind,
  reverse = false,
  groups = false,
  bins = false,
  band1 = false,
  progress = !!tracks.hT,
  theme
}) {
  Object.assign(v, hBase, initial)
  $('speed').value = $('quickSpeed').value = '1'
  hState = hInitial()
  hState.limit = drawn ?? looks[planId][4]
  if (kind) hState.kind[mode] = kind
  if (mode === 4) Object.assign(hState, { reverse, groups })
  hState.bins = bins
  hState.band1 = band1
  if (band1) hState.picks[0] = 'hKappa'
  hState.progress = progress
  for (const [k, [lo, hi, , z]] of Object.entries(tracks)) if (k !== 'yaw') v[k] = z ?? (lo + hi) / 2
  const id = $('sweepChoice').value
  hRestore()
  hView(mode, true)
  $('sweepChoice').value = id
  if (tracks.yaw) yaw = (tracks.yaw[3] * Math.PI) / 180
  if (elevation != null) pitch = elevation
  if (tracks.pitch) pitch = (tracks.pitch[3] * Math.PI) / 180
  applyTheme(themes.find(t => t[0] === (theme ?? looks[planId][1])))
}
function hReset() {
  stopSweep()
  const kind = hKind()
  hState = hInitial()
  hState.kind[mode] = kind
  Object.assign(v, hBase)
  resetSweepPlan(viewKey())
  $('quickSpeed').value = $('speed').value = '1'
  hRestore()
  hView(mode, true)
}

function hParams() {
  return {
    trace: hState.focus >= limit ? hState.focus : -1,
    N: hState.N,
    draw: Math.min(limit, hState.N),
    steps: hState.steps,
    seed: hState.seed,
    progress: gbProgress,
    T: v.hT,
    v0: v.hv0,
    kappa: v.hKappa,
    theta: v.hTheta,
    xi: v.hXi,
    rho: v.hRho,
    spot: v.hSpot,
    rate: v.hRate,
    dividend: v.hQ
  }
}
// Moment-based viewing window independent of correlation. Fit the bounding
// ranges once per custom loop, or follow realized extremes on explicit request.
function hFrame(rows = {}) {
  const high = k => rows[k]?.hi ?? v[k],
    low = k => rows[k]?.lo ?? v[k]
  const horizon = rows.hT?.hi ?? (gbProgress ? 3 : v.hT)
  const k = low('hKappa'),
    xi = high('hXi'),
    v0 = high('hv0'),
    th = high('hTheta')
  let vMax = Math.max(v0, th) * 1.14
  for (let i = 1; i <= 16; i++) {
    const t = (i * horizon) / 16,
      e = Math.exp(-k * t),
      m = th + (v0 - th) * e
    const sd = xi * Math.sqrt(((1 - e) * (v0 * e + 0.5 * th * (1 - e))) / k)
    vMax = Math.max(vMax, m + 3.6 * sd)
  }
  const I = th * horizon + ((v0 - th) * -Math.expm1(-horizon * k)) / k
  const sigma = Math.sqrt(Math.max(I, Math.max(th, v0) * horizon * 0.75))
  const sMin =
    hKind() === 'joint'
      ? 0
      : low('hSpot') * Math.max(0, 1 + Math.min(0, low('hRate') - high('hQ')) * horizon - 2.45 * sigma)
  const sMax = high('hSpot') * (Math.exp(Math.max(0, high('hRate') - low('hQ')) * horizon) + 2.85 * sigma)
  return { horizon, sMin, sMax, vMax }
}
function hWindow(p, d) {
  const auto =
    flight?.fit ||
    hFrame(
      (timer || pausedSweep) && $('pick').value !== 'count'
        ? { [$('pick').value]: { lo: spec[$('pick').value][1], hi: spec[$('pick').value][2] } }
        : {}
    )
  const f = { ...auto }
  if (mode === 5) return f
  // Expand just enough for a traced history, regardless of the drawing cap.
  if (mode !== 4 && hState.focus >= 0 && hState.focus < p.N && hKind() !== 'surface') {
    const slot = Math.min(p.draw - 1, hState.focus),
      start = slot * (d.steps + 1)
    for (let i = start; i <= start + d.steps; i++) {
      f.vMax = Math.max(f.vMax, d.variance[i] * 1.04)
      f.sMin = Math.min(f.sMin, d.price[i] * 0.97)
      f.sMax = Math.max(f.sMax, d.price[i] * 1.03)
    }
  }
  if (mode !== 4 && hState.fullRange && hKind() !== 'surface') {
    // Statistics count every endpoint, even when Draw up to shows one path.
    // Also cover intermediate excursions in views that draw trajectories.
    const { vMax, sMin, sMax } = f
    function include(prices, variances) {
      for (let i = 0; i < variances.length; i++) {
        f.vMax = Math.max(f.vMax, variances[i] * 1.02)
        if (mode !== 0) {
          f.sMin = Math.min(f.sMin, prices[i] * 0.98)
          f.sMax = Math.max(f.sMax, prices[i] * 1.02)
        }
      }
    }
    include(d.endS, d.endV)
    if (mode !== 3) include(d.price, d.variance)
    f.tailsExpanded = f.vMax > vMax || f.sMin < sMin || f.sMax > sMax
  }
  // Relative limits refer to the original full loop, even with Fit tails
  // enabled. Tracing a path can still expand axes left on Auto.
  const vol = mode < 3 && hState.vol,
    key = vol ? 'volatility' : 'variance'
  if (plotCustom('price')) [f.sMin, f.sMax] = plotBounds('price', auto.sMin, auto.sMax)
  f.vMin = 0
  if (plotCustom(key)) {
    const [lo, hi] = plotBounds(key, 0, vol ? 100 * Math.sqrt(auto.vMax) : auto.vMax)
    f.vMin = vol ? (lo / 100) ** 2 : lo
    f.vMax = vol ? (hi / 100) ** 2 : hi
  }
  ;[f.tMin, f.tMax] = plotBounds('time', 0, auto.horizon)
  ;[f.zMin, f.zMax] = plotBounds('height', 0, 1)
  // Estimate on the uncropped grid. Moving the lower cut or zooming in
  // must not change bandwidth, bin masses or the reference peak.
  f.gridS0 = Math.min(auto.sMin, f.sMin)
  f.gridS1 = Math.max(auto.sMax, f.sMax)
  f.gridV = Math.max(auto.vMax, f.vMax)
  return f
}
function hLegend(p, focus, f) {
  const kind = hKind(),
    a = []
  const chip = (color, s) => '<span><i style="--c:' + color + '"></i>' + s + '</span>'
  if (kind === 'surface' || kind === 'mesh') {
    if (p.xi > 0) a.push('<span class="hKey">Z = 0 <span></span> Z = 1</span>')
    else if (kind === 'surface')
      a.push(chip(hState.mean ? '#ffd37b' : seriesB, hState.vol ? 'Volatility' : 'Variance'))
  }
  if (kind !== 'surface' && (kind !== 'mesh' || hState.cloud || p.xi === 0))
    a.push(
      '<span class="hKey">' +
        (mode === 3 ? 'Terminal volatility' : 'Volatility') +
        '　0% <span></span> 60%+</span>'
    )
  if (mode < 2) {
    if (hState.mean && (kind !== 'surface' || p.xi > 0))
      a.push(chip('#ffd37b', (mode === 1 ? 'E[Sₜ] and ' : '') + (hState.vol ? '√E[Vₜ]' : 'E[Vₜ]')))
    if (kind === 'hist' && !hState.vol && hState.band1) a.push(chip('#ffe0a1', '±1 SD'))
    if (hState.level) a.push(chip('#60e6c1', hState.vol ? 'Long-run RMS √θ' : 'θ'))
  }
  if (kind === 'hist' && hState.bins && p.T >= f.tMin && p.T <= f.tMax)
    a.push(chip('#80d9ff', 'Simulated'), chip('#d9caff', 'CIR law'))
  if (focus >= 0 && kind !== 'surface') a.push(chip('#f5fbff', 'Path ' + (focus + 1)))
  const key = a.join('')
  if (lastLegend !== key) {
    lastLegend = key
    $('key').innerHTML = key
  }
}
function hDraw(c, w, h) {
  const p = { ...hParams(), calls: mode === 5 },
    key = Object.values(p).join('|')
  if (key !== hResultKey) {
    hResult = HestonModel.simulate(p)
    hResultKey = key
  }
  const d = hResult,
    f = hWindow(p, d)
  const selected = hState.focus < p.N ? hState.focus : -1
  const focus = mode === 3 ? selected : Math.min(p.draw - 1, selected)
  const opts = {
    ...hState,
    focus,
    selected,
    single: hKind() === 'hist',
    vol: mode < 3 && hState.vol,
    ink: z => lightPalette[Math.min(80, Math.round((Math.sqrt(z) * 80) / 0.6))]
  }
  for (const k of hKeys()) {
    const text = hValue(k, v[k])
    put($('o' + k), text)
    $(k).setAttribute('aria-valuetext', text)
  }
  hReadouts(p, d, f)
  if (mode === 5) {
    hHit = null
    hCallDraw(c, w, h, p, d)
    return
  }
  if (mode === 4) {
    hHit = null
    hConditionDraw(c, w, h, p, d, f)
    return
  }
  hLayerStatus(p, f)
  hUpdateFocus()
  hLegend(p, selected, f)
  if (w < 20 || h < 20) return
  c.save()
  c.lineJoin = c.lineCap = 'round'
  hHit =
    hKind() === 'cloud'
      ? hCloud(c, w, h, p, d, f, opts)
      : h3d()
        ? hSpace(c, w, h, p, d, f, opts, hKind())
        : hFlat(c, w, h, p, d, f, opts)
  if (hHit && focus !== selected) {
    const hit = hHit
    hHit = (x, y) => {
      const index = hit(x, y)
      return index === focus ? selected : index
    }
  }
  c.restore()
}
const hStore = 'studio.heston.scenes.v1'
function hSaved() {
  return sceneStore
    .list(hStore, hViews)
    .filter(({ state }) => Array.isArray(state.kind) && Array.isArray(state.picks))
}
function hSave() {
  hRemember()
  hState.limit = limit
  hState.progress = gbProgress
  const name = $('gbName').value.trim() || hViews[mode] + ' (' + $('themeName').textContent + ')'
  const args = Object.fromEntries(Object.keys(hSpec).map(k => [k, v[k]]))
  const item = {
    name,
    args,
    mode,
    state: hState,
    theme: $('themeName').textContent,
    speed: speed(),
    plan: sweepPlans.get(viewKey())
  }
  if (sceneStore.save(hStore, item)) {
    $('gbName').value = ''
    put($('gbStatus'), 'Saved ' + name)
    hList()
  }
}
function hList() {
  $('gbList').replaceChildren()
  hSaved().forEach(item => {
    const row = document.createElement('div'),
      b = document.createElement('button'),
      x = document.createElement('button')
    row.className = 'row'
    b.textContent = item.name
    x.textContent = '×'
    x.setAttribute('aria-label', 'Delete ' + item.name)
    b.onclick = () => {
      stopSweep()
      hState = structuredClone(item.state)
      Object.assign(v, hBase, item.args)
      // Older 2D scenes always included the terminal distribution.
      hState.bins ??= hState.kind[0] === 'hist'
      hState.band1 ??= false
      hState = { ...hInitial(), ...hState }
      hState.kind[4] ??= 'conditional'
      hState.picks[4] ??= 'hPct'
      hState.kind[5] ??= 'calls'
      hState.picks[5] ??= 'hStrike'
      resetSweepPlan('h' + item.mode)
      sweepPlans.set('h' + item.mode, structuredClone(item.plan))
      $('speed').value = $('quickSpeed').value = item.speed
      hRestore()
      hView(item.mode, true)
      applyTheme(themes.find(t => t[0] === item.theme) || themes[0])
      put($('gbStatus'), 'Loaded ' + item.name)
    }
    x.onclick = () => {
      if (x.textContent === '×') {
        put(x, 'Delete?')
        return
      }
      sceneStore.remove(item, hList)
    }
    row.append(b, x)
    $('gbList').append(row)
  })
}

// The model and saved sweep ranges store rates as fractions. Convert only for the UI.
const hPercent = k => k === 'hRate' || k === 'hQ' || k === 'hSigma'
function hValue(k, x) {
  if (k === 'hPct') return String(+x.toFixed(1))
  if (k === 'hv0' || k === 'hTheta') return x.toFixed(4)
  if (hPercent(k)) return +(100 * x).toFixed(2) + '%'
  return axisNumber(x)
}
function hDiffusionText(p) {
  const z = HestonModel.diffusion(p.xi, p.v0)
  return z > 0 && z < 0.001 ? z.toPrecision(3) : z.toFixed(4)
}
function hMoments(p, d, f, vol, withPrice) {
  // Centered online moments remain well conditioned even for nearly constant V.
  let ms = 0,
    mv = 0,
    my = 0,
    ss = 0,
    sy = 0,
    yy = 0,
    outside = 0
  for (let i = 0; i < p.N; i++) {
    const x = d.endS[i],
      V = d.endV[i],
      y = vol ? Math.sqrt(V) : V
    const dx = x - ms,
      dy = y - my
    ms += dx / (i + 1)
    my += dy / (i + 1)
    mv += (V - mv) / (i + 1)
    ss += dx * (x - ms)
    yy += dy * (y - my)
    sy += dx * (y - my)
    outside += +(V < (f.vMin ?? 0) || V > f.vMax || (withPrice && (x < f.sMin || x > f.sMax)))
  }
  const denom = Math.sqrt(ss * yy)
  const corr = denom > 0 && p.xi > 0 && p.N > 1 ? Math.max(-1, Math.min(1, sy / denom)) : null
  return { ms, mv, my, corr, outside }
}
// The plot toolbar and full-screen shortcut use the same playback mode,
// including an edited custom plan before its first frame is prepared.
function hSyncPlay() {
  const custom = activeAction() === 'customPlay'
  const running = custom ? flightRunning : timer
  const customText = $('customPlay').dataset.fixed === 'true' ? 'Apply values' : '▶ Custom sweep'
  put($('hPlay'), running ? 'Ⅱ Pause' : custom ? customText : '▶ Sweep ' + (hLabels[$('pick').value] || 'N'))
}
function hReadouts(p, d, f) {
  const vol = mode < 3 && hState.vol
  const { ms, mv, my, corr, outside } = hMoments(p, d, f, vol, mode !== 0)
  const expectedV = HestonModel.meanV(p)
  const symbol = (vol ? 'σ' : 'V') + '<sub>T</sub>'
  const sampleY = ['Sample mean ' + symbol, vol ? pct(my) : my.toFixed(4), seriesA]
  if (mode === 0) {
    const expected = vol
      ? ['Theoretical RMS volatility', pct(Math.sqrt(expectedV))]
      : ['Expected V<sub>T</sub>', expectedV.toFixed(4)]
    stats(
      sampleY,
      expected,
      ['Sample RMS volatility', pct(Math.sqrt(mv)), seriesB],
      ['Variance half-life (years)', fmt(Math.LN2 / p.kappa)]
    )
  } else if (mode < 4) {
    stats(
      ['Sample mean S<sub>T</sub>', fmt(ms), seriesA],
      ['Expected S<sub>T</sub>', fmt(HestonModel.meanS(p))],
      sampleY,
      ['Sample corr(S<sub>T</sub>, ' + symbol + ')', corr === null ? '—' : fmt(corr), seriesB]
    )
  }
  hUpdateLesson(p, expectedV)
  put($('hv0Note'), 'Initial volatility √V₀ = ' + pct(Math.sqrt(p.v0)))
  put($('hXiNote'), 'Initial diffusion ξ√V₀ = ' + hDiffusionText(p))
  const feller = 2 * p.kappa * p.theta - p.xi * p.xi
  const gap = Math.abs(feller) < 1e-12 ? 0 : feller
  put(
    $('hFeller'),
    'Feller condition ' +
      (gap >= 0 ? 'met' : 'unmet') +
      '\n2κθ − ξ² = ' +
      (gap && Math.abs(gap) < 0.0001 ? gap.toPrecision(3) : gap.toFixed(4))
  )
  const count = p.N.toLocaleString('en-US')
  const sample =
    hKind() === 'surface'
      ? count + ' simulations for statistics'
      : (hHideDraw() ? '' : p.draw + ' drawn out of ') + count + ' simulated'
  put(
    $('sample'),
    sample + (outside && mode < 4 && hKind() !== 'surface' ? ', ' + outside + ' endpoints off scale' : '')
  )
  const k = $('pick').value
  const live = flight ? flightLabel() : k === 'count' ? 'N = ' + count : hLabels[k] + ' = ' + hValue(k, v[k])
  put($('live'), flight ? live : k === 'hT' ? live + ' y' : live + '    T = ' + axisNumber(p.T) + ' y')
  hSyncPlay()
  put(
    $('step'),
    flight
      ? 'Custom ranges active'
      : k === 'count'
        ? 'Log scale up to 10,000 paths'
        : hValue(k, spec[k][1]) +
          ' to ' +
          hValue(k, spec[k][2]) +
          (k === 'hT' ? ' years' : '') +
          ' with fixed draws'
  )
}
