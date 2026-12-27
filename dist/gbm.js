// Chapter 04 uses the studio's shared seeded Brownian grid and endpoint stream.
let gbm = false,
  gbLast = 0,
  gbPrior,
  gbGreek = 1,
  gbScale = 0,
  gbLayer = 0
const gbQuery = new URLSearchParams(location.search)
let gbProgress = gbQuery.get('time') === 'progression'
if (location.hash === '#gbm')
  gbLast = Math.max(0, ['transform', 'density', 'wealth', 'payoff', 'greeks'].indexOf(gbQuery.get('view')))
if (gbLast === 4 && gbQuery.get('greek') === 'theta') gbGreek = 3
const gbLabels = { years: 'T', vol: 'σ', drift: 'μ', spot: 'S₀', strike: 'K', rate: 'r', morph: 'α' }
const gbNames = ['Transform', 'Density', 'Wealth', 'Terminal payoff', 'Greeks']
const gbMetrics = ['Delta', 'Gamma', 'Vega', 'Theta', 'Call value']
// A figure space reserves one digit, so live values cannot recenter the legend.
const gbDigits = (value, width) => value.padEnd(width, ' ')
const gbInputs = {
  years: ['Horizon T (years)', 0.02, 3],
  vol: ['Volatility σ', 0.05, 1],
  drift: ['Drift μ', -0.2, 0.35],
  spot: ['Spot S₀', 50, 160],
  strike: ['Strike K', 40, 200],
  rate: ['Rate r', -0.03, 0.15],
  morph: ['Shape α', 0, 1]
}
const gbKeys = () =>
  [
    ['morph', 'vol', 'drift', 'years', 'spot'],
    ['morph', 'vol', 'drift', 'years', 'spot'],
    ['vol', 'drift', 'years', 'spot'],
    ['strike', 'vol', 'rate', 'years', 'spot'],
    ['years', 'vol', 'strike', 'rate', 'spot']
  ][mode]
const gb3d = () => mode < 2 || mode === 4,
  gbSim = () => mode === 0 || mode === 2 || mode === 3
const gbDefaults = { spot: 100, years: 1.6, vol: 0.46, drift: 0.08, strike: 110, rate: 0.04, morph: 0.88 }
const gbViews = [
  {},
  { vol: 0.58, morph: 1 },
  { vol: 0.8, years: 2.4 },
  { vol: 0.32, years: 1 },
  { vol: 0.28, years: 0.55 }
].map(x => ({ ...gbDefaults, ...x }))
const gbStates = gbViews.map(x => ({ ...x }))
const gbPalette = () =>
  gbProgress && gbSim()
    ? [
        'Color follows the displayed value at each time.',
        null,
        'Brighter segments show greater wealth.',
        'Color follows the amount above the strike.'
      ][mode]
    : [
        'Terminal return increases from left to right. The edge marks T.',
        'Early to late density slices',
        'Brighter paths contribute more terminal wealth.',
        'Brighter paths deliver larger payoffs.',
        'Surface values increase from left to right. Maturity is highlighted.'
      ][mode]
function gbInit() {
  $('lesson').addEventListener('toggle', () => {
    if (gbm && $('lesson').open) gbMoments()
  })
  Object.assign(v, gbDefaults)
  Object.assign(spec, gbInputs)
  for (const k in gbInputs) sweepNames[k] = gbInputs[k][0]
  gbInstallSweeps()
  $('gbScaling').onclick = () => gbSetTime(false)
  $('gbProgress').onclick = () => gbSetTime(true)
  $('gbSave').onclick = gbSave
  gbList()
}
function gbInstallSweeps() {
  // Use the same underlying shocks throughout each comparison. Progression
  // lights individual segments, while Scaling colors a path by its endpoint.
  const fixed = value => [value, value, 1, value]
  Object.assign(looks, {
    m0: [
      'Exponential bloom',
      'Prism',
      30,
      { morph: [0, 1, 2, 0.08], yaw: [-49, -16, 1, -32], vol: [0.32, 0.56, 1, 0.49] },
      112,
      {
        slug: 'exponential-bloom',
        pitch: 0.55,
        note: 'Follow the paths beneath the ridge as α stretches the upper tail.'
      }
    ],
    m1: [
      'Fold the tail',
      'Tide',
      30,
      { morph: [0, 1, 1, 1], vol: [0.28, 0.68, 1, 0.68], yaw: [-64, -20, 1, -40] },
      null,
      {
        slug: 'fold-the-tail',
        progress: false,
        pitch: 0.46,
        note: 'Watch the skewed price density unfold into a symmetric bell as α falls to zero.'
      }
    ],
    m2: [
      'The disappearing majority',
      'Ice',
      24,
      { vol: [0.12, 1, 1, 0.87], years: fixed(2.5), drift: fixed(0.08) },
      224,
      {
        slug: 'disappearing-majority',
        progress: false,
        note: 'The theoretical mean stays fixed. Higher volatility lowers the median and raises the top 1% share.'
      }
    ],
    m3: [
      'Strike passage',
      'Pulse',
      26,
      { strike: [64, 152, 2, 96], vol: [0.22, 0.42, 1, 0.35] },
      174,
      {
        slug: 'strike-passage',
        note: 'The moving strike lights up each stretch of a path that rises above it.'
      }
    ],
    m4: [
      'Gamma ridge',
      'Aurora',
      32,
      { years: [0.3, 2.9, 2, 2.45], vol: [0.14, 0.48, 1, 0.18], yaw: [-52, -16, 1, -38] },
      null,
      {
        slug: 'gamma-ridge',
        pitch: 0.4,
        note: 'The narrow peak near expiry spreads into a broader ridge as volatility rises.'
      }
    ]
  })
  Object.assign(alternatives, {
    m0: [
      'First year',
      24,
      { years: [0.12, 1, 1, 1], morph: fixed(1), vol: fixed(0.48), yaw: fixed(-14) },
      {
        slug: 'first-year',
        theme: 'Neon',
        pitch: 1.04,
        limit: 94,
        gbLayer: 1,
        note: 'Follow the same paths as a year unfolds. Each segment changes color with the stock price.'
      }
    ],
    m1: [
      'Opening bell',
      28,
      {
        years: [0.22, 2.5, 1, 2.5],
        morph: fixed(1),
        drift: fixed(0.18),
        vol: fixed(0.23),
        yaw: [-54, -24, 1, -29]
      },
      {
        slug: 'opening-bell',
        theme: 'Aurora',
        pitch: 0.36,
        note: 'Watch the bright edge advance as each new density slice settles behind it.'
      }
    ],
    m2: [
      'Compounding',
      28,
      { years: [0.35, 2.8, 1, 2.8], drift: fixed(0.26), vol: fixed(0.27) },
      {
        slug: 'compounding',
        theme: 'Dusk',
        limit: 126,
        gbScale: 1,
        note: 'On a linear price axis, the same percentage move spans more space as wealth grows.'
      }
    ],
    m3: [
      'A year to expiry',
      22,
      { years: [0.1, 1, 1, 1], strike: fixed(100), vol: fixed(0.38) },
      {
        slug: 'first-year',
        theme: 'Lagoon',
        limit: 116,
        note: 'The stock starts at the strike. Follow the endpoints into the payoff bars as the horizon moves.'
      }
    ],
    m4: [
      'Theta valley',
      32,
      {
        years: fixed(1.8),
        strike: fixed(100),
        rate: [-0.03, 0.15, 1, 0.12],
        vol: [0.15, 0.38, 2, 0.34],
        yaw: [-57, -24, 1, -44]
      },
      {
        slug: 'theta-valley',
        theme: 'Eclipse',
        pitch: 0.32,
        gbGreek: 3,
        note: 'Look beyond the trough at high spot prices. Daily Theta can turn positive when rates fall below zero.'
      }
    ]
  })
  Object.assign(extraSweeps, {
    m0: [
      {
        id: 'countercurrent',
        name: 'Countercurrent',
        secs: 34,
        theme: 'Dusk',
        pitch: 0.48,
        progress: false,
        limit: 86,
        note: 'Watch the ridge turn downward as drift falls. Higher volatility sends a few paths far above it.',
        tracks: {
          years: fixed(2.4),
          morph: fixed(1),
          drift: [-0.17, 0.31, 1, 0.31],
          vol: [0.15, 0.44, 1, 0.15],
          yaw: [-51, -24, 1, -38]
        }
      }
    ],
    m1: [
      {
        id: 'crest-reversal',
        name: 'Crest reversal',
        secs: 30,
        theme: 'Pulse',
        note: 'At drift 0.24, the most likely price rises over time when σ is below 0.4 and falls when σ is above it.',
        tracks: {
          years: fixed(1.875),
          morph: fixed(1),
          drift: fixed(0.24),
          vol: [0.16, 0.64, 1, 0.549],
          yaw: fixed(-82.205),
          pitch: fixed(22)
        }
      }
    ],
    m2: [
      {
        id: 'headwinds',
        name: 'Headwinds',
        secs: 26,
        theme: 'Bloom',
        progress: false,
        limit: 152,
        note: 'Drift tilts the whole fan. At μ = 0.08 the median is flat, even as the mean rises.',
        tracks: { years: fixed(2.65), vol: fixed(0.4), drift: [-0.2, 0.35, 1, 0.35] }
      }
    ],
    m3: [
      {
        id: 'first-light',
        name: 'First light',
        secs: 24,
        theme: 'Solar',
        progress: false,
        limit: 152,
        note: 'As spot rises past the fixed strike, entire paths light up according to their final payoffs.',
        tracks: { years: fixed(1), strike: fixed(110), vol: fixed(0.21), spot: [78, 142, 1, 124] }
      }
    ],
    m4: [
      {
        id: 'delta-wave',
        name: 'Delta wave',
        secs: 34,
        theme: 'Neon',
        pitch: 0.44,
        gbGreek: 0,
        note: 'The steep step near expiry follows the moving strike. Higher volatility softens the slope.',
        tracks: {
          years: fixed(1.9),
          strike: [72, 134, 1, 118],
          vol: [0.08, 0.56, 2, 0.135],
          yaw: [-54, -19, 1, -37]
        }
      }
    ]
  })
}
function gbSetTime(next) {
  if (globalThis.localVol) return lvSetTime(next)
  if (numeraire) return nuSetTime(next)
  if (gbProgress === next) return
  gbProgress = next
  if (!heston && sweepChoices.has(viewKey()) && !sweepEdits.has(viewKey())) markDraft()
  lockedPath = layer = sweepCache = labelLayout = null
  if (flight) flight.fit = planFrame(flight)
  gbTimeControls()
  if (heston) hLesson()
  else if (gbm) gbLesson()
  else studioLesson()
  updatePalettePreview()
  queueDraw()
}
// The Greeks always reveal exact maturity slices. Keep the other views' preference independent.
function gbTimeControls() {
  if (heston) return hTimeControls()
  const greek = gbm && mode === 4
  $('gbTime').hidden = greek
  if (greek) {
    $('clockGuide').replaceChildren()
    return
  }
  $('gbScaling').setAttribute('aria-pressed', String(!gbProgress))
  $('gbProgress').setAttribute('aria-pressed', String(gbProgress))
  const surface = gbm ? mode === 1 || (mode === 0 && gbLayer === 2) : gir ? mode === 1 : !ref && mode === 2
  const hints = surface
    ? ['Spread the slices across the selected horizon.', 'Add new slices as T advances.']
    : ref
      ? ['Stretch each path to the selected horizon.', 'Reveal the same paths and their first hits.']
      : gir && mode === 2 && $('route').value !== 'split'
        ? ['Scale the same terminal shocks with T.', 'Update both samples as new increments arrive.']
        : ['Move T to stretch or shrink the whole path.', 'Move T to reveal or rewind the same history.']
  put($('gbTimeNote'), hints[+gbProgress])
  $('clockGuide').innerHTML = gbm && gbSim() && !surface ? '' : timingGuide(surface)
}
function timingGuide(surface) {
  const title = '<h3>Two ways to change T</h3>'
  if (surface)
    return (
      title +
      '<p><strong>Scaling.</strong> The same number of slices spans the selected horizon. As T changes, their observation times change too.</p><p><strong>Time progression.</strong> A fixed grid of observation times reveals the surface one slice at a time. An extra slice marks T between observations. With the other inputs held fixed, the two views give the same density at any given time.</p>'
    )
  let text =
    title +
    '<p><strong>Scaling.</strong> A single unit path gives √T W(u) at time uT. As T changes, the same shocks stretch across the selected horizon.</p><p><strong>Time progression.</strong> Keep the other inputs fixed and move T from 1 to 2. The first year stays in place as a second year of increments appears. Rewind to see the same first year again.</p>'
  if (ref)
    text +=
      '<p>Once a path has reached a fixed barrier, it stays in the hit count. Its endpoint can still move back across the barrier. The colors and reflected portions follow the current endpoint. Single path looks ahead over the full horizon to choose a returning example when available, then follows it from the start.</p>'
  return text
}
function gbEnter() {
  gbPrior = [yaw, pitch, zoom, panX, panY, panning]
  put($('num'), '04')
  put($('title'), 'Geometric Brownian motion')
  setViewNames(gbNames)
  gbView(gbLast, true)
}
function gbLeave() {
  $('gbIntro')?.remove()
  gbRemember()
  ;[yaw, pitch, zoom, panX, panY, panning] = gbPrior
  $('pan').classList.toggle('on', panning)
  for (const el of [$('count').closest('label'), $('sizes'), $('seed')]) el.hidden = false
  canvas.setAttribute('aria-label', 'Brownian motion visualization')
}
function gbRemember() {
  const state = gbStates[mode]
  for (const k of gbKeys()) state[k] = v[k]
  state.pick = $('pick').value
  state.camera = [yaw, pitch, zoom, panX, panY]
}
function gbCamera() {
  resetCamera()
  yaw = -0.58
  pitch = 0.56
}
function gbPreset(preset = {}) {
  Object.assign(v, gbViews[mode])
  gbCamera()
  if (mode === 0) gbLayer = preset.gbLayer ?? 0
  if (mode === 2) gbScale = preset.gbScale ?? 0
  if (mode === 4) gbGreek = preset.gbGreek ?? 1
  gbChoices()
  for (const k of gbKeys()) $(k).value = v[k]
}
function gbReset() {
  stopSweep()
  resetSweepPlan(viewKey())
  gbStates[mode] = { ...gbViews[mode] }
  $('speed').value = $('quickSpeed').value = '1'
  $('limit').value = limit = 150
  gbPreset()
  gbView(mode, true)
  setSample(10000, 637)
}
function gbChoices() {
  const names = [
    ['Layers', 'Paths + density', 'Paths only', 'Density only'],
    null,
    ['Price axis', 'Logarithmic', 'Linear'],
    null,
    ['Call surface', ...gbMetrics]
  ][mode]
  gbTimeControls()
  $('gbChoice').replaceChildren()
  if (!names) return
  const labelEl = document.createElement('label'),
    select = document.createElement('select')
  labelEl.htmlFor = select.id = 'gbSelect'
  labelEl.textContent = names[0]
  names.slice(1).forEach(x => select.add(new Option(x, x)))
  select.selectedIndex = mode === 0 ? gbLayer : mode === 2 ? gbScale : gbGreek
  select.onchange = () => {
    if (mode === 0) gbLayer = select.selectedIndex
    else if (mode === 2) gbScale = select.selectedIndex
    else gbGreek = select.selectedIndex
    if (flight) flight.fit = planFrame(flight)
    else gbFrozen = null
    if (mode === 2) {
      if (flight) flight.plot = activePlotRanges()
      labelLayout = null
      renderPlotRanges()
    }
    if (sweepChoices.has(viewKey()) && !sweepEdits.has(viewKey())) markDraft()
    currentStats = null
    gbTimeControls()
    gbLesson()
    queueDraw()
  }
  $('gbChoice').append(labelEl, select)
}
function gbView(i, enter = false) {
  stopSweep()
  gbFrozen = null
  if (!enter) gbRemember()
  pointers.clear()
  mode = gbLast = i
  const state = gbStates[i],
    keys = gbKeys()
  for (const k of keys) v[k] = state[k]
  gbCamera()
  if (state.camera) [yaw, pitch, zoom, panX, panY] = state.camera
  syncViewChoice()
  $('camera').hidden = $('guide').hidden = !gb3d()
  canvas.style.cursor = gb3d() ? 'grab' : 'default'
  canvas.setAttribute('aria-label', 'Geometric Brownian motion, ' + gbNames[i])
  for (const el of [$('count').closest('label'), $('sizes'), $('limitLabel'), $('seed')]) el.hidden = !gbSim()
  for (const el of $('layers').querySelectorAll('label')) el.hidden = !el.contains($('showStats'))
  $('showStats').checked = otherStats
  syncDisplay()
  $('params').replaceChildren()
  $('pick').replaceChildren()
  for (const k of keys) {
    const [base, min, max] = spec[k],
      el = document.createElement('input'),
      lab = document.createElement('label')
    const name =
      mode === 4 && k === 'years'
        ? 'Time to expiry T (years)'
        : mode === 4 && k === 'spot'
          ? 'Spot today S₀'
          : base
    sweepNames[k] = name
    lab.htmlFor = el.id = k
    lab.innerHTML = name + '<output id="o' + k + '"></output>'
    Object.assign(el, { type: 'range', min, max, step: 0.001, value: v[k] })
    el.oninput = () => {
      gbFrozen = null
      stopSweep()
      v[k] = +el.value
      queueDraw()
    }
    $('params').append(lab, el)
    $('pick').add(new Option(name, k))
    if (k === 'years' && mode < 4) {
      const hint = document.createElement('div')
      hint.className = 'muted'
      hint.textContent =
        (mode === 3 ? 'Years until expiry. ' : 'Years from today. ') +
        'Custom sweeps fit time to the loop unless you set a plot range.'
      $('params').append(hint)
    }
  }
  if (gbSim()) $('pick').add(new Option('Simulation paths N', 'count'))
  $('pick').value = state.pick || (gbProgress ? 'years' : keys[0])
  gbChoices()
  restoreTheme()
  renderComposer()
  gbLesson()
  syncAction()
  queueDraw()
}
// Model moments always describe gross returns, even during a coordinate morph.
function gbIntro() {
  let intro = $('gbIntro')
  if (!intro) {
    intro = document.createElement('div')
    intro.id = 'gbIntro'
    $('conceptTitle').before(intro)
  }
  const pricing = mode >= 3
  const d = pricing ? 'r' : 'μ'
  intro.innerHTML = `
 <h2>Geometric Brownian motion</h2>
 <div class="eq">dSₜ = ${d}Sₜ dt + σSₜ dWₜ,\u3000S₀ &gt; 0</div>
 <p>${pricing ? 'For a non-dividend-paying stock under the risk-neutral measure ℚ, the return drift is the constant risk-free rate r.' : 'Under the physical measure ℙ, μ is the constant expected rate of return.'}
 The constant σ is the annualized volatility of returns. Wₜ is standard Brownian motion under ${pricing ? 'ℚ' : 'ℙ'}, and t is measured in years.</p>
 <p>At price Sₜ, the <strong>drift coefficient</strong> is ${d}Sₜ and the <strong>diffusion coefficient</strong> is σSₜ. Both scale with the stock price.</p>
 <h3>From the SDE to the gross return</h3>
 <p>Define the gross return Xₜ as the value at time t of one unit invested at time zero.</p>
 <div class="eq">Xₜ = Sₜ / S₀,\u3000X₀ = 1</div>
 <p>For example, if the stock rises from 100 to 110, Xₜ = 1.10 and the simple return Xₜ − 1 is 10%. Applying Itô’s formula to ln Xₜ and integrating gives the exact solution.</p>
 <div class="eq">ln Xₜ = (${d} − σ²/2)t + σWₜ<br>Xₜ = exp[(${d} − σ²/2)t + σWₜ]</div>
 <p>Since Wₜ ∼ N(0, t), the <strong>log return ln Xₜ is normal</strong> with mean (${d} − σ²/2)t and variance σ²t. The <strong>gross return Xₜ is lognormal</strong> for t &gt; 0.</p>
 <h3>Gross return at ${mode === 4 ? 'expiry' : 'the selected horizon'} (<span id="gbHorizon"></span>)</h3>
 <div class="gbMoments">${[
   ['Mean', 'E[Xₜ] = exp(' + d + 't)'],
   ['Variance', 'Var(Xₜ) = exp(2' + d + 't) [exp(σ²t) − 1]'],
   ['Median', 'Med(Xₜ) = exp((' + d + ' − σ²/2)t)']
 ]
   .map(
     ([name, formula], i) =>
       '<div><strong>' + name + '</strong><span>' + formula + '</span><b id="gbMoment' + i + '"></b></div>'
   )
   .join('')}</div>
 <p>Hold ${d} and T fixed and raise σ. The mean stays the same, the variance grows and the median falls. For the price Sₜ = S₀Xₜ, multiply the mean and median by S₀ and the variance by S₀².</p>`
  gbMoments()
}
function gbMoments() {
  const t = v.years,
    m = (mode >= 3 ? v.rate : v.drift) * t,
    q = v.vol ** 2 * t
  put($('gbHorizon'), horizonLabel(t, true))
  const values = [Math.exp(m), Math.exp(2 * m) * Math.expm1(q), Math.exp(m - q / 2)]
  values.forEach((number, i) => put($('gbMoment' + i), number.toFixed(5)))
}
function gbThetaGuide() {
  return `<div class="thetaGuide">
 <h3>Why Theta is asymmetric</h3>
 <p>Daily Theta estimates how much the call price changes in one day with spot, volatility and rates held fixed.</p>
 <div class="eq">Θ = [<span class="curvature">−½σ²S²Γ</span> <span class="financing">− rKe<sup>−rτ</sup>Φ(d₂)</span>]/365</div>
 <p><strong class="curvature">Uncertainty.</strong> Near the strike, one more day can change whether the call finishes in the money. The Gamma ridge creates the Theta valley. This effect fades in both tails.</p>
 <p><strong class="financing">Financing.</strong> A deep ITM call is almost certain to be exercised. At positive rates, the benefit of deferring payment of K shrinks each day. A deep OTM call is unlikely to require that payment.</p>
 <table>
 <caption>Daily call Theta at a fixed time to expiry, r &gt; 0</caption>
 <thead><tr><th scope="col">Component</th><th scope="col">Deep OTM</th><th scope="col">Near ATM</th><th scope="col">Deep ITM</th></tr></thead>
 <tbody>
 <tr><th scope="row" class="curvature">Uncertainty</th><td>→ 0</td><td>Large negative</td><td>→ 0</td></tr>
 <tr><th scope="row" class="financing">Financing</th><td>→ 0</td><td>Negative</td><td>Negative</td></tr>
 <tr><th scope="row">Total Θ</th><td>→ 0</td><td>Usually lowest</td><td>Negative</td></tr>
 </tbody></table>
 <p>Deep ITM, Θ approaches <span class="limit">−rKe<sup>−rτ</sup> / 365</span>. Lower <strong>Rate r</strong> through zero to see deep ITM Theta turn positive.</p>
 </div>`
}
function gbScaleGuide() {
  if (mode < 2) {
    const paths = !mode && gbLayer !== 2,
      showSurface = mode === 1 || gbLayer !== 1
    const date = gbProgress ? 'at 1/24 year or T, whichever comes first' : 'at T/48'
    let text =
      '<p>The floor shows time and the displayed value Yₜ. Every path starts at Y₀ = S₀. At α = 1, Yₜ equals Sₜ. Smaller α can produce negative Yₜ even though the stock price stays positive.</p>'
    if (showSurface)
      text += `<h3>How density becomes height</h3>
   <p>At t = 0 all probability sits at S₀. The first finite slice is drawn ${date}. The surface uses a square root to lift the tails and tanh to flatten very tall peaks.</p>
   <div class=eq>H = 0.93 tanh(0.66 √(C f<sub>Y</sub>))<br>C = S<sub>0,max</sub> σ<sub>max</sub> √T<sub>max</sub></div>
   <p>Here f<sub>Y</sub> is the density of Yₜ. The upper bounds of the active ranges set C for the whole sweep. A fixed input uses its current value. The ridge traces the mode. The slice colors track time and the bright edge marks T. Integrate f<sub>Y</sub> to get probabilities. The compressed height H has a different area.</p>`
    if (paths)
      text +=
        '<p>' +
        (gbProgress
          ? 'Segment color follows Yₜ. The palette position is 0.48 Yₜ/S₀.'
          : 'One color spans each path. Its palette position is 0.5 + 0.23 W<sub>T</sub>/√T, so the terminal Brownian shock determines the hue.') +
        ' Positions outside [0, 1] take the nearest end color.</p>'
    return text
  }
  if (mode === 4)
    return `<h3>How the surface is scaled</h3>
  <p>Let g be the selected value, such as Gamma or Theta. Each metric has a positive reference scale U set by the axis and parameter ranges. It stays fixed during the sweep.</p>
  <div class=eq>H = 0.81 sign(g) √(|g| / U)</div>
  <p>At the same scale, four times the magnitude gives twice the height. Negative values stay below zero. Color follows the compressed height and saturates at the palette limits. The numerical readouts use the original Black–Scholes values.</p>`
  const payoff = mode === 3
  const bars = payoff
    ? 'Stock and positive payoff bins share the largest count in the frame. The zero payoff marker has a fixed size and appears when zero is in view. Read the percentage for its probability.'
    : gbScale
      ? 'Each bin spans an equal price interval.'
      : 'Each bin spans an equal log-price interval. Higher bins cover a wider range of prices.'
  const level = payoff
    ? gbProgress
      ? 'the current intrinsic value max(Sₜ − K, 0) divided by 0.75 S₀'
      : 'the terminal payoff divided by 0.75 S₀'
    : gbProgress
      ? 'Sₜ / (3S₀)'
      : 'S<sub>T</sub> / (3 E[S<sub>T</sub>])'
  return `<h3>Reading bar length and color</h3>
  <p>Bar length equals the count in a bin divided by the largest visible bin count, times the available width. ${bars} Compare lengths within a frame. The scale can change as T moves.</p>
  <p>For color, let u be ${level}, capped at 1. The palette position 0.16 + 0.84√u makes small values easier to distinguish. ${payoff ? 'Values at or below the strike appear gray. ' : ''}The numerical results use the original amounts.</p>`
}

function gbLesson() {
  gbIntro()
  const [title, body, math, note, watch] = [
    [
      'What do Yₜ and α represent?',
      'Yₜ is the number plotted for each path at time t. α is a display setting outside the GBM model. The Shape slider changes how the same log return Lₜ is displayed. It leaves the simulated stock price Sₜ and the Brownian shocks unchanged.',
      'Lₜ = ln Xₜ = ln(Sₜ / S₀)<br>Yₜ = S₀ [1 + (exp(αLₜ) − 1)/α]\u3000for 0 &lt; α ≤ 1<br>Yₜ = S₀(1 + Lₜ)\u3000for α = 0',
      'Why divide by α? For small α, exp(αLₜ) is approximately 1 + αLₜ. Dividing the difference by α keeps the paths spread out as α approaches zero. All paths still start at S₀.',
      (gbLayer !== 1
        ? 'The density adjusts for the changing horizontal scale by dividing the log-return density by S₀ exp(αLₜ). '
        : '') + 'The statistics below the plot describe Y at T.'
    ],
    [
      'The lognormal sculpture',
      'A symmetric bell in log returns becomes a right-skewed density in price. Move Shape α from 0 to 1 to see the right tail stretch.',
      'Sₜ = S₀Xₜ,\u3000ln Xₜ ∼ N((μ − σ²/2)t, σ²t)<br>fₛ(s) = φ((ln(s/S₀) − (μ − σ²/2)t)/(σ√t)) / (sσ√t)',
      'Here φ is the standard normal density. As in Transform, α = 0 gives the linearized price S₀(1 + ln Xₜ) and α = 1 gives the exact price Sₜ. The surface and the statistics describe the displayed value Yₜ.',
      'Height shows probability density on a compressed scale. Each slice is a distribution at one time. The long tail stays visible as the early peak rises.'
    ],
    [
      'The disappearing majority',
      'Equal initial investments grow into very different outcomes. Hold μ fixed and increase σ. The mean stays put, even as the median falls.',
      'E[Sₜ] = S₀ exp(μt)\u3000\u3000median = S₀ exp((μ − σ²/2)t)',
      'When σ² exceeds 2μ, more than half the population finishes below its starting price. ' +
        (gbProgress
          ? 'Brighter segments show when wealth is high along a path.'
          : 'Brightness follows the final investment value.'),
      'Time runs horizontally. The vertical axis shows the value of one share. Bar length shows relative frequency at T. Top shares divide the wealth of the highest endpoints by all terminal wealth. Fractional ranks interpolate small samples. The chart shows a random subset. The log axis brings more of the rare winners into view. The count outside the range includes all simulated endpoints beyond the scale.'
    ],
    [
      'European call option payoff',
      'At expiry T, a European call pays the amount above the strike, or zero if the stock finishes at or below the strike. Under Q the return drift is r. Discount the average payoff to get the Monte Carlo price.',
      'Payoff = max(S<sub>T</sub> − K, 0)<br>C = exp(−rT) E<sup>Q</sup>[max(S<sub>T</sub> − K, 0)]<br>C = S₀ Φ(d₁) − K exp(−rT) Φ(d₂)',
      'd₁ = [ln(S₀/K) + (r + σ²/2)T]/(σ√T), d₂ = d₁ − σ√T. Φ is the standard normal CDF. The stock pays no dividends.',
      'Time runs from today to the right. Each path stops at expiry T. Faint horizontal lines carry the terminal prices to the stock histogram. The vertical scale is shared by stock prices and payoffs. Follow a line from S(T) to its payoff. For K = 100, a stock ending at 120 pays 20, while one ending at 90 pays 0. Bar length is proportional to the number of outcomes in each interval. Both sets use the same scale. The zero marker collects outcomes with S(T) ≤ K at expiry. The prices below the chart discount the payoffs back to today. The count outside the range includes all simulated stock endpoints beyond the scale. Sweep N to compare Monte Carlo with Black–Scholes.'
    ],
    [
      'The Greeks of a European call',
      'The surface varies spot S and time remaining τ. For a call expiring T years from today, τ = T − t after t years have passed. Today t = 0, so the selected point is (S₀, T). At expiry τ = 0.',
      'Δ = Φ(d₁)\u3000\u3000Γ = φ(d₁)/(Sσ√τ)<br>Vega = Sφ(d₁)√τ / 100<br>Θ = [−Sφ(d₁)σ/(2√τ) − rK exp(−rτ) Φ(d₂)] / 365',
      'd₁ = [ln(S/K) + (r + σ²/2)τ]/(σ√τ), d₂ = d₁ − σ√τ. φ and Φ are the standard normal density and CDF. Vega is per volatility point and theta per calendar day.',
      'The model evaluates Black–Scholes from 0.02 years to T. Increase T to reveal more maturities, or decrease it to approach expiry. The bright curve marks T. Its white point gives the value at today’s spot S₀. Trace the point down to the grid to read both coordinates. Follow Gamma toward the 0.02-year edge to see the ridge narrow around the strike. The grid stops just short of expiry, where Gamma becomes singular at the strike.'
    ]
  ][mode]
  put($('conceptTitle'), title)
  put($('intuition'), body)
  $('formula').innerHTML = math
  put($('note'), note)
  const example =
    mode < 2
      ? `
 <h3>What changes at the two endpoints?</h3>
 <p>The stock Sₜ follows GBM throughout. The slider changes only the displayed value Yₜ. Write Lₜ = ln(Sₜ / S₀) for the log return.</p>
 <p><strong>α = 1: Exact stock price.</strong> Substituting α = 1 gives Yₜ = S₀ exp(Lₜ) = Sₜ.</p>
 <p><strong>α = 0: First-order linearization of the exact GBM solution.</strong> Around Lₜ = 0, the first two terms of the Taylor expansion give exp(Lₜ) ≈ 1 + Lₜ. The slider’s limiting value is therefore</p>
 <div class="eq">Yₜ = S₀(1 + Lₜ) = S₀[1 + (μ − σ²/2)t + σWₜ].</div>
 <p>This approximation is most accurate for small log returns. It keeps the Itô correction −σ²t/2 and leaves the simulation time grid unchanged.</p>
 <p><strong>ABM equivalence at α = 0.</strong> The linearized price Yₜ follows arithmetic Brownian motion with the same Brownian shocks and these transformed coefficients.</p>
 <div class="eq">dYₜ = μ<sub>ABM</sub> dt + σ<sub>ABM</sub> dWₜ,\u3000Y₀ = S₀<br>μ<sub>ABM</sub> = S₀(μ − σ²/2)<br>σ<sub>ABM</sub> = S₀σ</div>
 <h3>One path, three ways to display it</h3>
 <p>Suppose S₀ = 100 and Sₜ = 144. The gross return is 1.44 and the log return is ln(1.44) ≈ 0.3646. Keep this path fixed and change only α.</p>
 <div class="gbMoments">
 <div><strong>α = 0: Linearized price</strong><span>100 [1 + ln(1.44)]</span><b>Yₜ ≈ 136.46</b></div>
 <div><strong>α = 0.5: Intermediate</strong><span>100 [1 + (√1.44 − 1)/0.5]</span><b>Yₜ = 140</b></div>
 <div><strong>α = 1: Exact price</strong><span>100 × 1.44</span><b>Yₜ = 144</b></div>
 </div>
 <p>α controls curvature. A uniform scale factor would stretch every distance equally. Increasing α stretches gains more than losses of the same log magnitude. The symmetric bell turns into a right-skewed density. Only at α = 1 does the display show actual prices for every path.</p>`
      : mode === 4
        ? gbThetaGuide()
        : ''
  const progress = gbProgress
  const timing =
    gbSim() && (mode !== 0 || gbLayer !== 2)
      ? `
 <h3>Two ways to change T</h3>
 <p><strong>Scaling.</strong> A single path on the unit interval supplies √T W(u) at time uT. At half the horizon we always use the same halfway shock. Increasing T stretches the whole curve.</p>
 <p><strong>Time progression.</strong> Keep the other inputs fixed and increase T from one year to two. The first year stays in place and the next year unfolds. Rewind to one year and you see the same path again. Select Resample for a new history.</p>
 <p>Both methods give the same theoretical distribution at each T. Time progression also keeps the Brownian increments in chronological order. The two modes share their one-year sample.</p>`
      : ''
  $('walk').innerHTML =
    example +
    '<h3>Reading the view</h3><p>' +
    watch +
    '</p>' +
    (mode < 4
      ? '<p>Horizon T is the number of years from today to ' +
        (mode === 3
          ? 'expiry. Both histograms appear on the right whenever T is in view.'
          : 'the last observation. The time axis normally spans 0 to 3 years. A custom sweep fits the loop or uses the time window set in Plot range.') +
        '</p>'
      : '') +
    gbScaleGuide() +
    timing
  put(
    $('method'),
    mode === 4
      ? 'The model uses analytic Black–Scholes values for positive spot and maturity.'
      : mode < 2 && (mode || gbLayer !== 1)
        ? 'The surface uses the analytical density of the displayed value. '
        : ''
  )
  if (gbSim()) {
    $('method').textContent += progress
      ? 'Time progression uses 256 Brownian steps per year, up to 768 steps. Each grid point uses the exact GBM solution. Within one step, the animation uses the square root of the elapsed fraction times the next increment. This interpolation preserves the variance at T. Independent increments hold on the grid. '
      : 'Scaling uses 256 Brownian steps over the selected horizon and the exact GBM solution. '
    $('method').textContent +=
      'All endpoints enter the estimates. The first 10,000 draws have individual endpoints. Above 10,000, additional draws use grouped Gaussian endpoints at 1/16,384 resolution, scaled by √T for each horizon. Only paths from the first 1,000 draws are shown. Extreme values can fall outside the plot.'
  }
}
const gbClip = x => Math.max(0, Math.min(1, x))
const gbColor = x => lightPalette[Math.round(gbClip(x) * (lightPalette.length - 1))]
function gbBS(S, K, r, s, t) {
  const root = Math.sqrt(t),
    d = (Math.log(S / K) + (r + 0.5 * s * s) * t) / (s * root),
    e = d - s * root
  const a = normalCDF(d),
    b = K * Math.exp(-r * t) * normalCDF(e),
    f = pdf(d)
  // A user-specified lower spot can be so small that both terms of Gamma
  // underflow. In this tail the representable limiting value is zero.
  return [
    a,
    f === 0 ? 0 : f / (S * s * root),
    (S * f * root) / 100,
    ((-S * f * s) / (2 * root) - r * b) / 365,
    Math.max(0, S * a - b)
  ]
}
// Save the framing of a custom sweep along with the snapshot.
let gbFrozen = null
function gbRange(k) {
  // The path history must stay put even when T is dragged manually while a
  // different input is selected for the uniform sweep.
  if (flight) return customRange(k)
  if (gbFrozen?.[k]) return gbFrozen[k]
  if ((mode === 4 || gbProgress) && k === 'years') return gbInputs.years.slice(1)
  return $('pick').value === k ? spec[k].slice(1) : [v[k], v[k]]
}
function gbSpotAxis(strike, maxSpot) {
  return [Math.min(25, strike[0] * 0.45), Math.max(190, strike[1] * 1.6, 1.3 * maxSpot)]
}
function gbPlotSuggestions() {
  const rows = flight?.rows || readSweepRows(null, true)
  if (!rows) return {}
  const fit = flight?.fit || planFrame({ rows, boundsOnly: true })
  const range = k => (rows[k] ? [rows[k].lo, rows[k].hi] : [v[k], v[k]])
  const greek = mode === 4
  const price = greek ? gbSpotAxis(range('strike'), range('spot')[1]) : [fit.low, fit.high]
  const key = mode === 2 && !gbScale ? 'logPrice' : 'price'
  return { time: [greek ? 0.02 : 0, fit.horizon], [key]: price }
}
function gbText(c, x, y, s, color = '#bac6df', align = 'left') {
  const H = c.canvas.clientHeight,
    W = c.canvas.clientWidth
  c.textAlign = align
  const l = c.measureText(s).width,
    dx = align === 'center' ? l / 2 : align === 'right' ? l : 0
  label(c, Math.min(W - l + dx - 4, Math.max(4 + dx, x)), Math.max(12, Math.min(H - 5, y)), s, color)
  c.textAlign = 'left'
}
function gbGlow(c, points, color, size = 1.6) {
  c.save()
  c.shadowBlur = 10
  c.shadowColor = color
  line(c, points, color, size)
  c.restore()
}
// Orthographic camera. World dimensions stay fixed throughout each sweep.
function gbGreekUnit(upperSpot, maxV, minK, minV) {
  return [
    1,
    Math.max(0.04, 0.399 / (minK * minV * Math.sqrt(0.02))),
    Math.max(1.15, (0.399 * upperSpot * Math.sqrt(3)) / 100),
    Math.max(0.17, (upperSpot * 0.399 * maxV) / (2 * Math.sqrt(0.02) * 365)),
    upperSpot
  ][gbGreek]
}
// Clip segments in the time/value plane before projecting. This also works
// edge-on, where a canvas mask would have zero area, and retains crossings
// even if neither endpoint lands within a narrow plot window.
function gbWindowTrace(c, frame) {
  let px,
    py,
    connected = false
  return (x, y) => {
    if (px !== undefined) {
      const dx = x - px,
        dy = y - py
      if (x < 0 || px > 1 || Math.min(y, py) > 1 || Math.max(y, py) < 0) connected = false
      else {
        let a = 0,
          b = 1
        if (px < 0) a = -px / dx
        if (x > 1) b = (1 - px) / dx
        if (py < 0) a = Math.max(a, -py / dy)
        if (py > 1) a = Math.max(a, (1 - py) / dy)
        if (y < 0) b = Math.min(b, -py / dy)
        if (y > 1) b = Math.min(b, (1 - py) / dy)
        if (a <= b) {
          if (!connected) c.moveTo(...frame(px + a * dx, py + a * dy))
          c.lineTo(...frame(px + b * dx, py + b * dy))
        }
        connected = a <= b && b === 1
      }
    }
    px = x
    py = y
  }
}
function gbSurface(c, w, h, history) {
  const zSample = history?.z || ends
  const greek = mode === 4,
    { spot: S, vol: s, rate: r, years: T, drift: m, strike: K } = v
  const a = v.morph,
    root = Math.sqrt(T),
    b = m - (s * s) / 2
  const map = x => S * (1 + (a < 1e-7 ? x : Math.expm1(a * x) / a))
  const maxT = gbRange('years')[1],
    maxS = gbRange('spot')[1],
    maxV = gbRange('vol')[1]
  const fit = flight?.fit || gbFrozen?.fit,
    span = fit?.horizon || gbInputs.years[2]
  const upper = Math.min(
    1.75,
    Math.max(0.18, gbRange('drift')[1] * maxT + 1.72 * maxV * Math.sqrt(maxT) - 0.5 * maxV ** 2 * maxT)
  )
  const loA = gbRange('morph')[0]
  const [autoLow, autoHigh] = greek
    ? gbSpotAxis(gbRange('strike'), maxS)
    : [
        fit?.low ?? Math.min(0, maxS * (1 - (1 - loA) * Math.min(2.5, 2 * maxV * Math.sqrt(maxT)))),
        fit?.high || maxS * Math.exp(upper)
      ]
  const [low, upperSpot] = plotBounds('price', autoLow, autoHigh)
  const [tMin, tMax] = plotBounds('time', greek ? 0.02 : 0, span)
  const timePos = t => (t - tMin) / (tMax - tMin),
    inTime = T >= tMin && T <= tMax
  const croppedTime = tMin !== (greek ? 0.02 : 0) || tMax !== span,
    cropped = croppedTime || low !== autoLow || upperSpot !== autoHigh
  const windowLabels = cropped ? { tMin, tMax } : {}
  const pos = x => (x - low) / (upperSpot - low)
  const ca = Math.cos(yaw),
    sa = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch)
  // Reserve headroom for the highest call surfaces, including the full Delta plateau.
  // The camera depends on projection and chart type, never the active sweep value.
  const tall = greek && [0, 2, 4].includes(gbGreek)
  const depth = (0.71 * Math.abs(ca) + 0.86 * Math.abs(sa)) * Math.abs(sp)
  const size = tall
    ? Math.min(gbGridSize(w, h), (zoom * (h - 43)) / (2 * depth + 0.81 * Math.abs(cp)))
    : gbGridSize(w, h) * (greek && gbGreek === 1 ? 0.96 : 1)
  const showMesh = mode !== 0 || gbLayer !== 1
  const up = greek ? (gbGreek === 3 ? 0.31 : 0.84) : showMesh ? 0.93 : 0
  const down = greek && gbGreek === 3 ? 0.84 : 0
  const fitted = fit && gbFraming(w, h, up, down, cropped ? null : fit.profile)
  const sx = fitted?.sx ?? size,
    sy = fitted?.sy ?? size
  const cx = fitted?.cx ?? w * (0.5 + panX),
    cy =
      fitted?.cy ??
      (tall
        ? h * (0.5 + panY) - 10 + 0.405 * size * cp
        : h * ((greek && gbGreek === 3 ? 0.405 : 0.61) + panY))
  function frame(t, y, z = 0) {
    const x = (t - 0.5) * 1.72,
      d = (0.5 - y) * 1.42
    return [cx + sx * (x * ca + d * sa), cy + sy * ((d * ca - x * sa) * sp - z * cp)]
  }
  const P = (u, y, z = 0) => frame(greek ? u * u : timePos(u * T), y, z)
  // Use a single height scale per sweep, including the narrowest near-expiry ridge.
  const minK = gbRange('strike')[0],
    minV = gbRange('vol')[0]
  const unit = gbGreekUnit(Math.max(autoHigh, upperSpot), maxV, minK, minV)
  const Z = (j, x) => Math.sign(x) * Math.sqrt(Math.abs(x) / unit) * 0.81
  const densityHeight = d => 0.93 * Math.tanh(0.66 * Math.sqrt(d * maxS * maxV * Math.sqrt(maxT)))
  // Sample the strike exactly and concentrate knots around it at short expiries.
  const axis = u =>
    u === 0
      ? low
      : u === 1
        ? upperSpot
        : K <= low || K >= upperSpot
          ? low + (upperSpot - low) * u
          : u < 0.5
            ? K - (K - low) * (1 - 2 * u) ** 1.55
            : K + (upperSpot - K) * (2 * u - 1) ** 1.55
  const tau = u => tMin + (tMax - tMin) * u * u
  const maturity = greek ? Math.sqrt(gbClip(timePos(T))) : 0
  const value = (p, t) => gbBS(p, K, r, s, t)[gbGreek]
  const grid = '#718dcb30'
  for (let j = 0; j <= 8; j++) {
    const u = j / 8
    line(c, [frame(0, u), frame(1, u)], grid, 0.7)
    if (greek) line(c, [frame(u, 0), frame(u, 1)], grid, 0.7)
  }
  if (!greek) {
    const parts = fit ? 4 : 3
    for (let year = 0; year <= parts; year++)
      line(c, [frame(year / parts, 0), frame(year / parts, 1)], '#829ed550', 0.8)
    if (inTime) {
      c.save()
      c.setLineDash([4, 4])
      line(c, [P(1, 0), P(1, 1)], accent, 1)
      c.restore()
    }
  }
  // Retain every completed analytical slice. Only the leading edge moves.
  // Default progression uses 24 density slices per year. A narrow window
  // gets a finer fixed grid. Greeks keep a quadratic mesh near expiry.
  const progressive = greek || gbProgress
  // The reveal stops at the window edge. The model horizon and statistics
  // still use T even when it is outside the selected interval.
  const lastDate = Math.min(T, tMax)
  const sliceCount = Math.max(48, Math.ceil(24 * (tMax - tMin)))
  const intervals = greek ? maturity * 48 : croppedTime ? timePos(lastDate) * sliceCount : T * 24
  // Paths only has no density slices. Skip building thousands of projected
  // vertices per frame while keeping the path and moment calculations.
  const rowCount =
    !showMesh || T < tMin ? -1 : T === tMin ? 0 : progressive ? Math.ceil(intervals - 1e-10) : 48
  const steps = 112,
    rows = []
  const cut = y => (a < 1e-7 ? y / S - 1 : Math.log(Math.max(1e-12, 1 + a * (y / S - 1))) / a)
  const lowerCut = greek ? 0 : cut(low),
    upperCut = greek ? 0 : cut(upperSpot)
  for (let i = greek || tMin > 0 ? 0 : 1; i <= rowCount; i++) {
    const last = i === rowCount
    let t = greek ? (last ? maturity : i / 48) : progressive ? (last ? 1 : i / (24 * T)) : i / 48
    let date = greek ? tau(t) : progressive && !last ? i / 24 : T * t
    if (croppedTime && !greek) {
      date = last
        ? lastDate
        : tMin + (progressive ? ((tMax - tMin) * i) / sliceCount : ((lastDate - tMin) * i) / 48)
      t = date / T
    }
    const pts = [],
      level = [],
      sd = s * Math.sqrt(date)
    const left = Math.max(-4, (lowerCut - b * date) / sd),
      right = Math.min(4, (upperCut - b * date) / sd)
    if (!greek && left > right && cropped) continue
    for (let j = 0; j <= steps; j++) {
      const u = j / steps
      let y, z
      if (greek) {
        const spot = axis(u)
        y = gbClip(pos(spot))
        z = Z(gbGreek, value(spot, date))
      } else {
        const q = left + (right - left) * u,
          x = b * date + sd * q
        y = pos(map(x))
        const dens = pdf(q) / (sd * S * Math.exp(a * x))
        z = densityHeight(dens)
      }
      if (y < -0.00001 || y > 1.00001) continue
      pts.push(greek ? P(t, y, z) : frame(timePos(date), y, z))
      level.push(z)
    }
    rows.push({ pts, t, date, level })
  }
  if (!mode && gbLayer !== 2 && T >= tMin) {
    const count = Math.min(limit, N)
    c.save()
    c.globalCompositeOperation = 'lighter'
    if (history) {
      // Use the component of the projected price axis perpendicular to time.
      // The gradient then colors equal prices alike at every observation.
      const [ox, oy] = frame(0, 0),
        [ex, ey] = frame(1, 0),
        [ax, ay] = frame(0, 1)
      const dx = ex - ox,
        dy = ey - oy,
        f = ((ax - ox) * dx + (ay - oy) * dy) / (dx * dx + dy * dy || 1)
      const end = [ax - f * dx, ay - f * dy]
      const distance = Math.hypot(end[0] - ox, end[1] - oy)
      const ink =
        distance < 2
          ? gbColor(0.5)
          : gbPathInk(c, [ox, oy], end, u => gbColor(0.48 + (0.48 * (low + (upperSpot - low) * u - S)) / S))
      // A view along the plane has no well-defined time cut in screen space.
      const clip =
        Math.abs(dx * (ay - oy) - dy * (ax - ox)) < 50 * Math.hypot(ax - ox, ay - oy)
          ? null
          : t => {
              const u = timePos(t)
              for (const [x, y] of [
                [-1, -1],
                [u, -1],
                [u, 2],
                [-1, 2]
              ])
                c.lineTo(...frame(x, y))
            }
      gbReveal(
        c,
        history,
        [w, h, count, S, s, b, a, low, upperSpot, cx, cy, sx, sy, tMin, tMax, cropped, yaw, pitch],
        clip,
        (ctx, start, last, tip) => {
          ctx.strokeStyle = ink
          ctx.globalAlpha = Math.min(0.63, 2.55 / Math.sqrt(count))
          ctx.lineWidth = 0.85
          ctx.globalCompositeOperation = 'lighter'
          for (let i = 0; i < count; i++) {
            const p = history.curves[i]
            ctx.beginPath()
            let inside = false
            const trace = cropped && gbWindowTrace(ctx, frame)
            const vertex = (t, y) => {
              if (trace) return trace(timePos(t), y)
              if (y < 0 || y > 1) {
                inside = false
                return
              }
              const x = (t / span - 0.5) * 1.72,
                d = (0.5 - y) * 1.42
              const px = cx + sx * (x * ca + d * sa),
                py = cy + sy * (d * ca - x * sa) * sp
              if (inside) ctx.lineTo(px, py)
              else ctx.moveTo(px, py)
              inside = true
            }
            for (let j = start; j <= last; j++) vertex(j / n, pos(map((b * j) / n + s * p[j])))
            if (tip && T * n > last) vertex(T, pos(map(b * T + s * root * zSample[i])))
            ctx.stroke()
          }
        }
      )
    } else {
      c.globalAlpha = Math.min(0.63, 3.5 / Math.sqrt(count))
      c.lineWidth = 0.85
      for (let i = 0; i < count; i++) {
        const p = paths[i].p
        c.beginPath()
        let inside = false
        const trace = cropped && gbWindowTrace(c, frame)
        for (let j = 0; j <= n; j += 2) {
          const y = pos(map((b * T * j) / n + s * root * p[j]))
          if (trace) {
            trace(timePos((T * j) / n), y)
            continue
          }
          if (y < 0 || y > 1) {
            inside = false
            continue
          }
          if (inside) c.lineTo(...P(j / n, y))
          else c.moveTo(...P(j / n, y))
          inside = true
        }
        c.strokeStyle = gbColor(0.5 + 0.23 * p[n])
        c.stroke()
      }
    }
    c.restore()
  }
  function paint(row) {
    const { t, date, pts, level } = row
    if (pts.length < 2) return
    const col = gbColor(0.12 + 0.82 * (progressive ? date / span : t))
    const edge = mode !== 4 && t === 1
    const fill = greek ? 0.12 : mode === 0 ? 0.038 : 0.085
    c.save()
    if (!greek) {
      const base0 = frame(timePos(date), gbClip(pos(map(b * date - 4 * s * Math.sqrt(date))))),
        base1 = frame(timePos(date), gbClip(pos(map(b * date + 4 * s * Math.sqrt(date)))))
      c.globalAlpha = fill
      c.fillStyle = col
      c.beginPath()
      c.moveTo(...base0)
      for (const p of pts) c.lineTo(...p)
      c.lineTo(...base1)
      c.fill()
    }
    c.globalAlpha = mode === 0 ? 0.51 : 0.78
    if (greek) {
      for (let j = 0; j < steps; j += 2) {
        const k = gbGreek === 3 ? 0.9 + level[j] : 0.13 + level[j]
        line(c, [pts[j], pts[j + 1], pts[j + 2]], gbColor(k), 1.15)
      }
    } else line(c, pts, col, 1.12)
    c.restore()
    if (edge) gbGlow(c, pts, accent, 2)
  }
  if (showMesh) {
    const order = sa * sp > 0 ? [...rows].reverse() : rows
    for (const row of order) paint(row)
    if (greek && rows.length)
      for (let j = 0; j <= steps; j += 4)
        line(
          c,
          rows.map(row => row.pts[j]),
          '#bdceff40',
          0.65
        )
  }
  const mask = curveMask(w, h)
  for (const row of rows) mask.add(row.pts)
  if (!greek) {
    if (showMesh) {
      const ridge = []
      for (const { date } of rows) {
        const sd = s * Math.sqrt(date),
          x = b * date - a * sd ** 2,
          y = pos(map(x))
        if (cropped && (y < 0 || y > 1)) continue
        ridge.push(frame(timePos(date), gbClip(y), densityHeight(pdf(-a * sd) / (S * sd * Math.exp(a * x)))))
      }
      if (ridge.length) gbGlow(c, ridge, seriesB, 1.7)
    }
    const mean = S * (1 + (a < 1e-7 ? b * T : Math.expm1((a * b + 0.5 * a * a * s * s) * T) / a))
    let sample = 0
    if (!mode)
      for (let i = 0; i < zSample.length; i++)
        sample += map(b * T + s * root * zSample[i]) * (extra ? extra.freq[i] : 1)
    stats(
      ['Theoretical mean', fmt(mean)],
      ['Median', fmt(map(b * T)), seriesB],
      ['Mode', fmt(map((b - a * s * s) * T))],
      mode ? ['Coordinate α', fmt(a), accent] : ['Sample mean', fmt(sample / N), accent]
    )
    legend(
      ...(showMesh
        ? [
            [seriesB, 'Density peak'],
            [accent, 'Density at T']
          ]
        : [[accent, 'Horizon T']])
    )
    floorLabels(c, w, h, {
      at: y => frame(0, pos(y)),
      lo: low,
      hi: upperSpot,
      symbol: 'Y',
      initial: S,
      height: showMesh && { name: 'Density', density: true, rise: -sy * cp * up },
      T,
      end: P(1, 0),
      timeEdge: frame(1, 0),
      years: true,
      mask,
      ...windowLabels
    })
    return
  } else {
    const t = maturity,
      x = pos(S),
      numbers = gbBS(S, K, r, s, T)
    if (inTime) {
      const curve = Array.from({ length: 225 }, (_, j) =>
        P(t, pos(axis(j / 224)), Z(gbGreek, value(axis(j / 224), T)))
      )
      gbGlow(c, curve, accent, 2.3)
    }
    const tip = P(t, x, Z(gbGreek, numbers[gbGreek]))
    // The long edge carries the spot scale. Today's point belongs to the
    // selected maturity even when the full comparison extends beyond it.
    const foot = frame(timePos(T), x),
      showSpot = inTime && x >= 0 && x <= 1
    if (T >= tMin && K >= low && K <= upperSpot) line(c, [P(0, pos(K)), P(t, pos(K))], seriesA, 1.6)
    // Keep the valuation dot and its legend, but clear its guides while the
    // surface moves unless the sweep is specifically moving today's spot.
    if (showSpot && (!flightRunning || movingInput('spot'))) {
      c.save()
      c.setLineDash([3, 4])
      line(c, [frame(1, x), foot, P(t, 0)], '#e3ebff8c', 0.9)
      c.restore()
      line(c, [foot, tip], '#ffffffa8', 1)
    }
    floorLabels(c, w, h, {
      at: y => frame(1, pos(y)),
      lo: low,
      hi: upperSpot,
      symbol: 'S',
      initial: S,
      height: { name: gbMetrics[gbGreek], rise: -sy * cp * up },
      T,
      end: frame(timePos(T), 0),
      timeEdge: frame(0, 0),
      years: true,
      valuation: foot,
      // Anchor moving labels to the grid. Avoid jumps as the ridge passes by.
      ...(flightRunning ? { greekMotion: true, tMin, tMax } : { mask, ...windowLabels })
    })
    if (showSpot) dot(c, tip, '#fff', 4)
    legend(
      [seriesA, 'Strike K = ' + gbDigits(fmt(K), 6)],
      [accent, 'Time to expiry T'],
      [
        '#ffffff',
        gbMetrics[gbGreek] +
          ' = ' +
          gbDigits(numbers[gbGreek].toFixed(4), gbGreek === 4 ? 8 : 7) +
          ' at S₀ = ' +
          gbDigits(fmt(S), 6)
      ]
    )
    stats(
      ...numbers
        .slice(0, 4)
        .map((x, i) => [
          gbMetrics[i] + ['', '', ' / vol pt', ' / day'][i],
          x.toFixed(4),
          gbGreek === i ? accent : seriesB
        ])
    )
  }
}
// All individual draws have unit weight. Sort their values directly, without
// allocating and repeatedly comparing an array of path indices in JavaScript.
let gbRank
function gbEmpirical(z, history) {
  if (gbRank?.seed === seed && gbRank.N === N && gbRank.history === history) return gbRank.head
  const head = new Float64Array(Math.min(N, prefixSize))
  for (let i = 0; i < head.length; i++) head[i] = z[i]
  head.sort()
  gbRank = { seed, N, head, history }
  return head
}
function gbFlat(c, w, h, history) {
  const z = history?.z || ends
  const call = mode === 3,
    { spot: S, vol: s, years: T, strike: K, rate: r } = v,
    mu = call ? r : v.drift,
    sd = s * Math.sqrt(T),
    b = (mu - 0.5 * s * s) * T
  const count = Math.min(N, limit),
    log = !call && !gbScale
  const X0 = w < 500 ? 52 : 70,
    X1 = w * (call ? 0.63 : 0.79),
    top = 32,
    bot = h - 30,
    H = bot - top
  const vol = gbRange('vol')[1],
    t = gbRange('years')[1],
    base = gbRange('spot'),
    m = gbRange(call ? 'rate' : 'drift')
  const fit = flight?.fit || gbFrozen?.fit,
    span = fit?.horizon || gbInputs.years[2]
  const autoHigh =
    fit?.high ||
    Math.max(
      call ? gbRange('strike')[1] * 1.13 : 0,
      base[1] *
        Math.exp(
          Math.max(
            0.32,
            Math.min(
              log ? 5 : 2.4,
              m[1] * t + vol * Math.sqrt(t) * (log ? 3 : call ? 2.55 : 2.3) - 0.5 * vol ** 2 * t
            )
          )
        )
    )
  const autoLow = log
    ? fit?.low || base[0] * Math.exp(Math.min(-0.35, (m[0] - 0.5 * vol * vol) * t - 2.4 * vol * Math.sqrt(t)))
    : 0
  const key = log ? 'logPrice' : 'price',
    [low, high] = plotBounds(key, autoLow, autoHigh)
  const [tMin, tMax] = plotBounds('time', 0, span),
    inTime = T >= tMin && T <= tMax
  const logLow = log ? Math.log(low) : 0
  const logRatio = p => (p < low * 2 && p > low * 0.5 ? Math.log1p((p - low) / low) : Math.log(p) - logLow)
  const logSpan = log ? logRatio(high) : 0
  const Y = p => bot - H * (log ? logRatio(p) / logSpan : (p - low) / (high - low))
  const at = u => (log ? Math.exp(logLow + logSpan * u) : low + (high - low) * u)
  const timeX = t => X0 + ((X1 - X0) * (t - tMin)) / (tMax - tMin),
    X = u => timeX(u * T),
    end = X(1)
  const bins = Math.max(24, Math.min(100, Math.floor(H / 5))),
    stocks = new Float64Array(bins),
    pays = stocks.slice()
  let total = 0,
    sum = 0,
    hit = 0,
    rank = 0,
    off = 0
  const shares = [0, 0, 0],
    cuts = [0.01, 0.05, 0.1],
    index = p =>
      p < low ? -1 : p > high ? bins : Math.max(0, Math.min(bins - 1, Math.floor(((bot - Y(p)) / H) * bins)))
  // For wealth, merge the sorted draws and grouped endpoint means from the
  // top down. A group may straddle a percentile cutoff. Calls need no sort.
  const head = call ? null : gbEmpirical(z, history)
  let individual = call ? -1 : head.length - 1,
    group = z.length - 1
  for (let i = 0; i < z.length; i++) {
    let shock,
      freq = 1
    if (call) {
      shock = z[i]
      if (extra) freq = extra.freq[i]
    } else if (group >= prefixSize && (individual < 0 || z[group] > head[individual])) {
      freq = extra.freq[group]
      shock = z[group--]
    } else shock = head[individual--]
    const price = S * Math.exp(b + sd * shock)
    total += price * freq
    const j = index(price)
    if (j >= bins || j < 0) off += freq
    else stocks[j] += freq
    if (call) {
      if (price > K) {
        hit += freq
        sum += freq * (price - K)
        const k = index(price - K)
        if (k >= 0 && k < bins) pays[k] += freq
      }
    } else if (rank < 0.1 * N) {
      for (let k = 0; k < 3; k++) shares[k] += price * Math.max(0, Math.min(freq, N * cuts[k] - rank))
      rank += freq
    }
  }
  const gap = w < 480 ? 5 : 9,
    W = (w - X1 - 10) / (call ? 2 : 1)
  const bars = (arr, left, col) => {
    const peak = Math.max(1, ...stocks, ...pays)
    c.fillStyle = col
    c.globalAlpha = 0.56
    arr.forEach((f, i) =>
      c.fillRect(left, bot - (H * (i + 1)) / bins, ((W - gap) * f) / peak, (H / bins) * 0.66)
    )
    c.globalAlpha = 1
  }
  for (let j = 0; j <= 4; j++) {
    const y = bot - (j * H) / 4,
      p = j === 0 ? low : j === 4 ? high : at(j / 4)
    line(
      c,
      [
        [X0, y],
        [w - 6, y]
      ],
      '#839bd626'
    )
    if (j === 0 || j === 4)
      gbText(c, X0 - 7, y + 4, plotCustom(key) ? plotNumber(p) : tickNumber(p), grey, 'right')
  }
  if (inTime) bars(stocks, X1 + gap, seriesA)
  if (call && inTime) {
    bars(pays, X1 + W + gap, seriesB)
    if (!low) dot(c, [X1 + W + gap, bot], '#ffbc83', 3.5)
  }
  line(
    c,
    [
      [X0, top],
      [X0, bot],
      [X1, bot]
    ],
    '#8198bb',
    1
  )
  const div = fit || plotCustom('time') ? 4 : 3
  for (let i = 0; i <= div; i++) {
    const x = X0 + ((X1 - X0) * i) / div
    line(
      c,
      [
        [x, top],
        [x, bot + 4]
      ],
      '#839bd640',
      0.8
    )
  }
  if (inTime) {
    c.save()
    c.setLineDash([3, 4])
    line(
      c,
      [
        [end, top],
        [end, bot]
      ],
      '#cbdcfeaa',
      1
    )
    c.restore()
  }
  if (plotCustom('time')) {
    if (inTime) dot(c, [end, bot], accent, 3)
    const width = Math.max(1, (X1 - X0) / 2 - 4)
    c.save()
    c.fillStyle = grey
    c.textAlign = 'left'
    c.fillText(plotNumber(tMin) + ' y', X0, bot + 18, width)
    c.textAlign = 'right'
    c.fillText(plotNumber(tMax) + ' y', X1, bot + 18, width)
    c.fillStyle = accent
    c.fillText('T = ' + axisNumber(T) + ' y', w - 4, bot + 18, Math.max(1, w - X1 - 8))
    c.restore()
  } else timeTick(c, w, h, end, bot, T, true, X1)
  c.save()
  c.beginPath()
  c.rect(X0 - 1, top - 1, X1 - X0 + 5, H + 2)
  c.clip()
  if (history) {
    const ink = gbPathInk(c, [0, bot], [0, top], u => {
      const price = at(u)
      if (call && price <= K) return grey + '88'
      const strength = call ? (price - K) / (0.75 * S) : price / (S * 3)
      return gbColor(0.16 + 0.84 * Math.sqrt(gbClip(strength)))
    })
    const clip = t => c.rect(0, 0, timeX(t), h)
    gbReveal(
      c,
      history,
      [w, h, count, S, s, mu, call ? K : 0, low, high, log, tMin, tMax],
      clip,
      (ctx, start, last, tip) => {
        ctx.lineWidth = 1.05
        ctx.strokeStyle = ink
        ctx.globalAlpha = Math.min(0.82, 3.9 / Math.sqrt(count))
        for (let i = 0; i < count; i++) {
          const p = history.curves[i]
          ctx.beginPath()
          for (let j = start; j <= last; j++) {
            const t = j / n,
              level = S * Math.exp((mu - 0.5 * s * s) * t + s * p[j])
            ctx.lineTo(timeX(t), Y(level))
          }
          if (tip && T * n > last) ctx.lineTo(end, Y(S * Math.exp(b + sd * z[i])))
          ctx.stroke()
        }
      }
    )
    c.globalAlpha = Math.min(1, 8 / Math.sqrt(count))
    if (inTime)
      for (let i = 0; i < count; i++) {
        const price = S * Math.exp(b + sd * z[i])
        const strength = call ? (price - K) / (0.75 * S) : price / (S * 3)
        dot(
          c,
          [end, Y(price)],
          call && price <= K ? grey : gbColor(0.16 + 0.84 * Math.sqrt(gbClip(strength))),
          1.65
        )
      }
  } else {
    const order = Array.from({ length: count }, (_, i) => i).sort((i, j) => z[i] - z[j])
    for (const i of order) {
      const price = S * Math.exp(b + sd * z[i]),
        weight = gbClip(call ? (price - K) / (0.75 * S) : price / (S * Math.exp(mu * T) * 3))
      const ink = call && price <= K ? grey : gbColor(0.16 + 0.84 * Math.sqrt(weight))
      c.strokeStyle = ink
      c.globalAlpha = Math.min(0.84, (1.95 + weight * 7) / Math.sqrt(count)) * (call && price <= K ? 0.52 : 1)
      c.lineWidth = 0.72 + weight * 0.83
      c.beginPath()
      const p = paths[i].p
      for (let j = 0; j <= n; j += count > 550 ? 2 : 1)
        c.lineTo(X(j / n), Y(S * Math.exp((j / n) * b + sd * p[j])))
      c.stroke()
      if (inTime) dot(c, [end, Y(price)], ink, 1.6)
    }
  }
  c.restore()
  axisLetter(c, X0 - 15, top - 15, 'S', w)
  if (tMin === 0 && S >= low && S <= high) {
    const spotText = 'S₀=' + axisNumber(S),
      layout = chartLayout(w, h)
    const sy = layout.get('spot') ?? Math.max(top + 17, Math.min(bot - 17, Y(S)))
    layout.set('spot', sy)
    if (Math.abs(sy - Y(S)) > 7)
      line(
        c,
        [
          [X0 - 6, sy],
          [X0 - 2, Y(S)]
        ],
        '#bdcbe380',
        0.8
      )
    dot(c, [X0, Y(S)], '#080d19', 5)
    dot(c, [X0, Y(S)], '#fff', 3.3)
    c.save()
    c.textAlign = 'right'
    c.fillStyle = '#fff'
    c.fillText(spotText, X0 - 7, sy + 4, X0 - 10)
    c.restore()
  }
  if (inTime) gbText(c, X1 + gap, top - 7, call ? 'S(T)' : 'Wealth at T', seriesA)
  else gbText(c, X1 + gap, top - 7, 'T off scale', grey)
  if (call) {
    // Connect representative endpoints to their realized payoffs.
    const stride = Math.max(1, Math.ceil(count / 38))
    c.save()
    c.beginPath()
    c.rect(X0, top, w - X0, H)
    c.clip()
    if (inTime)
      for (let i = 0; i < count; i += stride) {
        const p = S * Math.exp(b + sd * z[i])
        if (p > high || p < low) continue
        // Horizontal guides preserve the price after the moving expiry cut.
        // Only the sloped segment maps a terminal price to its payoff.
        c.globalAlpha = 0.16
        line(
          c,
          [
            [end, Y(p)],
            [X1 + gap, Y(p)]
          ],
          seriesA,
          0.7
        )
        c.globalAlpha = 0.21
        line(
          c,
          [
            [X1 + gap, Y(p)],
            [X1 + W + gap, Y(Math.max(0, p - K))]
          ],
          p > K ? seriesB : grey,
          0.75
        )
      }
    c.restore()
    const mc = (Math.exp(-r * T) * sum) / N,
      bs = gbBS(S, K, r, s, T)[4]
    if (inTime) gbText(c, X1 + W + gap, top - 7, 'Payoff', seriesB)
    if (T >= tMin && K >= low && K <= high)
      gbGlow(
        c,
        [
          [X0, Y(K)],
          [Math.min(X1, end), Y(K)]
        ],
        accent
      )
    stats(
      ['Monte Carlo call price', fmt(mc), seriesB],
      ['Black–Scholes', fmt(bs)],
      ['MC − exact', (mc - bs).toFixed(3)],
      ['P(stock ≤ strike)', pct(1 - hit / N), '#ffbc83']
    )
    legend(
      [
        accent,
        'Strike K = ' +
          gbDigits(movingInput('strike') ? K.toFixed(3) : axisNumber(K), movingInput('strike') ? 7 : 0)
      ],
      [seriesA, 'Stock price at T'],
      [seriesB, 'Positive payoff'],
      ['#ffbc83', 'Zero payoff ' + gbDigits(pct(1 - hit / N), 7)]
    )
  } else {
    const mean = S * Math.exp(mu * T),
      mid = S * Math.exp(b)
    c.save()
    c.beginPath()
    c.rect(X0, top, X1 - X0, H)
    c.clip()
    for (const [d, color] of [
      [mu * T, accent],
      [b, seriesB]
    ])
      gbGlow(
        c,
        Array.from({ length: 101 }, (_, i) => [X(i / 100), Y(S * Math.exp((i / 100) * d))]),
        color,
        2
      )
    c.restore()
    gbText(c, X0 + 6, top - 12, log ? 'Log scale' : 'Linear scale', grey)
    stats(
      ['Sample mean', fmt(total / N)],
      ...cuts.map((x, i) => ['Wealth of top ' + x * 100 + '%', pct(shares[i] / total), i ? seriesB : accent])
    )
    legend(
      [accent, 'Mean ' + gbDigits(fmt(mean), 6)],
      [seriesB, 'Median ' + gbDigits(fmt(mid), 6)],
      [seriesA, 'Terminal wealth']
    )
  }
  if (off && inTime) {
    const note = off.toLocaleString('en-US') + (off === 1 ? ' endpoint' : ' endpoints') + ' outside range'
    c.save()
    c.font = (w < 500 ? '10' : '11') + 'px system-ui'
    // Reserve a fixed corner above the path panel for the out-of-range count.
    const left = X0 + (call ? 6 : 84)
    const compact = w < 480
    gbText(c, left, top - 12, compact ? off.toLocaleString('en-US') + ' off scale' : note, '#a8b5ce')
    c.restore()
  }
}
function gbDraw(c, w, h) {
  if ($('lesson').open) gbMoments()
  if (w < 10 || h < 10) return
  const k = $('pick').value
  c.font = (w < 500 ? '10' : '12') + 'px monospace'
  c.lineJoin = 'round'
  put(
    $('sample'),
    !mode && gbLayer === 2
      ? N.toLocaleString('en-US') + ' simulated (density only)'
      : gbSim()
        ? Math.min(limit, N) + ' drawn out of ' + N.toLocaleString('en-US') + ' simulated'
        : 'Analytical surface'
  )
  put(
    $('step'),
    flight
      ? 'Custom ranges active'
      : k === 'count'
        ? countHint
        : 'Sweep range ' + spec[k][1] + ' to ' + spec[k][2]
  )
  put(
    $('live'),
    flight
      ? flightLabel()
      : k === 'count'
        ? 'N = ' + N.toLocaleString('en-US')
        : k === 'years' || k === 'strike' || k === 'spot'
          ? ''
          : gbLabels[k] + ' = ' + axisNumber(v[k])
  )
  gbPlot(c, w, h)
}
const gbGridSize = (w, h) => Math.min(w * 0.407, h * 0.555) * zoom
function gbPlot(c, w, h) {
  const history = gbProgress && gbSim() ? gbHistory(v.years) : null
  if (gb3d()) gbSurface(c, w, h, history)
  else gbFlat(c, w, h, history)
}
// A scene is a reproducible local snapshot. No simulation data leaves the browser.
const gbStorage = 'studio.gbm.scenes.v1'
function gbSaved() {
  const scenes = sceneStore.list(gbStorage, gbNames)
  // Migrate only the display copy. A new save leaves all older records intact.
  const invert = x => Number((1 - x).toFixed(12))
  for (const s of scenes) {
    if (s.mode === 1 && s.state.logMix != null) {
      s.state.morph = invert(s.state.logMix)
      if (s.state.pick === 'logMix') s.state.pick = 'morph'
      const r = s.plan?.logMix,
        range = s.ranges?.logMix
      if (r) {
        s.plan.morph = { ...r, lo: invert(r.hi), hi: invert(r.lo) }
        delete s.plan.logMix
      }
      if (range) {
        s.ranges.morph = [invert(range[1]), invert(range[0])]
        delete s.ranges.logMix
      }
    }
    delete s.state.logMix
  }
  return scenes
}
function gbSave() {
  if (!$('building').hidden) {
    put($('gbStatus'), 'Wait for sampling to finish.')
    return
  }
  gbRemember()
  const name = $('gbName').value.trim() || gbNames[mode] + ' (' + $('themeName').textContent + ')'
  const item = {
    ranges: flight
      ? { ...Object.fromEntries(gbKeys().map(k => [k, gbRange(k)])), fit: flight.fit, plot: flight.plot }
      : gbFrozen,
    name,
    mode,
    state: gbStates[mode],
    seed,
    N,
    limit,
    gbLayer,
    gbGreek,
    gbScale,
    gbProgress: mode === 4 || gbProgress,
    theme: $('themeName').textContent,
    plan: sweepPlans.get(viewKey()),
    speed: speed(),
    stats: display.stats
  }
  if (sceneStore.save(gbStorage, item)) {
    $('gbName').value = ''
    put($('gbStatus'), 'Saved ' + name)
    gbList()
  }
}
function gbList() {
  const el = $('gbList')
  el.replaceChildren()
  gbSaved().forEach(s => {
    const row = document.createElement('div'),
      open = document.createElement('button'),
      remove = document.createElement('button')
    row.className = 'row'
    open.textContent = s.name
    remove.textContent = '×'
    remove.setAttribute('aria-label', 'Delete ' + s.name)
    remove.onclick = () => {
      if (remove.textContent === '×') {
        remove.textContent = 'Delete?'
        return
      }
      sceneStore.remove(s, gbList)
    }
    open.onclick = () => {
      stopSweep()
      gbRemember()
      gbStates[s.mode] = { ...s.state }
      const key = 'm' + s.mode
      gbLayer = s.gbLayer
      gbGreek = s.gbGreek
      gbScale = s.gbScale
      if (s.mode !== 4) gbProgress = !!s.gbProgress
      resetSweepPlan(key)
      sweepPlans.set(key, structuredClone(s.plan))
      otherStats = s.stats
      $('limit').value = limit = s.limit
      $('speed').value = $('quickSpeed').value = s.speed
      gbView(s.mode, true)
      gbFrozen = s.ranges
      ;[...$('palettes').children].find(b => b.textContent === s.theme)?.click()
      setSample(s.N, s.seed)
      put($('gbStatus'), 'Loaded ' + s.name)
    }
    row.append(open, remove)
    el.append(row)
  })
}
