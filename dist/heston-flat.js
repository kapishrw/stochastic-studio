// Linked slices of the Heston state. Both panels share the time coordinates
// and path indices, including the fractional step at the live horizon.
function hFlat(c, w, h, p, d, f, opts) {
  const { single, vol, focus, mean, level, ink } = opts
  const small = w < 480,
    short = h < 255
  const terminal = p.T >= f.tMin && p.T <= f.tMax
  const showBins = single && opts.bins && terminal
  const showBand = single && !vol && opts.band1
  const left = small ? 47 : 64,
    right = w - (showBins ? Math.max(72, w * 0.235) : small ? 12 : 24)
  const top = short ? 22 : 31,
    bottom = h - (short ? 22 : 29),
    gap = short ? 25 : 37
  const height = single ? bottom - top : (bottom - top - gap) / 2
  if (height < 10 || right - left < 15) return () => -1
  const { steps, dt, price, variance } = d,
    stride = steps + 1,
    draw = Math.min(p.N, p.draw)
  const selected = focus >= 0 && focus < draw
  const timeAt = u => f.tMin + u * (f.tMax - f.tMin)
  const timeX = t => left + ((right - left) * (t - f.tMin)) / (f.tMax - f.tMin),
    end = timeX(p.T)
  const xs = Float64Array.from({ length: stride }, (_, j) => (j === steps ? end : timeX(j * dt)))
  const transform = vol ? Math.sqrt : x => x
  const fromAxis = u => (vol ? u * u : u)
  const vLo = transform(f.vMin),
    vHi = transform(f.vMax)
  const varianceText = x => (vol ? +(100 * x).toFixed(2) + '%' : String(+x.toPrecision(3)))
  const colours = {
    axis: '#a0b0cd',
    grid: '#819eda2c',
    text: '#d5deef',
    white: '#f5fbff',
    mean: '#ffd37b',
    level: '#60e6c1',
    bar: '#80d9ff',
    curve: '#d9caff'
  }
  const panels = []
  const text = (x, y, s, colour = colours.axis, align = 'left') => {
    c.textAlign = align
    label(c, x, y, s, colour)
  }
  c.save()
  c.font = (small || short ? '10' : '12') + 'px monospace'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.lineCap = 'round'

  function distribution(Y, y0, y1) {
    // The bins always have equal widths in variance. In volatility coordinates
    // transform BOTH edges and retain bin probabilities rather than densities.
    const n = Math.min(96, Math.max(26, Math.floor(height / 4)))
    const sim = new Float64Array(n),
      exact = HestonDensity.cir(p, f.gridV, n)
    for (const value of d.endV)
      if (value >= 0 && value <= f.gridV) {
        sim[Math.min(n - 1, Math.floor((n * value) / f.gridV))] += 1 / p.N
      }
    const peak = Math.max(...sim, ...exact, 1e-15),
      x0 = right + (small ? 7 : 14)
    const width = w - x0 - (small ? 7 : 14),
      curve = []
    text(x0 + width / 2, y0 - (short ? 12 : 16), 'Bin mass', colours.text, 'center')
    const metallic = c.createLinearGradient(x0, 0, x0 + width, 0)
    metallic.addColorStop(0, '#255581')
    metallic.addColorStop(0.52, '#4b93c3')
    metallic.addColorStop(1, colours.bar)
    c.fillStyle = metallic
    c.save()
    c.beginPath()
    c.rect(x0 - 1, y0, width + 2, y1 - y0)
    c.clip()
    for (let i = 0; i < n; i++) {
      const lo = Y((f.gridV * i) / n),
        hi = Y((f.gridV * (i + 1)) / n),
        inset = Math.min(0.68, (lo - hi) * 0.12)
      c.fillRect(x0, hi + inset, (width * sim[i]) / peak, lo - hi - 2 * inset)
      curve.push([x0 + (width * exact[i]) / peak, (hi + lo) / 2])
    }
    line(c, curve, colours.curve, 1.45)
    c.restore()
    line(
      c,
      [
        [x0, y1],
        [x0 + width, y1]
      ],
      '#738fb578',
      0.85
    )
    text(x0, y1 + 14, '0')
    text(x0 + width, y1 + 14, +(100 * peak).toPrecision(3) + '%', colours.text, 'right')
  }

  // Evaluate the exact moments only on the visible part of the current path.
  // Quadratic spacing resolves the square-root opening of the band near zero.
  function varianceBand(Y, y0, y1) {
    const start = Math.max(0, f.tMin),
      stop = Math.min(p.T, f.tMax)
    if (stop <= start || !p.xi) return
    const n = Math.max(80, Math.min(480, Math.ceil((timeX(stop) - timeX(start)) * 0.5)))
    const upper = [],
      lower = [],
      center = []
    for (let i = 0; i <= n; i++) {
      const t = i === n ? stop : start + (stop - start) * (i / n) ** 2
      const x = timeX(t),
        m = HestonModel.meanV(p, t),
        s = Math.sqrt(HestonModel.varianceV(p, t))
      if (mean) center.push([x, Y(m)])
      upper.push([x, Y(m + s)])
      lower.push([x, Y(m - s)])
    }
    // Clip the actual bounds. Clamping the lower curve would draw a false edge at zero.
    c.save()
    c.beginPath()
    c.rect(left, y0, right - left, y1 - y0)
    c.clip()
    c.beginPath()
    for (const pt of upper) c.lineTo(...pt)
    for (let i = n; i >= 0; i--) c.lineTo(...lower[i])
    c.closePath()
    c.fillStyle = '#ffd37b29'
    c.fill()
    c.setLineDash([5, 4])
    for (const edge of [upper, lower]) {
      line(c, edge, '#090e1ecc', 3.2)
      line(c, edge, '#ffe0a1', 1.45)
    }
    c.restore()
    return center
  }

  function traces(isPrice, Y, y0, y1) {
    const data = isPrice ? price : variance
    const alpha = Math.min(0.88, 4.1 / Math.sqrt(draw)) * (selected ? 0.48 : 1)
    c.globalAlpha = alpha
    c.lineWidth = draw < 26 ? 1.4 : 1
    // In the lower panel the colour field is a single vertical gradient.
    // Price uses the corresponding variance along each individual path.
    if (!isPrice) {
      const gradient = c.createLinearGradient(0, y1, 0, y0)
      for (let j = 0; j <= 48; j++) {
        const u = j / 48
        gradient.addColorStop(u, ink(fromAxis(vLo + u * (vHi - vLo))))
      }
      c.strokeStyle = gradient
      for (let i = 0; i < draw; i++) {
        const start = i * stride
        c.beginPath()
        c.moveTo(xs[0], Y(data[start]))
        for (let j = 1; j <= steps; j++) c.lineTo(xs[j], Y(data[start + j]))
        c.stroke()
      }
    } else {
      // Group short segments by hue, keeping independent batches for opacity
      // accumulation. This avoids a separate canvas stroke at every time step.
      const grouped = new Map()
      for (let i = 0; i < draw; i++) {
        const start = i * stride
        let prior = null,
          y = Y(data[start])
        for (let j = 1; j <= steps; j++) {
          const k = start + j,
            col = ink((variance[k] + variance[k - 1]) * 0.5)
          let path = grouped.get(col)
          if (!path) {
            path = new Path2D()
            grouped.set(col, path)
          }
          if (path !== prior) path.moveTo(xs[j - 1], y)
          y = Y(data[k])
          path.lineTo(xs[j], y)
          prior = path
        }
        if ((i + 1) % 32 === 0 || i === draw - 1) {
          for (const [colour, path] of grouped) {
            c.strokeStyle = colour
            c.stroke(path)
          }
          grouped.clear()
        }
      }
    }
    c.globalAlpha = Math.min(1, alpha * 2.2)
    for (let i = 0; i < draw; i++) {
      const k = i * stride + steps
      dot(c, [end, Y(data[k])], ink(variance[k]), 1.6)
    }
    c.globalAlpha = 1
    const center = showBand ? varianceBand(Y, y0, y1) : null
    if (mean) {
      const pts =
        center ??
        Array.from({ length: 81 }, (_, i) => {
          const t = (p.T * i) / 80
          const m = isPrice ? HestonModel.meanS(p, t) : HestonModel.meanV(p, t)
          return [timeX(t), Y(m)]
        })
      line(c, pts, '#090e1e9e', 3.5)
      line(c, pts, colours.mean, 1.65)
    }
    if (level && !isPrice) {
      c.setLineDash([6, 5])
      line(
        c,
        [
          [left, Y(p.theta)],
          [right, Y(p.theta)]
        ],
        colours.level,
        1.65
      )
      c.setLineDash([])
    }
    if (selected) {
      const start = focus * stride
      c.beginPath()
      c.moveTo(xs[0], Y(data[start]))
      for (let j = 1; j <= steps; j++) c.lineTo(xs[j], Y(data[start + j]))
      c.strokeStyle = '#060d22ad'
      c.lineWidth = 4
      c.stroke()
      c.strokeStyle = colours.white
      c.lineWidth = 1.8
      c.stroke()
      const pt = [end, Y(data[start + steps])]
      dot(c, pt, '#0b0e1e', 4.7)
      dot(c, pt, colours.white, 3.2)
    }
  }
  function panel(isPrice, y0) {
    const y1 = y0 + height,
      lo = isPrice ? f.sMin : vLo,
      hi = isPrice ? f.sMax : transform(f.vMax)
    const rawY = z => y1 - (height * (z - lo)) / (hi - lo),
      Y = isPrice ? rawY : z => rawY(transform(z))
    const data = isPrice ? price : variance
    panels.push({ y0, y1, Y, data })
    const name = isPrice ? 'Price' : vol ? 'Volatility' : 'Variance'
    const format = z => (isPrice ? String(+z.toFixed(2)) : varianceText(transform(z)))
    const start = isPrice ? p.spot : p.v0,
      header = y0 - (short ? 12 : 16)
    const initial = (isPrice ? 'S₀' : vol ? '√V₀' : 'V₀') + ' = ' + format(start)
    const atEnd = selected
      ? '#' + ((opts.selected ?? focus) + 1) + '  ' + format(data[focus * stride + steps])
      : showBand && terminal
        ? 'SD at T = ' + Number(Math.sqrt(HestonModel.varianceV(p)).toPrecision(4))
        : ''
    const title = name + '  ' + initial
    const room = right - left - c.measureText(atEnd).width - 9
    text(left, header, c.measureText(title).width < room ? title : name, colours.text)
    if (atEnd && c.measureText(name).width < room)
      text(right, header, atEnd, selected ? colours.white : '#ffe0a1', 'right')
    else if (!isPrice && vol && mean && c.measureText(title + '    √E[Vₜ]').width < right - left)
      text(right, header, '√E[Vₜ]', colours.mean, 'right')
    const divisions = height < 115 ? 2 : 4
    for (let j = 0; j <= divisions; j++) {
      const z = lo + ((hi - lo) * j) / divisions,
        y = rawY(z)
      line(
        c,
        [
          [left, y],
          [right, y]
        ],
        colours.grid
      )
      let tick = isPrice ? String(+z.toFixed(1)) : varianceText(z)
      if (c.measureText(tick).width > left - 9)
        tick = vol && !isPrice ? +(100 * z).toPrecision(3) + '%' : String(+z.toPrecision(2))
      text(left - 7, y, tick, colours.axis, 'right')
    }
    for (let j = 1; j <= 4; j++) {
      const x = timeX(timeAt(j / 4))
      line(
        c,
        [
          [x, y0],
          [x, y1]
        ],
        colours.grid
      )
    }
    line(
      c,
      [
        [left, y0],
        [left, y1],
        [right, y1]
      ],
      '#829bc590',
      1
    )
    c.save()
    if (terminal) {
      c.setLineDash([3, 4])
      line(
        c,
        [
          [end, y0],
          [end, y1]
        ],
        '#ceddfa85',
        1
      )
      c.setLineDash([])
    }
    c.beginPath()
    c.rect(left - 1, y0 - 1, right - left + 5, height + 2)
    c.clip()
    traces(isPrice, Y, y0, y1)
    c.restore()
    if (f.tMin === 0 && Y(start) >= y0 && Y(start) <= y1) {
      dot(c, [left, Y(start)], '#0b0f1e', 4.7)
      dot(c, [left, Y(start)], colours.white, 3)
    }
    if (showBins) distribution(Y, y0, y1)
  }
  if (!single) panel(true, top)
  panel(false, single ? top : top + height + gap)
  const T = 'T = ' + axisNumber(p.T) + (small ? ' y' : p.T === 1 ? ' year' : ' years')
  const half = c.measureText(T).width / 2
  const marker = Math.max(left + half, Math.min(right - half, end))
  const baseline = bottom + 14
  for (let j = 0; j <= 4; j++) {
    const t = timeAt(j / 4),
      x = timeX(t),
      s = String(+t.toFixed(3))
    const radius = c.measureText(s).width / 2
    if (
      (!terminal || Math.abs(x - marker) > half + radius + 10) &&
      x + radius < w - 2 &&
      x + radius < right + 20
    )
      text(x, baseline, s, colours.axis, 'center')
  }
  if (terminal) {
    dot(c, [end, bottom], accent, 2.6)
    text(marker, baseline, T, accent, 'center')
  }
  c.restore()

  // Nearest point on the actual polyline, including a short final interval.
  // Only inspect segments in a twelve-pixel neighbourhood of the pointer.
  return (x, y) => {
    const a = panels.find(panel => y >= panel.y0 && y <= panel.y1)
    if (!a || x < left || x > right || x > end + 12 || p.T < f.tMin) return -1
    let first = 1,
      last = steps,
      dist = 144,
      best = -1
    while (first < last && xs[first] < x - 12) first++
    while (last > first && xs[last - 1] > x + 12) last--
    for (let i = 0; i < draw; i++) {
      const k = i * stride
      let y0 = a.Y(a.data[k + first - 1])
      for (let j = first; j <= last; j++) {
        const y1 = a.Y(a.data[k + j]),
          x0 = xs[j - 1],
          dx = xs[j] - x0,
          dy = y1 - y0
        if (Math.max(y0, y1) >= a.y0 && Math.min(y0, y1) <= a.y1) {
          const u = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)))
          const r = (x - x0 - u * dx) ** 2 + (y - y0 - u * dy) ** 2
          if (r < dist) {
            dist = r
            best = i
          }
        }
        y0 = y1
      }
    }
    return best
  }
}
