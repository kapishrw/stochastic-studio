// Plot limits live beside the tracks. They never participate in phase, timing or sampling.
function plotAxes() {
  if (globalThis.localVol) return lvAxes()
  if (numeraire)
    return mode
      ? [
          { key: 'rho', label: 'Correlation ρ', min: -1, max: 1 },
          { key: 'sm', label: 'Volatility of M', min: 0, max: 0.6 }
        ]
      : [
          { key: 'time', label: 'Elapsed time (years)', min: 0 },
          { key: 'state', label: 'Process X' }
        ]
  const time = { key: 'time', label: 'Time t (years)', min: 0 }
  const price = { key: 'price', label: 'Price Sₜ', min: 0 }
  if (heston) {
    if (mode === 5)
      return [
        { key: 'strike', label: 'Strike K', positive: true },
        { key: 'call', label: 'Call price', min: 0 },
        { key: 'gap', label: 'Heston minus GBM' }
      ]
    const kind = hKind(),
      terminal = mode >= 3,
      vol = !terminal && hState.vol
    const axes = terminal ? [] : [time]
    if (mode !== 0) axes.push({ ...price, label: terminal ? 'Terminal price' : 'Price Sₜ' })
    axes.push(
      vol
        ? { key: 'volatility', label: 'Volatility σₜ (%)', min: 0 }
        : { key: 'variance', label: terminal ? 'Terminal variance' : 'Variance Vₜ', min: 0 }
    )
    if (mode === 4 && kind !== 'conditional') return [axes[hState.reverse ? 1 : 0]]
    if (kind === 'mesh' || kind === 'conditional' || kind === 'surface')
      axes.push({ key: 'height', label: 'Height Z', min: 0, max: 1 })
    return axes
  }
  if (gbm) {
    if (mode === 4)
      return [
        { ...time, label: 'Time to expiry (years)', min: 0.02 },
        { ...price, label: 'Spot S', positive: true }
      ]
    if (mode < 2) return [time, { key: 'price', label: 'Displayed value Yₜ' }]
    if (mode === 2 && !gbScale) return [time, { ...price, key: 'logPrice', positive: true }]
    return [time, mode === 3 ? { ...price, label: 'Price and payoff' } : price]
  }
  const state = { key: 'state', label: gir ? 'Position' : ref ? 'Brownian motion Bₜ' : 'Process Xₜ' }
  return gir && mode === 2 && $('route').value !== 'split' ? [state] : [time, state]
}
function currentPlot() {
  return flight ? flight.plot : gbm ? gbFrozen?.plot : null
}
function plotCustom(key) {
  return !!currentPlot()?.[key]
}
function resolvePlotRange(row, low, high) {
  if (!row) return [low, high]
  if (row.unit === 'absolute') return [+row.lo, +row.hi]
  return [row.lo, row.hi].map(x => (+x === 100 ? high : low + (high - low) * (+x / 100)))
}
function plotBounds(key, low, high) {
  return resolvePlotRange(currentPlot()?.[key], low, high)
}
function plotProblem(a, r) {
  if (!r) return ''
  const lo = +r.lo,
    hi = +r.hi
  if (r.lo === '' || r.hi === '' || !Number.isFinite(lo) || !Number.isFinite(hi)) return 'Enter both limits.'
  if (lo >= hi) return 'Maximum must exceed minimum.'
  if (hi - lo < 1e-10) return 'Increase the distance between limits.'
  if (r.unit === 'relative') return lo < 0 || hi > 100 ? 'Use percentages from 0 to 100.' : ''
  if (r.unit !== 'absolute') return 'Choose a range type.'
  if (a.positive && lo <= 0) return 'Use values above zero.'
  if (lo < a.min) return 'Minimum must be at least ' + a.min + '.'
  if (hi > a.max) return 'Maximum must be at most ' + a.max + '.'
  if (!Number.isFinite(hi - lo) || Math.abs(lo) > 1e15 || Math.abs(hi) > 1e15)
    return 'Choose limits within plotting precision.'
  return ''
}
// Keep other representations' settings on the plan. Only visible axes enter playback.
function activePlotRanges() {
  const plan = sweepPlans.get(planId),
    plot = {}
  for (const a of plotAxes()) {
    const row = plan?.plot?.[a.key]
    if (row && !plotProblem(a, row)) plot[a.key] = { ...row }
  }
  return plot
}
function checkPlotRanges(report) {
  const plot = sweepPlans.get(planId)?.plot
  if (!plot) return true
  for (const a of plotAxes()) {
    const error = plotProblem(a, plot[a.key])
    if (!error) continue
    const msg = a.label + ' — ' + error
    if (report) {
      report(msg)
      $('plotRange').open = true
      const box = $('range-' + a.key)
      ;(box?.querySelector('input:invalid') || box?.querySelector('input'))?.focus()
    }
    return false
  }
  return true
}
function plotSuggestions() {
  if (globalThis.localVol) {
    const fit = flight?.fit || lvFrame(readSweepRows(null, true) || {})
    return mode === 2 && lvState.bands ? { ...fit, gap: fit.bandRange } : fit
  }
  if (numeraire) {
    const f = flight?.fit || nuFrame(readSweepRows(null, true) || {})
    return { state: [f.low, f.high], time: [0, f.horizon], rho: [-1, 1], sm: [0, 0.6] }
  }
  if (gbm) return gbPlotSuggestions()
  if (!heston) {
    const rows = flight ? null : readSweepRows(null, true)
    const fit = flight?.fit || (rows && planFrame({ rows, boundsOnly: true }))
    return fit ? { state: [-fit.R, fit.R], time: [0, fit.horizon] } : {}
  }
  const plan = sweepPlans.get(planId),
    rows = {}
  for (const k of hKeys()) {
    const row = plan?.[k]
    if (row?.on && row.lo !== '' && row.hi !== '' && +row.hi >= +row.lo)
      rows[k] = { lo: +row.lo, hi: +row.hi }
  }
  if (mode === 5) return hCallRanges(flight?.rows || rows)
  const f = flight?.fit || hFrame(rows)
  return {
    time: [0, f.horizon],
    price: [f.sMin, f.sMax],
    variance: [0, f.vMax],
    volatility: [0, 100 * Math.sqrt(f.vMax)],
    height: [0, 1]
  }
}
const plotNumber = x => String(+x.toPrecision(5))
function updatePlotRanges() {
  const plot = sweepPlans.get(planId)?.plot || {},
    axes = plotAxes()
  const selected = axes.filter(a => plot[a.key])
  const bad = selected.some(a => plotProblem(a, plot[a.key]))
  put($('plotBadge'), bad ? 'Check limits' : selected.length ? selected.length + ' fixed' : 'Auto')
  $('plotBadge').dataset.state = bad ? 'error' : selected.length ? 'fixed' : 'auto'
  $('resetPlot').hidden = !selected.length
  if (!$('plotRange').open) return
  const auto = plotSuggestions()
  for (const a of axes) {
    const box = $('range-' + a.key),
      r = plot[a.key]
    if (!box) continue
    const hint = box.querySelector('.axisHint'),
      error = plotProblem(a, r),
      range = auto[a.key]
    let text = error
    if (!text && range && r?.unit !== 'absolute') {
      const [lo, hi] = resolvePlotRange(r, ...range)
      text =
        (r ? 'Visible ' : 'Auto ') +
        plotNumber(lo) +
        ' to ' +
        plotNumber(hi) +
        (a.key === 'volatility' ? '%' : '')
    } else if (!text && r?.unit === 'absolute' && a.key === 'height') text = 'Z runs from 0 to 1.'
    hint.hidden = !text
    hint.dataset.error = !!error
    put(hint, text)
    for (const input of box.querySelectorAll('input[type=number]'))
      input.setAttribute('aria-invalid', String(!!error))
    if (r?.unit === 'relative' && !error) {
      const bar = box.querySelector('.axisBar')
      bar.style.setProperty('--lo', +r.lo + '%')
      bar.style.setProperty('--hi', +r.hi + '%')
      for (const slider of bar.querySelectorAll('input')) slider.value = r[slider.dataset.side]
    }
  }
}
function renderPlotRanges() {
  const area = $('plotAxes'),
    plan = sweepPlans.get(planId)
  if (!plan) return
  area.replaceChildren()
  for (const a of plotAxes()) {
    const box = document.createElement('div'),
      r = plan.plot?.[a.key]
    box.className = 'plotAxis'
    box.id = 'range-' + a.key
    box.dataset.axis = a.key
    const head = document.createElement('label'),
      select = document.createElement('select')
    head.textContent = a.label
    select.setAttribute('aria-label', a.label + ' range')
    for (const [name, value] of [
      ['Auto', 'auto'],
      ['Relative %', 'relative'],
      ['Absolute', 'absolute']
    ])
      select.add(new Option(name, value))
    select.value = r?.unit || 'auto'
    head.append(select)
    box.append(head)
    if (r) {
      const fields = document.createElement('div'),
        bar = document.createElement('div')
      fields.className = 'axisLimits'
      bar.className = 'axisBar'
      const relative = r.unit === 'relative'
      for (const side of ['lo', 'hi']) {
        const label = document.createElement('label'),
          input = document.createElement('input')
        const title = (side === 'lo' ? 'Min' : 'Max') + (relative ? ' (%)' : '')
        label.textContent = title
        const name = a.label + ' ' + title
        input.setAttribute('aria-label', name)
        Object.assign(input, { type: 'number', required: true, step: 'any', value: r[side] })
        input.dataset.side = side
        if (relative || a.min !== undefined) input.min = relative ? 0 : a.min
        if (relative || a.max !== undefined) input.max = relative ? 100 : a.max
        input.setAttribute('aria-describedby', 'hint-' + a.key)
        label.append(input)
        fields.append(label)
        if (relative) {
          const slider = document.createElement('input')
          Object.assign(slider, { type: 'range', min: 0, max: 100, step: 0.1, value: r[side] })
          slider.setAttribute('aria-label', 'Adjust ' + name)
          slider.dataset.side = side
          bar.append(slider)
        }
      }
      box.append(fields)
      if (relative) box.append(bar)
    }
    const hint = document.createElement('div')
    hint.id = 'hint-' + a.key
    hint.className = 'axisHint'
    hint.setAttribute('role', 'status')
    box.append(hint)
    area.append(box)
  }
  updatePlotRanges()
}
function editPlotRange(e) {
  const el = e.target,
    box = el.closest('.plotAxis')
  if (!box) return
  const key = box.dataset.axis,
    plan = sweepPlans.get(planId)
  const plot = (plan.plot ??= {})
  if (el.tagName === 'SELECT') {
    if (el.value === 'auto') delete plot[key]
    else {
      const auto = plotSuggestions()[key]
      const old = plot[key],
        axis = plotAxes().find(a => a.key === key)
      let limits = el.value === 'relative' ? [0, 100] : auto || ['', '']
      if (old && auto && !plotProblem(axis, old)) {
        if (el.value === 'absolute') limits = resolvePlotRange(old, ...auto)
        else if (+old.lo >= auto[0] && +old.hi <= auto[1]) {
          limits = [old.lo, old.hi].map(x => (100 * (x - auto[0])) / (auto[1] - auto[0]))
        }
      }
      const [lo, hi] = limits.map(x => (x === '' ? '' : +x.toPrecision(7)))
      plot[key] = { unit: el.value, lo, hi }
    }
    renderPlotRanges()
    $('range-' + key)
      .querySelector('select')
      .focus({ preventScroll: true })
  } else {
    const side = el.dataset.side,
      r = plot[key]
    if (el.type === 'range') {
      const val =
        side === 'lo'
          ? Math.max(0, Math.min(+el.value, +r.hi - 0.1))
          : Math.min(100, Math.max(+el.value, +r.lo + 0.1))
      box.querySelector('input[type=number][data-side=' + side + ']').value = el.value = +val.toFixed(1)
    }
    r[side] = el.value === '' ? '' : +el.value
  }
  plotChanged()
}
function plotChanged() {
  const plan = sweepPlans.get(planId)
  if (!Object.keys(plan.plot).length) delete plan.plot
  sweepEdited()
  updatePlotRanges()
  if (!checkPlotRanges()) return
  if (flight) {
    flight.plot = activePlotRanges()
    put(
      $('composerHint'),
      flight.fixedOnly
        ? 'Fixed values applied.'
        : 'Full loop with T up to ' + axisNumber(flight.fit.horizon) + (gbm ? ' years' : '')
    )
    labelLayout = layer = sweepCache = null
    queueDraw()
  } else {
    // Show a still frame while choosing limits, before play. Silent validation
    // lets unfinished track edits wait until the user presses Play or Save.
    const rows = readSweepRows(null, true)
    if (rows) {
      stopSweep()
      prepareFlight(rows)
      syncAction()
      queueDraw()
    }
  }
  updatePlotRanges()
}
function initPlotRanges() {
  $('plotAxes').onchange = e => {
    if (e.target.tagName === 'SELECT') editPlotRange(e)
  }
  $('plotAxes').oninput = e => {
    if (e.target.tagName === 'INPUT') editPlotRange(e)
  }
  $('plotRange').ontoggle = updatePlotRanges
  $('resetPlot').onclick = () => {
    const plan = sweepPlans.get(planId)
    for (const { key } of plotAxes()) delete plan.plot[key]
    renderPlotRanges()
    plotChanged()
  }
}
