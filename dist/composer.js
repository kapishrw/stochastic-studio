// Ranges and rates are stored separately for each visualization.
const sweepPlans = new Map()
let flight = null,
  flightRunning = false,
  planId = ''
const sweepNames = {
  yaw: 'Orbit °',
  pitch: 'Elevation °',
  T: 'Horizon T',
  mu: 'Drift μ',
  s: 'Volatility σ',
  x: 'Barrier x',
  angle: 'Rotation °',
  tilt: 'Tilt θ',
  mix: 'Random %',
  cutoff: 'Percentile',
  count: 'Simulated N',
  limit: 'Drawn paths'
}
function sweepKeys() {
  if (globalThis.localVol) return [...lvKeys(), ...(mode ? [] : ['yaw', 'pitch']), 'count']
  if (numeraire) return [...nuKeys(), ...(mode ? ['yaw', 'pitch'] : ['limit', 'count'])]
  if (heston)
    return [
      ...hKeys(),
      ...(h3d() ? ['yaw', 'pitch'] : []),
      ...($('limitLabel').hidden ? [] : ['limit']),
      'count'
    ]
  if (gbm) return [...gbKeys(), ...(gb3d() ? ['yaw', 'pitch'] : []), ...(gbSim() ? ['limit', 'count'] : [])]
  const keys = gir ? ['tilt', 'T'] : ref ? ['x', 'T', 'angle'] : ['T', 'mu', 's']
  if (
    gir &&
    !mode &&
    $('selection').value === 'hybrid' &&
    ($('criterion').value === 'bars' || $('weight').value !== 'equal')
  )
    keys.push('mix', 'cutoff')
  if ((gir && mode === 1) || (!ref && !gir && mode !== 1)) keys.push('yaw', 'pitch')
  if (!$('limitLabel').hidden && !(ref && mode)) keys.push('limit')
  if (!(gir && mode === 1) && !(!ref && !gir && mode === 2)) keys.push('count')
  return keys
}
function bounds(k) {
  if (globalThis.localVol && k === 'count') return [500, 10000]
  if (numeraire && k === 'count') return [1, 100000]
  if (numeraire && k === 'limit') return [1, 160]
  if (heston && k === 'count') return [1, 10000]
  return (
    {
      yaw: [-180, 180],
      pitch: [-180, 180],
      mix: [0, 100],
      cutoff: [0, 100],
      count: [1, 10000000],
      limit: [1, 1000],
      angle: [0, 180]
    }[k] || spec[k].slice(1, 3)
  )
}
function sweepValue(k) {
  if (globalThis.localVol && k === 'count') return lvState.n
  if (numeraire && k === 'count') return nuState.n
  if (heston && k === 'count') return hState.N
  if (k === 'yaw' || k === 'pitch') {
    const angle = ((k === 'yaw' ? yaw : pitch) * 180) / Math.PI
    return Math.abs(angle) <= 180 ? angle : angle - 360 * Math.round(angle / 360)
  }
  if (k === 'mix') return 100 - Number($('mix').value)
  if (k === 'cutoff') return cutoffUnits() / 1000
  return k === 'count' ? N : k === 'limit' ? limit : k === 'angle' ? theta : v[k]
}
function customRange(k) {
  const r = flight?.rows[k]
  return r ? [r.lo, r.hi] : [v[k], v[k]]
}
function renderComposer() {
  const keys = sweepKeys()
  planId = viewKey()
  if (!sweepPlans.has(planId)) sweepPlans.set(planId, newPlan())
  const plan = sweepPlans.get(planId)
  fillTracks(keys, plan)
  renderPlotRanges()
  sweepMenu()
}
// Existing plans use decimal rates. Only numeric range fields use percentage points.
function rangeFactor(k) {
  return (globalThis.localVol && lvPercent(k)) || (heston && hPercent(k)) ? 100 : 1
}
function rangeValue(k, raw) {
  return rangeFactor(k) === 1 || raw === '' ? raw : +raw / 100
}
// Keep using the saved Min/Max fields so old sweeps and scenes need no migration.
function fixedTrack(r) {
  return !!r?.on && r.lo !== '' && r.hi !== '' && +r.lo === +r.hi
}
const sweepHelp = 'Equal Min and Max save a fixed value. Unchecked rows use the main controls.'
function syncSweepButton() {
  if (flightRunning || flight?.paused) return
  const plan = sweepPlans.get(planId)
  const selected = trackReadouts.map(([key]) => plan?.[key]).filter(r => r?.on)
  const fixed = flight?.fixedOnly ?? (selected.length > 0 && selected.every(fixedTrack))
  $('customPlay').dataset.fixed = String(fixed)
  put($('customPlay'), fixed ? 'Apply fixed values' : '▶ Play custom sweep')
}
function fillTracks(keys, plan) {
  $('fixAngles').hidden = !keys.includes('pitch')
  $('duration').value = plan.secs
  $('tracks').innerHTML = keys
    .map((k, i) => {
      const factor = rangeFactor(k),
        [min, max] = bounds(k),
        label = sweepNames[k] + (factor === 100 ? ' (%)' : ''),
        integer = ['count', 'limit', 'angle', 'mix'].includes(k)
      const [lo, hi] = {
        pitch: [4, 45],
        T: gir && !mode ? [2.5, 3] : [min, max],
        mix: [15, 95],
        cutoff: [90, 99.99],
        count: globalThis.localVol ? [500, 10000] : heston ? [100, 10000] : [100, Math.min(max, 1000000)],
        limit: [25, Math.min(max, 500)]
      }[k] || [min, max]
      const r = (plan[k] ??= {
        lo,
        hi,
        on: false,
        cycles: gir && !mode ? (k === 'tilt' ? 3 : k === 'mix' ? 2 : 1) : 1
      })
      // Keep incomplete ranges empty and interpolate only numbers into the markup.
      const asInput = x =>
        x === '' || !Number.isFinite(+x) ? '' : factor === 1 ? +x : +(x * factor).toFixed(9)
      const step = integer
        ? 1
        : factor === 100
          ? 0.1
          : ['hv0', 'hTheta', 'lv0', 'lTheta'].includes(k)
            ? 0.0005
            : 0.001
      const limits = 'Allowed range ' + asInput(min) + ' to ' + asInput(max) + (factor === 100 ? '%' : '')
      const field = (key, title) =>
        '<input aria-label="' +
        label +
        ' ' +
        title +
        '" title="' +
        limits +
        '" type=number required data-field="' +
        key +
        '" min="' +
        asInput(min) +
        '" max="' +
        asInput(max) +
        '" step="' +
        step +
        '" value="' +
        asInput(r[key]) +
        '">'
      return (
        '<div class=track data-key="' +
        k +
        '" data-fixed="' +
        fixedTrack(r) +
        '"><label><input type=checkbox data-field=on ' +
        (r.on ? 'checked' : '') +
        '>' +
        label +
        '</label><span class=trackValue></span>' +
        field('lo', 'minimum') +
        field('hi', 'maximum') +
        (k === 'count'
          ? '<span class=trackLog>Log</span>'
          : '<input type=number aria-label="' +
            label +
            ' cycles" data-field=cycles min=1 max=12 step=1 required value="' +
            Number(r.cycles) +
            '">') +
        '<span class=fixedTag>Fixed</span></div>'
      )
    })
    .join('')
  trackReadouts = [...$('tracks').children].map(r => [r.dataset.key, r.querySelector('.trackValue')])
  updateTrackValues()
  syncSweepButton()
  put($('composerHint'), sweepHelp)
}
let trackReadouts = []
function updateTrackValues() {
  for (const [k, out] of trackReadouts) {
    const z = sweepValue(k)
    const text =
      k === 'count'
        ? z.toLocaleString('en-US')
        : globalThis.localVol && lvSpec[k]
          ? lvFormat(k, z)
          : heston && hSpec[k]
            ? hValue(k, z)
            : axisNumber(z)
    put(out, text + (['yaw', 'pitch', 'angle'].includes(k) ? '°' : ['mix', 'cutoff'].includes(k) ? '%' : ''))
  }
}
function editPlan(e) {
  const el = e.target,
    row = el.closest('.track'),
    k = row?.dataset.key,
    plan = sweepPlans.get(planId)
  if (k) {
    const track = plan[k],
      field = el.dataset.field
    if (field === 'on') track.on = el.checked
    else {
      track[field] = field === 'cycles' ? el.value : rangeValue(k, el.value)
      // Editing a number selects the row. Unchecking it returns control to the main panel.
      if (el.value !== '' && !track.on) row.querySelector('input[type=checkbox]').checked = track.on = true
    }
    row.dataset.fixed = String(fixedTrack(track))
  } else if (el.id === 'duration') plan.secs = el.value
  if (flight || timer || pausedSweep) {
    stopSweep()
    queueDraw()
  }
  syncSweepButton()
  sweepEdited()
  syncAction()
  updatePlotRanges()
  put($('composerHint'), sweepHelp)
}
function clearFlight() {
  if (flight?.pendingCount && !$('building').hidden) {
    requestNumber++
    $('building').hidden = true
    $('count').value = N
    for (const b of $('sizes').children) b.setAttribute('aria-pressed', String(+b.dataset.size === N))
  }
  flight = null
  flightRunning = false
  put($('composerHint'), sweepHelp)
  syncSweepButton()
  if ($('mix')) $('mix').step = 1
}
function readSweepRows(report, silent = false) {
  const invalid = message => {
    if (!silent) {
      put($('composerHint'), message)
      report?.(message)
    }
  }
  const valid = el => (silent ? el.checkValidity() : el.reportValidity())
  if (!checkPlotRanges(silent ? null : invalid)) return
  const rows = {},
    duration = $('duration')
  if (!valid(duration)) return invalid('Check the loop duration.')
  for (const row of $('tracks').children) {
    const [on, low, high, cycles] = row.querySelectorAll('input')
    if (!on.checked) continue
    if (!valid(low) || !valid(high) || low.value === '' || high.value === '')
      return invalid('Check the selected ranges.')
    const k = row.dataset.key,
      lo = +rangeValue(k, low.value),
      hi = +rangeValue(k, high.value)
    if (lo > hi) {
      invalid(sweepNames[k] + ' needs a maximum at least as high as its minimum.')
      if (!silent) high.focus()
      return
    }
    if (lo === hi) {
      rows[k] = { lo, hi, cycles: 0, phase: 0 }
      continue
    }
    if (cycles && !valid(cycles)) return invalid('Check the selected cycles.')
    const ratio = Math.min(1, Math.max(0, (sweepValue(k) - lo) / (hi - lo)))
    rows[k] = { lo, hi, cycles: cycles ? +cycles.value : 1, phase: Math.acos(2 * ratio - 1) }
  }
  if (!Object.keys(rows).length) return invalid('Select at least one variable.')
  return rows
}
// A cosine reverses at each multiple of π. Render those instants explicitly
// so a fast sweep cannot jump over a bound. Keep all tracks on one clock.
function sweepTurns(rows) {
  const turns = new Set()
  for (const [k, r] of Object.entries(rows)) {
    if (k === 'count' || r.lo === r.hi) continue // fixed values and sample counts have no turns
    const halves = 2 * r.cycles
    for (let j = 1; j <= halves; j++) {
      const u = (j - r.phase / Math.PI) / halves
      if (u > 0 && u < 1) turns.add(u)
    }
  }
  return [...turns].sort((a, b) => a - b)
}
// Use identical unit conversions on loading a preset and during playback.
function applySweepValues(f, progress, fixedOnly = false) {
  f.position = progress
  const sign = Math.sign(v.x)
  for (const [k, r] of Object.entries(f.rows)) {
    if (k === 'count' || (fixedOnly && r.lo !== r.hi)) continue
    const z = sweepPosition(r, progress)
    if (k === 'mix') $('mix').value = 100 - Math.round(z)
    else if (k === 'cutoff') {
      f.percentile = Math.round(z * 1000)
      const tail = 100 - z,
        dec = Math.min(3, Math.floor(Math.log10(100 / Math.max(0.001, tail))))
      $('cutoff').value = tail < 0.0005 ? 361 : Math.round(90 * dec + 100 - tail * 10 ** dec)
    } else if (k === 'yaw') yaw = (z * Math.PI) / 180 + (f.orbitOffset || 0)
    else if (k === 'pitch') pitch = (z * Math.PI) / 180 + (f.elevationOffset || 0)
    else if (k === 'angle') theta = z
    else if (k === 'limit') $('limit').value = limit = Math.round(z)
    else $(k).value = v[k] = z
  }
  if (ref && sign !== Math.sign(v.x)) barrierText()
  if (f.rows.mix || f.rows.cutoff) syncMix()
}
function prepareFlight(rows) {
  const duration = $('duration')
  flight = {
    rows,
    plot: activePlotRanges(),
    period: +duration.value * 1000,
    time: 0,
    turns: sweepTurns(rows),
    turn: 0
  }
  flight.fixedOnly = Object.values(rows).every(r => r.lo === r.hi)
  if (gbm) gbFrozen = null
  if (rows.mix) $('mix').step = 1
  if (Object.values(rows).some(r => r.lo === r.hi)) applySweepValues(flight, 0, true)
  flight.fit = planFrame(flight)
  if (
    globalThis.localVol
      ? !mode
      : numeraire
        ? mode
        : heston
          ? h3d()
          : gbm
            ? gb3d()
            : gir
              ? mode === 1
              : !ref && mode !== 1
  ) {
    zoom = 1
    panX = panY = 0
  }
  labelLayout = null
  const span = flight.fit.horizon
  const hint = numeraire
    ? 'τ up to ' + axisNumber(span) + (span === 1 ? ' year' : ' years')
    : gbm
      ? (mode === 4 ? '0.02–' : '0–') + axisNumber(span) + (span === 1 ? ' year' : ' years')
      : 'T up to ' + axisNumber(span)
  syncSweepButton()
  put($('composerHint'), flight.fixedOnly ? 'Fixed values applied.' : 'Full loop with ' + hint)
  updatePlotRanges()
  lockedPath = null
  layer = sweepCache = null
  if (rows.count) {
    requestNumber++
    $('building').hidden = true
    stream = null
    const { lo, hi } = rows.count
    if (lo === hi) {
      // A fixed sample is built once, even in a multi-parameter animation.
      if (globalThis.localVol) lvSample(lo)
      else if (numeraire) nuSample(lo)
      else if (heston) hSample(lo)
      else {
        for (const b of $('sizes').children) b.setAttribute('aria-pressed', String(+b.dataset.size === lo))
        $('count').value = lo
        if (lo !== N) {
          if (lo <= prefixSize) loadPrefix(lo, seed)
          else {
            flight.pendingCount = lo
            requestSample(lo, seed)
          }
        }
      }
    }
  }
}
// Return false when this frame's sample still needs another time slice.
function advanceSampleCount(size) {
  if (globalThis.localVol) lvSample(size)
  else if (numeraire) nuSample(size)
  else if (heston) hSample(size)
  else if (size <= prefixSize) loadPrefix(size, seed)
  else {
    if (!stream || stream.seed !== seed || stream.size > size) stream = sampleStream(seed)
    const until = performance.now() + 8
    do {
      stream.extend(Math.min(size, stream.size + 32768))
    } while (stream.size < size && performance.now() < until)
    if (stream.size < size) return false
    stream.commit()
  }
  if (!globalThis.localVol && !heston && !numeraire) {
    $('count').value = N
    for (const b of $('sizes').children) b.setAttribute('aria-pressed', String(+b.dataset.size === N))
  }
  return true
}
function toggleFlight() {
  if (flightRunning) {
    flightRunning = false
    flight.paused = true
    cancelAnimationFrame(timer)
    timer = null
    put($('customPlay'), '▶ Resume custom sweep')
    draw()
    syncAction()
    return
  }
  if (flight && !checkPlotRanges(message => put($('composerHint'), message))) return
  if (!flight) {
    const rows = readSweepRows()
    if (!rows) return
    stopSweep()
    prepareFlight(rows)
  }
  if (flight.fixedOnly) {
    applySweepValues(flight, 0)
    draw()
    syncAction()
    return
  }
  const f = flight,
    run = ++generation
  flightRunning = true
  f.paused = false
  put($('customPlay'), 'Ⅱ Pause custom sweep')
  syncAction()
  let previous = performance.now()
  function tick(now) {
    if (!flightRunning || generation !== run) return
    const dt = Math.min(100, Math.max(0, now - previous)) * speed()
    previous = now
    const nextTurn = f.turns?.[f.turn] ?? 1
    const progress = Math.min(f.time / f.period, nextTurn)
    if (f.pendingCount && N !== f.pendingCount) {
      timer = requestAnimationFrame(tick)
      return
    }
    if (f.rows.count && f.rows.count.lo !== f.rows.count.hi) {
      const { lo, hi } = f.rows.count
      const size = Math.round(lo * Math.pow(hi / lo, progress))
      // Logarithmic motion often rounds to the same count for many frames.
      if (size !== f.lastCount) {
        if (!advanceSampleCount(size)) {
          timer = requestAnimationFrame(tick)
          return
        }
        f.lastCount = size
      }
    }
    applySweepValues(f, progress)
    timer = requestAnimationFrame(tick)
    draw()
    if (progress === 1) {
      f.time = 0
      f.turn = 0
    } else {
      if (progress === nextTurn) f.turn++
      f.time = Math.min(f.period, f.time + dt)
    }
  }
  tick(previous)
}
function flightLabel() {
  const names = {
    yaw: 'Orbit',
    pitch: 'Elevation',
    mix: 'Random',
    count: 'N',
    cutoff: 'P',
    angle: 'Rotation',
    limit: 'Draw',
    ...gbLabels,
    ...hLabels,
    tilt: 'θ',
    T: 'T',
    x: 'x',
    mu: 'μ',
    s: 'σ'
  }
  const widths = { count: 10, limit: 5, cutoff: 6, mix: 3, yaw: 7, pitch: 7, angle: 6 }
  const keys = Object.keys(flight.rows)
  const moving = keys.filter(k => flight.rows[k].lo < flight.rows[k].hi)
  const visible = keys.length > 3 ? moving : keys
  const labels = visible.map(k => {
    const value = sweepValue(k)
    if (globalThis.localVol && lvSpec[k]) return lvLabels[k] + ' ' + lvFormat(k, value)
    if (numeraire && nuSpec[k]) return nuLabels[k] + ' ' + nuFormat(k, value)
    if (heston && hSpec[k]) return names[k] + ' ' + hValue(k, value) + (k === 'hT' ? ' y' : '')
    const text = ['count', 'limit', 'mix'].includes(k)
      ? value.toLocaleString('en-US')
      : k === 'cutoff'
        ? String(value)
        : fmt(value)
    const [lo, hi] = bounds(k)
    const width = widths[k] || Math.max(fmt(lo).length, fmt(hi).length)
    return (
      names[k] +
      ' ' +
      text.padStart(width, ' ') +
      (k === 'mix' ? '%' : k === 'pitch' || k === 'yaw' ? '°' : '')
    )
  })
  if (visible.length < keys.length) labels.push(keys.length - visible.length + ' fixed')
  return labels.join('    ')
}
// Capture the actual camera after a drag, including any offset from a running orbit.
// Store ordinary fixed tracks so saving, editing and reloading use the same path.
function fixCameraAngles() {
  const keys = sweepKeys(),
    plan = sweepPlans.get(planId)
  if (!keys.includes('pitch')) return
  for (const k of ['yaw', 'pitch']) {
    const z = +sweepValue(k).toFixed(3)
    plan[k] = { on: true, lo: z, hi: z, cycles: 1 }
  }
  stopSweep()
  fillTracks(keys, plan)
  sweepEdited()
  const rows = readSweepRows(null, true)
  if (rows) prepareFlight(rows)
  syncAction()
  draw()
}
function initComposer() {
  initPlotRanges()
  $('tracks').oninput = $('duration').oninput = editPlan
  $('fixAngles').onclick = fixCameraAngles
  $('sweepChoice').onchange = chooseSweep
  $('reloadSweep').onclick = chooseSweep
  $('saveSweep').onclick = () => saveSweep()
  $('updateSweep').onclick = $('quickUpdate').onclick = () => saveSweep('update')
  $('replaceSweep').onclick = () => saveSweep('replace')
  $('removeSweep').onclick = deleteSweep
  $('sweepName').oninput = () => sweepEdited(true)
  $('sweepName').onkeydown = e => {
    if (e.key !== 'Enter' || e.isComposing) return
    e.preventDefault()
    const edit = sweepEdits.get(planId)
    if (edit && edit.original.name === $('sweepName').value.trim()) $('updateSweep').click()
    else saveSweep()
  }
  $('customPlay').onclick = toggleFlight
  // Closing a disclosure stops its own sweep. A queued toggle from the
  // other panel must never clear a preset that has just been loaded.
  const custom = $('composer'),
    uniform = $('uniform')
  custom.ontoggle = () => {
    if (custom.open) {
      uniform.open = false
      if (!flight && (timer || pausedSweep || anim || barrierAnim)) {
        stopSweep()
        queueDraw()
      }
      updateTrackValues()
      if (custom.querySelector?.('summary:focus')) $('customPlay').scrollIntoView({ block: 'nearest' })
    } else if (flight) {
      stopSweep()
      queueDraw()
    }
    syncAction()
  }
  uniform.ontoggle = () => {
    if (uniform.open) {
      custom.open = false
      if (flight || anim) {
        stopSweep()
        queueDraw()
      }
      uniform.scrollIntoView({ block: 'nearest' })
    } else if (!flight && (timer || pausedSweep || barrierAnim)) {
      stopSweep()
      queueDraw()
    }
    syncAction()
  }
}

// Tracks are [minimum, maximum, cycles, starting value]. Each view's theme is its initial default.
function cameraTracks(orbit, elevation) {
  return { yaw: [orbit, orbit, 1, orbit], pitch: [elevation, elevation, 1, elevation] }
}
const looks = {
  b0: [
    'Drift fan',
    'Aurora',
    26,
    {
      T: [2.7, 2.7, 1, 2.7],
      mu: [-0.95, 0.95, 1, -0.725],
      s: [0.42, 0.42, 1, 0.42],
      ...cameraTracks(10, 20)
    },
    75,
    {
      slug: 'drift-fan',
      theme: 'Dusk',
      progress: false,
      note: 'The same paths swing from lower to higher positions as drift turns positive. Their spread at each time stays fixed.'
    }
  ],
  b1: [
    'Solar flare',
    'Solar',
    28,
    { T: [2.4, 2.4, 1, 2.4], mu: [-1, 1, 1, 1], s: [0.36, 1.02, 2, 0.36] },
    118,
    {
      slug: 'solar-flare',
      progress: false,
      note: 'The fan opens widest at zero drift and tightens at both extremes. Watch the bars at the tip.'
    }
  ],
  b2: [
    'Silver tide',
    'Silver',
    20,
    { T: [2.8, 2.8, 1, 2.8], mu: [-0.94, 0.94, 1, 0.94], s: [0.5, 1.1, 1, 0.5], ...cameraTracks(87.185, 11) },
    null,
    {
      slug: 'silver-tide',
      progress: false,
      note: 'A narrow silver ridge leans one way, then spreads into a low swell on the opposite side.'
    }
  ],
  r0: [
    'Crossfire',
    'Pulse',
    32,
    { x: [-1.75, 1.75, 1, 1.75], T: [2.4, 2.4, 1, 2.4], angle: [0, 180, 2, 180] },
    132,
    {
      slug: 'crossfire',
      note: 'The two halves mirror each other. The paths unfold each time the barrier passes through zero.'
    }
  ],
  r1: [
    'Upper mirror',
    'Dusk',
    18,
    { T: [1, 1, 1, 1], x: [0.9, 0.9, 1, 0.9], angle: [0, 180, 1, 180] },
    1,
    {
      slug: 'upper-mirror',
      note: 'The first hit stays pinned as the path reflects. Use Next path above Sweeps to try another example.'
    }
  ],
  g0: [
    'Migration of probability',
    'Ice',
    28,
    { tilt: [-1.65, 1.65, 1, 1.35], T: [2.3, 2.3, 1, 2.3], mix: [100, 100, 1, 100] },
    170,
    {
      slug: 'migration',
      theme: 'Bloom',
      note: 'Keep the same paths in place. Watch the light move between the upper and lower tails as θ changes sign.'
    }
  ],
  g1: [
    'Twin currents',
    'Neon',
    32,
    { tilt: [-2.25, 2.25, 1, -2.17], T: [3, 3, 1, 3], ...cameraTracks(91.14, 7.08) },
    null,
    {
      slug: 'twin-currents',
      surface: 'both',
      progress: false,
      note: 'Follow the moving ridge under ℚ as it merges with the fixed ridge under ℙ and emerges on the other side.'
    }
  ],
  g2: [
    'Parallel worlds',
    'Tide',
    28,
    { tilt: [-1.65, 1.65, 1, 1.3], T: [2, 2, 1, 2] },
    125,
    {
      slug: 'parallel-worlds',
      route: 'split',
      note: 'One set of paths bends with the drift. The other stays in place and changes brightness.'
    }
  ]
}
function newPlan(secs = looks[planId][2], tracks = looks[planId][3]) {
  const plan = { secs }
  for (const [k, [lo, hi, cycles]] of Object.entries(tracks)) plan[k] = { on: true, lo, hi, cycles }
  return plan
}
// Every studio preset has a deterministic first frame. Install the view
// defaults first, then the specified starting values for its moving inputs.
function setupPreset(preset) {
  if (globalThis.localVol) return lvPreset(preset)
  if (numeraire) return nuPreset(preset)
  if (heston) return hPreset(preset)
  const { tracks } = preset
  const [, theme, , , drawn] = looks[planId]
  $('speed').value = $('quickSpeed').value = '1'
  $('limit').value = limit = preset.limit ?? drawn ?? 150
  theta = 0
  if (!(gbm && mode === 4)) gbProgress = preset.progress ?? true
  if (gbm) {
    gbPreset(preset)
    $('pick').value = 'years'
  } else {
    resetCamera()
    const keys = gir ? ['tilt', 'T'] : ref ? ['T', 'x'] : ['T', 'mu', 's']
    for (const key of keys) $(key).value = v[key] = defaults[key]
    $('pick').value = keys[0]
  }
  if (preset.pitch != null) pitch = preset.pitch
  if (gir) {
    if (!mode) {
      $('selection').value = 'hybrid'
      $('criterion').value = preset.criterion ?? 'bars'
      $('weight').value = preset.weight ?? 'dynamic'
      $('cutoff').value = preset.cutoffTick ?? 330
    }
    if (mode === 1) $('surface').value = preset.surface ?? 'both'
    if (mode === 2) $('route').value = preset.route ?? 'split'
    syncGView()
  }
  for (const [k, [lo, hi, , start]] of Object.entries(tracks)) {
    const z = start ?? (lo + hi) / 2
    if (k === 'yaw') yaw = (z * Math.PI) / 180
    else if (k === 'pitch') pitch = (z * Math.PI) / 180
    else if (k === 'angle') theta = z
    else if (k === 'mix') $('mix').value = 100 - z
    else if (k === 'limit') $('limit').value = limit = z
    else $(k).value = v[k] = z
  }
  gbTimeControls()
  if (gbm) gbLesson()
  else studioLesson()
  if (ref) barrierText()
  if (gir) syncMix()
  const camera = gbm ? gb3d() : gir ? mode === 1 : !ref && mode !== 1
  canvas.style.cursor = camera ? 'grab' : 'default'
  applyTheme(themes.find(t => t[0] === (preset.theme ?? theme)) || themes[0])
  requestNumber++
  stream = null
  $('building').hidden = true
  loadPrefix(10000, 637)
  $('count').value = N
  for (const b of $('sizes').children) b.setAttribute('aria-pressed', String(+b.dataset.size === N))
}
