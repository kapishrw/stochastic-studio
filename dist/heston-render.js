// The key, axes and projection coordinates use the same order.
const hAxisInk = {
  time: '#ffda94',
  price: '#9fe5ff',
  variance: '#d5bdff',
  density: '#8ef0c7',
  paths: '#9fe5ff'
}
function hCoordinateKey() {
  if (mode === 4) return
  const kind = hKind(),
    vol = mode !== 3 && hState.vol,
    flat = v.hXi === 0
  const node = $('hCoordinates'),
    key = kind + '-' + vol + '-' + flat
  if (node.dataset.key === key) return
  const axis = (name, math) => '<span style="color:' + hAxisInk[name] + '">' + math + '</span>'
  const time = axis('time', 't'),
    spot = axis('price', 'Sₜ'),
    variance = axis('variance', vol ? 'σₜ' : 'Vₜ')
  const terminal = [axis('price', 'S<sub>T</sub>'), axis('variance', 'V<sub>T</sub>')]
  const axes = {
    joint: [time, spot, variance],
    paths: [time, axis('paths', 'path'), variance],
    mesh: terminal,
    cloud: terminal,
    surface: [time, variance]
  }[kind]
  node.dataset.key = key
  if (!axes) {
    node.hidden = true
    canvas.removeAttribute('aria-describedby')
    return
  }
  let detail = ''
  if (kind === 'mesh' || kind === 'surface') {
    if (flat) detail = '<span class="hScale">Deterministic variance</span>'
    else {
      axes.push(axis('density', 'Z'))
      detail =
        axis('density', 'Z = √(f / f<sub>max</sub>)') +
        '<span class="hScale">f = ' +
        (kind === 'mesh' ? 'joint density' : 'density') +
        '</span>'
    }
  }
  node.innerHTML = '<span>(' + axes.join(', ') + ')</span>' + detail
  node.hidden = false
  canvas.setAttribute('aria-describedby', 'hCoordinates')
}
const hDensityTick = (peak, height) => String(+(peak * height * height).toPrecision(3))
const hPriceTick = n => String(+n.toFixed(2))

// A reference value at t applies to every path slot. Clip its time profile
// once in model coordinates, then extend the visible part across the lanes.
function hPathReferences(c, P, p, f, o, normT, normV) {
  const start = Math.max(0, f.tMin),
    end = Math.min(p.T, f.tMax)
  if (end <= start) return
  const edges = []
  function sheet(level) {
    const z = t => normV(level ? p.theta : HestonModel.meanV(p, t))
    const profile = [],
      n = level ? 1 : 112
    let prev = [normT(start), 0, z(start)]
    for (let i = 1; i <= n; i++) {
      const t = start + ((end - start) * i) / n,
        next = [normT(t), 0, z(t)]
      const seg = hClipSegment(prev, next)
      if (seg) {
        if (!profile.length) profile.push(seg[0])
        profile.push(seg[1])
      }
      prev = next
    }
    if (!profile.length) return
    const curve = y => profile.map(([x, , height]) => P(x, y, height))
    const front = curve(p.draw === 1 ? 0.5 : 1)
    edges.push({ front, level })
    if (p.draw === 1) return
    const back = curve(0),
      fill = c.createLinearGradient(...front[0], ...back.at(-1))
    fill.addColorStop(0, level ? '#00dfac3a' : '#ffb83315')
    fill.addColorStop(1, level ? '#04dcaf1c' : '#ffbf4106')
    line(c, [...front, ...back.slice().reverse(), front[0]], level ? '#57edc38c' : '#ffdc8744', 0.86, fill)
    const lanes = level ? 6 : 4,
      ticks = level ? 14 : 7
    for (let i = 1; i < lanes; i++) line(c, curve(i / lanes), level ? '#56eac958' : '#ffda832b', 0.74)
    for (let j = 1; j < ticks; j++) {
      const t = (f.horizon * j) / ticks
      if (t <= start || t >= end) continue
      const h = z(t),
        x = normT(t)
      if (h >= 0 && h <= 1) line(c, [P(x, 0, h), P(x, 1, h)], level ? '#5bf6cb55' : '#ffdc8643', 0.8)
    }
    line(c, back, level ? '#5bf3c981' : '#ffda8f82', 1)
    for (const i of [0, front.length - 1])
      line(c, [back[i], front[i]], level ? '#5bf6cdab' : '#ffcf7897', 1.1)
  }
  if (o.level) sheet(true)
  if (o.mean) sheet(false)
  // Draw only the thin reference edges over the paths. Both stay on the
  // same physical lane during camera rotation, even when upside down.
  return () => {
    for (const { front, level } of edges) {
      line(c, front, '#071429ab', level ? 3.3 : 2.6)
      line(c, front, level ? '#5af3bf' : '#ffcf78f6', level ? 1.95 : 1.6)
    }
  }
}

// Orthographic coordinates are expressed in fractions of the view window.
// The camera rotates the volume, so projections stay attached to their planes.
function hSpace(c, w, h, p, d, f, o, kind) {
  const conditional = kind === 'conditional',
    mesh = kind === 'mesh' || conditional,
    surface = kind === 'surface',
    joint = kind === 'joint',
    density = mesh || surface
  const a = Math.cos(yaw),
    b = Math.sin(yaw),
    sn = Math.sin(pitch),
    cp = Math.cos(pitch)
  const X = mesh ? 1.56 : 2.14,
    Y = mesh ? 1.32 : joint ? 1.22 : 1.1,
    Z = mesh ? 0.97 : joint ? 0.89 : 0.85
  const sx = ((w - Math.min(144, w * 0.23)) * zoom) / Math.max(1.42, sweepFootprint(X, Y))
  const sy =
    ((h - Math.min(92, h * 0.29)) * zoom) / Math.max(0.86, elevationExtent(sweepFootprint(Y, X), Z, Z))
  const centerX = w * (0.5 + panX),
    centerY = h * (0.5 + panY)
  // In the path sculpture higher prices recede from the opening camera.
  // Use the same basis for paths, hit testing, projected walls and ticks.
  const depth = joint ? -Y : Y
  const ax = sx * a * X,
    bx = -sx * b * depth,
    ay = sy * sn * b * X,
    by = sy * sn * a * depth,
    cz = -sy * cp * Z
  const P = (x, y, z = 0) => [
    centerX + ax * (x - 0.5) + bx * (y - 0.5),
    centerY + ay * (x - 0.5) + by * (y - 0.5) + cz * (z - 0.5)
  ]
  const transform = o.vol ? Math.sqrt : x => x
  const vm = transform(f.vMax),
    vMin = transform(f.vMin)
  const normV = v => (transform(v) - vMin) / (vm - vMin)
  const normT = t => (t - f.tMin) / (f.tMax - f.tMin)
  const normZ = z => (z - f.zMin) / (f.zMax - f.zMin)
  const normS = s => (s - f.sMin) / (f.sMax - f.sMin)
  const mean = t => HestonModel.meanV(p, t)
  const time = j => normT(j === d.steps ? p.T : j * d.dt)
  const tau = normT(p.T)
  const pathIndex = i => (p.draw <= 1 ? 0.5 : i / (p.draw - 1))
  const vLabel = x => (o.vol ? +(100 * x).toFixed(1) + '%' : String(+x.toPrecision(3)))
  const txt = w < 500 || h < 270 ? 10 : 12
  c.font = txt + 'px monospace'
  const frameColor = '#6687af80'
  function grid(project, fx, fy) {
    line(
      c,
      [project(0, 0), project(1, 0), project(1, 1), project(0, 1), project(0, 0)],
      frameColor,
      0.85,
      '#09163170'
    )
    for (let j = 1; j < fx; j++) line(c, [project(j / fx, 0), project(j / fx, 1)], '#557fa04f', 0.75)
    for (let j = 1; j < fy; j++) line(c, [project(0, j / fy), project(1, j / fy)], '#557fa04f', 0.75)
  }
  grid((x, y) => P(x, y), 10, 8)
  const sideX = b * cp >= 0 ? 0 : 1,
    sideY = a * cp * depth >= 0 ? 0 : 1
  if (!density) {
    if (joint && o.projections[1]) grid((t, z) => P(t, sideY, z), 10, 6)
    if (joint && o.projections[2]) grid((s, z) => P(sideX, s, z), 8, 6)
  }
  const referenceEdges = kind === 'paths' ? hPathReferences(c, P, p, f, o, normT, normV) : null
  const outline = (pts, color, width = 1.65) => {
    line(c, pts, '#061126b8', width + 2)
    line(c, pts, color, width)
  }
  // Keep the Sculpture price scale on the first visible time slice, even
  // when the camera moves behind it. Other plots use the nearer base edge.
  const down = cz <= 0 ? 1 : -1,
    edge = by * down >= 0 ? 1 : 0
  const across = joint ? 0 : ay * down >= 0 ? 1 : 0
  // Back left in the opening view, fixed above the high-price tick at tMin.
  const zCorner = joint ? [across, 1] : [ax > 0 ? 0 : 1, bx > 0 ? 0 : 1]
  function meanLine(ink) {
    const pts = Array.from({ length: 101 }, (_, j) => {
      const t = (p.T * j) / 100,
        y = normV(mean(t))
      return [normT(t), y, 0]
    })
    hClippedLine(c, pts, P, '#061126b8', 3.65)
    hClippedLine(c, pts, P, ink, 1.65)
  }
  let pick = null,
    peak = 0,
    startPoint = null
  if (conditional) {
    peak = Math.max(o.m.peak, o.row?.peak || 0)
    hConditionSurface(c, P, o, normS, normV, normZ, a * cp, b * cp)
  } else if (density) {
    const nx = mesh ? 51 : 55,
      ny = mesh ? 51 : 56
    let values
    const maxI = mesh ? nx - 1 : Math.min(nx - 1, Math.max(1, Math.ceil((p.T / f.horizon) * (nx - 1))))
    if (mesh) {
      const kde = HestonDensity.joint(d.endS, d.endV, f.gridS0, f.gridS1, f.gridV, nx)
      values = kde.grid
      peak = kde.peak
      if (o.contours && p.xi > 0) hContours(c, values, nx, peak, P, f)
      if (o.cloud || p.xi === 0 || o.focus >= 0) {
        for (let i = 0; i < p.N; i++) {
          if (!o.cloud && p.xi > 0 && i !== o.focus) continue
          const x = normS(d.endS[i]),
            y = normV(d.endV[i])
          if (x >= 0 && x <= 1 && y >= 0 && y <= 1)
            dot(c, P(x, y), i === o.focus ? '#ffffff' : o.ink(d.endV[i]) + '92', i === o.focus ? 4 : 1.45)
        }
      }
    } else {
      values = new Float64Array(nx * ny)
      const gridMax = transform(f.gridV)
      for (let i = 0; i <= maxI; i++) {
        const t = Math.min(p.T, Math.max(0.00001, (f.horizon * (i || 0.32)) / (nx - 1)))
        const bins = HestonDensity.cir({ ...p, T: t }, f.gridV, ny)
        for (let j = 0; j < ny; j++) {
          const width = o.vol ? gridMax * (Math.sqrt((j + 1) / ny) - Math.sqrt(j / ny)) : gridMax / ny
          const z = bins[j] / width
          values[j * nx + i] = z
          peak = Math.max(peak, z)
        }
      }
    }
    if (peak > 0 && p.xi > 0) {
      // Keep the original peak and color coordinates. Clipping out the
      // tallest cells must not inflate the remaining density.
      const vertices = Array.from({ length: ny }, (_, j) => {
        const y = normV(f.gridV * (mesh ? j / (ny - 1) : (j + 0.5) / ny))
        return Array.from({ length: maxI + 1 }, (_, i) => {
          const t = mesh
            ? normS(f.gridS0 + ((f.gridS1 - f.gridS0) * i) / (nx - 1))
            : normT(Math.min(p.T, (f.horizon * (i || 0.32)) / (nx - 1)))
          const z = Math.sqrt(values[j * nx + i] / peak)
          const h = normZ(z),
            xyz = [t, y, h]
          const mask =
            (t < 0 ? 1 : t > 1 ? 2 : 0) | (y < 0 ? 4 : y > 1 ? 8 : 0) | (h < 0 ? 16 : h > 1 ? 32 : 0)
          return { xyz, z, mask, point: mask ? null : P(...xyz) }
        })
      })
      // Draw from the far edges toward the camera. Keep fine mesh lines on
      // every second strip, then illuminate the current terminal slice.
      for (let r = 0; r < ny - 1; r++) {
        const j = a * cp > 0 ? r : ny - 2 - r
        for (let s = 0; s < maxI; s++) {
          const i = b * cp > 0 ? s : maxI - 1 - s
          const A = vertices[j][i],
            B = vertices[j][i + 1],
            C = vertices[j + 1][i + 1],
            D = vertices[j + 1][i]
          if (A.mask & B.mask & C.mask & D.mask) continue
          const z = (A.z + B.z + C.z + D.z) * 0.25
          if (z < 0.004) continue
          const col = lightPalette[Math.round(80 * z)]
          const slope = Math.max(-0.25, Math.min(0.25, (A.z - C.z) * 1.9))
          const cut = A.mask | B.mask | C.mask | D.mask
          const corners = cut
            ? hClipFace([A.xyz, B.xyz, C.xyz, D.xyz]).map(q => P(...q))
            : [A.point, B.point, C.point, D.point]
          if (!corners.length) continue
          c.beginPath()
          c.moveTo(...corners[0])
          for (let l = 1; l < corners.length; l++) c.lineTo(...corners[l])
          c.closePath()
          c.globalAlpha = Math.max(0.05, Math.min(0.94, 0.14 + 0.65 * Math.sqrt(z) + slope))
          c.fillStyle = col
          c.fill()
          c.globalAlpha = Math.min(0.8, 0.1 + 0.74 * z)
          c.strokeStyle = col
          c.lineWidth = 0.9
          c.stroke()
          c.globalAlpha = 1
          if (!cut && (!(j % 2) || !(i % 3))) {
            c.beginPath()
            c.moveTo(...A.point)
            if (!(j % 2)) c.lineTo(...B.point)
            if (!(i % 3)) {
              c.moveTo(...A.point)
              c.lineTo(...D.point)
            }
            c.strokeStyle = '#d5efff73'
            c.lineWidth = 0.65
            c.stroke()
          }
        }
      }
      if (surface) {
        c.shadowColor = seriesB
        c.shadowBlur = 8
        hClippedLine(
          c,
          vertices.map(row => row[maxI].xyz),
          P,
          seriesB,
          1.7
        )
        c.shadowBlur = 0
      }
    }
    if (surface) {
      if (o.level && p.theta >= f.vMin && p.theta <= f.vMax) {
        c.setLineDash([6, 4])
        line(c, [P(0, normV(p.theta)), P(1, normV(p.theta))], '#60e6c1', 1.6)
        c.setLineDash([])
      }
      if (o.mean || p.xi === 0) meanLine(o.mean ? '#ffd37b' : seriesB)
    }
  } else {
    const stride = d.steps + 1,
      L = stride * p.draw
    // Store visible segments for picking, including partial first/last segments.
    const segments = new Float32Array(L * 4),
      ids = new Uint16Array(L)
    let count = 0
    const lit = o.focus >= 0
    const groups = Array.from({ length: 41 }, () => new Path2D())
    const points = [],
      walls = new Path2D(),
      selected = []
    for (let i = 0; i < p.draw; i++) {
      const base = i * stride,
        select = o.focus === i
      const project = joint && (!lit || select) && o.projections.some(Boolean)
      let prev = -1,
        x0 = normT(0),
        y0 = joint ? normS(d.price[base]) : pathIndex(i),
        z0 = normV(d.variance[base])
      for (let j = 1; j <= d.steps; j++) {
        const k = j + base,
          x = time(j),
          y = joint ? normS(d.price[k]) : pathIndex(i),
          z = normV(d.variance[k])
        let a = x0,
          b = y0,
          g = z0,
          u = x,
          l = y,
          h = z
        x0 = x
        y0 = y
        z0 = z
        const starts = a >= 0 && a <= 1 && b >= 0 && b <= 1 && g >= 0 && g <= 1
        const ends = x >= 0 && x <= 1 && y >= 0 && y <= 1 && z >= 0 && z <= 1
        if (!starts || !ends) {
          if (
            x < 0 ||
            a > 1 ||
            (b < 0 && y < 0) ||
            (b > 1 && y > 1) ||
            (g < 0 && z < 0) ||
            (g > 1 && z > 1)
          ) {
            prev = -1
            continue
          }
          const cut = hClipSegment([a, b, g], [x, y, z])
          if (!cut) {
            prev = -1
            continue
          }
          ;[[a, b, g], [u, l, h]] = cut
        }
        const xA = centerX + ax * (a - 0.5) + bx * (b - 0.5),
          yA = centerY + ay * (a - 0.5) + by * (b - 0.5) + cz * (g - 0.5)
        const xB = centerX + ax * (u - 0.5) + bx * (l - 0.5),
          yB = centerY + ay * (u - 0.5) + by * (l - 0.5) + cz * (h - 0.5)
        const slot = count * 4
        segments[slot] = xA
        segments[slot + 1] = yA
        segments[slot + 2] = xB
        segments[slot + 3] = yB
        ids[count++] = i
        if (project) {
          if (o.projections[0]) {
            walls.moveTo(...P(a, b))
            walls.lineTo(...P(u, l))
          }
          if (o.projections[1]) {
            walls.moveTo(...P(a, sideY, g))
            walls.lineTo(...P(u, sideY, h))
          }
          if (o.projections[2]) {
            walls.moveTo(...P(sideX, b, g))
            walls.lineTo(...P(sideX, l, h))
          }
        }
        if (select) {
          if (prev < 0 || !starts) selected.push([[xA, yA]])
          selected.at(-1).push([xB, yB])
        }
        const q = Math.min(40, Math.round((Math.sqrt(0.5 * (d.variance[k] + d.variance[k - 1])) * 40) / 0.6))
        if (q !== prev || !starts) groups[q].moveTo(xA, yA)
        groups[q].lineTo(xB, yB)
        prev = ends ? q : -1
        if (ends && j === d.steps) points.push([xB, yB, o.ink(d.variance[k]), select])
      }
    }
    if (joint && o.projections.some(Boolean)) {
      c.strokeStyle = lit ? '#92caffca' : '#77afff5c'
      c.lineWidth = lit ? 1.25 : 0.65
      c.stroke(walls)
    }
    c.save()
    c.globalCompositeOperation = 'lighter'
    // Additive strokes can saturate the reference planes on shorter canvases.
    const intensity = joint ? 1 : Math.min(1, 0.14 + (0.09 * h) / p.draw)
    const scale = intensity * Math.min(1, Math.pow(68 / p.draw, 0.5)) * (lit ? 0.38 : 1)
    for (const pass of [0, 1]) {
      if (!pass && (p.draw * d.steps > 65000 || (timer && p.draw * d.steps > 32000))) continue
      c.lineWidth = pass ? (p.draw < 45 ? 1.5 : 1.05) : 4.5
      for (let q = 0; q < groups.length; q++) {
        c.strokeStyle = lightPalette[2 * q]
        c.globalAlpha = scale * (pass ? 0.28 + (0.52 * q) / 40 : 0.028 + (0.045 * q) / 40)
        c.stroke(groups[q])
      }
    }
    c.restore()
    referenceEdges?.()
    for (const pts of selected) outline(pts, '#f5fbff', 2)
    for (const [u, l, color, highlight] of points) {
      c.globalAlpha = lit && !highlight ? 0.34 : 0.94
      dot(c, [u, l], color + '35', highlight ? 10 : 4.1)
      dot(c, [u, l], highlight ? 'white' : color, highlight ? 3.8 : 1.62)
    }
    c.globalAlpha = 1
    if (joint && f.tMin === 0 && p.spot >= f.sMin && p.spot <= f.sMax && p.v0 >= f.vMin && p.v0 <= f.vMax) {
      startPoint = P(0, normS(p.spot), normV(p.v0))
    }
    pick = (x, y) => {
      let best = 121,
        index = -1
      for (let i = 0; i < count; i++) {
        const k = i * 4,
          u = segments[k],
          l = segments[k + 1],
          dx = segments[k + 2] - u,
          dy = segments[k + 3] - l
        const t = Math.min(1, Math.max(0, ((x - u) * dx + (y - l) * dy) / (dx * dx + dy * dy || 1)))
        const dist = (x - u - t * dx) ** 2 + (y - l - t * dy) ** 2
        if (dist < best) {
          index = ids[i]
          best = dist
        }
      }
      return index
    }
  }
  hSpaceAxes(c, w, h, {
    P,
    startPoint,
    edge,
    across,
    zCorner,
    down,
    mesh,
    surface,
    joint,
    vm,
    vLabel,
    vol: o.vol,
    peak: p.xi > 0 ? peak : 0,
    p,
    f,
    tau,
    txt,
    conditional
  })
  if (mesh && o.focus >= 0) {
    const x = normS(d.endS[o.focus]),
      y = normV(d.endV[o.focus])
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) {
      dot(c, P(x, y), '#142037', 6)
      dot(c, P(x, y), 'white', 3.4)
    }
  }
  return pick
}

// Keep labels and their ticks attached to the same projected frame as the data.
// At the shared corner the floor axes have independent values and outward ticks.
function hSpaceAxes(
  c,
  w,
  h,
  {
    P,
    startPoint,
    edge,
    across,
    zCorner,
    down,
    mesh,
    surface,
    joint,
    vm,
    vLabel,
    vol,
    peak,
    p,
    f,
    tau,
    txt,
    conditional
  }
) {
  const density = mesh || surface,
    col = hAxisInk,
    small = w < 470 || h < 265
  const occupied = [],
    onScreen = ([x, y]) => x >= -1 && x <= w + 1 && y >= -1 && y <= h + 1
  const plain = txt + 'px monospace',
    title = '500 ' + (txt + 1) + 'px system-ui'
  c.save()
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  function place(point, str, color, dir, offset = 0, role = 'tick') {
    const heading = role === 'title',
      spot = role === 'spot'
    if (!onScreen(point)) return
    c.font = heading ? title : plain
    const [u, v] = point,
      [nx, ny] = dir,
      r = c.measureText(str).width / 2 + 3
    // When S₀ falls near the middle, give the price title a second row.
    const priceLabel = startPoint && color === col.price
    const extent = r * Math.abs(nx) + 7 * Math.abs(ny),
      base = extent + 7
    const shifts = priceLabel || spot ? [0, 13, -13, 25, -25, 40, -40, 56, -56] : [0, 13, -13, 25, -25]
    for (const gap of priceLabel && heading ? [base + 18, base] : [base])
      for (const shift of shifts) {
        const x = Math.max(r + 2, Math.min(w - r - 2, u + nx * gap + offset - ny * shift))
        const y = Math.max(10, Math.min(h - 10, v + ny * gap + nx * shift))
        if (spot && (x - u) * nx + (y - v) * ny < extent + 2) continue
        if (occupied.some(([px, py, pr, ph = 8]) => Math.abs(px - x) < pr + r && Math.abs(py - y) < ph + 8))
          continue
        occupied.push([x, y, r])
        if (!heading) {
          const k = Math.min(0.95, r / Math.abs(x - u), 8 / Math.abs(y - v))
          line(c, [point, [x + (u - x) * k, y + (v - y) * k]], color + 'a0', 0.85)
        }
        c.strokeStyle = '#070d1c'
        c.lineWidth = joint && color === col.variance ? 5 : 3
        c.strokeText(str, x, y)
        label(c, x, y, str, color)
        return
      }
    // On a narrow canvas a steep price edge can leave room for just one
    // line in the side margin. Set the value parallel to that edge.
    if (spot) {
      const angle = Math.atan2(-nx * Math.sign(ny || 1), Math.abs(ny))
      const rx = Math.abs(ny) * r + Math.abs(nx) * 6,
        ry = Math.abs(nx) * r + Math.abs(ny) * 6
      for (const gap of [14, 20, 26, 32, 10, 8]) {
        const x = u + nx * gap,
          y = v + ny * gap
        if (x < rx || x > w - rx || y < ry || y > h - ry) continue
        if (occupied.some(([px, py, pr]) => Math.abs(px - x) < pr + rx && Math.abs(py - y) < 8 + ry)) continue
        occupied.push([x, y, rx, ry])
        line(c, [point, [u + nx * (gap - 6), v + ny * (gap - 6)]], color + 'a0', 0.85)
        c.save()
        c.translate(x, y)
        c.rotate(angle)
        label(c, 0, 0, str, color)
        c.restore()
        return
      }
    }
  }
  // Reserve the 3D starting point separately from its S₀ tick on the floor.
  if (startPoint && onScreen(startPoint)) occupied.push([...startPoint, 5])
  const vMin = vol ? Math.sqrt(f.vMin) : f.vMin
  const stateName = vol ? 'Volatility σₜ' : 'Variance Vₜ'
  const xAt = t => P(t, edge),
    yAt = s => P(across, s),
    zAt = z => P(...zCorner, z)
  function floor(at, shared, name, short, color) {
    const [x, y] = at(0),
      [u, v] = at(1),
      dx = u - x,
      dy = v - y,
      len = Math.hypot(dx, dy)
    const price = joint && at === yAt
    const sign = ((dx < 0 ? -1 : 1) * down) / (len || 1),
      dir = [-dy * sign, dx * sign]
    if (price) {
      // Orient ticks away from the grid, including when t = 0 is the far edge.
      const [cx, cy] = P(0.5, 0.5)
      if (len < 1e-7) {
        dir[0] = x < cx ? -1 : 1
        dir[1] = 0
      } else if ((cx - x) * dir[0] + (cy - y) * dir[1] > 0) {
        dir[0] *= -1
        dir[1] *= -1
      }
    }
    // At the far edge, keep the scale legible against bright paths.
    const behind = price && dir[1] * down < 0
    if (behind) line(c, [at(0), at(1)], '#070d1ca8', 2.4)
    line(c, [at(0), at(1)], color + (behind ? 'bf' : '85'), 1)
    if (price && startPoint) {
      const point = at((p.spot - f.sMin) / (f.sMax - f.sMin))
      place(point, 'S₀=' + axisNumber(p.spot), color, dir, 0, 'spot')
    }
    if (len > 38) place(at(0.5), len < 110 ? short : name, color, dir, 0, 'title')
    return (t, value) => {
      if (len < 38) return
      const point = at(t),
        common = t === shared
      if (common && Math.abs(dx) > 35 && !behind) {
        const sign = (shared ? -1 : 1) * Math.sign(dx)
        c.font = plain
        place(point, value, color, [0, down], sign * (c.measureText(value).width / 2 + 9))
      } else place(point, value, color, dir)
    }
  }
  const xTick = floor(
    xAt,
    across,
    mesh ? 'Terminal price' : 'Time t (years)',
    mesh ? 'Price' : 't (yr)',
    mesh ? col.price : col.time
  )
  const yTick = floor(
    yAt,
    edge,
    joint ? 'Price Sₜ' : mesh ? 'Terminal variance' : surface ? stateName : 'Path index',
    joint ? 'Sₜ' : mesh ? 'Variance' : surface ? (vol ? 'σₜ' : 'Vₜ') : 'Path',
    joint ? col.price : density ? col.variance : col.paths
  )
  const zLength = Math.abs(zAt(1)[1] - zAt(0)[1])
  const zInk = density ? col.density : col.variance
  if ((!density || peak > 0) && zLength > 24) {
    const titleText = conditional
      ? 'Conditional density g'
      : density
        ? mesh
          ? 'Joint density f'
          : 'Density f'
        : stateName
    line(c, [zAt(0), zAt(1)], zInk + '85', 1)
    place(
      zAt(1),
      small && density ? (conditional ? 'Density g' : 'Density f') : titleText,
      zInk,
      [0, -down],
      0,
      'title'
    )
    const tickDir = joint && zAt(0)[0] > P(0.5, 0.5)[0] ? [1, 0] : [-1, 0]
    const zTick = z =>
      place(
        zAt(z),
        density ? hDensityTick(peak, f.zMin + z * (f.zMax - f.zMin)) : vLabel(vMin + z * (vm - vMin)),
        zInk,
        tickDir
      )
    zTick(1)
    if (zLength > 58) zTick(0.5)
    if (zLength > 174) {
      zTick(0.25)
      zTick(0.75)
    }
    if (zLength > 42) zTick(0)
  }
  if (mesh) {
    xTick(0, hPriceTick(f.sMin))
    xTick(1, hPriceTick(f.sMax))
  } else {
    if (tau >= 0 && tau <= 1) {
      dot(c, xAt(tau), col.time, 2.6)
      xTick(tau, 'T = ' + axisNumber(p.T))
    }
    if (Math.abs(tau) > 0.001) xTick(0, axisNumber(f.tMin))
    if (Math.abs(1 - tau) > 1e-6) xTick(1, axisNumber(f.tMax))
  }
  if (joint) {
    if (!startPoint || p.spot !== f.sMin) yTick(0, hPriceTick(f.sMin))
    if (!startPoint || p.spot !== f.sMax) yTick(1, hPriceTick(f.sMax))
    if (startPoint && onScreen(startPoint)) {
      dot(c, startPoint, '#0b1220', 5)
      dot(c, startPoint, '#fff', 3.2)
    }
  } else if (density) {
    yTick(0, vLabel(vMin))
    yTick(1, vLabel(vm))
  } else if (p.draw > 1) {
    yTick(0, '1')
    yTick(1, String(p.draw))
  }
  c.restore()
}

// Marching squares over the smoothed empirical joint law.
function hContours(c, grid, n, peak, P, f) {
  if (!peak) return
  for (const ratio of [0.05, 0.15, 0.35, 0.65]) {
    const iso = ratio * peak
    c.beginPath()
    for (let j = 0; j < n - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const k = j * n + i,
          A = grid[k],
          B = grid[k + 1],
          C = grid[k + n + 1],
          D = grid[k + n]
        let prior = null
        function edge(x, y) {
          const pt = hGridPosition(f, (i + x) / (n - 1), (j + y) / (n - 1))
          if (!prior) {
            prior = pt
            return
          }
          const seg = hClipSegment(prior, pt)
          prior = null
          if (seg) {
            c.moveTo(...P(...seg[0]))
            c.lineTo(...P(...seg[1]))
          }
        }
        if (A >= iso !== B >= iso) edge((iso - A) / (B - A), 0)
        if (B >= iso !== C >= iso) edge(1, (iso - B) / (C - B))
        if (C >= iso !== D >= iso) edge((iso - D) / (C - D), 1)
        if (D >= iso !== A >= iso) edge(0, (iso - A) / (D - A))
      }
    c.strokeStyle = lightPalette[Math.round(80 * Math.sqrt(ratio))]
    c.lineWidth = 1.45
    c.stroke()
  }
}
function hCloud(c, w, h, p, d, f, o) {
  const small = w < 500 || h < 260
  c.save()
  c.font = (small ? 10 : 12) + 'px monospace'
  c.textBaseline = 'middle'
  const varianceText = n => String(+n.toPrecision(3))
  const valueAt = u => f.vMin + (f.vMax - f.vMin) * u
  const gutter = Math.max(...[1, 0.25, 0.5, 0.75].map(t => c.measureText(varianceText(valueAt(t))).width))
  const left = Math.ceil(gutter) + 30,
    right = w - (o.margins ? Math.max(30, w * 0.145) : 30),
    bot = h - (small ? 37 : 46),
    top = o.margins ? Math.max(21, h * 0.16) : 13
  const P = (x, y) => [left + (right - left) * x, bot - (bot - top) * y]
  const divX = right - left < 235 ? 2 : 4,
    divY = bot - top < 120 ? 2 : 4
  for (let i = 0; i <= divX; i++) {
    const t = i / divX,
      [x] = P(t, 0)
    line(c, [P(t, 0), P(t, 1)], '#293a57')
    c.textAlign = 'center'
    label(c, x, bot + 12, hPriceTick(f.sMin + t * (f.sMax - f.sMin)))
  }
  for (let i = 0; i <= divY; i++) {
    const t = i / divY,
      [, y] = P(0, t)
    line(c, [P(0, t), P(1, t)], '#293a57')
    c.textAlign = 'right'
    label(c, left - 7, y, varianceText(valueAt(t)))
  }
  c.font = '500 ' + (small ? 11 : 13) + 'px system-ui'
  c.textAlign = 'center'
  label(c, (left + right) / 2, h - 10, 'Terminal price', hAxisInk.price)
  c.save()
  c.translate(10, (bot + top) / 2)
  c.rotate(-Math.PI / 2)
  label(c, 0, 0, bot - top < 104 ? 'Variance' : 'Terminal variance', hAxisInk.variance)
  c.restore()
  c.restore()
  const points = [],
    bins = 38,
    bs = new Uint32Array(bins),
    bv = new Uint32Array(bins)
  for (let i = 0; i < p.N; i++) {
    const x = (d.endS[i] - f.sMin) / (f.sMax - f.sMin),
      y = (d.endV[i] - f.vMin) / (f.vMax - f.vMin)
    if (x >= 0 && x <= 1) bs[Math.min(bins - 1, Math.floor(bins * x))]++
    if (y >= 0 && y <= 1) bv[Math.min(bins - 1, Math.floor(bins * y))]++
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) points.push([...P(x, y), o.ink(d.endV[i]), i])
  }
  if (o.margins) {
    const sx = (top - 9) / Math.max(1, ...bs),
      sy = (w - right - 9) / Math.max(1, ...bv)
    c.fillStyle = seriesA + '8d'
    for (let i = 0; i < bins; i++) {
      const [x, y] = P(i / bins, i / bins)
      c.fillRect(x, top - 4, (right - left) / bins - 1, -bs[i] * sx)
      c.fillStyle = o.ink(valueAt((i + 0.5) / bins)) + 'aa'
      c.fillRect(right + 4, y, bv[i] * sy, -(bot - top) / bins + 1)
      c.fillStyle = seriesA + '8d'
    }
  }
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = Math.min(0.85, 17 / Math.sqrt(p.N))
  for (const [x, y, color] of points) dot(c, [x, y], color, p.N > 3000 ? 1.35 : 2.05)
  c.globalAlpha = 1
  c.globalCompositeOperation = 'source-over'
  if (o.contours && p.xi > 0) {
    const { grid, peak } = HestonDensity.joint(d.endS, d.endV, f.gridS0, f.gridS1, f.gridV, 55)
    hContours(c, grid, 55, peak, P, f)
  }
  const pt = points.find(row => row[3] === o.focus)
  if (pt) {
    const [x, y] = pt
    dot(c, [x, y], '#071222', 6.4)
    dot(c, [x, y], 'white', 4)
  }
  return (x, y) => {
    let index = -1,
      best = 121
    for (const [u, v, , i] of points) {
      const dist = (x - u) ** 2 + (y - v) ** 2
      if (dist < best) {
        best = dist
        index = i
      }
    }
    return index
  }
}
