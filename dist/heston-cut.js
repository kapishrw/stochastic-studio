// The conditional surface compresses height. These cuts instead share a
// linear PDF scale in the units of the outcome, including when cropped.
function hDrawCuts(c, w, h, { m, curves, lo, hi, reverse, showMarginal, showMean, showBand, range }) {
  if (w < 145 || h < 98 || !(lo < hi)) return
  const xs = m.x,
    n = xs.length
  const ink = reverse ? '#d5bdff' : '#9fe5ff',
    mint = '#8ef0c7'
  const compact = w < 430 || h < 210,
    mini = w < 310 || h < 165
  const selected = curves.filter(e => e.row?.pdf)
  const marginal = showMarginal && m.unconditional?.pdf
  const peak = Math.max(0, ...selected.map(e => Math.max(...e.row.pdf)), marginal ? Math.max(...marginal) : 0)
  if (!(peak > 0) || n < 2) return
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.textBaseline = 'middle'
  c.font = (compact ? 11 : 12) + 'px monospace'
  const width = t => c.measureText(t).width
  function text(x, y, t, color, align = 'center') {
    c.fillStyle = color
    c.textAlign = align
    c.fillText(t, x, y)
  }
  function stroke(points, color, thickness = 1) {
    if (points.length < 2) return
    c.beginPath()
    c.moveTo(...points[0])
    for (let j = 1; j < points.length; j++) c.lineTo(...points[j])
    c.strokeStyle = color
    c.lineWidth = thickness
    c.stroke()
  }
  const pretty = (x, digits = 3) => String(+x.toPrecision(digits))
  const ceiling = peak * 1.06
  const ny = mini ? 2 : h < 285 ? 3 : 5
  const levels = Array.from({ length: ny + 1 }, (_, i) => pretty((ceiling * i) / ny))
  const left = Math.max(compact ? 43 : 61, Math.ceil(Math.max(...levels.map(width))) + 10)
  const right = w - (compact ? 10 : 22),
    top = mini ? 23 : compact ? 29 : 38,
    bottom = h - (mini ? 36 : compact ? 38 : 48)
  const span = right - left,
    depth = bottom - top
  if (span < 58 || depth < 32) {
    c.restore()
    return
  }
  const X = x => left + span * ((x - lo) / (hi - lo)),
    Y = d => bottom - depth * (d / ceiling)
  // Interpolate both ends of a cut in data coordinates. Even windows
  // narrower than a single grid interval show the correct sloping segment.
  function value(pdf, x) {
    if (x < xs[0] || x > xs[n - 1]) return 0
    let i = 1
    while (i < n - 1 && xs[i] < x) i++
    const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1])
    return pdf[i - 1] * (1 - t) + pdf[i] * t
  }
  function trace(pdf, a = lo, b = hi) {
    a = Math.max(xs[0], lo, a)
    b = Math.min(xs[n - 1], hi, b)
    if (!(a < b)) return []
    const line = [[X(a), Y(value(pdf, a))]]
    for (let i = 0; i < n; i++) if (xs[i] > a && xs[i] < b) line.push([X(xs[i]), Y(pdf[i])])
    line.push([X(b), Y(value(pdf, b))])
    return line
  }
  for (let j = 0; j <= ny; j++) {
    const y = bottom - (depth * j) / ny
    stroke(
      [
        [left, y],
        [right, y]
      ],
      '#819eda28'
    )
    text(left - 7, y, levels[j], mint, 'right')
  }
  // Preserve the actual two plot limits. Reduce interior ticks first in
  // tight crops where adjacent values need additional significant digits.
  let nx = Math.max(1, Math.min(8, Math.floor(span / (compact ? 71 : 92))))
  let ticks
  do {
    const delta = (hi - lo) / nx
    const decimals = Math.min(14, Math.max(reverse ? 4 : 2, 1 - Math.floor(Math.log10(delta))))
    const fmt = x => String(+x.toFixed(decimals))
    ticks = Array.from({ length: nx + 1 }, (_, i) => {
      const t = fmt(i === nx ? hi : lo + delta * i),
        x = left + (span * i) / nx,
        r = width(t) / 2
      return { t, x, r, u: Math.max(r + 1, Math.min(w - r - 1, x)) }
    })
    if (ticks.every((p, i) => !i || p.u - ticks[i - 1].u > p.r + ticks[i - 1].r + 8)) break
  } while (--nx)
  for (const { x, t, u } of ticks) {
    stroke(
      [
        [x, top],
        [x, bottom]
      ],
      '#819eda20'
    )
    text(u, bottom + (mini ? 12 : 14), t, ink)
  }
  stroke(
    [
      [left, top],
      [left, bottom]
    ],
    mint + '8a',
    1.2
  )
  stroke(
    [
      [left, bottom],
      [right, bottom]
    ],
    ink + '8a',
    1.2
  )
  c.save()
  c.font = '500 ' + (mini ? 11 : compact ? 12 : 14) + 'px system-ui'
  const header = mini ? 9 : compact ? 12 : 16
  text(4, header, 'Density', mint, 'left')
  const start = Math.max(left - 12, width('Density') + 15)
  text(
    (left + right) / 2,
    h - (mini ? 7 : compact ? 8 : 11),
    reverse ? 'Terminal variance' : 'Terminal price',
    ink
  )
  c.restore()
  const cuts = selected.map(curve => ({ ...curve, points: trace(curve.row.pdf) }))
  if (!cuts.some(item => item.points.length)) {
    text(
      (left + right) / 2,
      (top + bottom) / 2,
      w < 240 ? 'Outside grid' : 'Outside the estimated grid',
      '#becbe2'
    )
    c.restore()
    return
  }
  function shade(points, color, band = false) {
    if (!points.length) return
    const wash = c.createLinearGradient(0, top, 0, bottom)
    wash.addColorStop(0, color + (band ? '67' : cuts.length > 1 ? '46' : '39'))
    wash.addColorStop(0.6, color + (band ? '37' : '1b'))
    wash.addColorStop(1, color + (band ? '22' : '06'))
    c.beginPath()
    c.moveTo(points[0][0], bottom)
    for (const pt of points) c.lineTo(...pt)
    c.lineTo(points.at(-1)[0], bottom)
    c.closePath()
    c.fillStyle = wash
    c.fill()
  }
  c.save()
  c.beginPath()
  c.rect(left - 1, top - 1, span + 2, depth + 2)
  c.clip()
  for (const { points, color } of cuts) shade(points, color)
  if (range) {
    for (const { row, color } of cuts) shade(trace(row.pdf, ...range), color, true)
    for (const x of range)
      if (x >= lo && x <= hi) {
        stroke(
          [
            [X(x), bottom],
            [X(x), top]
          ],
          '#d3f2ff9b',
          1.3
        )
        stroke(
          [
            [X(x) - 2, bottom],
            [X(x) + 2, bottom]
          ],
          '#eefaff',
          2
        )
      }
  } else if (showBand && cuts.length === 1) {
    const { row, color } = cuts[0]
    shade(trace(row.pdf, row.q10, row.q90), color, true)
    for (const x of [row.q10, row.q90])
      if (x >= lo && x <= hi) {
        stroke(
          [
            [X(x), bottom],
            [X(x), Y(value(row.pdf, x))]
          ],
          color + '90'
        )
        stroke(
          [
            [X(x) - 2, bottom],
            [X(x) + 2, bottom]
          ],
          color,
          2
        )
      }
  }
  if (marginal) {
    c.setLineDash([5, 5])
    stroke(trace(marginal), '#e9efffbd', mini ? 1.3 : 1.65)
    c.setLineDash([])
  }
  for (const { points, color } of cuts) {
    c.shadowColor = color
    c.shadowBlur = compact ? 6 : 10
    stroke(points, color, mini ? 1.8 : compact ? 2.1 : 2.4)
    c.shadowBlur = 0
  }
  c.restore()
  if (showMean) {
    // Keep the guides at the true means. Only the labels fan apart when
    // several conditional means coincide as the shock correlation crosses 0.
    const marks = cuts
      .filter(({ row }) => row.mean >= lo && row.mean <= hi)
      .map(({ row, color }) => ({ x: X(row.mean), y: Y(value(row.pdf, row.mean)), mean: row.mean, color }))
      .sort((a, b) => a.x - b.x)
    const space = w - start - 5
    for (let style = 0; style < 3; style++) {
      for (const p of marks) {
        const v = reverse ? pretty(p.mean, 4) : Math.abs(p.mean) < 1e5 ? p.mean.toFixed(2) : pretty(p.mean, 4)
        p.label = style === 0 ? 'Mean ' + v : style === 1 ? v : pretty(p.mean)
        p.r = width(p.label) / 2 + 4
      }
      if (marks.reduce((s, p) => s + 2 * p.r, 0) <= space) break
      if (style === 2) for (const p of marks) p.label = ''
    }
    let min = start
    for (const p of marks) {
      p.u = Math.max(p.x, min + p.r)
      min = p.u + p.r
    }
    let max = w - 5
    for (let i = marks.length - 1; i >= 0; i--) {
      const p = marks[i]
      p.u = Math.min(p.u, max - p.r)
      max = p.u - p.r
    }
    for (const { x, y, u, label, color } of marks) {
      if (label) {
        text(u, header, label, color)
        stroke(
          [
            [u, header + 8],
            [x, top + 1]
          ],
          color + '99'
        )
      }
      c.setLineDash([3, 4])
      stroke(
        [
          [x, top + 1],
          [x, bottom]
        ],
        color + 'a6'
      )
      c.setLineDash([])
      c.beginPath()
      c.arc(x, y, mini ? 2.8 : 3.8, 0, 2 * Math.PI)
      c.fillStyle = color
      c.fill()
      c.strokeStyle = '#070d20'
      c.lineWidth = 1.4
      c.stroke()
    }
  }
  c.restore()
}
