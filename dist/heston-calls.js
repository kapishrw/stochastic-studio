// Compare prices for the same option. Neither K nor the benchmark is a model input.
function hCallControls() {
  const box = document.createElement('div')
  box.id = 'hBenchmark'
  const title = document.createElement('div')
  title.textContent = 'GBM benchmark'
  const group = document.createElement('div')
  group.className = 'gbTimeModes hUnit'
  group.setAttribute('role', 'group')
  group.setAttribute('aria-label', 'GBM benchmark')
  for (const [j, name] of ['Match variance', 'Set σ'].entries()) {
    const b = document.createElement('button')
    b.textContent = name
    b.setAttribute('aria-pressed', String(!!j === hState.callManual))
    b.onclick = () => {
      if (!!j === hState.callManual) return
      const theme = $('themeName').textContent
      hRemember()
      hState.callManual = !!j
      hView(5, true)
      applyTheme(themes.find(t => t[0] === theme) || themes[0])
      if (!sweepEdits.has(planId) && sweepChoices.has(planId)) markDraft()
      updateLookInfo()
    }
    group.append(b)
  }
  const note = document.createElement('div')
  note.id = 'hCallVol'
  note.className = 'hContext'
  box.append(title, group, note)
  $('hTools').append(box)
  $('hSigma')?.addEventListener('input', () => updateLookInfo())
}
function hRestoreCall(item) {
  hRemember()
  hState.callManual = !!item.callManual
  v.hSigma = item.sigma ?? hBase.hSigma
  hView(5, true)
}
// Include the selected strike throughout a sweep. The plotted strike domain
// is independent of the terminal-price range of the other five plots.
function hCallRanges(rows = {}) {
  const lo = k => rows[k]?.lo ?? v[k],
    hi = k => rows[k]?.hi ?? v[k]
  const left = Math.min(0.6 * lo('hSpot'), 0.95 * lo('hStrike')),
    right = Math.max(1.5 * hi('hSpot'), 1.05 * hi('hStrike'))
  const s = hi('hSpot'),
    t = hi('hT'),
    maxVol = Math.sqrt(Math.max(hi('hv0'), hi('hTheta')))
  const sigma = hState.callManual ? Math.max(maxVol, hi('hSigma')) : maxVol
  const upper = gbBS(s, left, Math.max(hi('hRate'), 0), sigma, t)[4]
  const gap = s * (hState.callManual ? 0.1 : 0.025) * Math.sqrt(t)
  return { strike: [left, right], call: [0, Math.max(0.01, upper * 1.1)], gap: [-gap, gap] }
}
// Both intervals are in today's price units. Their widths are unchanged
// when the same known GBM value is subtracted from both estimates.
function hCallStats(q) {
  const panel = $('stats')
  if (currentStats !== 'hCallTable') {
    currentStats = 'hCallTable'
    const row = method =>
      '<tr><th scope="row">' +
      method +
      '</th><td></td><td></td><td></td><td></td><td><i aria-hidden="true"></i><span></span></td></tr>'
    panel.innerHTML =
      '<table id="hCallTable" aria-label="Call prices at the selected strike"><thead><tr>' +
      '<th>Method</th><th>Price</th><th>vs GBM</th><th>Std. error</th><th>95% price interval</th><th>Width</th>' +
      '</tr></thead><tbody>' +
      row('Terminal MC') +
      row('Conditional MC') +
      '</tbody></table>'
  }
  const table = $('hCallTable'),
    max = Math.max(q.se ?? 0, q.conditionalSE ?? 0)
  const money = x => (x === 0 ? '0.00' : Math.abs(x) < 0.005 ? x.toPrecision(2) : fmt(x))
  function update(row, price, se, ink) {
    const t = row.cells,
      delta = price - q.gbm
    row.style.setProperty('--ink', ink)
    put(t[1], money(price))
    put(t[2], (delta > 0 ? '+' : '') + money(delta))
    put(t[3], se == null ? '—' : se === 0 ? '0.000' : se < 0.001 ? se.toPrecision(2) : se.toFixed(3))
    put(t[4], se == null ? '—' : money(price - 1.96 * se) + ' – ' + money(price + 1.96 * se))
    put(t[5].lastElementChild, se == null ? '—' : money(3.92 * se))
    t[5].style.setProperty('--ratio', (max ? (100 * se) / max : 0) + '%')
  }
  update(table.rows[1], q.heston, q.se, seriesA)
  update(table.rows[2], q.conditional, q.conditionalSE, seriesB)
}
function hCallDraw(c, w, h, p, d) {
  const k = $('pick').value
  const tracks =
    flight?.rows || ((timer || pausedSweep) && spec[k] ? { [k]: { lo: spec[k][1], hi: spec[k][2] } } : {})
  const automatic = hCallRanges(tracks)
  const [k0, k1] = plotBounds('strike', ...automatic.strike)
  // Limit the drawing grid for large samples, never the number of paths.
  // Insert the exact strike into the grid so both whiskers sit on the curves.
  const steps = Math.max(64, Math.min(196, Math.ceil(w / 5), Math.floor(320000 / p.N)))
  const strikes = Array.from({ length: steps + 1 }, (_, i) => k0 + ((k1 - k0) * i) / steps)
  strikes.push(v.hStrike)
  const { sigma, rows } = HestonCalls.compare(p, d, strikes, hState.callManual ? v.hSigma : null)
  const current = rows.pop(),
    inside = current.k >= k0 && current.k <= k1
  if (inside) rows.splice(Math.ceil(((current.k - k0) * steps) / (k1 - k0)), 0, current)
  put(
    $('hCallVol'),
    'Annual volatility σ = ' + pct(sigma) + (hState.callManual ? '' : ' from expected integrated variance')
  )
  hCallStats(current)
  put(
    $('sample'),
    current.hits.toLocaleString('en-US') +
      (current.hits === 1 ? ' positive terminal payoff' : ' positive terminal payoffs') +
      ' out of ' +
      p.N.toLocaleString('en-US')
  )
  const info =
    p.N < 2
      ? 'Use at least two paths to estimate sampling error.'
      : !current.hits
        ? 'No positive terminal payoffs at this strike. Increase N to check the tail.'
        : current.hits < 25
          ? 'Few positive terminal payoffs. The terminal band may understate uncertainty.'
          : !inside
            ? 'Selected strike outside the plot range.'
            : !p.xi
              ? 'Variance is deterministic. The conditional price has no sampling noise.'
              : ''
  const hint = $('hLayerHint')
  put(hint, info)
  hint.hidden = !info
  const methods = [
    { ink: seriesA, option: 'callBand', price: 'heston', gap: 'gap', se: 'se' },
    {
      ink: seriesB,
      option: 'callConditionalBand',
      price: 'conditional',
      gap: 'conditionalGap',
      se: 'conditionalSE'
    }
  ]
  for (const m of methods) {
    const control = $('hLayer-' + m.option)
    control.disabled = p.N < 2
    control.checked = m.band = p.N > 1 && hState[m.option]
  }
  legend([seriesA, 'Terminal MC'], [seriesB, 'Conditional MC'], [accent, 'GBM at ' + pct(sigma)])
  if (w < 112 || h < 115) return
  const peak = Math.max(0.001, ...rows.map(r => Math.max(r.gbm, r.heston, r.conditional)))
  // Toggling one band must not rescale the other.
  const gap = Math.max(
    0.001,
    ...rows.map(r =>
      Math.max(
        Math.abs(r.gap) + 1.96 * (r.se ?? 0),
        Math.abs(r.conditionalGap) + 1.96 * (r.conditionalSE ?? 0)
      )
    )
  )
  // Explicit axis limits use the same reference as the range editor. Keep the
  // automatic scale steady over the loop unless a realized tail needs more room.
  const fit = timer || flight || pausedSweep
  const [y0, y1] = plotCustom('call')
    ? plotBounds('call', ...automatic.call)
    : [0, fit ? Math.max(automatic.call[1], 1.06 * peak) : 1.08 * peak]
  const span = fit ? Math.max(automatic.gap[1], 1.12 * gap) : 1.12 * gap
  const [g0, g1] = plotCustom('gap') ? plotBounds('gap', ...automatic.gap) : [-span, span]
  const compact = w < 470,
    short = h < 250
  const l = compact ? 46 : 62,
    r = w - (compact ? 18 : 29),
    a = short ? 21 : 32,
    b = h * 0.46,
    e = b + (short ? 22 : 37),
    f = h - (short ? 23 : 32)
  const X = x => l + ((r - l) * (x - k0)) / (k1 - k0),
    Y = y => b - ((b - a) * (y - y0)) / (y1 - y0),
    G = y => f - ((f - e) * (y - g0)) / (g1 - g0)
  const x = X(current.k)
  c.save()
  c.lineJoin = c.lineCap = 'round'
  const text = (s, x, y, ink = '#a9bfd7', pos = 'left') => {
    c.textAlign = pos
    label(c, x, y, s, ink)
  }
  const clip = (top, bottom) => {
    c.save()
    c.beginPath()
    c.rect(l, top, r - l, bottom - top)
    c.clip()
  }
  const axes = (top, bottom, lo, hi, count, name) => {
    c.font = '500 ' + (compact ? '11' : '13') + 'px system-ui'
    text(name, l, top - 10, '#dce9ff')
    c.font = (compact ? '10' : '12') + 'px monospace'
    for (let i = 0; i <= count; i++) {
      const z = lo + (i / count) * (hi - lo),
        y = bottom - ((bottom - top) * i) / count
      line(
        c,
        [
          [l, y],
          [r, y]
        ],
        Math.abs(z) < 1e-10 ? '#70809c' : '#28334c'
      )
      text(tickNumber(z), l - 8, y + 4, '#b3bdd6', 'right')
    }
    if (top === e && lo < 0 && hi > 0 && Math.abs(lo + hi) > 1e-9)
      line(
        c,
        [
          [l, G(0)],
          [r, G(0)]
        ],
        '#677593'
      )
    const n = compact ? 4 : 8
    for (let i = 0; i <= n; i++) {
      const strike = k0 + ((k1 - k0) * i) / n,
        x = X(strike)
      line(
        c,
        [
          [x, top],
          [x, bottom]
        ],
        '#29385090'
      )
      if (top === e)
        text(compact ? tickNumber(strike) : axisNumber(strike), x, bottom + 15, '#d7d1ee', 'center')
    }
    if (inside) {
      c.setLineDash([3, 4])
      line(
        c,
        [
          [x, top],
          [x, bottom]
        ],
        '#ffdb9ce6',
        1.1
      )
      c.setLineDash([])
    }
  }
  axes(a, b, y0, y1, short ? 2 : 4, 'Call price')
  axes(e, f, g0, g1, 2, 'Heston − GBM')
  c.font = (compact ? '11' : '13') + 'px monospace'
  text('K = ' + axisNumber(current.k) + '   GBM ' + fmt(current.gbm), r, a - 10, accent, 'right')
  const { se, conditionalSE } = current
  if (se != null && conditionalSE != null) {
    const reduction = se > 0 ? 100 * (1 - conditionalSE / se) : 0
    const note =
      se === conditionalSE
        ? 'Equal widths'
        : se === 0
          ? 'Terminal width is zero'
          : conditionalSE === 0
            ? 'Conditional width is zero'
            : Math.abs(reduction) < 0.5
              ? 'Similar widths'
              : reduction > 99.5
                ? 'Conditional >99% narrower'
                : 'Conditional ' +
                  Math.round(Math.abs(reduction)) +
                  '% ' +
                  (reduction > 0 ? 'narrower' : 'wider')
    const caption = compact ? note : note.replace('Conditional ', 'Conditional band ')
    if (c.measureText(caption).width < r - l - 93) text(caption, r, e - 10, seriesB, 'right')
  }
  if (!short) text('Strike K', (l + r) / 2, h - 1, '#d7d1ee', 'center')
  const marker = (x, y, ink) => {
    if (!inside) return
    dot(c, [x, y], '#0c1020', 4.7)
    dot(c, [x, y], ink, 3.4)
    dot(c, [x, y], 'white', 1.25)
  }
  clip(a, b)
  c.shadowBlur = 6
  for (const m of methods) {
    c.shadowColor = m.ink
    line(
      c,
      rows.map(q => [X(q.k), Y(q[m.price])]),
      m.ink,
      m === methods[0] ? 3.4 : 1.8
    )
  }
  c.shadowColor = accent
  c.setLineDash([7, 5])
  line(
    c,
    rows.map(q => [X(q.k), Y(q.gbm)]),
    accent,
    1.9
  )
  c.setLineDash([])
  c.shadowBlur = 0
  marker(x, Y(current.gbm), accent)
  for (const m of methods) marker(x, Y(current[m.price]), m.ink)
  c.restore()
  clip(e, f)
  for (const m of methods) {
    if (!m.band) continue
    // The positive-payoff samples form a prefix of the ordered strikes.
    const active = rows.filter(q => q[m.se] != null)
    if (active.length < 2) continue
    const edge = sign => active.map(q => [X(q.k), G(q[m.gap] + sign * 1.96 * q[m.se])])
    const hi = edge(1),
      lo = edge(-1)
    line(c, [...hi, ...lo.slice().reverse()], 'transparent', 1, m.ink + (m === methods[0] ? '28' : '39'))
    if (m === methods[1]) c.setLineDash([4, 3])
    line(c, hi, m.ink + 'a8')
    line(c, lo, m.ink + 'a8')
    c.setLineDash([])
  }
  for (const m of methods) {
    c.shadowBlur = 6
    c.shadowColor = m.ink
    line(
      c,
      rows.map(q => [X(q.k), G(q[m.gap])]),
      m.ink,
      m === methods[0] ? 2.8 : 1.85
    )
    c.shadowBlur = 0
  }
  if (inside)
    for (const m of methods) {
      const mid = current[m.gap],
        half = 1.96 * current[m.se]
      // Offset the two interval markers slightly for coincident estimates.
      const xw = x + (m === methods[0] ? -5 : 5)
      if (m.band && current[m.se] != null) {
        const hi = G(mid + half),
          lo = G(mid - half)
        line(
          c,
          [
            [xw, hi],
            [xw, lo]
          ],
          m.ink,
          2
        )
        for (const y of [hi, lo])
          line(
            c,
            [
              [xw - 3, y],
              [xw + 3, y]
            ],
            m.ink,
            2
          )
      }
      marker(xw, G(mid), m.ink)
    }
  c.restore()
  c.restore()
}
