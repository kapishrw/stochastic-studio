const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const read = file => fs.readFileSync(require.resolve('../dist/' + file + '.js'), 'utf8')
const gbm = read('gbm')
const src = [read('numerics'), gbm, read('heston-model'), read('heston-call-model')].join('\n')
const { curve, simulate } = new Function(
  'location',
  src + '\nreturn {curve:HestonCalls.curve,simulate:HestonModel.simulate}'
)({ search: '' })
const p = {
  N: 1500,
  draw: 50,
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
function near(a, b, tol = 1e-10) {
  assert.ok(Math.abs(a - b) <= tol, a + ' differs from ' + b + ' by more than ' + tol)
}
function reference(p, prices, k) {
  const a = Array.from(prices, s => Math.exp(-p.rate * p.T) * Math.max(0, s - k))
  const mean = a.reduce((x, y) => x + y, 0) / a.length
  const ss = a.reduce((v, x) => v + (x - mean) ** 2, 0)
  const hits = a.filter(y => y > 0).length
  return { mean, hits, se: a.length > 1 && hits ? Math.sqrt(ss / (a.length * (a.length - 1))) : null }
}

test('Heston call at the Studio default uses all 1,500 seeded QE-M prices', () => {
  const { endS } = simulate(p),
    original = endS.slice()
  const {
    rows: [row],
    sigma
  } = curve(p, endS, [100])
  near(row.heston, 11.30122641, 1e-8)
  near(row.se, 0.36283984, 1e-8)
  // The Studio’s Gaussian CDF approximation induces roughly 10⁻⁵ of price error.
  near(row.gbm, 12.07176251, 2e-5)
  near(row.gap, row.heston - row.gbm)
  near(sigma ** 2, p.theta + ((p.v0 - p.theta) * (1 - Math.exp(-p.kappa * p.T))) / (p.kappa * p.T))
  assert.deepEqual(endS, original)
})

test('unsorted strikes, repeated strikes and ties match a direct payoff calculation', () => {
  const prices = [100, 125, 80, 108, 100, 115, 160]
  const ks = [101, 90, 100, 100, 125, 160, 15, 0]
  const { rows } = curve(p, prices, Float64Array.from(ks))
  assert.deepEqual(
    rows.map(r => r.k),
    ks
  )
  rows.forEach(r => {
    const direct = reference(p, prices, r.k)
    assert.equal(r.hits, direct.hits)
    near(r.heston, direct.mean)
    if (direct.se === null) assert.equal(r.se, null)
    else near(r.se, direct.se)
  })
  near(rows.at(-1).gbm, p.spot * Math.exp(-p.dividend * p.T))
})

test('standard errors include all zero payoffs and avoid false certainty for empty tails', () => {
  const flat = { ...p, rate: 0 }
  const one = curve(flat, [110], [100]).rows[0]
  assert.equal(one.heston, 10)
  assert.equal(one.se, null)
  const [partial, empty] = curve(flat, [125, 100, 90, 10], [100, 125]).rows
  near(partial.heston, 6.25)
  near(partial.se, 6.25)
  assert.equal(empty.hits, 0)
  assert.equal(empty.heston, 0)
  assert.equal(empty.se, null)
  const close = curve(flat, [1e9, 1e9 + 1, 1e9 + 2], [10]).rows[0]
  near(close.se, 1 / Math.sqrt(3))
})

test('changing only constant volatility leaves Heston untouched and uses dividend-adjusted Black–Scholes', () => {
  const price = [90, 100, 110],
    params = { ...p, T: 1, rate: 0.05, dividend: 0.02 }
  const [a, b] = [0.2, 0.4].map(vol => curve(params, price, [100], vol).rows[0])
  near(a.gbm, 9.227005508154036, 2e-5)
  assert.ok(b.gbm > a.gbm)
  assert.equal(b.heston, a.heston)
  assert.equal(b.se, a.se)
  const other = curve(params, [150, 150, 150], [100], 0.2).rows[0]
  near(other.heston, 50 * Math.exp(-0.05))
  assert.equal(other.se, 0)
  assert.equal(other.gbm, a.gbm)
})

test('deterministic Heston variance converges to the GBM call with matching total variance', () => {
  for (const v0 of [0.04, 0.16]) {
    const params = { ...p, N: 10000, steps: 32, v0, xi: 0, rate: -0.01, dividend: 0.03 }
    const { endS } = simulate(params)
    const { sigma, rows } = curve(params, endS, [70, 100, 125])
    if (v0 === p.theta) near(sigma, 0.2)
    for (const row of rows) {
      near(row.heston, row.gbm, 4 * row.se)
      near(row.heston, reference(params, endS, row.k).mean)
    }
  }
})

test('zero maturity and zero diffusion reduce to deterministic discounted payoffs', () => {
  const prices = [p.spot, p.spot]
  const expiry = curve({ ...p, T: 0 }, prices, [80, 100, 120])
  near(expiry.sigma, 0.25)
  for (const row of expiry.rows) near(row.gbm, row.heston)
  const constant = curve({ ...p, v0: 0, theta: 0 }, prices, [95])
  near(constant.sigma, 0)
  near(constant.rows[0].gbm, p.spot * Math.exp(-p.dividend * p.T) - 95 * Math.exp(-p.rate * p.T))
})
