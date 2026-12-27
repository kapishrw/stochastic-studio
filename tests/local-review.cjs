// Cross-chapter performance regressions. Assert work and data reuse rather
// than wall-clock times so these tests are stable on different machines.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const source = ['heston-model', 'heston-call-model', 'local-model', 'local-charts']
  .map(name => fs.readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8'))
  .join('\n')
function load(ArrayType = Float64Array) {
  return new Function('Float64Array', source + '\nreturn {HestonModel,LocalModel,lvReadout}')(ArrayType)
}
const base = {
  N: 500,
  steps: 60,
  T: 0.731,
  seed: 637,
  progress: true,
  v0: 0.0625,
  theta: 0.04,
  kappa: 2,
  xi: 0.42,
  rho: -0.72,
  spot: 100,
  rate: 0.04,
  dividend: 0.01
}

test('The local fit receives each exact Heston history via one scratch row', () => {
  const { HestonModel } = load()
  for (const p of [base, { ...base, progress: false, xi: 0 }, { ...base, xi: 1.2, rho: -1 }]) {
    const full = HestonModel.simulate({ ...p, draw: p.N })
    let row = 0,
      firstS,
      firstV
    const streamed = HestonModel.simulate(p, (s, v, dt) => {
      firstS ??= s
      firstV ??= v
      assert.equal(s, firstS)
      assert.equal(v, firstV)
      assert.equal(dt, full.dt)
      const stride = full.steps + 1,
        offset = row++ * stride
      assert.deepEqual(s, full.price.subarray(offset, offset + stride))
      assert.deepEqual(v, full.variance.subarray(offset, offset + stride))
    })
    assert.equal(row, p.N)
    assert.deepEqual(streamed.endS, full.endS)
    assert.deepEqual(streamed.endV, full.endV)
  }
})

test('Calibration avoids allocating N × dates double-precision histories', () => {
  let largest = 0
  class Measured extends Float64Array {
    constructor(...args) {
      super(...args)
      largest = Math.max(largest, this.length)
    }
  }
  const { LocalModel } = load(Measured)
  const p = { ...base, N: 2000, T: 3 }
  const { endH, endL } = LocalModel.solve(p)
  assert.equal(endH.length, p.N)
  assert.equal(endL.length, p.N)
  assert.ok(largest < p.N * p.steps)
})

test('Growing, shrinking and reseeding samples reproduce fresh Heston and local streams', () => {
  const { HestonModel, LocalModel } = load()
  for (const p of [
    base,
    { ...base, N: 1123 },
    { ...base, N: 505 },
    { ...base, N: 1130, seed: 638 },
    { ...base, steps: 120 }
  ]) {
    const d = LocalModel.solve(p)
    const fresh = load().LocalModel.solve(p)
    assert.deepEqual(d.endH, fresh.endH)
    assert.deepEqual(d.endL, fresh.endL)
  }
  for (const N of [500, 1537, 1041, 3618]) {
    const p = { ...base, N, calls: true }
    assert.deepEqual(HestonModel.simulate(p), load().HestonModel.simulate(p))
  }
})

test('A strike sweep sorts the two samples just once and invalidates both on a new seed', () => {
  let sorts = 0
  class Counted extends Float64Array {
    sort(...args) {
      sorts++
      return super.sort(...args)
    }
  }
  const { LocalModel, lvReadout } = load(Counted)
  for (const seed of [637, 638]) {
    const p = { ...base, seed },
      d = LocalModel.solve(p)
    const before = sorts
    for (const k of [91, 115, 99, 91]) {
      const prices = lvReadout(p, d, k, true)
      for (const [j, sample] of [d.endH, d.endL].entries()) {
        const value = sample.reduce((sum, s) => sum + Math.max(0, s - k), 0) / p.N
        assert.ok(Math.abs(prices[j] - Math.exp(-p.rate * p.T) * value) < 1e-10)
      }
    }
    assert.equal(sorts - before, 2)
  }
})
