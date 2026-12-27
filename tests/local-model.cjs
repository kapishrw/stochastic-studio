// Run with node --test tests/local-model.cjs.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const script = file => fs.readFileSync(path.join(__dirname, '../dist', file), 'utf8')
const { LocalModel, HestonModel } = new Function(
  script('heston-model.js') + '\n' + script('local-model.js') + '\nreturn {LocalModel,HestonModel}'
)()
const base = {
  N: 500,
  steps: 60,
  seed: 637,
  T: 1.4,
  v0: 0.0625,
  kappa: 2,
  theta: 0.04,
  xi: 0.42,
  rho: -0.72,
  spot: 100,
  rate: 0.04,
  dividend: 0.01,
  progress: false
}
const solve = changes => LocalModel.solve({ ...base, ...changes })
const mean = values => values.reduce((s, x) => s + x, 0) / values.length
function near(actual, expected, tol) {
  assert.ok(Math.abs(actual - expected) <= tol, actual + ' differs from ' + expected + ' by more than ' + tol)
}
function gap(a, b) {
  a = a.slice().sort()
  b = b.slice().sort()
  let i = 0,
    j = 0,
    d = 0
  while (i < a.length || j < b.length) {
    const x = Math.min(a[i] ?? Infinity, b[j] ?? Infinity)
    while (a[i] <= x) i++
    while (b[j] <= x) j++
    d = Math.max(d, Math.abs(i / a.length - j / b.length))
  }
  return d
}

test('uses every Heston outcome and independent reproducible local innovations', () => {
  const p = { ...base, draw: 1 },
    a = LocalModel.solve(p)
  assert.deepEqual(a.endH, HestonModel.simulate(p).endS)
  assert.equal(a.endL.length, p.N)
  assert.notDeepEqual(a.endH, a.endL)
  assert.equal(a, solve({ draw: 250, strike: 130, orbit: 40 }))
  const sample = a.local(p.T, 100)
  p.v0 = 0.2
  const b = solve({ seed: base.seed + 1 })
  assert.notDeepEqual(a.endH, b.endH)
  assert.notDeepEqual(a.endL, b.endL)
  const replay = solve()
  assert.deepEqual(replay.endH, a.endH)
  assert.deepEqual(replay.endL, a.endL)
  assert.equal(a.local(base.T, 100), sample)
})

test('fixed time progression preserves previous fits, including before a partial final step', () => {
  const long = solve({ progress: true, T: 3 })
  const short = solve({ progress: true, T: 0.735 })
  assert.equal(short.dt, 3 / base.steps)
  assert.equal(short.steps, 15)
  assert.equal(short.times.at(-1), 0.735)
  assert.deepEqual(short.times.slice(0, -1), long.times.slice(0, 15))
  for (const t of short.times.slice(0, -1)) {
    assert.deepEqual(short.support(t), long.support(t))
    near(short.local(t, 102), long.local(t, 102), 1e-12)
  }
  const scaled = solve({ T: 3 })
  assert.deepEqual(long.endH, scaled.endH)
  assert.deepEqual(long.endL, scaled.endL)
  const tiny = solve({ progress: true, T: 0.02 })
  assert.deepEqual(tiny.times, [0, 0.02])
  const other = solve({ T: 0.735 })
  assert.equal(other.steps, base.steps)
  assert.equal(other.dt, 0.735 / base.steps)
  assert.equal(other.times.at(-1), 0.735)
})

test('deterministic variance is exact at every time and GBM matches expected integrated variance', () => {
  const p = { ...base, N: 2400, T: 0.82, xi: 0, progress: true }
  const d = solve(p),
    area = HestonModel.meanArea(p)
  near(d.sigma ** 2 * p.T, area, 1e-14)
  assert.equal(solve({ ...p, xi: 0.7 }).sigma, d.sigma)
  near(solve({ ...p, v0: p.theta }).sigma, Math.sqrt(p.theta), 1e-14)
  for (const t of [0, 0.013, 0.48, p.T])
    for (const s of [0, 60, 100, 110, 1000]) {
      near(d.variance(t, s), HestonModel.meanV(p, t), 1e-14)
      near(d.local(t, s), Math.sqrt(HestonModel.meanV(p, t)), 1e-14)
    }
  // Altering rho rotates the original shocks but has no influence on the
  // projected deterministic variance, or on the separate local stream.
  assert.deepEqual(d.endL, solve({ ...p, rho: 1 }).endL)
  for (const end of [d.endH, d.endL]) {
    const log = end.map(s => Math.log(s / p.spot)),
      m = mean(log)
    near(m, (p.rate - p.dividend) * p.T - 0.5 * area, 4 * Math.sqrt(area / p.N))
    near(mean(log.map(x => (x - m) ** 2)), area, 5 * area * Math.sqrt(2 / p.N))
  }
})

test('the fitted skew rotates with correlation and its support stays finite at the extremes', () => {
  const down = solve({ rho: -0.85, N: 1200 }),
    up = solve({ rho: 0.85, N: 1200 })
  assert.ok(down.local(1, 80) > down.local(1, 120))
  assert.ok(up.local(1, 80) < up.local(1, 120))
  assert.notDeepEqual(down.endL, up.endL)
  for (const rho of [-1, 1]) {
    const d = solve({ rho, xi: 1.2, kappa: 0.2, v0: 0.001, theta: 0.005, T: 3 })
    assert.deepEqual(d.support(0), [base.spot, base.spot])
    for (const prices of [d.endH, d.endL]) assert.ok(prices.every(x => x > 0 && Number.isFinite(x)))
    for (const t of d.times.slice(1)) {
      const [l, h] = d.support(t)
      assert.ok(l > 0 && h > l && Number.isFinite(h))
      assert.equal(d.local(t, 0), d.local(t, 1e-10))
      assert.equal(d.local(t, 1e10), d.local(t, Infinity))
      for (const s of [0, l, base.spot, h, Infinity]) {
        const vol = d.local(t, s)
        assert.ok(vol >= 0 && Number.isFinite(vol))
      }
    }
  }
})

test('empirical CDFs and European calls are close for a regular Heston calibration', () => {
  const p = { ...base, N: 5000, steps: 120 }
  const d = solve(p)
  assert.ok(gap(d.endH, d.endL) < 0.04)
  near(mean(d.endH.map(x => d.variance(p.T, x))), HestonModel.meanV(p), 0.004)
  for (const k of [80, 100, 120]) {
    const call = end => Math.exp(-p.rate * p.T) * mean(end.map(x => Math.max(0, x - k)))
    near(call(d.endL), call(d.endH), 1)
  }
})
