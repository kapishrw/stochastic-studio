// Canvas primitives and shared axes for 2D paths and 3D surfaces.
// Navigation and gesture state live in studio.js. These functions only draw.
function line(c, pts, color, width = 1, fill) {
  c.beginPath()
  for (let p of pts) c.lineTo(...p)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
function dot(c, p, color, r) {
  c.fillStyle = color
  c.beginPath()
  c.arc(...p, r, 0, Math.PI * 2)
  c.fill()
}
function label(c, x, y, s, color = '#a8b3d0') {
  c.fillStyle = color
  c.fillText(s, x, y)
}
// A tick is a coordinate; only the initial point and active horizon carry values.
const axisNumber = x => String(Number(x.toFixed(3)))
const tickNumber = x =>
  Math.abs(x) >= 100
    ? String(Math.round(x))
    : Math.abs(x) < 0.1 && x !== 0
      ? String(Number(x.toPrecision(2)))
      : String(Number(x.toFixed(2)))
const horizonLabel = (t, years = false) => {
  const value = axisNumber(t)
  return 'T = ' + value + (years ? (value === '1' ? ' year' : ' years') : '')
}

function horizonReadout(c, right, y, T, years, color = accent) {
  c.save()
  c.textAlign = 'left'
  const width = c.measureText(years ? 'T = 0.000 years' : 'T = 0.000').width
  label(c, Math.max(4, right - width), y, horizonLabel(T, years), color)
  c.restore()
}
// Sample the projected curves into a small mask so annotations can avoid bright peaks.
function curveMask(w, h) {
  const cols = Math.ceil(w / 6),
    cells = new Uint8Array(cols * Math.ceil(h / 6))
  return {
    add(pts) {
      for (let i = 0; i < pts.length; i += 2) {
        const [x, y] = pts[i]
        if (x >= 0 && x < w && y >= 0 && y < h) cells[Math.floor(y / 6) * cols + Math.floor(x / 6)] = 1
      }
    },
    touches(x, y, r) {
      for (let j = Math.max(0, Math.floor((y - 9) / 6)); j <= (y + 9) / 6; j++) {
        for (let i = Math.max(0, Math.floor((x - r) / 6)); i < cols && i <= (x + r) / 6; i++)
          if (cells[j * cols + i]) return true
      }
      return false
    }
  }
}
function axisLetter(c, x, y, symbol, w, color = '#e1ebff') {
  c.save()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = w < 500 ? 'italic 600 14px serif' : 'italic 600 17px serif'
  c.shadowColor = '#06080f'
  c.shadowBlur = 3
  label(c, x, y, symbol, color)
  c.restore()
}
function floorLabels(
  c,
  w,
  h,
  {
    at,
    lo,
    hi,
    symbol,
    T,
    end,
    timeEdge = end,
    initial = 0,
    years = false,
    valuation,
    mask,
    tMin,
    tMax,
    greekMotion = false,
    height
  }
) {
  const crop = tMin !== undefined && tMax !== undefined
  const showT = !crop || (T >= tMin && T <= tMax)
  const showStart =
    (!greekMotion || movingInput('spot')) &&
    (!crop || (initial >= lo && initial <= hi && (!!valuation || tMin === 0)))
  const asTime = t => plotNumber(t) + (years ? (t === 1 ? ' year' : ' years') : '')
  const stateTick = crop ? plotNumber : tickNumber
  const ink = '#9fe5ff',
    time = '#ffda94',
    zero = at(lo),
    cap = at(hi),
    spots = []
  const orbit =
    !greekMotion &&
    flightRunning &&
    (flight.rows.yaw?.lo < flight.rows.yaw?.hi || flight.rows.pitch?.lo < flight.rows.pitch?.hi)
  const points = orbit ? null : chartLayout(w, h)
  const movingT = movingInput(years ? 'years' : 'T')
  c.save()
  c.font = (w < 500 ? '10' : '12') + 'px monospace'
  c.textAlign = 'center'
  if (greekMotion) {
    c.shadowColor = '#06080f'
    c.shadowBlur = 3
    if (movingT || !showT) {
      const r = c.measureText('T = 0.000 years').width / 2
      spots.push([w - 12 - r, h - 13, r + 2])
    }
  }
  const inView = ([x, y]) => x >= 0 && x <= w && y >= 0 && y <= h
  const unit = ([x, y]) => {
    const n = Math.hypot(x, y) || 1
    return [x / n, y / n]
  }
  const [vx, vy] = unit([cap[0] - zero[0], cap[1] - zero[1]])
  const [tx, ty] = unit([timeEdge[0] - zero[0], timeEdge[1] - zero[1]])
  // Treat the vertical shaft as an obstacle as well as its caption. This
  // matters most looking along time, when an endpoint sits directly above it.
  let shaft
  const touchesHeight = (x, y, r) =>
    shaft && Math.abs(x - shaft.x) < r + 4 && y > shaft.top - 8 && y < shaft.bottom + 8
  const side = vx * ty - vy * tx >= 0 ? 1 : -1
  const outward = [side * vy, -side * vx],
    below = [-side * ty, side * tx]
  // The two outward normals define the exterior of the projected grid. Allow
  // for the whole text box, including when labels must shift at a screen edge.
  const upper = [-below[0], -below[1]],
    near = [-outward[0], -outward[1]]
  function mark(id, pt, text, dir, color = ink, gap = 7) {
    if (!inView(pt)) return
    const r = c.measureText(text).width / 2 + 2
    const extent = ([a, b]) => r * Math.abs(a) + 7 * Math.abs(b)
    // The low spot tick and far maturity share a corner. Keep the maturity
    // on its own side as the camera turns, avoiding a jump between slots.
    const corner = greekMotion && vx * tx < 0 && (id === 'firstTime' || (id === 'horizon' && T === tMax))
    const anchorX = pt[0] + (corner ? Math.sign(tx) * (r + 7) : 0)
    const distance = extent(dir) + gap
    const outside = (x, y, p, n) => (x - p[0]) * n[0] + (y - p[1]) * n[1] >= extent(n) + 2
    let pick = points.get(id)
    const locked = !!pick
    search: for (let move = 0; !locked && move <= 130; move += 9) {
      for (const shift of [0, 13, -13, 26, -26, 42, -42, 60, -60]) {
        const x = Math.max(r + 2, Math.min(w - r - 2, anchorX + dir[0] * (distance + move) - dir[1] * shift))
        const y = Math.max(10, Math.min(h - 10, pt[1] + dir[1] * (distance + move) + dir[0] * shift))
        if (
          !outside(x, y, zero, outward) &&
          !outside(x, y, zero, below) &&
          !outside(x, y, cap, upper) &&
          !(valuation && outside(x, y, timeEdge, near))
        )
          continue
        if (
          touchesHeight(x, y, r) ||
          spots.some(([a, b, k]) => Math.abs(a - x) < r + k && Math.abs(b - y) < 16)
        )
          continue
        const score =
          Math.hypot(x - anchorX, y - pt[1]) + Math.abs(shift) * 0.35 + (mask?.touches(x, y, r) ? 90 : 0)
        if (!pick || score < pick.score) pick = { x, y, score }
        if (score <= distance + move + 1) break search
      }
    }
    if (!pick) {
      if (text.includes('₀=')) mark(id, pt, symbol + '₀', dir, color)
      return
    }
    points.set(id, pick)
    const { x, y } = pick
    spots.push([x, y, r])
    const dist = Math.hypot(x - pt[0], y - pt[1])
    if (dist > distance + 7 && dist < Math.max(74, Math.hypot(w, h) * 0.18)) {
      const k = Math.min((r + 1) / Math.abs(x - pt[0]), 9 / Math.abs(y - pt[1]))
      line(c, [pt, [x + k * (pt[0] - x), y + k * (pt[1] - y)]], color + '99', 0.8)
    }
    if (id === 'maturity' || id === 'spotAxis') {
      axisLetter(c, x, y, text, w, color)
      return
    }
    // A longer number during a drag must still fit its reserved margin.
    const room = 2 * Math.min(x - 2, w - x - 2)
    if (locked && room < r * 2) {
      c.fillStyle = color
      c.fillText(text, x, y + 4, Math.max(1, room))
    } else label(c, x, y + 4, text, color)
  }
  function tick(id, pt, text) {
    line(c, [pt, [pt[0] + outward[0] * 4, pt[1] + outward[1] * 4]], ink, 1)
    mark(id, pt, text, outward)
  }
  line(c, [cap, zero], ink + 'cc', 1.25)
  line(c, [zero, timeEdge], time + 'cc', 1.25)
  // On the outer edge show the direction of the plotted height. A direction
  // marker avoids suggesting a common numerical scale for transformed surfaces.
  if (height) {
    const { name, rise, density } = height
    const color = density ? '#8ef0c7' : '#d5bdff'
    const far = [cap[0] + timeEdge[0] - zero[0], cap[1] + timeEdge[1] - zero[1]]
    const [x, y] = [zero, cap, timeEdge, far].sort((a, b) => a[0] - b[0])[0]
    const sign = Math.sign(rise),
      room = sign < 0 ? y - (orbit && x < 160 ? 26 : 0) : h - y
    const length = Math.min(Math.abs(rise), room - 26)
    const r = c.measureText(name).width / 2 + 2
    if (inView([x, y]) && length > 32) {
      const tip = y + sign * length,
        tx = Math.max(r + 4, Math.min(w - r - 4, x)),
        ty = tip + sign * 13
      shaft = { x, top: Math.min(tip, y), bottom: Math.max(tip, y) }
      line(
        c,
        [
          [x, y],
          [x, tip]
        ],
        color + 'b8',
        1.2
      )
      line(
        c,
        [
          [x - 3, tip - sign * 6],
          [x, tip],
          [x + 3, tip - sign * 6]
        ],
        color,
        1.25
      )
      label(c, tx, ty + 4, name, color)
      spots.push([tx, ty, r])
    }
  }
  const start = showStart && at(initial)
  if (showStart && valuation) {
    // A tick on the S scale is a reference, not another observed spot.
    line(c, [start, [start[0] + outward[0] * 5, start[1] + outward[1] * 5]], ink, 1.2)
    if (showT) {
      dot(c, valuation, '#090e1b', 3.6)
      dot(c, valuation, '#e4ecff', 2.1)
    }
  } else if (showStart) {
    dot(c, start, '#0b1220', 5)
    dot(c, start, '#fff', 3.2)
  }
  if (showT) dot(c, end, time, 3)
  // A rotating grid has no stationary tick locations. Keep the two colored
  // anchors and read their values in the margins until the orbit pauses.
  if (orbit) {
    c.textAlign = 'left'
    if (crop) {
      label(c, 12, 17, symbol + ' ∈ [' + stateTick(lo) + ', ' + stateTick(hi) + ']', ink)
      label(
        c,
        12,
        h - 9,
        't ∈ [' + plotNumber(tMin) + ', ' + plotNumber(tMax) + ']' + (years ? ' years' : ''),
        time
      )
    } else label(c, 12, 17, symbol + '₀ = ' + axisNumber(initial), ink)
    if (!crop || w > 355) horizonReadout(c, w - 12, h - 9, T, years, time)
    c.restore()
    return
  }
  if (showStart && valuation && movingInput('spot')) {
    c.save()
    c.textAlign = 'left'
    label(c, 12, 17, symbol + '₀ = ' + axisNumber(initial), ink)
    c.restore()
  } else if (showStart) mark('origin', start, symbol + '₀=' + axisNumber(initial), outward, ink, 10)
  if (movingT || !showT) horizonReadout(c, w - 12, h - 9, T, years, time)
  else mark('horizon', end, horizonLabel(T, years), below, time, 10)
  if (!crop || !showStart || hi !== initial) tick('upper', cap, stateTick(hi))
  if (crop ? !showStart || lo !== initial : (lo < 0 && initial === 0) || lo > 0)
    tick('lower', zero, stateTick(lo))
  if (initial > 0 && lo <= 0 && (!crop || (lo < 0 && hi > 0))) tick('zero', at(0), '0')
  if (crop) {
    const first = valuation ? tMax : tMin,
      last = valuation ? tMin : tMax
    if (movingT || T !== first) mark('firstTime', zero, asTime(first), below, time)
    if (movingT || T !== last) mark('lastTime', timeEdge, asTime(last), below, time)
  } else if (valuation && (movingT || T > 0.02)) mark('nearExpiry', timeEdge, '0.02 years', near, time)
  const middle = edge => [(zero[0] + edge[0]) / 2, (zero[1] + edge[1]) / 2]
  if (greekMotion || Math.hypot(timeEdge[0] - zero[0], timeEdge[1] - zero[1]) > 65) {
    mark('maturity', middle(timeEdge), valuation ? 'τ' : 't', below, time, 12)
  }
  if (greekMotion) {
    mark('spotAxis', middle(cap), symbol, outward, ink, 12)
    c.restore()
    return
  }
  const prior = points.get('letter')
  if (prior) axisLetter(c, prior.x, prior.y, symbol, w, ink)
  else {
    // Follow a point high on the projected value axis. If the surface
    // rises past that edge, slide the letter just clear of its silhouette.
    const length = Math.hypot(cap[0] - zero[0], cap[1] - zero[1])
    const gap = Math.min(26, Math.max(17, length / 8))
    const sx = zero[0] + vx * length * 0.73 + outward[0] * gap
    const sy = zero[1] + vy * length * 0.73 + outward[1] * gap
    let best = null
    for (const shift of [0, -10, 10, -20, 20, -30, 30, -40, 40, -50, 50, -60, 60]) {
      const u = 0.73 * length + shift
      if (u < 0 || u > length) continue
      for (let move = 0; move <= Math.min(84, Math.max(h < 235 ? 55 : 0, 0.4 * length)); move += 4) {
        const x = sx + vx * shift + Math.sign(outward[0]) * move
        const y = sy + vy * shift
        if (x < 9 || x > w - 9 || y < 11 || y > h - 11) continue
        if (
          touchesHeight(x, y, 9) ||
          spots.some(([a, b, r]) => Math.abs(a - x) < r + 25 && Math.abs(b - y) < 22)
        )
          continue
        const score =
          Math.hypot(x - sx, y - sy) + Math.abs(shift) * 0.25 + (mask?.touches(x, y, 10) ? 150 : 0)
        if (!best || score < best.score) best = { x, y, score }
        if (score < 150) break
      }
    }
    if (!best || best.score >= 150) {
      // On a short, foreshortened edge, move out from the axis itself.
      for (let gap = 26; gap <= 66; gap += 4) {
        const x = zero[0] + vx * length * 0.74 + outward[0] * gap
        const y = zero[1] + vy * length * 0.74 + outward[1] * gap
        if (x < 10 || x > w - 10 || y < 10 || y > h - 10 || mask?.touches(x, y, 10)) continue
        if (
          touchesHeight(x, y, 9) ||
          spots.some(([a, b, r]) => Math.abs(a - x) < r + 15 && Math.abs(b - y) < 18)
        )
          continue
        best = { x, y }
        break
      }
    }
    if (best) {
      points.set('letter', best)
      axisLetter(c, best.x, best.y, symbol, w, ink)
    } else mark('fallback', cap, symbol, upper, ink, 24)
  }
  c.restore()
}
function timeTick(c, w, h, x, y, T, years = false, axisEnd = w - 9) {
  const text = horizonLabel(T, years),
    half = c.measureText(text).width / 2 + 4
  c.save()
  line(
    c,
    [
      [x, y],
      [x, y + 5]
    ],
    accent,
    1.3
  )
  const baseline = Math.min(h - 4, y + 18)
  if (movingInput(years ? 'years' : 'T')) {
    dot(c, [x, y], accent, 3)
    horizonReadout(c, axisEnd, baseline, T, years)
  } else {
    c.textAlign = 'center'
    label(c, Math.min(w - half, Math.max(half, x)), baseline, text, accent)
  }
  c.restore()
}
function pathAxes(c, W, H, X, Y, R, T, symbol, range) {
  if (range) {
    const { lo, hi, tMin, tMax } = range
    const x = X(tMin / T),
      right = X(tMax / T),
      top = Y(hi),
      base = Y(lo),
      zero = Y(0)
    c.save()
    c.font = (W < 500 ? '10' : '11') + 'px monospace'
    c.textAlign = 'right'
    line(
      c,
      [
        [x, top],
        [x, base],
        [right, base]
      ],
      '#8198bb90',
      0.8
    )
    c.fillStyle = '#b4c2de'
    for (const y of [lo, hi]) c.fillText(plotNumber(y), x - 5, Y(y) + 4, Math.max(1, x - 8))
    if (zero > top + 14 && zero < base - 14)
      label(c, x - 5, zero + 4, tMin === 0 ? symbol + '₀=0' : '0', '#d9e3f7')
    if (tMin === 0 && lo <= 0 && hi >= 0) dot(c, [x, zero], '#fff', 2.8)
    axisLetter(c, x - 12, Math.max(10, top - 15), symbol, W)
    const moving = movingInput('T'),
      visible = T >= tMin && T <= tMax
    c.textAlign = 'center'
    for (const t of [tMin, tMax]) {
      if (visible && !moving && Math.abs(X(1) - X(t / T)) < 50) continue
      label(c, X(t / T), Math.min(H - 4, base + 18), plotNumber(t))
    }
    if (visible) {
      if (moving) dot(c, [X(1), base], accent, 3)
      else timeTick(c, W, H, X(1), base, T)
    }
    if (moving || !visible) horizonReadout(c, ref ? W - 92 : W - 7, gir ? H - 4 : 14, T, false)
    c.restore()
    return
  }
  const x = X(0),
    y = Y(0),
    base = Y(-R)
  c.save()
  c.font = (W < 500 ? '10' : '11') + 'px monospace'
  c.textAlign = 'right'
  line(
    c,
    [
      [x, Y(R)],
      [x, base],
      [X(1), base]
    ],
    '#8198bb90',
    0.8
  )
  c.fillStyle = '#b4c2de'
  for (const a of [-R, R]) c.fillText(tickNumber(a), x - 5, Y(a) + 4, x - 8)
  label(c, x - 5, y + 4, symbol + '₀=0', '#d9e3f7')
  axisLetter(c, x - 12, Math.max(10, Y(R) - 15), symbol, W)
  dot(c, [x, y], '#fff', 2.8)
  timeTick(c, W, H, X(1), base, T)
  c.restore()
}
