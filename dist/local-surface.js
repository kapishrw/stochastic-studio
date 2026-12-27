// The price fan opens from (0, S₀). Stop each cross-section at the model's
// supported prices, then clip the actual mesh against the plot range in 3D.
function lvSurface(c, w, h, p, d, bounds, opts = {}) {
  if (w < 30 || h < 28) return
  const {
    time: [t0, t1],
    stock: [s0, s1],
    vol: [v0, v1]
  } = bounds
  const tx = t => (t - t0) / (t1 - t0),
    sy = s => (s - s0) / (s1 - s0),
    vz = v => (v - v0) / (v1 - v0)
  const inside = x => x >= 0 && x <= 1,
    first = Math.max(0, t0),
    last = Math.min(t1, p.T)
  const narrow = w < 500 || h < 270
  // Match the Heston sculpture. The price axis stays on the first time slice.
  // Fit the full orbit/elevation range once, independently of the current data.
  const X = 1.86,
    Y = 1.56,
    Z = 1.07,
    cs = Math.cos(yaw),
    sn = Math.sin(yaw),
    sp = Math.sin(pitch),
    cp = Math.cos(pitch)
  const width = ((w - Math.min(w * 0.26, 146)) * zoom) / sweepFootprint(X, Y)
  const height = ((h - Math.min(h * 0.3, 94)) * zoom) / elevationExtent(sweepFootprint(Y, X), Z, Z)
  const ax = width * cs * X,
    bx = width * sn * Y,
    ay = height * sp * sn * X,
    by = -height * sp * cs * Y,
    dz = -height * cp * Z
  const cx = w * (0.5 + panX),
    cy = h * (0.5 + panY)
  const P = (x, y, z = 0) => [
    cx + ax * (x - 0.5) + bx * (y - 0.5),
    cy + ay * (x - 0.5) + by * (y - 0.5) + dz * (z - 0.5)
  ]
  const floor = [P(0, 0), P(1, 0), P(1, 1), P(0, 1), P(0, 0)]
  c.save()
  c.lineCap = c.lineJoin = 'round'
  line(c, floor, '#6d96bb75', 0.9, '#0f254451')
  for (let j = 1; j < 10; j++) line(c, [P(j / 10, 0), P(j / 10, 1)], '#719ac73d', 0.7)
  for (let j = 1; j < 8; j++) line(c, [P(0, j / 8), P(1, j / 8)], '#719ac73d', 0.7)

  const ref = vz(d.sigma),
    plane = opts.plane && inside(ref) && last > first,
    mint = '#69efc4'
  if (plane) {
    const a = tx(first),
      b = tx(last),
      at = (x, y) => P(x, y, ref)
    c.setLineDash([6, 4])
    line(c, [at(a, 0), at(b, 0), at(b, 1), at(a, 1), at(a, 0)], mint + 'b3', 1.2, mint + '0d')
    for (let i = 1; i < 6; i++) line(c, [at(a, i / 6), at(b, i / 6)], mint + '47', 0.75)
    for (let j = 1; j < 10; j++)
      if (j / 10 > a && j / 10 < b) line(c, [at(j / 10, 0), at(j / 10, 1)], mint + '38', 0.75)
    c.setLineDash([])
  }

  // Fixed time stations let the terminal rim move without disturbing earlier
  // strands. Price spacing is geometric to reveal the skew in the low tail.
  const ts = [],
    m = narrow ? 28 : 40,
    n = narrow ? 36 : 56
  if (first <= last) {
    ts.push(first)
    for (let i = 0.125; i < n; i = i < 1 ? i * 2 : i + 1) {
      const u = i / n,
        t = t0 + (t1 - t0) * u * (0.54 + 0.46 * u)
      if (t > first && t < last) ts.push(t)
    }
    if (last > first) ts.push(last)
  }
  const mesh = ts.map(t => {
    const [lo, hi] = d.support(t)
    return Array.from({ length: m + 1 }, (_, j) => {
      const u = j / m,
        s = j === 0 ? lo : j === m ? hi : lo > 0 ? lo * Math.pow(hi / lo, u) : lo + (hi - lo) * u
      const x = tx(t),
        y = sy(s),
        z = vz(t === 0 ? Math.sqrt(p.v0) : d.local(t, s))
      const mask = (y < 0 ? 1 : y > 1 ? 2 : 0) | (z < 0 ? 4 : z > 1 ? 8 : 0)
      return { q: [x, y, z], pt: mask ? null : P(x, y, z), mask }
    })
  })
  const palette = z => lightPalette[Math.round((lightPalette.length - 1) * Math.max(0, Math.min(1, z)))]
  // Paint from the far side. The slope only controls the illumination.
  // The color itself always encodes local volatility on the displayed scale.
  const seam = 0.25 / (c.getTransform?.().a || 1)
  for (let r = 0; r < mesh.length - 1; r++) {
    const i = sn * cp > 0 ? r : mesh.length - 2 - r,
      a = mesh[i],
      b = mesh[i + 1]
    for (let k = 0; k < m; k++) {
      const j = cs * cp > 0 ? m - 1 - k : k
      const A = a[j],
        B = b[j],
        C = b[j + 1],
        D = a[j + 1]
      if (A.mask & B.mask & C.mask & D.mask) continue
      const cut = A.mask | B.mask | C.mask | D.mask
      const polygon = cut ? hClipFace([A.q, B.q, C.q, D.q]) : null
      const face = polygon ? polygon.map(q => P(...q)) : [A.pt, B.pt, C.pt, D.pt]
      if (!face.length) continue
      const z = polygon
        ? polygon.reduce((sum, q) => sum + q[2], 0) / polygon.length
        : (A.q[2] + B.q[2] + C.q[2] + D.q[2]) / 4
      const shade = (A.q[2] + B.q[2] - C.q[2] - D.q[2]) / (C.q[1] + D.q[1] - A.q[1] - B.q[1] || 1)
      c.beginPath()
      c.moveTo(...face[0])
      for (let l = 1; l < face.length; l++) c.lineTo(...face[l])
      c.closePath()
      c.fillStyle = c.strokeStyle = palette(z)
      c.globalAlpha = 0.56 + (0.09 * shade) / Math.hypot(1, shade)
      c.fill()
      c.lineWidth = seam
      c.stroke()
    }
  }
  c.globalAlpha = 1
  const row = i => mesh[i].map(v => v.q),
    strand = j => mesh.map(a => a[j].q)
  if (opts.mesh) {
    for (let i = 1; i < mesh.length - 1; i += 2) hClippedLine(c, row(i), P, '#e0f7ff72', 0.78)
    for (let j = 2; j < m; j += 2) hClippedLine(c, strand(j), P, '#e0f7ff66', 0.72)
  }
  for (const j of [0, m]) {
    const path = strand(j)
    hClippedLine(c, path, P, '#09163280', 2.2)
    hClippedLine(c, path, P, '#e8fbffb0', 1)
  }
  const tau = tx(p.T)
  if (mesh.length && inside(tau)) {
    const rim = row(mesh.length - 1)
    if (plane) {
      c.setLineDash([6, 4])
      line(c, [P(tau, 0, ref), P(tau, 1, ref)], mint, 1.45)
      c.setLineDash([])
    }
    const s = opts.probe,
      y = sy(s)
    const probe = Number.isFinite(s) && inside(y) && y >= rim[0][1] && y <= rim.at(-1)[1]
    const z = probe ? vz(d.local(p.T, s)) : null
    if (opts.terminal) {
      // Pass through the exact probe value even between two sampled prices.
      if (probe) {
        const j = rim.findIndex(q => q[1] >= y)
        if (j > 0 && rim[j][1] > y) rim.splice(j, 0, [tau, y, z])
      }
      hClippedLine(c, rim, P, '#0a1439c2', 3.7)
      c.shadowColor = '#b3eeff'
      c.shadowBlur = 8
      hClippedLine(c, rim, P, '#ffffff', 1.95)
      c.shadowBlur = 0
    }
    if (probe && inside(z)) {
      const pt = P(tau, y, z),
        foot = P(tau, y)
      c.setLineDash([3, 4])
      line(c, [pt, foot], accent + 'cc', 1.2)
      c.setLineDash([])
      dot(c, foot, accent, 2.5)
      c.shadowColor = accent
      c.shadowBlur = 12
      dot(c, pt, '#fff', 5.4)
      c.shadowBlur = 0
      dot(c, pt, '#0a1024', 4.4)
      dot(c, pt, accent, 3.1)
    }
  }
  const start = [tx(0), sy(p.spot), vz(Math.sqrt(p.v0))]
  const origin = start.every(inside) ? P(...start) : null
  if (origin) {
    dot(c, origin, '#080e1f', 5.2)
    dot(c, origin, '#fff', 3.5)
  }
  lvSurfaceAxes(c, w, h, P, p, bounds, origin, narrow)
  c.restore()
}

function lvSurfaceAxes(c, w, h, P, p, bounds, origin, narrow) {
  const {
    time: [t0, t1],
    stock: [s0, s1],
    vol: [v0, v1]
  } = bounds
  const price = '#9fe5ff',
    time = '#ffda94',
    vol = '#d5bdff'
  const down = P(0, 0, 1)[1] <= P(0, 0)[1] ? 1 : -1
  const size = narrow ? 10 : 12,
    occupied = origin ? [[...origin, 5]] : []
  const num = x => String(+x.toFixed(narrow ? 2 : 3))
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  // Prefer outward positions. At a shared corner reserve separate space for
  // both scales, even when the user turns the plot completely upside down.
  function place(pt, text, ink, dir, title = false, sub = '', gap = 0, shiftX = 0) {
    const [u, v] = pt,
      [nx, ny] = dir
    if (w < 180 || h < 115 || u < 0 || u > w || v < 0 || v > h) return
    const plain = title ? '600 ' + (size + 1) + 'px system-ui' : size + 'px monospace'
    const small = '600 ' + (size - 2) + 'px system-ui'
    c.font = small
    const extra = sub ? c.measureText(sub).width : 0
    c.font = plain
    const half = (c.measureText(text).width + extra) / 2 + 3
    const offset = half * Math.abs(nx) + size * 0.6 * Math.abs(ny) + 7 + gap
    for (const k of [0, 1, -1, 2, -2, 3, -3]) {
      const shift = (size + 5) * k
      const x = Math.max(half + 1, Math.min(w - half - 1, u + nx * offset - ny * shift + shiftX))
      const y = Math.max(10, Math.min(h - 10, v + ny * offset + nx * shift))
      if (occupied.some(([a, b, r]) => Math.abs(x - a) < r + half && Math.abs(y - b) < size + 4)) continue
      occupied.push([x, y, half])
      if (!title) {
        const scale = Math.min(0.92, half / Math.abs(u - x), 7 / Math.abs(v - y))
        line(c, [pt, [x + (u - x) * scale, y + (v - y) * scale]], ink + 'aa', 0.9)
      }
      c.lineWidth = 3.5
      c.strokeStyle = '#060c1ee6'
      c.fillStyle = ink
      c.strokeText(text, x - extra / 2, y)
      c.fillText(text, x - extra / 2, y)
      if (sub) {
        c.font = small
        const right = x + half - 3 - extra / 2
        c.strokeText(sub, right, y + 3)
        c.fillText(sub, right, y + 3)
      }
      return
    }
  }
  const back = P(0, 1),
    top = P(0, 1, 1),
    center = P(0.5, 0.5)
  const zHeight = Math.abs(back[1] - top[1]),
    side = back[0] < center[0] ? -1 : 1
  if (zHeight > 18) {
    line(c, [back, top], vol + 'b3', 1.1)
    place(top, w < 320 ? 'σ' : 'Local volatility σ', vol, [0, -down], true, 'loc')
    const count = zHeight > 160 ? 4 : zHeight > 70 ? 2 : 1
    for (let j = count; j >= 0; j--) {
      const u = j / count
      place(P(0, 1, u), num(100 * (v0 + u * (v1 - v0))) + '%', vol, [side, 0])
    }
  }
  function axis(at, ink, name, short, lo, hi, mark, markLabel) {
    const a = at(0),
      b = at(1),
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      len = Math.hypot(dx, dy)
    line(c, [a, b], ink + 'ab', 1.15)
    if (len < 30) return
    const sign = (center[0] - a[0]) * dy - (center[1] - a[1]) * dx >= 0 ? 1 : -1
    const dir = [(-dy * sign) / len, (dx * sign) / len],
      show = mark >= 0 && mark <= 1
    if (show) {
      const pt = at(mark)
      dot(c, pt, ink, 2.4)
      place(pt, markLabel, ink, dir)
    }
    place(
      at(0.5),
      len < 116 ? short : name,
      ink,
      dir,
      true,
      '',
      show && Math.abs(mark - 0.5) * len < 86 ? size + 6 : 0
    )
    if (!show || mark > 1e-6) {
      if (ink === time && Math.abs(dx) > 42)
        place(a, num(lo), ink, [0, down], false, '', 0, Math.sign(dx) * (10 + num(lo).length * size * 0.3))
      else place(a, num(lo), ink, dir)
    }
    if (!show || mark < 1 - 1e-6) place(b, num(hi), ink, dir)
  }
  axis(
    y => P(0, y),
    price,
    'Stock price s',
    'Price s',
    s0,
    s1,
    origin ? (p.spot - s0) / (s1 - s0) : -1,
    'S₀=' + num(p.spot)
  )
  const near = (P(0, 1)[1] - P(0, 0)[1]) * down > 0 ? 1 : 0
  axis(x => P(x, near), time, 'Time t (years)', 't (yr)', t0, t1, (p.T - t0) / (t1 - t0), 'T = ' + num(p.T))
}
