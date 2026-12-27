const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const read = file => fs.readFileSync(require.resolve('../dist/' + file + '.js'), 'utf8')
const src = [read('numerics'), read('gbm'), read('heston-model'), read('heston-call-model')].join('\n')
const { compare, simulate } = new Function(
  'location',
  src + '\nreturn {compare:HestonCalls.compare,simulate:HestonModel.simulate}'
)({ search: '' })
const base = {
  calls: true,
  N: 1500,
  draw: 8,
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
function near(actual, expected, tol = 1e-10) {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    actual + ' differs from ' + expected + ' by more than ' + tol
  )
}
function moments(values, p) {
  const discounted = values.map(x => Math.exp(-p.rate * p.T) * x)
  const mean = discounted.reduce((a, b) => a + b, 0) / values.length
  const ss = discounted.reduce((s, x) => s + (x - mean) ** 2, 0)
  return { mean, se: Math.sqrt(ss / (values.length * (values.length - 1))) }
}

test('Each estimator uses its own discounted observations and standard error at every strike', () => {
  const p = { ...base, N: 5 }
  const d = {
    endS: Float64Array.of(94, 110, 121, 115, 70),
    forward: Float64Array.of(80, 100, 135, 115, 70),
    residual: Float64Array.of(0.01, 0.04, 0.09, 0, 0)
  }
  // Independent undiscounted lognormal payoff integrals, using erfc for the normal CDF.
  const values = {
    100: [0.039914343421843, 7.965567455405804, 37.88154350806124, 15, 0],
    110: [0.001838145206355, 4.292010941409892, 30.344828397975704, 5, 0]
  }
  const strikes = [110, 100, 110]
  const { rows } = compare(p, d, strikes)
  assert.deepEqual(
    rows.map(row => row.k),
    strikes
  )
  for (const row of rows) {
    const direct = moments(
      Array.from(d.endS, s => Math.max(0, s - row.k)),
      p
    )
    const conditional = moments(values[row.k], p)
    near(row.heston, direct.mean)
    near(row.se, direct.se)
    near(row.conditional, conditional.mean, 3e-5)
    near(row.conditionalSE, conditional.se, 3e-5)
    near(row.gap, row.heston - row.gbm)
    near(row.conditionalGap, row.conditional - row.gbm)
  }
  const manual = compare(p, d, strikes, 0.35).rows
  assert.notEqual(manual[0].gbm, rows[0].gbm)
  for (const key of ['heston', 'conditional', 'se', 'conditionalSE']) near(manual[0][key], rows[0][key])
})

test('Call pricing uses the same variance paths as the other views, including the final partial step', () => {
  for (const p of [
    { ...base, N: 32, draw: 32 },
    { ...base, N: 32, draw: 32, xi: 1.1, progress: true, T: 0.731 }
  ]) {
    const calls = simulate(p),
      full = simulate({ ...p, calls: false })
    assert.deepEqual(calls.endV, full.endV)
    for (let i = 0; i < p.N; i++) {
      let area = 0
      for (let j = 1; j <= full.steps; j++) {
        const at = i * (full.steps + 1) + j
        const dt = j === full.steps ? p.T - (j - 1) * full.dt : full.dt
        area += 0.5 * dt * (full.variance[at - 1] + full.variance[at])
      }
      near(calls.residual[i], (1 - p.rho ** 2) * area)
    }
  }
})

test('At either perfect correlation the two price curves and sampling bands coincide for stochastic variance', () => {
  for (const rho of [-1, 1]) {
    const p = { ...base, rho },
      d = simulate(p)
    for (let i = 0; i < p.N; i++) {
      near(d.residual[i], 0)
      near(d.endS[i], d.forward[i])
    }
    for (const row of compare(p, d, [75, 90, 100]).rows) {
      near(row.conditional, row.heston)
      near(row.conditionalGap, row.gap)
      near(row.conditionalSE, row.se)
    }
  }
})

test('At zero correlation the conditional mean is the forward and removing the independent shock narrows the ATM band', () => {
  const p = { ...base, rho: 0 },
    d = simulate(p)
  for (const f of d.forward) near(f, p.spot * Math.exp((p.rate - p.dividend) * p.T))
  const [r] = compare(p, d, [100]).rows
  assert.ok(r.conditionalSE > 0 && r.conditionalSE < 0.5 * r.se)
  near(r.heston, r.conditional, 5 * r.se)
})

test('With deterministic variance the conditional prices equal matched GBM without Monte Carlo noise', () => {
  const p = { ...base, N: 200, xi: 0, theta: 0.052, rate: -0.01, dividend: 0.03 }
  const d = simulate(p),
    strikes = [70, 100, 120]
  const manual = compare(p, d, strikes, 0.5).rows
  for (const r of compare(p, d, strikes).rows) {
    const other = manual.find(x => x.k === r.k)
    assert.equal(other.conditional, r.conditional)
    assert.notEqual(other.gbm, r.gbm)
    assert.equal(r.conditionalGap, 0)
    near(r.conditional, r.gbm, 3e-5)
    near(r.conditionalSE, 0)
    assert.ok(r.se > 0)
  }
})

test('A single observation has no sampling band and no terminal hits need not exclude a conditional band', () => {
  const d = {
    endS: Float64Array.of(89, 91),
    forward: Float64Array.of(100, 110),
    residual: Float64Array.of(0.04, 0.09)
  }
  const [empty] = compare({ ...base, N: 2 }, d, [100]).rows
  assert.equal(empty.hits, 0)
  assert.equal(empty.se, null)
  assert.ok(empty.conditional > 0 && empty.conditionalSE > 0)
  const p = { ...base, N: 1 }
  const [one] = compare(p, simulate(p), [80]).rows
  assert.equal(one.se, null)
  assert.equal(one.conditionalSE, null)
})

test('Each variance history gets one stable stock draw across correlations and sample sizes', () => {
  const a = simulate({ ...base, N: 91, rho: 0 }),
    b = simulate({ ...base, N: 200, rho: 0.68 })
  const z = (d, i) => (Math.log(d.endS[i] / d.forward[i]) + 0.5 * d.residual[i]) / Math.sqrt(d.residual[i])
  for (let i = 0; i < a.endS.length; i++) {
    near(a.endV[i], b.endV[i])
    near(z(a, i), z(b, i))
  }
  const d = simulate({ ...base, N: 91, rho: 0, seed: 638 })
  assert.notEqual(z(d, 0), z(a, 0))
})
