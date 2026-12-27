// Additional studio sweeps inherit the view’s initial settings.
function held(value) {
  return [value, value, 1, value]
}
const alternatives = {
  b2: [
    'Density waves',
    30,
    { T: [0.5, 3, 1, 2.85], mu: held(0.72), s: [0.55, 1.1, 2, 0.7], yaw: [-44, -15, 1, -33] },
    {
      slug: 'density-waves',
      theme: 'Tide',
      pitch: 0.38,
      note: 'The leading edge advances while two waves of volatility flatten and sharpen the crest.'
    }
  ],
  r0: [
    'Moving barrier',
    24,
    { x: [-1.8, 1.8, 1, 0.75], T: held(2.5), angle: held(0) },
    {
      slug: 'moving-barrier',
      theme: 'Lagoon',
      limit: 92,
      note: 'Watch the first-hit markers gather near the origin as the barrier approaches zero.'
    }
  ],
  r1: [
    'Lower mirror',
    22,
    { T: held(2.25), x: held(-0.85), angle: [0, 180, 1, 180] },
    {
      slug: 'lower-mirror',
      theme: 'Neon',
      note: 'The path hits a lower barrier and rebounds. Use Next path above Sweeps to try another example.'
    }
  ],
  g0: [
    'Tilt + T + random share',
    36,
    { tilt: [-3, 3, 3, 2.35], T: [2.5, 3, 1, 2.85], mix: [15, 95, 2, 70] },
    {
      slug: 'tilt-and-time',
      theme: 'Ice',
      limit: 150,
      note: 'Watch the bright cluster follow the tallest weighted bars as the random share changes.'
    }
  ],
  g1: [
    'Crossing densities',
    32,
    { tilt: [-1.9, 1.9, 1, 1.511], T: held(2.4), yaw: [78.21, 128.21, 1, 111.208], pitch: held(3.59) },
    {
      slug: 'crossing-densities',
      theme: 'Pulse',
      surface: 'diff',
      note: 'The peak and trough show where probability rises and falls. They flatten at θ = 0 and swap sides.'
    }
  ],
  g2: [
    'Changing drift',
    26,
    { tilt: [-1.35, 1.35, 1, -1.3], T: [1.35, 2.55, 2, 2.55] },
    {
      slug: 'changing-drift',
      theme: 'Lagoon',
      route: 'separate',
      progress: false,
      note: 'Both distributions move together. Compare their shapes as the tilted sample puts more weight on the tails.'
    }
  ]
}
// Each preset owns its checked tracks. Initial values on unchecked rows
// stay adjustable in the main panel, just as they do in a personal sweep.
const extraSweeps = {
  b0: [
    {
      id: 'afterglow',
      name: 'Afterglow',
      secs: 28,
      theme: 'Pulse',
      limit: 104,
      note: 'Rewind the paths to their first few weeks. Watch each bend return as the horizon advances to three years.',
      tracks: { T: [0.1, 3, 1, 1.227], mu: held(-0.42), s: held(0.3), yaw: held(10), pitch: held(20) }
    }
  ],
  b1: [
    {
      id: 'rising-tide',
      name: 'Rising tide',
      secs: 26,
      theme: 'Ice',
      limit: 130,
      note: 'The same paths rise, recede and fall. Compare the two three-year fans at opposite drifts.',
      tracks: { T: [0.32, 3, 2, 3], mu: [-0.94, 0.94, 1, 0.94], s: held(0.5) }
    }
  ],
  b2: [
    {
      id: 'knife-edge',
      name: 'Knife edge',
      secs: 34,
      theme: 'Neon',
      progress: false,
      note: 'With drift fixed at zero, the ridge stays centered. Lower volatility lifts the crest and pulls its sides together.',
      tracks: { T: held(2.5), mu: held(0), s: [0.3, 0.96, 2, 0.38], yaw: held(-10), pitch: held(22.345) }
    }
  ],
  r1: [
    {
      id: 'first-passage',
      name: 'First passage',
      secs: 20,
      theme: 'Solar',
      note: 'Follow a single path into its first hit and back above the barrier. Rewinding reveals the same history.',
      tracks: { T: [0.19, 2.25, 1, 2.25], x: held(-0.85), angle: held(0) }
    }
  ],
  g0: [
    {
      id: 'tail-lights',
      name: 'Tail lights',
      secs: 28,
      theme: 'Solar',
      weight: 'terminal',
      criterion: 'weight',
      limit: 52,
      cutoffTick: 180,
      note: 'Terminal weights color entire paths. As the random share falls, more paths from the upper tail come into view.',
      tracks: { T: held(2), tilt: [0.55, 1.85, 1, 1.65], mix: [15, 100, 1, 40] }
    }
  ],
  g1: [
    {
      id: 'golden-seam',
      name: 'Golden seam',
      secs: 34,
      theme: 'Dusk',
      surface: 'ratio',
      pitch: 0.42,
      note: 'The bright line marks equal densities. The likelihood surface rises on opposite sides as θ changes sign.',
      tracks: { T: held(2.5), tilt: [-2.3, 2.3, 1, 2.3], yaw: [-32, 16, 1, -24] }
    }
  ],
  g2: [
    {
      id: 'tail-pressure',
      name: 'Tail pressure',
      secs: 28,
      theme: 'Pulse',
      route: 'hist',
      progress: false,
      note: 'At θ = 0 both histograms agree. Watch a few tall bars dominate the weighted estimate at either extreme.',
      tracks: { T: held(2), tilt: [-1.95, 1.95, 1, 1.48] }
    }
  ],
  h0: [
    {
      id: 'shock-bloom',
      name: 'Shock bloom',
      secs: 30,
      theme: 'Dusk',
      pitch: 0.21,
      limit: 54,
      note: 'At ξ = 0 every path follows the mean. Watch the paths spread out as ξ increases.',
      tracks: {
        hT: [1.875, 1.875, 1, 1.875],
        hv0: [0.0175, 0.0175, 1, 0.0175],
        hTheta: [0.145, 0.145, 1, 0.145],
        hKappa: [1.8, 4.5, 1, 1.8],
        hXi: [0, 0.32, 1, 0],
        yaw: [-35, -12, 1, -24]
      }
    },
    {
      id: 'breaking-wave',
      name: 'Breaking wave',
      secs: 36,
      theme: 'Pulse',
      kind: 'surface',
      pitch: 0.58,
      note: 'Higher κ draws the ridge toward θ sooner. Higher ξ spreads the density.',
      tracks: {
        hT: [1.8, 1.8, 1, 1.8],
        hv0: [0.24, 0.24, 1, 0.24],
        hTheta: [0.042, 0.042, 1, 0.042],
        hKappa: [0.9, 5, 1, 5],
        hXi: [0.13, 0.21, 2, 0.19],
        yaw: [-62, -27, 1, -36]
      }
    },
    {
      id: 'moving-target',
      name: 'Moving target',
      secs: 32,
      theme: 'Bloom',
      kind: 'hist',
      bins: true,
      limit: 88,
      note: 'V₀ stays at 0.105. Watch the terminal distribution shift as θ moves above and below it.',
      tracks: {
        hT: [2, 2, 1, 2],
        hv0: [0.105, 0.105, 1, 0.105],
        hTheta: [0.015, 0.195, 1, 0.195],
        hKappa: [2.1, 3.6, 1, 3.6],
        hXi: [0.125, 0.125, 1, 0.125]
      }
    },
    {
      id: 'variance-spread',
      name: 'Spread and reversion',
      secs: 24,
      theme: 'Neon',
      kind: 'hist',
      band1: true,
      progress: false,
      limit: 48,
      note: 'Only κ changes. Watch the mean approach θ and compare the width of the band at one year.',
      tracks: {
        hT: [1, 1, 1, 1],
        hv0: [0.02, 0.02, 1, 0.02],
        hTheta: [0.1, 0.1, 1, 0.1],
        hKappa: [0.5, 8, 1, 0.5],
        hXi: [0.2, 0.2, 1, 0.2]
      }
    }
  ],
  h2: [
    {
      id: 'mean-reversion',
      name: 'Mean Reversion',
      secs: 40,
      tracks: {
        hT: [0.02, 2.5, 2, 0.755],
        hv0: [0.02, 0.02, 1, 0.02],
        hTheta: [0.1, 0.1, 1, 0.1],
        hKappa: [6, 8, 1, 7.813],
        hXi: [0.2, 0.2, 1, 0.2],
        yaw: [-14.5, -14.5, 1, -14.5]
      },
      initial: { hRho: 0.381, hSpot: 100.079, hRate: 0.04, hQ: 0.01 },
      pitch: 0.148,
      limit: 50
    }
  ]
}
function studioPresets() {
  const [name, , secs, tracks, , options] = looks[planId]
  const list = [{ id: 'studio', name, secs, tracks, ...options }]
  if (alternatives[planId]) {
    const [other, duration, ranges, alternateOptions] = alternatives[planId]
    list.push({ id: 'alternate', name: other, secs: duration, tracks: ranges, ...alternateOptions })
  }
  return list.concat(extraSweeps[planId] || [])
}
const sweepChoices = new Map(),
  draftPlans = new Map(),
  sweepEdits = new Map()
let replacement = null
function sweepNote(text, state = '') {
  $('saveNote').dataset.state = state
  put($('saveNote'), text)
  if (!$('sweepPending').hidden) {
    const labels = { dirty: 'Unsaved changes', success: 'Changes saved', error: 'Changes not saved' }
    $('sweepPending').dataset.state = state || 'saved'
    put($('sweepStatus'), labels[state] || 'Saved on this device')
  }
}
function resetSweepPlan(key) {
  sweepChoices.delete(key)
  draftPlans.delete(key)
  sweepPlans.delete(key)
  sweepEdits.delete(key)
}
// An absent key is an empty collection. A failed read is not. Never
// replace an unreadable collection or silently drop unfamiliar records.
function readSweepStore() {
  try {
    const items = JSON.parse(localStorage.getItem('studio.sweeps.v1.' + planId) ?? '[]')
    return Array.isArray(items) ? items : null
  } catch {
    return null
  }
}
function isSavedSweep(item) {
  return (
    typeof item?.name === 'string' &&
    typeof item.id === 'string' &&
    item.plan &&
    typeof item.plan === 'object' &&
    !Array.isArray(item.plan)
  )
}
function savedSweeps() {
  return (readSweepStore() || []).filter(isSavedSweep)
}
function editableSweeps(target) {
  const items = readSweepStore()
  if (!items) {
    sweepNote('Could not read saved sweeps. Device storage was left unchanged.', 'error')
    return
  }
  const index = target ? items.findIndex(x => x?.id === target.id) : -1
  if (target && JSON.stringify(items[index]) !== JSON.stringify(target)) {
    sweepNote('This sweep changed on this device. Reload it or save a new copy.', 'error')
    return
  }
  return { items, index }
}
function writeSweeps(items) {
  try {
    localStorage.setItem('studio.sweeps.v1.' + planId, JSON.stringify(items))
    return true
  } catch {
    sweepNote('Device storage unavailable. Your settings remain in this tab.', 'error')
    return false
  }
}
function sweepMenu() {
  const select = $('sweepChoice'),
    items = savedSweeps()
  select.replaceChildren()
  const group = (label, entries) => {
    const list = document.createElement('optgroup')
    list.label = label
    for (const [name, id] of entries) list.append(new Option(name, id))
    select.append(list)
  }
  group(
    'Studio',
    studioPresets().map(p => [p.name, p.id])
  )
  select.append(new Option('Custom', 'draft'))
  if (items.length)
    group(
      'Saved on this device',
      items.map(x => [x.name, x.id])
    )
  select.value = sweepChoices.get(planId) || 'draft'
  const missing = !select.value
  if (missing) markDraft()
  const edit = sweepEdits.get(planId)
  $('sweepName').value = edit?.name ?? ''
  updateLookInfo()
  if (missing) sweepNote('This sweep was removed. Save your ranges as a new sweep.', 'error')
}
function updateLookInfo() {
  const id = $('sweepChoice').value
  const edit = sweepEdits.get(planId)
  const saved = !!edit && edit.original.id === id
  const dirty = saved && sweepChanged(edit)
  replacement = null
  $('replaceSweep').hidden = true
  $('sweepPending').hidden = !saved
  $('updateSweep').hidden = !saved
  $('quickUpdate').disabled = $('updateSweep').disabled = !dirty
  $('saveSweep').classList.toggle('primary', !saved)
  put($('saveSweep'), saved ? 'Save as new' : 'Save sweep')
  const note = saved
    ? dirty
      ? 'Unsaved changes to “' + edit.original.name + '”.'
      : 'Use a different name to save a copy.'
    : 'Save tracks, plot ranges and timing on this device.'
  sweepNote(note, dirty ? 'dirty' : '')
  $('reloadSweep').title = dirty ? 'Discard changes and reload sweep' : 'Reload sweep'
  $('reloadSweep').hidden = id === 'draft'
  $('removeSweep').hidden = !saved
  put($('removeSweep'), 'Delete sweep')
  put(
    $('sweepBadge'),
    dirty
      ? 'Unsaved changes'
      : id === 'draft'
        ? 'Presets & ranges'
        : $('sweepChoice').selectedOptions[0]?.textContent || ''
  )
  const title = $('themeName').textContent
  const timing =
    $('customPlay').dataset.fixed === 'true'
      ? ' with fixed values'
      : ' for ' + $('duration').value + ' s at 1×'
  const guide = studioPresets().find(p => p.id === id)?.note
  put($('lookInfo'), title + timing + (guide ? '\n' + guide : ''))
}
// A conditional sweep owns the choice of slice as well as the animation.
// Ignore hidden controls and the moving playhead of a percentile track.
function conditionalSweepChanged(saved, plan) {
  if (!saved) return false
  const current = hConditionalSettings(),
    keys = ['kind', 'reverse', 'cutMean']
  if (current.kind !== 'conditional') {
    keys.push('probability')
    if (current.probability) keys.push(...(current.reverse ? ['vLo', 'vHi'] : ['sLo', 'sHi']))
  }
  if (current.kind === 'compare') keys.push('groups', 'cutMarginal')
  else {
    keys.push('levelMode')
    if (current.kind === 'slice') keys.push('interval')
    if (current.kind === 'slice' && current.interval)
      keys.push(...(current.reverse ? ['sLo', 'sHi'] : ['vLo', 'vHi']))
    else if (current.levelMode) keys.push(current.reverse ? 'fixedS' : 'fixedV')
    else if (!plan.hPct?.on) keys.push('pct')
    if (current.kind === 'slice') {
      keys.push('cutMarginal')
      if (!current.probability) keys.push('cutBand')
    } else keys.push('highlight')
  }
  return keys.some(k => current[k] !== saved[k])
}
// Compare numeric values, since the form also accepts strings such as "1.00".
function sweepChanged(edit) {
  const plan = sweepPlans.get(planId),
    base = edit.original.plan
  const differs = (a, b) => (a === '' || b === '' ? a !== b : +a !== +b)
  if (edit.name.trim() !== edit.original.name || differs(plan.secs, base.secs)) return true
  if (
    globalThis.localVol &&
    (lvState.progress !== edit.original.progress || lvState.steps !== edit.original.steps)
  )
    return true
  if (planId === 'l2' && (lvState.fourier !== !!edit.original.fourier || lvState.vsH !== !!edit.original.vsH))
    return true
  if (planId === 'n0' && nuState.progress !== (edit.original.progress ?? true)) return true
  if (planId === 'n1' && nuState.terminal !== edit.original.terminal) return true
  if (
    planId === 'h5' &&
    (edit.original.callManual !== hState.callManual ||
      (hState.callManual && !plan.hSigma?.on && v.hSigma !== edit.original.sigma))
  )
    return true
  if (planId === 'h4' && conditionalSweepChanged(edit.original.conditional, plan)) return true
  const axes = new Set([...Object.keys(plan.plot || {}), ...Object.keys(base.plot || {})])
  for (const k of axes) {
    const a = plan.plot?.[k],
      b = base.plot?.[k]
    if (!a || !b || a.unit !== b.unit || differs(a.lo, b.lo) || differs(a.hi, b.hi)) return true
  }
  return Object.keys(plan).some(k => {
    if (k === 'secs' || k === 'plot') return false
    const row = plan[k],
      original = base[k]
    if (!original) return row.on
    return row.on !== original.on || ['lo', 'hi', 'cycles'].some(f => differs(row[f], original[f]))
  })
}
function sweepEdited(nameOnly = false) {
  const edit = sweepEdits.get(planId)
  if (edit) edit.name = $('sweepName').value
  // Built-in presets are read-only. Editing a personal sweep retains its ID.
  if (!edit && !nameOnly && sweepChoices.has(planId)) markDraft()
  else updateLookInfo()
}
function markDraft() {
  sweepEdits.delete(planId)
  sweepChoices.delete(planId)
  draftPlans.delete(planId)
  $('sweepChoice').value = 'draft'
  updateLookInfo()
}
function chooseSweep(event) {
  const id = $('sweepChoice').value
  if (!sweepChoices.has(planId)) draftPlans.set(planId, sweepPlans.get(planId))
  stopSweep()
  const preset = id === 'draft' || id.startsWith('saved-') ? null : studioPresets().find(p => p.id === id)
  let plan, original
  if (id === 'draft') {
    plan = draftPlans.get(planId) || newPlan()
    draftPlans.delete(planId)
    sweepChoices.delete(planId)
  } else {
    if (preset) {
      plan = newPlan(preset.secs, preset.tracks)
      if (preset.plot) plan.plot = structuredClone(preset.plot)
      setupPreset(preset)
    } else {
      const item = savedSweeps().find(x => x.id === id)
      if (!item) {
        sweepMenu()
        return
      }
      original = item
      plan = structuredClone(item.plan)
      if (globalThis.localVol) {
        lvTimeControls(item.progress, item.steps)
        lvRestorePricing(item)
      }
      if (planId === 'n0') nuTimeControls(item.progress ?? true)
      if (planId === 'n1') $('nuTools').firstChild.children[+!!item.terminal].click()
      if (planId === 'h5') hRestoreCall(item)
      if (planId === 'h4' && item.conditional) hRestoreConditional(item.conditional)
    }
    sweepChoices.set(planId, id)
  }
  // A saved random-share sweep needs the sampling controls to be available.
  if (gir && !mode && (plan.mix?.on || plan.cutoff?.on) && !sweepKeys().includes('mix')) {
    $('selection').value = 'hybrid'
    $('criterion').value = 'bars'
    syncGView()
  }
  if (planId === 'g2' && plan.limit?.on) {
    $('route').value = 'split'
    syncGView()
  }
  if (gbm) gbFrozen = null
  if (original) sweepEdits.set(planId, { original, name: original.name })
  else sweepEdits.delete(planId)
  sweepPlans.set(planId, plan)
  renderComposer()
  if (
    preset ||
    Object.values(plan).some(fixedTrack) ||
    (plan.plot && Object.keys(activePlotRanges()).length)
  ) {
    const rows = readSweepRows(null, !preset)
    if (rows) prepareFlight(rows)
  }
  syncAction()
  draw()
  if (event?.isTrusted) $('customPlay').scrollIntoView({ block: 'nearest' })
}
function saveSweep(action = 'new') {
  const input = $('sweepName'),
    name = input.value.trim()
  const edit = sweepEdits.get(planId)
  const target = action === 'update' ? edit?.original : action === 'replace' ? replacement : null
  if (action !== 'new' && !target) return
  if (!name) {
    sweepNote('Enter a name for this sweep.', 'error')
    input.focus()
    return
  }
  if (!readSweepRows(message => sweepNote(message, 'error'))) return
  const store = editableSweeps(target)
  if (!store) return
  const { items, index } = store
  const duplicate = items.find(
    x => isSavedSweep(x) && x.name.toLowerCase() === name.toLowerCase() && x.id !== target?.id
  )
  if (duplicate) {
    if (!edit && action === 'new') {
      // A draft may replace a named sweep only on a second, explicit click.
      replacement = duplicate
      put($('replaceSweep'), 'Replace “' + duplicate.name + '”')
      $('replaceSweep').hidden = false
      sweepNote('This name is in use. Choose another name to keep both sweeps.', 'dirty')
    } else {
      sweepNote('Enter a different name to save a separate sweep.', 'error')
      input.focus()
      input.select()
    }
    return
  }
  const working = sweepPlans.get(planId)
  // A representation can hide tracks such as Orbit. Keep the full plan on
  // update, including edits made before switching the representation.
  const plan = edit ? structuredClone(working) : structuredClone(target?.plan ?? {})
  if (!edit) {
    plan.secs = working.secs
    if (working.plot) plan.plot = structuredClone(working.plot)
    else delete plan.plot
    for (const key of sweepKeys()) if (working[key]) plan[key] = structuredClone(working[key])
  }
  const id = target?.id ?? 'saved-' + crypto.randomUUID()
  const item = { ...target, id, name, plan }
  if (globalThis.localVol) Object.assign(item, { progress: lvState.progress, steps: lvState.steps })
  if (planId === 'l2') Object.assign(item, { fourier: lvState.fourier, vsH: lvState.vsH })
  if (planId === 'n0') item.progress = nuState.progress
  if (planId === 'n1') item.terminal = nuState.terminal
  if (planId === 'h5') Object.assign(item, { callManual: hState.callManual, sigma: v.hSigma })
  if (planId === 'h4') item.conditional = hConditionalSettings()
  if (target) items[index] = item
  else items.unshift(item)
  if (!writeSweeps(items)) return
  if (!sweepChoices.has(planId)) draftPlans.set(planId, working)
  sweepPlans.set(planId, structuredClone(plan))
  sweepChoices.set(planId, id)
  sweepEdits.set(planId, { original: item, name })
  sweepMenu()
  sweepNote((target ? 'Updated “' : 'Saved “') + name + '” on this device.', 'success')
}
function deleteSweep() {
  const btn = $('removeSweep'),
    id = $('sweepChoice').value
  if (!id.startsWith('saved-')) return
  if (btn.textContent !== 'Confirm deletion') {
    put(btn, 'Confirm deletion')
    return
  }
  const target = sweepEdits.get(planId)?.original
  if (target?.id !== id) return
  const store = editableSweeps(target)
  if (!store) return
  store.items.splice(store.index, 1)
  if (!writeSweeps(store.items)) return
  markDraft()
  sweepMenu()
  sweepNote('Removed from saved sweeps. The ranges are still editable.')
}
