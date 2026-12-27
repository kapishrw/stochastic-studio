const { test } = require('node:test')
const assert = require('node:assert/strict')
const js = ['model', 'density', 'conditional']
  .map(file => require('node:fs').readFileSync(require.resolve('../dist/heston-' + file + '.js'), 'utf8'))
  .join('\n')
const { simulate, joint, build, area } = new Function(
  js + '\nreturn {...HestonModel,...HestonDensity,...HestonConditional}'
)()
const defaults = {
  N: 1500,
  draw: 0,
  steps: 120,
  seed: 637,
  T: 1.4,
  v0: 0.0625,
  kappa: 2,
  theta: 0.04,
  xi: 0.42,
  rho: -0.72,
  spot: 100,
  rate: 0.04,
  dividend: 0.01
}
function sample(options = {}) {
  return simulate({ ...defaults, ...options })
}
function close(a, b, tol = 1e-10) {
  assert.ok(Math.abs(a - b) <= tol, `${a} differs from ${b}`)
}
function valid(x, row) {
  const { pdf, mean, sd, q10, q50, q90, peak } = row
  assert.equal(x.length, pdf.length)
  assert.ok(pdf.every(p => p >= 0 && Number.isFinite(p)))
  let mass = 0
  for (let i = 1; i < x.length; i++) mass += (pdf[i] + pdf[i - 1]) * (x[i] - x[i - 1]) * 0.5
  close(mass, 1, 1e-8)
  assert.ok(x[0] <= q10 && q10 <= q50 && q50 <= q90 && q90 <= x.at(-1))
  assert.ok(x[0] <= mean && mean <= x.at(-1) && sd >= 0 && Number.isFinite(sd))
  close(peak, Math.max(...pdf))
}
test('Heston slices, percentile groups and unconditional overlays have unit area in either direction', () => {
  const d = sample(),
    saved = d.endS.slice()
  for (const reverse of [false, true]) {
    const m = build(d, reverse)
    assert.equal(m, build(d, reverse))
    assert.equal(m.status, 'ok')
    assert.equal(m.n, defaults.N)
    assert.equal(m.rows.length, 49)
    assert.equal(m.x.length, 81)
    close(m.rows[0].level, m.lo)
    close(m.rows.at(-1).level, m.hi)
    close(m.peak, Math.max(...m.rows.map(r => r.peak)))
    const levels = (reverse ? d.endS : d.endV).slice().sort()
    close(m.quantile(50), (levels[749] + levels[750]) / 2)
    for (const row of m.rows) valid(m.x, row)
    for (const p of [1, 10, 25, 50, 90, 99]) {
      const selected = m.percentile(p)
      valid(m.x, selected)
      assert.equal(selected.level, m.quantile(p))
      assert.deepEqual(selected, m.slice(selected.level))
    }
    for (const [a, b] of [
      [0, 10],
      [45, 55],
      [90, 100],
      [0, 100]
    ]) {
      const band = m.band(a, b)
      valid(m.x, band)
      close(band.count, (m.n * (b - a)) / 100)
    }
    assert.equal(m.band(0, 100), m.unconditional)
    assert.equal(m.slice(m.lo - 0.1), null)
    assert.equal(m.slice(m.hi + 0.1), null)
    assert.equal(m.band(50, 20), null)
    assert.equal(m.quantile(102), null)
  }
  assert.deepEqual(d.endS, saved)
})
test('Intermediate slices divide the interpolated joint by its matching trapezoidal marginal', () => {
  const d = sample()
  const s = build(d),
    v = build(d, true)
  const n = s.x.length
  close(v.x[0], 0)
  const { grid } = joint(d.endS, d.endV, s.x[0], s.x.at(-1), v.x.at(-1), n)
  for (const [m, y, reverse] of [
    [s, v.x, false],
    [v, s.x, true]
  ]) {
    const p = m.quantile(58)
    const k = (p - y[0]) / (y[1] - y[0]),
      i = Math.floor(k)
    assert.ok(k - i > 0.001 && k - i < 0.999)
    const j = (x, y) => grid[reverse ? x * n + y : y * n + x]
    const row = m.slice(p)
    let integral = 0
    for (let x = 0; x < n; x++) {
      const expected = j(x, i) * (i + 1 - k) + j(x, i + 1) * (k - i)
      close(row.pdf[x] * row.marginal, expected)
      integral += expected * (x === 0 || x === n - 1 ? 0.5 : 1)
    }
    close(row.marginal, integral * (m.x[1] - m.x[0]))
  }
})
test('Shared Heston shocks preserve variance percentiles and reverse the conditional slope as correlation changes sign', () => {
  const dn = sample(),
    dp = sample({ rho: 0.72 })
  const m = build(dn),
    q = build(dp)
  const delta = a => a.percentile(90).mean - a.percentile(10).mean
  close(m.quantile(90), q.quantile(90))
  assert.ok(delta(m) < -15 && delta(q) > 15)
  assert.ok(delta(build(dn, true)) < -0.02 && delta(build(dp, true)) > 0.02)
  assert.ok(m.band(90, 100).mean < m.percentile(90).mean)
})
test('A percentile group intersecting a cluster of tied variances shares every tied path equally', () => {
  const d = {
    endS: Float64Array.from({ length: 100 }, (_, i) => i + 1),
    endV: Float64Array.from({ length: 100 }, (_, i) => (i < 50 ? 0 : i * 0.001))
  }
  const m = build(d)
  close(m.quantile(10), 0)
  valid(m.x, m.percentile(10))
  assert.deepEqual(m.band(0, 10).pdf, m.band(10, 20).pdf)
  close(m.band(0, 10).mean, m.band(0, 50).mean)
  close(m.band(2.45, 9.65).count, 7.2)
})
test('When variance is deterministic, price is unconditional and variance is a point mass', () => {
  const d = sample({ xi: 0 }),
    m = build(d),
    q = build(d, true)
  assert.equal(m.status, 'fixed-condition')
  assert.equal(q.status, 'fixed-outcome')
  assert.deepEqual(m.percentile(50).pdf, m.unconditional.pdf)
  assert.equal(m.slice(m.lo + 0.001), null)
  valid(m.x, m.unconditional)
  for (const row of [q.unconditional, q.percentile(25), q.band(15, 25)]) {
    assert.equal(row.pdf, null)
    assert.equal(row.mean, d.endV[0])
    assert.equal(row.sd, 0)
  }
})
test('Sparse or unsupported slices remain gaps, and isolated outliers do not set the grid resolution', () => {
  for (const N of [1, 19]) {
    const m = build(sample({ N }))
    assert.equal(m.status, 'sparse')
    assert.deepEqual(m.rows, [])
    assert.equal(m.percentile(50), null)
    assert.equal(m.band(45, 55), null)
  }
  const d = sample()
  d.endS[0] = 1e12
  d.endV.fill(0, 0, 750)
  d.endV.fill(0.1, 750)
  const m = build(d)
  assert.ok(m.x.at(-1) < 1000)
  assert.equal(m.slice(0.05), null)
  assert.ok(m.rows.some(row => row.pdf === null))
  valid(m.x, m.percentile(10))
  valid(m.x, m.percentile(90))
})
test('The worked probabilities in Reading the plots use the default sample', () => {
  const d = sample(),
    m = build(d),
    rev = build(d, true)
  const pooled = m.interval(0.02, 0.04, 90, 100),
    other = rev.interval(90, 100, 0.02, 0.04)
  assert.equal(pooled.count, 350)
  assert.equal(pooled.hits, 50)
  assert.equal(other.hits, 50)
  assert.equal(((100 * pooled.hits) / pooled.count).toFixed(2), '14.29')
  assert.equal((100 * area(m.x, m.slice(0.03), 90, 100)).toFixed(2), '13.61')
  assert.equal((100 * area(m.x, pooled.row, 90, 100)).toFixed(2), '13.52')
  assert.equal(m.interval(4, 5, 0, 100).row, null)
  for (const [f, r] of [
    [m, pooled.row],
    [rev, other.row]
  ]) {
    valid(f.x, r)
    close(area(f.x, r, r.q10, r.q90), 0.8)
    close(area(f.x, r, -1, 1e6), 1)
    close(area(f.x, r, r.q10, r.q50) + area(f.x, r, r.q50, r.q90), 0.8)
    assert.equal(area(f.x, null, 0, 1), null)
  }
})
