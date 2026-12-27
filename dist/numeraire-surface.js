// The adjustment is bilinear in correlation and the new numeraire's exposure.
// Along either coordinate it is a line, so a ribbon needs only its endpoints.
function nuSurface(c, w, h, p, terminal, extent) {
  if (w < 30 || h < 28) return
  const [r0, r1] = plotBounds('rho', -1, 1),
    [s0, s1] = plotBounds('sm', 0, 0.6)
  const scale = p.sx * (terminal ? p.tau : 1)
  const zMax = extent ?? flight?.fit?.zMax ?? Math.max(1, scale * Math.max(p.sn, 0.6 - p.sn))
  const z = (x, y) => ((r0 + x * (r1 - r0)) * (s0 + y * (s1 - s0) - p.sn) * scale) / zMax
  const inView = u => u >= 0 && u <= 1
  const rx = r => (r - r0) / (r1 - r0),
    sy = s => (s - s0) / (s1 - s0)
  const X = 1.65,
    Y = 1.28,
    Z = 1.26,
    cs = Math.cos(yaw),
    sn = Math.sin(yaw),
    sp = Math.sin(pitch),
    cp = Math.cos(pitch)
  const narrow = w < 470 || h < 265,
    tiny = w < 245 || h < 145
  const width = ((w - Math.min(132, w * 0.27)) * zoom) / Math.max(1.4, sweepFootprint(X, Y))
  const height = ((h - Math.min(94, h * 0.29)) * zoom) / elevationExtent(sweepFootprint(Y, X), Z, Z)
  const ax = width * cs * X,
    bx = -width * sn * Y,
    ay = height * sp * sn * X,
    by = height * sp * cs * Y,
    dz = (-height * cp * Z) / 2
  const cx = w * (0.5 + panX),
    cy = h * (0.5 + panY)
  const P = (x, y, t) => [cx + ax * (x - 0.5) + bx * (y - 0.5), cy + ay * (x - 0.5) + by * (y - 0.5) + dz * t]
  const surface = (x, y) => P(x, y, z(x, y))
  const depthX = sn * cp >= 0 ? 1 : 0,
    depthY = cs * cp >= 0 ? 1 : 0
  const edgeX = ax >= 0 ? 0 : 1,
    edgeY = bx >= 0 ? 0 : 1
  const rhoInk = '#ffd58c',
    smInk = '#99e1ff',
    zInk = '#ceb7ff'
  c.save()
  c.lineJoin = c.lineCap = 'round'
  const frame = t => [P(0, 0, t), P(1, 0, t), P(1, 1, t), P(0, 1, t), P(0, 0, t)]
  line(c, frame(-1), '#47678975', 0.85, '#0a1b3538')
  for (let i = 1; i < 10; i++) line(c, [P(i / 10, 0, -1), P(i / 10, 1, -1)], '#7b9cc438', 0.75)
  for (let j = 1; j < 6; j++) line(c, [P(0, j / 6, -1), P(1, j / 6, -1)], '#7b9cc438', 0.75)
  c.setLineDash([4, 5])
  line(c, frame(0), '#b3c9f16d', 0.9, '#c8dbff08')
  for (const x of [0, 1])
    for (const y of [0, 1]) {
      line(c, [P(x, y, -1), P(x, y, 0)], '#97b4d444', 0.75)
    }
  c.setLineDash([])
  const x = rx(p.rho),
    y = sy(p.sm),
    selected = inView(x) && inView(y)
  if (selected) {
    line(c, [P(x, depthY, -1), P(x, y, -1)], rhoInk + '99', 1)
    line(c, [P(depthX, y, -1), P(x, y, -1)], smInk + '99', 1)
    dot(c, P(x, y, -1), '#e5e7ff', 2.5)
  }

  // A diverging gradient along each ruling encodes the *signed* height.
  // The visible zero lines remain neutral even in an asymmetric crop.
  const neutral = '#e1eaff'
  function ink(t) {
    return blend(neutral, t < 0 ? seriesA : seriesB, Math.min(1, Math.sqrt(Math.abs(t) * 1.6)))
  }
  function gradient(a, b, t, u) {
    const grad = c.createLinearGradient(...a, ...b)
    grad.addColorStop(0, ink(t))
    grad.addColorStop(1, ink(u))
    if (t * u < 0) grad.addColorStop(t / (t - u), neutral)
    for (const f of [0.25, 0.5, 0.75]) grad.addColorStop(f, ink(t + f * (u - t)))
    return grad
  }
  const ribbons = narrow ? 42 : 68
  for (let i = 0; i <= ribbons; i++) {
    const v = depthY ? i / ribbons : 1 - i / ribbons,
      u = v + (depthY ? 1 : -1) / ribbons
    const a = surface(0, v),
      b = surface(1, v),
      g = gradient(a, b, z(0, v), z(1, v))
    if (i < ribbons) {
      c.globalAlpha = 0.13 + (0.09 * i) / ribbons
      const end = surface(1, u),
        start = surface(0, u)
      // Two triangles also cover the fold when a ribbon turns edge-on.
      c.fillStyle = g
      c.beginPath()
      c.moveTo(...a)
      c.lineTo(...b)
      c.lineTo(...end)
      c.moveTo(...a)
      c.lineTo(...start)
      c.lineTo(...end)
      c.fill()
    }
    c.globalAlpha = 0.28 + (0.23 * i) / ribbons
    line(c, [a, b], g, i % 4 ? 0.72 : 1.04)
  }
  c.globalAlpha = 0.37
  const columns = narrow ? 16 : 28
  for (let i = 1; i < columns; i++) {
    const u = i / columns,
      a = surface(u, 0),
      b = surface(u, 1)
    line(c, [a, b], gradient(a, b, z(u, 0), z(u, 1)), 0.77)
  }
  // Curved contours trace constant shifts, along the two branches of
  // ρ (σ_M − σ_N) = constant. Clip each branch in parameter space.
  if (scale > 0 && !tiny) {
    for (const t of [-0.75, -0.5, -0.25, 0.25, 0.5, 0.75]) {
      const product = (t * zMax) / scale
      for (const sign of [-1, 1]) {
        const side = Math.sign(product) * sign
        const m = side > 0 ? s1 - p.sn : p.sn - s0,
          n = side > 0 ? s0 - p.sn : p.sn - s1
        if (m <= 0) continue
        const lo = Math.max(sign > 0 ? r0 : -r1, Math.abs(product) / m)
        const hi = Math.min(sign > 0 ? r1 : -r0, n > 0 ? Math.abs(product) / n : Infinity)
        if (lo >= hi) continue
        const pts = []
        for (let j = 0; j <= 48; j++) {
          const r = sign * lo * Math.pow(hi / lo, j / 48)
          pts.push(P(rx(r), sy(p.sn + product / r), t))
        }
        c.globalAlpha = 0.52
        line(c, pts, blend(ink(t), '#ffffff', 0.27), 1.08)
      }
    }
  }
  c.globalAlpha = 0.86
  for (const j of [0, 1]) {
    const a = surface(0, j),
      b = surface(1, j),
      d = surface(j, 0),
      e = surface(j, 1)
    line(c, [a, b], gradient(a, b, z(0, j), z(1, j)), 1.5)
    line(c, [d, e], gradient(d, e, z(j, 0), z(j, 1)), 1.5)
  }
  c.globalAlpha = 1
  c.setLineDash([4, 4])
  if (inView(rx(0))) line(c, [P(rx(0), 0, 0), P(rx(0), 1, 0)], '#f5faffb5', 1.15)
  if (inView(sy(p.sn))) line(c, [P(0, sy(p.sn), 0), P(1, sy(p.sn), 0)], '#f5faffb5', 1.15)
  if (selected) line(c, [P(x, y, -1), surface(x, y)], '#f5faff99', 1)
  c.setLineDash([])
  function cut(a, b, color) {
    line(c, [a, b], '#0b1637a1', 3.6)
    c.shadowBlur = 7
    c.shadowColor = color
    line(c, [a, b], color, 1.85)
    c.shadowBlur = 0
  }
  if (inView(x)) cut(surface(x, 0), surface(x, 1), '#ffffff')
  if (inView(y)) cut(surface(0, y), surface(1, y), accent)
  if (selected) {
    const point = surface(x, y)
    c.shadowColor = accent
    c.shadowBlur = 13
    dot(c, point, '#ffffff', 6)
    c.shadowBlur = 0
    dot(c, point, '#10132a', 4.9)
    dot(c, point, accent, 3.5)
  }

  // Place ticks beyond their corresponding axis and avoid duplicate labels
  // at the shared corner. Grazing angles can collapse a projected axis.
  const font = narrow ? 11 : 13,
    occupied = []
  const format = value => String(+value.toPrecision(4)).replace('-', '−')
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  function labelAt(pos, text, color, dx, dy, title = false) {
    if (tiny || pos[0] < 0 || pos[0] > w || pos[1] < 0 || pos[1] > h) return
    c.font = title ? '600 ' + font + 'px system-ui' : font + 'px monospace'
    const sub = title && text.endsWith('σ')
    const half = (c.measureText(text).width + (sub ? font * 0.7 : 0)) / 2 + 3
    for (const [ox, oy] of [
      [dx, dy],
      [dx, dy + font + 5],
      [dx, dy - font - 5],
      [-dx, -dy]
    ]) {
      const tx = Math.max(half + 1, Math.min(w - half - 1, pos[0] + ox))
      const ty = Math.max(font / 2 + 3, Math.min(h - font / 2 - 3, pos[1] + oy))
      if (occupied.some(([a, b, r]) => Math.abs(a - tx) < half + r && Math.abs(b - ty) < font + 3)) continue
      occupied.push([tx, ty, half])
      c.strokeStyle = '#080c1ce0'
      c.lineWidth = 3.5
      const main = tx - (sub ? font * 0.35 : 0)
      c.strokeText(text, main, ty)
      c.fillStyle = color
      c.fillText(text, main, ty)
      if (sub) {
        c.font = '600 ' + (font - 3) + 'px system-ui'
        const right = tx + half - font * 0.35 - 3
        c.strokeText('M', right, ty + 3)
        c.fillText('M', right, ty + 3)
      }
      return
    }
  }
  const base = P(edgeX, edgeY, -1),
    top = P(edgeX, edgeY, 1)
  if (Math.abs(dz) > 14) {
    line(c, [base, top], zInk + 'b3', 1.1)
    const step = 2 * dz < 0 ? -1 : 1
    for (const t of [1, 0, -1]) {
      const a = P(edgeX, edgeY, t),
        text = (t > 0 ? '+' : '') + format(t * zMax)
      line(c, [a, [a[0] - 5, a[1]]], zInk, 1.15)
      labelAt(a, text, zInk, -10 - text.length * font * 0.31, 0)
    }
    labelAt(top, terminal ? 'Mean shift' : 'Drift shift', zInk, 0, step * (font + 7), true)
  }
  function axis(a, b, name, lo, hi, color) {
    line(c, [a, b], color + 'c2', 1.2)
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      length = Math.hypot(dx, dy)
    if (length < 16) return
    const sign = (dx < 0 ? -1 : 1) * (cp < 0 ? -1 : 1)
    const u = (-dy * sign) / length,
      v = (dx * sign) / length
    for (const [point, value, side] of [
      [a, lo, -1],
      [b, hi, 1]
    ]) {
      line(c, [point, [point[0] + u * 5, point[1] + v * 5]], color, 1.2)
      labelAt(
        point,
        format(value),
        color,
        17 * u - (side * dx * 14) / length,
        16 * v - (side * dy * 14) / length
      )
    }
    const midpoint = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    labelAt(midpoint, name, color, 23 * u, 19 * v, true)
  }
  axis(P(0, depthY, -1), P(1, depthY, -1), narrow ? 'ρ' : 'Correlation ρ', r0, r1, rhoInk)
  axis(P(depthX, 0, -1), P(depthX, 1, -1), narrow ? 'σ' : 'Volatility σ', s0, s1, smInk)
  c.restore()
}
