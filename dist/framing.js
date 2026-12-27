// The same phase convention drives playback and the one-time preview of the
// loop. Duration changes speed, while relative cycle counts change the fit.
function sweepPosition(row, u) {
  if (row.lo === row.hi) return row.lo
  return row.lo + (row.hi - row.lo) * (0.5 + 0.5 * Math.cos(row.phase + 2 * Math.PI * u * row.cycles))
}
function sweepFootprint(x, y) {
  const row = flight?.rows.yaw
  if (!row) return x * Math.abs(Math.cos(yaw)) + y * Math.abs(Math.sin(yaw))
  const offset = flight.orbitOffset || 0
  const lo = (row.lo * Math.PI) / 180 + offset,
    hi = (row.hi * Math.PI) / 180 + offset
  const peak = Math.atan2(y, x)
  for (const a of [peak, -peak])
    if (a + Math.PI * Math.ceil((lo - a) / Math.PI) <= hi) return Math.hypot(x, y)
  const span = a => x * Math.abs(Math.cos(a)) + y * Math.abs(Math.sin(a))
  return Math.max(span(lo), span(hi))
}
// Bound the vertical projection for the entire elevation sweep. For a point
// within the box, y = depth sin(pitch) − height cos(pitch). Include interior
// extrema so the scale stays fixed, including when the camera goes underneath.
function elevationExtent(depth, above, below = 0) {
  const row = flight?.rows.pitch
  const size = a => depth * Math.abs(Math.sin(a)) + Math.max(above * Math.cos(a), -below * Math.cos(a))
  if (!row || row.lo === row.hi) return size(pitch)
  const offset = flight.elevationOffset || 0,
    tau = 2 * Math.PI
  const lo = (row.lo * Math.PI) / 180 + offset,
    hi = (row.hi * Math.PI) / 180 + offset
  let bound = Math.max(size(lo), size(hi))
  for (const z of [above, -below]) {
    const angle = Math.atan2(depth, z)
    for (const a of [angle, -angle]) {
      if (a + tau * Math.ceil((lo - a) / tau) <= hi) bound = Math.max(bound, Math.hypot(depth, z))
    }
  }
  return bound
}
// Find the largest a*t + b*sqrt(t) over the visible path, including any
// interior turning point in sqrt(t) when drift and volatility oppose.
function pathBound(a, b, T) {
  const t = a < 0 && b > 0 ? Math.min(T, (b / (2 * a)) ** 2) : T
  return Math.max(0, a * t + b * Math.sqrt(t))
}
function planFrame(f) {
  if (globalThis.localVol) return lvFrame(f.rows)
  if (numeraire) return nuFrame(f.rows)
  if (heston) return hFrame(f.rows)
  const tracks = Object.entries(f.rows).filter(([k]) => k in v)
  const range = k => (f.rows[k] ? [f.rows[k].lo, f.rows[k].hi] : [v[k], v[k]])
  const horizon = range(gbm ? 'years' : 'T')[1]
  const result = { horizon, R: 0, tail: 3.4, minSD: Infinity, maxTilt: 0, low: 0, high: 0 }
  const steps = Math.max(96, ...tracks.map(([, r]) => r.cycles * 72))
  const at = { ...v },
    log = gbm && mode === 2 && !gbScale
  if (log) result.low = Infinity
  const equal = gir && !mode && $('weight').value === 'equal'
  const reflecting = ref && (f.rows.angle?.hi ?? theta) > 0
  function inspect(u) {
    for (const [key, row] of tracks) at[key] = sweepPosition(row, u)
    if (gbm) {
      const { spot: S, vol: s, years: T, strike: K, morph: a } = at
      if (mode === 4) return
      const b = (mode === 3 ? at.rate : at.drift) - (s * s) / 2
      const width = mode < 2 ? 1.82 : log ? 2.85 : mode === 3 ? 2.53 : 2.26
      const high = pathBound(b, width * s, T),
        low = -pathBound(-b, 2.5 * s, T)
      // Use a central band rather than letting one simulated tail set the
      // scale. Out-of-range samples still contribute to all estimates.
      if (mode < 2) {
        const map = l => S * (1 + (a < 1e-7 ? l : Math.expm1(a * l) / a))
        result.high = Math.max(result.high, S * 1.09, map(Math.min(high, 1.92)))
        result.low = Math.min(result.low, map(low))
      } else {
        result.high = Math.max(
          result.high,
          S * 1.08,
          S * Math.exp(log ? high : Math.min(high, 2.45)),
          mode === 3 ? K * 1.09 : 0
        )
        if (log) result.low = Math.min(result.low, S * Math.exp(low))
      }
    } else {
      const { T, tilt, x, mu, s } = at,
        root = Math.sqrt(T)
      if (ref) {
        result.R = Math.max(result.R, (reflecting ? 3.95 : 3.6) * root, Math.abs(x) + 0.45 * root)
        result.tail = Math.max(result.tail, Math.abs(x) / root + 0.5)
      } else if (gir) {
        const d = equal ? 0 : Math.abs(tilt)
        result.maxTilt = Math.max(result.maxTilt, d)
        result.R = Math.max(result.R, d * T + 3.6 * root)
      } else {
        result.R = Math.max(result.R, Math.abs(mu) * T + 4 * s * root)
        result.minSD = Math.min(result.minSD, s * root)
      }
    }
  }
  // Sample the simultaneous settings, including each exact reversal. Taking
  // every independent maximum together can leave most of the canvas empty.
  for (let i = 0; i < steps; i++) inspect(i / steps)
  for (const [, r] of tracks)
    for (let j = 1; j <= 2 * r.cycles; j++) inspect((j * Math.PI - r.phase) / (2 * Math.PI * r.cycles))
  result.R *= 1.003
  result.high *= 1.014
  result.low *= result.low < 0 ? 1.012 : 0.988
  if (gbm && mode === 4) {
    // At the minimum maturity there is only one slice and no time span.
    result.horizon = horizon > 0.02 ? horizon : gbInputs.years[2]
  }
  if (gbm && gb3d() && !f.boundsOnly && !(f.rows.pitch?.lo < f.rows.pitch?.hi))
    result.profile = gbProjectedFit(f, result, steps)
  return result
}
// Measure the occupied part of the volume, including the tall ridge near
// t=0. A box as tall as the peak at all four corners wastes vertical space.
function gbProjectionKey() {
  return [
    pitch,
    flight?.rows.yaw ? 'orbit' + (flight.orbitOffset || 0) : yaw,
    mode === 4 ? gbGreek : mode === 0 ? gbLayer : mode,
    mode === 4 || gbProgress
  ].join('|')
}
function gbProjectedFit(f, fit, steps) {
  const { horizon } = fit,
    greek = mode === 4
  const sp = Math.sin(pitch),
    cp = Math.cos(pitch),
    depth = sweepFootprint(0.71, 0.86) * Math.abs(sp)
  let top = -depth,
    bottom = depth
  const maxS = customRange('spot')[1],
    maxV = customRange('vol')[1]
  const lo = greek ? Math.min(25, customRange('strike')[0] * 0.45) : fit.low
  const hi = greek ? Math.max(190, customRange('strike')[1] * 1.6, 1.3 * maxS) : fit.high
  const unit = greek ? gbGreekUnit(hi, maxV, customRange('strike')[0], customRange('vol')[0]) : 1
  const at = { ...v },
    rows = Object.entries(f.rows).filter(([key]) => key in v)
  const probes = Math.max(48, Math.ceil(steps / 3))
  for (let i = 0; i < probes; i++) {
    const u = i / probes
    for (const [k, row] of rows) at[k] = sweepPosition(row, u)
    const ang = f.rows.yaw ? (sweepPosition(f.rows.yaw, u) * Math.PI) / 180 : yaw
    const ca = Math.cos(ang),
      sa = Math.sin(ang)
    const { spot: S, years: T, morph: a, vol: s, drift: m, rate: r, strike: K } = at
    const first = greek ? 0.02 : gbProgress ? Math.min(T, 1 / 24) : T / 48
    function include(t, p, z) {
      const y = (p - lo) / (hi - lo)
      if (y < 0 || y > 1) return
      const x = ((greek ? (t - 0.02) / (horizon - 0.02) : t / horizon) - 0.5) * 1.72
      const v = ((0.5 - y) * 1.42 * ca - x * sa) * sp - z * cp
      top = Math.min(top, v)
      bottom = Math.max(bottom, v)
    }
    for (let j = 0; j <= 12; j++) {
      const t = first + (T - first) * (j / 12) ** 2
      if (greek) {
        const add = p => {
          const g = gbBS(p, K, r, s, t)[gbGreek]
          include(t, p, 0.81 * Math.sign(g) * Math.sqrt(Math.abs(g) / unit))
        }
        add(lo)
        add(hi)
        add(K)
        add(S)
        for (let q = -4; q <= 4; q++) add(K * Math.exp(-(r + 1.5 * s * s) * t + (q * s * Math.sqrt(t)) / 2))
      } else if (mode !== 0 || gbLayer !== 1) {
        const sd = s * Math.sqrt(t)
        for (let b = -8; b <= 8; b++) {
          const q = b * 0.5 - a * sd,
            x = (m - 0.5 * s * s) * t + q * sd
          const price = S * (1 + (a < 1e-7 ? x : Math.expm1(a * x) / a))
          const density = pdf(q) / (sd * S * Math.exp(a * x))
          include(t, price, 0.93 * Math.tanh(0.66 * Math.sqrt(density * maxS * maxV * Math.sqrt(horizon))))
        }
      }
    }
  }
  return { key: gbProjectionKey(), top: top - 0.035, bottom: bottom + 0.035 }
}
function gbFraming(w, h, up, down, profile) {
  const width = sweepFootprint(0.86, 0.71),
    depth = sweepFootprint(0.71, 0.86)
  const measured = profile?.key === gbProjectionKey()
  const top = measured ? profile.top : -elevationExtent(depth, up, down)
  const bottom = measured ? profile.bottom : elevationExtent(depth, down, up)
  const mx = w < 500 ? 32 : 46,
    my = h < 250 ? 21 : 30
  let sx = (w - 2 * mx) / (width * 2),
    sy = (h - 2 * my) / Math.max(0.4, bottom - top)
  sx = Math.min(sx, sy * 1.62)
  sy = Math.min(sy, sx * 1.2)
  return {
    sx: sx * zoom,
    sy: sy * zoom,
    cx: w * (0.5 + panX),
    cy: h * (0.5 + panY) - 0.5 * (top + bottom) * sy * zoom
  }
}
