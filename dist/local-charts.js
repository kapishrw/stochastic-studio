// Shared evaluation for the two one-dimensional comparisons. Kernel smoothing
// is only for drawing densities. MC probabilities and prices use raw endpoints.
function lvSmoothed(sample, xs, bw) {
  const logged = Float64Array.from(sample, Math.log).sort()
  const norm = 1 / (logged.length * bw * Math.sqrt(2 * Math.PI))
  let left = 0
  return xs.map(s => {
    if (s <= 0) return 0
    const x = Math.log(s)
    while (left < logged.length && logged[left] < x - 6 * bw) left++
    let total = 0
    for (let i = left; i < logged.length && logged[i] <= x + 6 * bw; i++) {
      const z = (logged[i] - x) / bw
      total += Math.exp(-0.5 * z * z)
    }
    return (total * norm) / s
  })
}
function lvCurves(p, d, [low, high], count, calls, options = {}) {
  const xs = Array.from({ length: count + 1 }, (_, i) => low + ((high - low) * i) / count)
  const vsH = calls && !!options.vsH
  const reference = calls && options.fourier ? LocalBenchmark.curve(p, xs) : null
  let H, L, G, seH, seL
  if (calls) {
    const local = HestonCalls.curve(p, d.endL, xs, d.sigma).rows
    L = local.map(r => r.heston)
    G = local.map(r => r.gbm)
    seL = local.map(r => r.se)
    if (reference) {
      H = reference
      seH = xs.map(() => null)
    } else {
      const heston = HestonCalls.curve(p, d.endH, xs, d.sigma).rows
      H = heston.map(r => r.heston)
      seH = heston.map(r => r.se)
    }
  } else {
    const bw = Math.sqrt(d.area) * 1.06 * p.N ** -0.2
    const m = Math.log(HestonModel.meanS(p)) - 0.5 * d.area,
      sd = Math.sqrt(d.area + bw * bw)
    H = lvSmoothed(d.endH, xs, bw)
    L = lvSmoothed(d.endL, xs, bw)
    G = xs.map(s => (s > 0 ? pdf((Math.log(s) - m) / sd) / (s * sd) : 0))
  }
  const base = vsH ? H : G
  const dh = H.map((a, i) => a - G[i]),
    dg = dh.map(x => -x),
    dl = L.map((a, i) => a - base[i])
  const delta = Math.max(calls ? 0.005 : 1e-8, ...dh.map(Math.abs), ...dl.map(Math.abs))
  // A fitted local surface and a simulated Heston reference share data.
  // Only translate an MC interval when the subtracted reference is deterministic.
  const uncertainty = !calls
    ? 0
    : !vsH || reference
      ? Math.max(
          ...dh.map((y, i) => Math.abs(y) + 1.96 * seH[i]),
          ...dl.map((y, i) => Math.abs(y) + 1.96 * seL[i])
        )
      : delta
  return {
    xs,
    H,
    L,
    G,
    dh,
    dg,
    dl,
    seH,
    seL,
    uncertainty,
    peak: Math.max(1e-8, ...H, ...L, ...G),
    delta,
    fourier: !!reference
  }
}
function lvReadout(p, d, probe, calls, benchmark = null) {
  if (calls) {
    const local = HestonCalls.curve(p, d.endL, [probe], d.sigma).rows[0]
    const price = benchmark ?? HestonCalls.curve(p, d.endH, [probe], d.sigma).rows[0].heston
    return [price, local.heston, local.gbm]
  }
  const prob = sample => sample.reduce((n, s) => n + (s > probe), 0) / sample.length
  const z = (Math.log(HestonModel.meanS(p) / probe) - 0.5 * d.area) / Math.sqrt(d.area)
  return [prob(d.endH), prob(d.endL), normalCDF(z)]
}
const lvTick = x =>
  Math.abs(x) < 1e-12
    ? '0'
    : Math.abs(x) >= 1000 || Math.abs(x) < 0.0001
      ? x.toExponential(1)
      : String(+x.toPrecision(3))
let lvRendered, lvCanvasRange
function lvChart(c, w, h, p, d, fit, probe, calls) {
  const state = lvState
  const vsH = calls && state.vsH,
    requested = calls && state.fourier
  const showGap = state.gap && (state.showL || (vsH ? state.showG : state.showH))
  const price = calls ? 'strike' : 'stock',
    ordinate = calls ? 'call' : 'density'
  const xr = plotBounds(price, ...fit[price]),
    [lo, hi] = xr
  if (
    lvRendered?.source !== d ||
    lvRendered.calls !== calls ||
    lvRendered.low !== lo ||
    lvRendered.high !== hi ||
    lvRendered.requested !== requested ||
    lvRendered.vsH !== vsH
  ) {
    lvRendered = {
      source: d,
      calls,
      low: lo,
      high: hi,
      requested,
      vsH,
      data: lvCurves(p, d, xr, 384, calls, state)
    }
  }
  // A value at a moving strike is priced directly, never rounded to a grid point.
  const exact = lvRendered.data.fourier ? LocalBenchmark.curve(p, [probe])?.[0] : null
  const values =
    lvRendered.data.fourier && exact == null ? lvCurves(p, d, xr, 384, calls, { vsH }) : lvRendered.data
  const { xs, H, L, G, dh, dg, dl, seH, seL, fourier } = values
  const [y0, y1] = plotBounds(ordinate, ...fit[ordinate])
  const [g0, g1] = plotBounds('gap', ...(calls && state.bands ? fit.bandRange : fit.gap))
  const [a, b, g] = lvReadout(p, d, probe, calls, exact)
  const signed = (x, n) =>
    (x >= 0.5 * 10 ** -n ? '+' : '') + (Math.abs(x) < 0.5 * 10 ** -n ? 0 : x).toFixed(n)
  const premium = 'GBM ' + signed(g - a, 3) + (a >= 0.001 ? ' (' + signed((100 * (g - a)) / a, 1) + '%)' : '')
  const format = calls ? x => x.toFixed(3) : pct,
    spread = (b - a) * (calls ? 1 : 100)
  const epsilon = calls ? 0.0005 : 0.005
  const diff =
    (spread >= epsilon ? '+' : '') +
    (Math.abs(spread) < epsilon ? 0 : spread).toFixed(calls ? 3 : 2) +
    (calls ? '' : ' pp')
  const quantity = calls ? 'call' : 'P(S<sub>T</sub> &gt; s)'
  stats(
    ['Heston ' + quantity, format(a), seriesA],
    ['Local vol ' + quantity, format(b), seriesB],
    ['GBM ' + quantity, format(g), accent],
    ['Local vol − Heston', diff]
  )
  const items = []
  const hName = !calls
    ? 'Heston'
    : fourier
      ? p.xi === 0
        ? 'Heston (deterministic variance)'
        : 'Heston (Fourier)'
      : requested
        ? 'Heston (MC fallback)'
        : 'Heston (MC)'
  if (state.showH || (vsH && showGap) || (requested && !fourier)) items.push([seriesA, hName])
  if (state.showL) items.push([seriesB, calls ? 'Local volatility (MC)' : 'Local volatility'])
  if (state.showG) items.push([accent, 'Matched GBM (' + pct(d.sigma) + ')'])
  legend(...items)
  canvas.setAttribute(
    'aria-label',
    lvTitle() +
      '. ' +
      (calls ? 'Strike ' : 'Threshold ') +
      fmt(probe) +
      '. ' +
      hName +
      ' ' +
      format(a) +
      ', local volatility ' +
      format(b) +
      ', GBM ' +
      format(g) +
      '.' +
      (vsH && showGap && state.showG ? ' Relative to Heston, ' + premium + '.' : '')
  )
  if (w < 125 || h < 130) return
  const small = w < 550,
    short = h < 295,
    left = small ? 52 : 70,
    right = w - (small ? 19 : 30),
    top = short ? 25 : 35,
    bottom = h - (short ? 31 : 46)
  const upper = showGap ? top + (bottom - top) * (short ? 0.51 : 0.56) : bottom
  const lower = upper + (short ? 28 : 44)
  const X = x => left + ((right - left) * (x - lo)) / (hi - lo)
  const Y = y => upper - ((upper - top) * (y - y0)) / (y1 - y0)
  const Z = y => bottom - ((bottom - lower) * (y - g0)) / (g1 - g0)
  lvCanvasRange = { left, right, top, bottom, lo, hi }
  const clip = (t, b) => {
    c.save()
    c.beginPath()
    c.rect(left, t, right - left, b - t)
    c.clip()
  }
  const text = (x, y, s, color, align = 'left', max = w) => {
    c.fillStyle = color
    c.textAlign = align
    c.fillText(s, x, y, max)
  }
  const grid = '#566d9d47',
    tick = '#aebfdb',
    hint = '#e8ecff'
  c.save()
  c.lineJoin = c.lineCap = 'round'
  c.font = (small ? '10' : '11') + 'px ui-monospace, monospace'
  const nt = calls && lo === 95 && hi === 145 ? (small ? 5 : 10) : small ? 4 : 8
  for (let j = 0; j <= nt; j++) {
    const x = lo + ((hi - lo) * j) / nt
    line(
      c,
      [
        [X(x), top],
        [X(x), upper]
      ],
      grid,
      0.9
    )
    if (showGap)
      line(
        c,
        [
          [X(x), lower],
          [X(x), bottom]
        ],
        grid,
        0.9
      )
    text(X(x), bottom + 15, lvTick(x), tick, 'center', Math.min(56, (right - left) / nt - 2))
  }
  function scale(a, b, n, Y) {
    for (let j = 0; j <= n; j++) {
      const y = a + ((b - a) * j) / n
      line(
        c,
        [
          [left, Y(y)],
          [right, Y(y)]
        ],
        Math.abs(y) < 1e-12 ? '#92a9c9ad' : grid,
        1
      )
      text(left - 8, Y(y) + 3.5, lvTick(y), tick, 'right', left - 11)
    }
  }
  scale(y0, y1, short ? 2 : 4, Y)
  if (showGap) {
    if (vsH && g0 < 0 && g1 > 0 && Math.abs(g0 + g1) > 1e-9) {
      for (const y of [g0, 0, g1 / 2, g1]) {
        if (y === g1 / 2 && Z(0) - Z(y) < 15) continue
        if (y === g0 && Z(y) - Z(0) < 15) continue
        line(
          c,
          [
            [left, Z(y)],
            [right, Z(y)]
          ],
          grid,
          1
        )
        text(left - 8, Z(y) + 3.5, lvTick(y), tick, 'right', left - 11)
      }
    } else scale(g0, g1, 2, Z)
  }
  c.font = '500 ' + (small ? '11' : '13') + 'px system-ui'
  text(left, top - 12, calls ? 'Call price today' : 'Probability density', hint)
  const badge = (calls ? 'K = ' : 's = ') + fmt(probe) + (probe < lo || probe > hi ? ' (off plot)' : '')
  text(right, top - 12, badge, '#ffffff', 'right', Math.max(75, (right - left) * 0.5))
  if (showGap) {
    const name = vsH
      ? small
        ? 'Gap to Heston'
        : 'Call price minus Heston'
      : calls
        ? 'Call price minus GBM'
        : 'Density minus GBM'
    text(left, lower - 11, name, hint, 'left', vsH && state.showG ? (right - left) * 0.46 : right - left)
    if (vsH && state.showG) {
      c.font = '600 ' + (small ? '11' : '14') + 'px system-ui'
      text(right, lower - 11, premium, accent, 'right', (right - left) * 0.52)
      c.font = '500 ' + (small ? '11' : '13') + 'px system-ui'
    }
  }
  if (!short) text((left + right) / 2, h - 7, calls ? 'Strike K' : 'Stock price at T', '#c9d5ed', 'center')
  const at = X(probe),
    on = probe >= lo && probe <= hi
  function trace(values, Y, col, width, dash = [], fill = false) {
    const pts = xs.map((x, i) => [X(x), Y(values[i])])
    if (fill) {
      const tint = c.createLinearGradient(0, top, 0, upper)
      tint.addColorStop(0, col + '35')
      tint.addColorStop(1, col + '06')
      line(c, [[left, upper], ...pts, [right, upper]], 'transparent', 1, tint)
    }
    c.setLineDash(dash)
    c.shadowColor = col + '84'
    c.shadowBlur = 4
    line(c, pts, col, width)
    c.shadowBlur = 0
    c.setLineDash([])
  }
  // Draw each pointwise interval around its own estimate. GBM is exact,
  // so subtracting it translates each interval without changing its width.
  function interval(values, se, Y, ink) {
    let high = [],
      low = []
    function flush() {
      if (high.length > 1) line(c, high.concat(low.reverse()), 'transparent', 1, ink + '31')
      high = []
      low = []
    }
    for (let i = 0; i < xs.length; i++) {
      if (se[i] == null) {
        flush()
        continue
      }
      const width = 1.96 * se[i]
      high.push([X(xs[i]), Y(values[i] + width)])
      low.push([X(xs[i]), Y(values[i] - width)])
    }
    flush()
  }
  function bands(Y, h, l) {
    if (!calls || !state.bands) return
    if (state.showH && !fourier) interval(h, seH, Y, seriesA)
    if (state.showL) interval(l, seL, Y, seriesB)
  }
  function cursor(t, b) {
    if (!on) return
    c.setLineDash([3, 4])
    line(
      c,
      [
        [at, t],
        [at, b]
      ],
      '#f4f5ffcc',
      1.3
    )
    c.setLineDash([])
  }
  function marker(y, col, r) {
    if (on) {
      dot(c, [at, y], '#080e1e', r + 1.25)
      dot(c, [at, y], col, r)
    }
  }
  const index = Math.max(0, Math.min(xs.length - 1, ((probe - lo) / (hi - lo)) * (xs.length - 1)))
  const i = Math.min(xs.length - 2, Math.floor(index))
  const sample = arr => arr[i] + (arr[i + 1] - arr[i]) * (index - i)
  clip(top, upper)
  bands(Y, H, L)
  if (vsH && state.showG && state.showH && on) {
    // Reveal the premium up to the moving strike, on the same scale as the calls.
    clip(top, upper)
    c.beginPath()
    c.rect(left, top, at - left, upper - top)
    c.clip()
    line(
      c,
      xs.map((x, j) => [X(x), Y(G[j])]).concat(xs.map((x, j) => [X(x), Y(H[j])]).reverse()),
      'transparent',
      1,
      accent + '3d'
    )
    c.restore()
    line(
      c,
      [
        [at, Y(a)],
        [at, Y(g)]
      ],
      accent,
      2.4
    )
  }
  if (state.showG) trace(G, Y, accent, 1.9, [6, 5])
  if (state.showH) trace(H, Y, seriesA, 2.65, [], true)
  if (state.showL) trace(L, Y, seriesB, 2.1, [8, 4], !state.showH)
  if (!calls && on) {
    c.save()
    c.beginPath()
    c.rect(at, top, right - at, upper - top)
    c.clip()
    for (const [visible, arr, color] of [
      [state.showG, G, accent],
      [state.showH, H, seriesA],
      [state.showL, L, seriesB]
    ]) {
      if (visible)
        line(
          c,
          [[left, upper], ...xs.map((s, j) => [X(s), Y(arr[j])]), [right, upper]],
          'transparent',
          1,
          color + '16'
        )
    }
    c.restore()
  }
  cursor(top, upper)
  if (state.showG) marker(Y(calls ? g : sample(G)), accent, 4)
  if (state.showH) marker(Y(calls ? a : sample(H)), seriesA, 4)
  if (state.showL) marker(Y(calls ? b : sample(L)), seriesB, 2.8)
  c.restore()
  if (showGap) {
    clip(lower, bottom)
    if (!vsH || fourier) bands(Z, dh, dl)
    if (g0 <= 0 && g1 >= 0)
      line(
        c,
        [
          [left, Z(0)],
          [right, Z(0)]
        ],
        (vsH ? seriesA : accent) + 'c0',
        1.3
      )
    const visible = vsH ? state.showG : state.showH,
      other = vsH ? dg : dh,
      color = vsH ? accent : seriesA
    if (vsH && visible && on) {
      const tint = c.createLinearGradient(0, lower, 0, Z(0))
      tint.addColorStop(0, accent + '69')
      tint.addColorStop(1, accent + '0a')
      c.save()
      c.beginPath()
      c.rect(left, lower, at - left, bottom - lower)
      c.clip()
      line(c, [[left, Z(0)], ...xs.map((x, j) => [X(x), Z(dg[j])]), [right, Z(0)]], 'transparent', 1, tint)
      c.restore()
      line(
        c,
        [
          [at, Z(0)],
          [at, Z(g - a)]
        ],
        accent + 'b5',
        2.5
      )
    }
    if (visible) trace(other, Z, color, 2.2)
    if (state.showL) trace(dl, Z, seriesB, 2, [8, 4])
    cursor(lower, bottom)
    if (visible) marker(Z(vsH ? g - a : calls ? a - g : sample(dh)), color, vsH ? 4.4 : 3.6)
    if (state.showL) marker(Z(calls ? b - (vsH ? a : g) : sample(dl)), seriesB, vsH ? 3.5 : 2.8)
    c.restore()
  }
  c.restore()
}
function lvSelectPrice(e) {
  if (!globalThis.localVol || !mode || !lvCanvasRange) return
  const { left, right, top, bottom, lo, hi } = lvCanvasRange
  if (e.offsetX < left || e.offsetX > right || e.offsetY < top || e.offsetY > bottom) return
  const level = lo + ((hi - lo) * (e.offsetX - left)) / (right - left)
  if (level < lvSpec.lProbe[1] || level > lvSpec.lProbe[2]) return
  const input = $('lProbe')
  input.value = level
  input.oninput()
}
