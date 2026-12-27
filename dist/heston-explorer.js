// One terminal sample, two directions. Only the conditional controls change
// when a price replaces variance as the quantity held fixed.
function hConditionalSettings() {
  const { reverse, levelMode, groups, fixedV, fixedS, cutMean, cutBand, cutMarginal, highlight } = hState
  const { interval, probability, sLo, sHi, vLo, vHi } = hState
  return {
    kind: hKind(),
    interval,
    probability,
    sLo,
    sHi,
    vLo,
    vHi,
    reverse,
    levelMode,
    groups,
    fixedV,
    fixedS,
    cutMean,
    cutBand,
    cutMarginal,
    highlight,
    pct: v.hPct
  }
}
function hRestoreConditional({ kind, pct, ...fields }) {
  hRemember()
  hState.kind[4] = kind
  Object.assign(hState, fields)
  v.hPct = pct
  hView(4, true)
}
function hChangeCondition({ kind, ...fields }, id) {
  hRemember()
  const from = hKind(),
    palette = $('themeName').textContent
  if (kind) hState.kind[4] = kind
  if (kind === 'conditional' && hState.interval) {
    hState.interval = false
    hState.picks[4] = 'hPct'
  }
  Object.assign(hState, fields)
  if (!hState.levelMode && hKind() !== 'compare' && (from === 'compare' || fields.levelMode === false))
    hState.picks[4] = 'hPct'
  hView(4, true)
  const theme = themes.find(t => t[0] === palette)
  if (theme && palette !== $('themeName').textContent) applyTheme(theme)
  sweepEdited()
  $(id || 'hKind')?.focus({ preventScroll: true })
}
function hFixedText(x) {
  return x == null ? '' : String(+x.toPrecision(6))
}
function hIntervalFields(container, isPrice) {
  const prefix = isPrice ? 's' : 'v',
    name = isPrice ? 'price' : 'variance'
  const line = document.createElement('div')
  line.className = 'hLimits'
  for (const [key, text] of [
    ['Lo', 'Lower'],
    ['Hi', 'Upper']
  ]) {
    const id = prefix + key,
      input = document.createElement('input')
    Object.assign(input, {
      type: 'number',
      step: 'any',
      min: 0,
      required: true,
      value: hState[id],
      id: 'hBound' + id
    })
    input.setAttribute('aria-label', text + ' ' + name + ' bound')
    input.onchange = () => {
      input.setCustomValidity('')
      const x = +input.value
      if (key === 'Lo' ? x >= hState[prefix + 'Hi'] : x <= hState[prefix + 'Lo'])
        input.setCustomValidity('The lower bound must be below the upper bound.')
      if (!input.checkValidity()) {
        input.reportValidity()
        input.value = hState[id]
        input.setCustomValidity('')
        return
      }
      hState[id] = x
      updateLookInfo()
      queueDraw()
    }
    input.onkeydown = e => {
      if (e.key === 'Enter') input.blur()
    }
    if (key === 'Hi') {
      const sep = document.createElement('span')
      sep.textContent = 'to'
      line.append(sep)
    }
    line.append(input)
  }
  container.append(line)
}
function hConditionControls() {
  const tools = $('hTools'),
    rev = hState.reverse,
    compare = hKind() === 'compare'
  const interval = hKind() === 'slice' && hState.interval
  const given = rev ? 'price' : 'variance',
    key = rev ? 'fixedS' : 'fixedV'
  function pair(id, group, options, field, descriptions) {
    const box = document.createElement('div')
    box.id = id
    box.className = 'gbTimeModes hUnit'
    box.setAttribute('role', 'group')
    box.setAttribute('aria-label', group)
    for (const [j, name] of options.entries()) {
      const b = document.createElement('button')
      b.id = id + j
      b.type = 'button'
      b.innerHTML = name
      if (descriptions) {
        b.title = descriptions[j]
        b.setAttribute('aria-label', descriptions[j])
      }
      const active = field === 'levelMode' && interval ? j === 2 : j === Number(hState[field])
      b.setAttribute('aria-pressed', String(active))
      b.onclick = () => {
        if (!active)
          hChangeCondition(
            field === 'levelMode' ? { levelMode: j === 1, interval: j === 2 } : { [field]: !!j },
            b.id
          )
      }
      box.append(b)
    }
    return box
  }
  const S = '<span class="hSpotInk">S<sub>T</sub></span>',
    V = '<span class="hVarInk">V<sub>T</sub></span>'
  tools.prepend(
    pair('hDirection', 'Conditional distribution', [S + ' | ' + V, V + ' | ' + S], 'reverse', [
      'Price given variance',
      'Variance given price'
    ])
  )
  if (compare) {
    tools.append(pair('hCompare', 'Compare by', ['Percentiles', 'Groups'], 'groups'))
  } else {
    const choices = ['Percentile', 'Fixed value']
    if (hKind() === 'slice') choices.push('Interval')
    const pick = pair('hSelect', 'Choose a ' + given, choices, 'levelMode')
    if (choices.length === 3) pick.className += ' hThree'
    tools.append(pick)
    if (interval) {
      const title = document.createElement('div')
      title.className = 'hContext'
      title.textContent = 'Condition on terminal ' + given
      tools.append(title)
      hIntervalFields(tools, rev)
    } else if (!hState.levelMode) {
      const slider = $('hPct'),
        label = $('params').querySelector('label[for=hPct]')
      label.firstChild.textContent = (rev ? 'Price' : 'Variance') + ' percentile'
      tools.append(label, slider)
    } else {
      const lab = document.createElement('label'),
        raw = document.createElement('input')
      lab.htmlFor = 'hFixed'
      lab.textContent = 'Terminal ' + given
      Object.assign(raw, {
        id: 'hFixed',
        type: 'number',
        step: 'any',
        min: 0,
        required: true,
        value: hFixedText(hState[key])
      })
      raw.onchange = () => {
        if (!raw.checkValidity()) {
          raw.reportValidity()
          raw.value = hFixedText(hState[key])
          return
        }
        stopSweep()
        hState[key] = +raw.value
        sweepEdited()
        queueDraw()
      }
      raw.onkeydown = e => {
        if (e.key === 'Enter') raw.blur()
      }
      lab.append(raw)
      tools.append(lab)
    }
    if (!interval) hRankControls(tools, key, rev)
  }
  const hint = document.createElement('div')
  hint.id = 'hSliceInfo'
  hint.className = 'hContext'
  tools.append(hint)
  if (!h3d()) hEventControls(tools, rev)
}
function hRankControls(tools, key, rev) {
  const shortcuts = document.createElement('div')
  shortcuts.id = 'hRanks'
  for (const rank of [10, 50, 90]) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = 'P' + rank
    b.onclick = () => {
      stopSweep()
      if (hState.levelMode) {
        if (!hResult) return
        hState[key] = HestonConditional.build(hResult, rev).quantile(rank)
        $('hFixed').value = hFixedText(hState[key])
        sweepEdited()
      } else {
        $('hPct').value = v.hPct = rank
        updateLookInfo()
      }
      queueDraw()
    }
    shortcuts.append(b)
  }
  tools.append(shortcuts)
}
function hEventControls(tools, rev) {
  const box = document.createElement('details'),
    summary = document.createElement('summary')
  box.id = 'hProbability'
  box.open = hState.probability
  summary.textContent = 'Probability in a ' + (rev ? 'variance' : 'price') + ' range'
  box.append(summary)
  hIntervalFields(box, !rev)
  const note = document.createElement('div')
  note.className = 'hContext'
  note.id = 'hAreaNote'
  box.append(note)
  box.ontoggle = () => {
    if (!box.isConnected || hState.probability === box.open) return
    hState.probability = box.open
    hLayers()
    updateLookInfo()
    queueDraw()
  }
  tools.append(box)
}
function hConditionDraw(c, w, h, p, d, f) {
  const { reverse, groups, levelMode, cutMean, cutBand, cutMarginal, highlight } = hState
  const m = HestonConditional.build(d, reverse)
  const compare = hKind() === 'compare',
    surface = h3d(),
    fixed = !compare && levelMode
  const given = reverse ? 'price' : 'variance',
    outcome = reverse ? 'variance' : 'price'
  const xName = (reverse ? 'V' : 'S') + '<sub>T</sub>',
    yName = (reverse ? 'S' : 'V') + '<sub>T</sub>'
  const num = (x, isPrice) =>
    x == null ? '—' : x > 0 && x < (isPrice ? 0.01 : 0.0001) ? x.toPrecision(3) : x.toFixed(isPrice ? 2 : 4)
  const value = x => num(x, !reverse),
    at = x => num(x, reverse)
  const key = reverse ? 'fixedS' : 'fixedV'
  if (fixed && hState[key] === null) {
    hState[key] = m.quantile(v.hPct)
    $('hFixed').value = hFixedText(hState[key])
  }
  const level = fixed ? hState[key] : m.quantile(v.hPct)
  const interval = hKind() === 'slice' && hState.interval,
    event = !surface && hState.probability
  const S = [hState.sLo, hState.sHi],
    V = [hState.vLo, hState.vHi]
  const [a, b] = reverse ? S : V,
    [u, z] = reverse ? V : S
  const pool = interval ? m.interval(a, b, u, z) : null
  const row = compare ? null : interval ? pool.row : m.slice(level)
  const rank = 'P' + hValue('hPct', v.hPct)
  const bandNames = ['Bottom 10%', 'Middle 10%', 'Top 10%']
  const colors = [seriesA, accent, seriesB]
  const curves = compare
    ? [10, 50, 90].map((p, i) => {
        const r = groups
          ? m.band(
              ...[
                [0, 10],
                [45, 55],
                [90, 100]
              ][i]
            )
          : m.percentile(p)
        return { row: r, color: colors[i], name: groups ? bandNames[i] : 'P' + p }
      })
    : [{ row, color: seriesA, name: fixed ? at(level) : rank }]
  const has = curves.some(e => e.row?.pdf)
  const limits = 'P1–P99 span ' + at(m.lo) + ' to ' + at(m.hi) + '.'
  if (!compare && !interval) {
    for (const [i, el] of [...$('hRanks').children].entries()) {
      const r = [10, 50, 90][i]
      el.title = 'P' + r + ' = ' + at(m.quantile(r))
      el.setAttribute('aria-pressed', String(fixed ? level === m.quantile(r) : Math.abs(v.hPct - r) < 0.05))
    }
  }
  put(
    $('hSliceInfo'),
    interval
      ? pool.count.toLocaleString('en-US') + ' of ' + p.N.toLocaleString('en-US') + ' paths in this interval.'
      : compare
        ? groups
          ? 'Compare the bottom, middle and top 10% by ' + given + '.'
          : 'Compare ' + outcome + ' at the 10th, 50th and 90th ' + given + ' percentiles.'
        : fixed
          ? limits
          : 'Terminal ' + given + ' at ' + rank + ' is ' + at(level) + '.'
  )
  const outcomeName = '<span style="color:' + hAxisInk[outcome] + '">' + xName + '</span>'
  const givenName =
    '<span style="color:' +
    hAxisInk[given] +
    '">' +
    (interval ? a + ' &lt; ' + yName + ' &lt; ' + b : yName + (compare ? '' : ' = ' + at(level))) +
    '</span>'
  const formula = '<span>g(' + outcomeName + ' | ' + givenName + ')</span>'
  const desc = interval
    ? 'Interval'
    : compare
      ? groups
        ? 'Three 10% groups'
        : 'P10, P50 and P90'
      : fixed
        ? 'Fixed ' + given
        : rank
  const coordinates =
    formula +
    (event ? '<span>' + u + ' &lt; ' + outcomeName + ' &lt; ' + z + '</span>' : '') +
    '<span class="hScale">' +
    desc +
    '</span>' +
    (surface && m.peak
      ? '<span style="color:' + hAxisInk.density + '">Z = √(g / g<sub>max</sub>)</span>'
      : '')
  const node = $('hCoordinates')
  if (node.dataset.key !== coordinates) {
    node.dataset.key = coordinates
    node.innerHTML = coordinates
    node.hidden = false
  }
  canvas.setAttribute('aria-describedby', 'hCoordinates')
  const legend = [],
    chip = (col, str) => legend.push('<span><i style="--c:' + col + '"></i>' + str + '</span>')
  let warning = '',
    empty = ''
  const degenerate = m.status === 'fixed-condition' || m.status === 'fixed-outcome'
  if (interval && !row)
    empty =
      pool.count < 20
        ? 'Fewer than 20 paths in this interval. Widen it or increase N.'
        : 'Outside the estimation grid.'
  else if (m.status === 'sparse' && !interval)
    empty =
      p.N < 20
        ? 'Use at least 20 simulations to estimate a density.'
        : 'Too little variation across the central 98% of the sample.'
  else if (m.status === 'fixed-outcome')
    empty = 'Terminal ' + outcome + ' is fixed at ' + value(m.unconditional.mean) + '.'
  else if (m.status === 'fixed-condition') {
    if (!compare && !row) empty = 'The only observed ' + given + ' is ' + at(m.lo) + '.'
    else warning = 'Terminal ' + given + ' is fixed. The conditional density equals the marginal.'
  } else if (!compare && !row) {
    const msg =
      level < m.lo || level > m.hi
        ? 'Outside the supported range. ' + limits
        : 'Too few nearby endpoints. Try P50 or increase N.'
    if (surface) warning = msg
    else empty = msg
  } else if (compare && curves.some(e => !e.row?.pdf)) {
    if (!has) empty = 'Too few observations to compare. Increase N.'
    else warning = 'A slice with too little support is omitted. Increase N.'
  }
  if (event) {
    const prob = r => {
      const x = HestonConditional.area(m.x, r, u, z)
      return x === null ? '—' : (100 * x).toFixed(2) + '%'
    }
    const marginal = ['Marginal probability', prob(m.unconditional)]
    if (compare) stats(...curves.map(e => [e.name + ' probability', prob(e.row), e.color]), marginal)
    else
      stats(
        ['Conditional probability', prob(row), seriesA],
        marginal,
        ['Conditional mean', value(row?.mean), '#ffcf87'],
        ['Conditional SD', value(row?.sd)]
      )
    const detail =
      interval && pool.count
        ? 'Raw count gives ' +
          pool.hits +
          ' / ' +
          pool.count +
          ' = ' +
          ((100 * pool.hits) / pool.count).toFixed(2) +
          '%. '
        : ''
    const msg = compare
      ? 'Statistics show the probability under each fitted curve.'
      : detail + 'Fitted probability ' + prob(row) + '. Marginal ' + prob(m.unconditional) + '.'
    put(
      $('hAreaNote'),
      msg +
        (u < m.x[0] || z > m.x.at(-1)
          ? ' The estimated grid runs from ' + value(m.x[0]) + ' and ' + value(m.x.at(-1)) + '.'
          : '')
    )
  } else if (compare) {
    stats(...curves.map(e => [e.name + ' mean', value(e.row?.mean), e.color]), [
      'Marginal mean',
      value(m.unconditional.mean)
    ])
  } else {
    stats(
      ['Conditional mean', value(row?.mean), '#ffcf87'],
      ['Conditional SD', value(row?.sd)],
      ['P10 of ' + xName, value(row?.q10), seriesA],
      ['P90 of ' + xName, value(row?.q90), seriesB]
    )
  }
  const [lo, hi] = reverse ? [f.vMin, f.vMax] : [f.sMin, f.sMax]
  const [gLo, gHi] = reverse ? [f.sMin, f.sMax] : [f.vMin, f.vMax]
  if (!empty && (lo >= m.x.at(-1) || hi <= m.x[0] || (surface && !degenerate && (gLo > m.hi || gHi < m.lo))))
    empty = 'The density lies outside the selected plot range.'
  if (!warning && !empty && compare && groups && m.n < 200)
    warning = 'Each group has fewer than 20 paths. Increase N for a smoother estimate.'
  if (!warning && event && (u < lo || z > hi))
    warning = 'The plot crops the selected interval. Statistics use the full fitted curve.'
  if (!warning && surface && highlight && row && (level < gLo || level > gHi))
    warning = 'The highlighted slice is outside the selected plot range.'
  const show3D = surface && !degenerate && !empty
  if (show3D) {
    legend.push('<span class="hKey">Z = 0 <span></span> Z = 1</span>')
    if (highlight && row) chip('#ffffff', 'Selected slice')
    if (cutMean) chip('#ffcf87', 'Conditional mean')
  } else if (!empty) {
    if (degenerate) chip(seriesA, 'All paths')
    else {
      for (const e of curves)
        if (e.row?.pdf)
          chip(e.color, !compare ? 'Conditional density' : groups ? e.name : e.name + ' = ' + at(e.row.level))
      if (cutMarginal) legend.push('<span class="hDash">Marginal</span>')
    }
  }
  const html = legend.join('')
  if (lastLegend !== html) {
    lastLegend = html
    $('key').innerHTML = html
  }
  put($('hLayerHint'), warning)
  for (const id of ['highlight', 'cutMean', 'cutBand', 'cutMarginal']) {
    const el = $('hLayer-' + id)
    if (el)
      el.disabled =
        !!empty || (id === 'highlight' && (!row || !show3D)) || (id === 'cutMarginal' && degenerate)
  }
  put($('guide'), show3D ? 'Drag to orbit, pinch or scroll to zoom' : '')
  $('guide').hidden = !show3D
  if (w < 20 || h < 20) return
  c.save()
  c.lineJoin = c.lineCap = 'round'
  if (empty) {
    c.textAlign = 'center'
    c.font = '500 14px system-ui'
    c.fillStyle = '#dfddfa'
    c.fillText(empty, w / 2, h / 2 - 8, w - 24)
    if (degenerate) {
      c.fillStyle = '#a6b9da'
      c.fillText('Raise the variance shock scale ξ to see a distribution.', w / 2, h / 2 + 18, w - 24)
    }
  } else if (show3D) {
    hSpace(c, w, h, p, d, f, { m, row, reverse, focus: -1, vol: false, cutMean, highlight }, 'conditional')
  } else {
    const data = degenerate
      ? [{ row: m.unconditional, name: 'All', color: seriesA }]
      : curves.filter(e => e.row?.pdf)
    hDrawCuts(c, w, h, {
      m,
      curves: data,
      lo,
      hi,
      reverse,
      showMarginal: cutMarginal && !degenerate,
      showMean: cutMean,
      showBand: !compare && !surface && !event && cutBand,
      range: event ? [u, z] : null
    })
  }
  c.restore()
}

// Price and variance keep the same axes when the conditioning direction flips.
// The cut follows one row of the fitted density. Surface, mean and cut share
// one projection, one peak and the same clipping planes at every camera angle.
function hConditionSurface(c, P, { m, row, reverse, cutMean, highlight }, normS, normV, normZ, backV, backS) {
  if (!m.peak) return
  const peak = Math.max(m.peak, row?.peak || 0)
  const point = (x, y, z) => (reverse ? [normS(y), normV(x), normZ(z)] : [normS(x), normV(y), normZ(z)])
  const height = d => Math.sqrt(d / peak)
  function nodes(r) {
    if (!r.pdf) return null
    const pts = Array.from(m.x, (x, i) => point(x, r.level, height(r.pdf[i])))
    const pos = Math.max(0, Math.min(pts.length - 1, (r.mean - m.x[0]) / (m.x[1] - m.x[0])))
    const k = Math.min(pts.length - 2, Math.floor(pos)),
      q = pos - k
    const mean = point(r.mean, r.level, height((1 - q) * r.pdf[k] + q * r.pdf[k + 1]))
    return { pts, mean }
  }
  const rows = m.rows.map(nodes)
  const flip = reverse ? backS < 0 : backV < 0
  const strip = reverse ? backV < 0 : backS < 0
  const inside = p => p.every(u => u >= 0 && u <= 1)
  const face = (pts, ink, alpha) => {
    if (!pts.every(inside)) {
      pts = hClipFace(pts)
      if (!pts.length) return
    }
    c.beginPath()
    c.moveTo(...P(...pts[0]))
    for (let k = 1; k < pts.length; k++) c.lineTo(...P(...pts[k]))
    c.closePath()
    c.fillStyle = ink
    c.globalAlpha = alpha
    c.fill()
    c.strokeStyle = ink
    c.lineWidth = 0.75
    c.globalAlpha = alpha * 0.63
    c.stroke()
  }
  c.save()
  // Paint distant strips first, then draw fine cross-lines in the other direction.
  for (let l = 0; l < rows.length - 1; l++) {
    const j = flip ? rows.length - 2 - l : l,
      L = rows[j],
      R = rows[j + 1]
    if (!L || !R) continue
    for (let k = 0; k < m.x.length - 1; k++) {
      const i = strip ? m.x.length - 2 - k : k
      const z = height(
        0.25 * (m.rows[j].pdf[i] + m.rows[j].pdf[i + 1] + m.rows[j + 1].pdf[i + 1] + m.rows[j + 1].pdf[i])
      )
      if (z < 0.012) continue
      face(
        [L.pts[i], L.pts[i + 1], R.pts[i + 1], R.pts[i]],
        lightPalette[Math.min(80, Math.round(z * 80))],
        0.14 + 0.53 * Math.sqrt(z)
      )
    }
    c.globalAlpha = 1
    const segment = []
    const verts = flip ? L : R
    for (let i = 0; i < m.x.length; i++) {
      if (m.rows[flip ? j : j + 1].pdf[i] / peak > 0.00014) segment.push(verts.pts[i])
      else if (segment.length) {
        hClippedLine(c, segment, P, '#f5fbff77', 0.65)
        segment.length = 0
      }
    }
    if (segment.length) hClippedLine(c, segment, P, '#f5fbff77', 0.65)
  }
  c.globalAlpha = 1
  // Split each polyline at low-support gaps so it never bridges a missing cut.
  function trace(get, ink, width) {
    let pts = []
    for (const r of rows) {
      const vertex = r && get(r)
      if (vertex) pts.push(vertex)
      else if (pts.length) {
        hClippedLine(c, pts, P, ink, width)
        pts = []
      }
    }
    if (pts.length) hClippedLine(c, pts, P, ink, width)
  }
  for (let i = 2; i < m.x.length; i += 3)
    trace(r => (r.pts[i][2] > 0.015 ? r.pts[i] : null), '#ccf0ff5a', 0.62)
  if (highlight && row?.pdf) {
    const { pts, mean } = nodes(row)
    const foot = u => [u[0], u[1], normZ(0)]
    for (let i = 1; i < pts.length; i++) {
      if (Math.max(row.pdf[i - 1], row.pdf[i]) / peak < 0.00001) continue
      face([foot(pts[i - 1]), pts[i - 1], pts[i], foot(pts[i])], '#a8e4ff', 0.18)
    }
    c.globalAlpha = 1
    hClippedLine(c, [foot(pts[0]), foot(pts.at(-1))], P, '#dff8ffbe', 1.1)
    hClippedLine(c, pts, P, '#071533ac', 4)
    c.shadowColor = '#8bdfff'
    c.shadowBlur = 9
    hClippedLine(c, pts, P, '#ffffff', 2.35)
    c.shadowBlur = 0
    if (cutMean) {
      c.setLineDash([3, 4])
      hClippedLine(c, [foot(mean), mean], P, '#ffe0ad', 1.35)
      c.setLineDash([])
      if (inside(foot(mean))) dot(c, P(...foot(mean)), '#ffcf87', 3.1)
    }
  }
  if (cutMean) {
    trace(r => r.mean, '#1b162fcb', 3.2)
    c.shadowBlur = 5
    c.shadowColor = '#ffa43a'
    trace(r => r.mean, '#ffcf87', 1.7)
    if (highlight && row?.pdf) {
      const { mean } = nodes(row)
      if (inside(mean)) {
        dot(c, P(...mean), '#161124', 5.2)
        dot(c, P(...mean), '#fff1b9', 3.6)
      }
    }
  }
  c.restore()
}
