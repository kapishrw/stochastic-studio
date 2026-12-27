// Run with node --test tests/heston-model.cjs. No external modules required.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const source = fs.readFileSync(path.join(__dirname, '../dist/heston-model.js'), 'utf8')
const { simulate } = new Function(source + '\nreturn HestonModel')()
const base = {
  N: 512,
  draw: 16,
  steps: 120,
  seed: 637,
  T: 1.6,
  v0: 0.09,
  kappa: 2,
  theta: 0.04,
  xi: 0.45,
  rho: -0.7,
  spot: 100,
  rate: 0.04,
  dividend: 0.012,
  progress: false
}
const run = changes => simulate({ ...base, ...changes })
const mean = x => x.reduce((s, a) => s + a, 0) / x.length
const moment = (x, m, n) => x.reduce((s, a) => s + (a - m) ** n, 0) / x.length
function near(observed, expected, tolerance) {
  assert.ok(
    Math.abs(observed - expected) <= tolerance,
    observed + ' differs from ' + expected + ' by more than ' + tolerance
  )
}

test('draw cap and sample size preserve common paths, seed reproduces all samples', () => {
  const first = run(),
    larger = run({ N: 1300, draw: 60 })
  for (const k of ['price', 'variance', 'endS', 'endV']) {
    assert.deepEqual(first[k], larger[k].subarray(0, first[k].length))
  }
  assert.notDeepEqual(first.endV, run({ seed: 638 }).endV)
  assert.deepEqual(run(), first)
  for (let i = 0; i < base.draw; i++) {
    const offset = (first.steps + 1) * i
    assert.equal(first.price[offset], base.spot)
    assert.equal(first.variance[offset], base.v0)
    assert.equal(first.price[offset + first.steps], first.endS[i])
    assert.equal(first.variance[offset + first.steps], first.endV[i])
  }
})

test('progression reveals fixed increments and lands exactly on the horizon', () => {
  const full = run({ T: 3, progress: true })
  assert.deepEqual(full, run({ T: 3 }))
  for (const T of [0.02, 0.1, 0.98, 1, 1.003, 2.975]) {
    const sub = run({ T, progress: true })
    assert.equal(sub.dt, 3 / base.steps)
    assert.equal(sub.steps, Math.ceil((T * base.steps) / 3))
    const n = 1 + Math.floor((T * base.steps) / 3)
    for (let i = 0; i < base.draw; i++) {
      const a = i * (sub.steps + 1),
        b = i * (full.steps + 1)
      for (const k of ['variance', 'price']) {
        assert.deepEqual(sub[k].slice(a, a + n), full[k].slice(b, b + n))
      }
    }
    const scaled = run({ T })
    assert.equal(scaled.steps, base.steps)
    assert.equal(scaled.dt, T / base.steps)
    near(
      run({ xi: 0, T, progress: true }).endV[0],
      base.theta + (base.v0 - base.theta) * Math.exp(-base.kappa * T),
      1e-14
    )
  }
})

test('rho sweeps reuse the variance path and rotate the price innovation', () => {
  const rhos = [-1, -0.7, 0, 0.7, 1],
    a = rhos.map(rho => run({ N: 6000, rho }))
  let last = -Infinity
  for (const r of a) {
    assert.deepEqual(r.endV, a[0].endV)
    assert.deepEqual(r.variance, a[0].variance)
    const s = mean(r.endS),
      v = mean(r.endV)
    const cov = r.endS.reduce((sum, x, i) => sum + (x - s) * (r.endV[i] - v), 0) / r.endS.length
    assert.ok(cov > last)
    last = cov
  }
  assert.ok(last > 0)
})

test('CIR moments and forward mean with dividend yield, on each side of Feller boundary', () => {
  for (const changes of [
    { xi: 0.21, rho: 0.9 },
    { xi: 0.45, rho: -0.7 },
    { xi: 0.8, rho: 0, progress: true, T: 0.731 }
  ]) {
    const p = { ...base, ...changes, N: 10000 }
    const { v0, theta, kappa, xi, spot, rate, dividend, T, N } = p
    const { endV, endS } = simulate(p),
      v = mean(endV),
      s = mean(endS)
    const d = Math.exp(-kappa * T),
      ev = theta + (v0 - theta) * d
    const vv = (xi * xi * (1 - d) * (v0 * d + (theta * (1 - d)) / 2)) / kappa
    const sampledVar = moment(endV, v, 2)
    near(v, ev, 4 * Math.sqrt(vv / N))
    near(sampledVar, vv, 4 * Math.sqrt((moment(endV, v, 4) - sampledVar ** 2) / N))
    near(s, spot * Math.exp((rate - dividend) * T), 4 * Math.sqrt(moment(endS, s, 2) / N))
  }
})

test('zero variance shock scale has deterministic variance and exact integrated-variance log returns', () => {
  for (const v0 of [base.theta, 0.09]) {
    const p = { ...base, xi: 0, v0, N: 10000 }
    const { theta, kappa, rate, dividend, spot, T, N } = p
    const { endS, endV } = simulate(p),
      d = Math.exp(-kappa * T)
    assert.ok(endV.every(x => x === endV[0]))
    near(endV[0], theta + (v0 - theta) * d, 1e-14)
    const iv = theta * T + ((v0 - theta) * (1 - d)) / kappa
    const ret = endS.map(x => Math.log(x / spot)),
      m = mean(ret)
    near(m, (rate - dividend) * T - 0.5 * iv, 4 * Math.sqrt(iv / N))
    near(moment(ret, m, 2), iv, 4 * iv * Math.sqrt(2 / N))
  }
})

test('extreme variance shock scale and perfect correlation produce finite positive prices and nonnegative variance', () => {
  for (const rho of [-1, 1])
    for (const kappa of [0.2, 10]) {
      const r = run({ T: 3, steps: 24, theta: 0.005, v0: 0.001, xi: 1.2, rho, kappa })
      for (const x of [r.price, r.endS]) assert.ok(x.every(s => Number.isFinite(s) && s > 0))
      for (const x of [r.variance, r.endV]) assert.ok(x.every(v => Number.isFinite(v) && v >= 0))
      assert.ok(r.endV.includes(0))
    }
})

test('pinning a path beyond the draw cap preserves its history and every endpoint', () => {
  const a = run({ draw: 512 }),
    b = run({ trace: 453, draw: 8 })
  assert.deepEqual(a.endS, b.endS)
  assert.deepEqual(a.endV, b.endV)
  for (const k of ['price', 'variance']) {
    const stride = a.steps + 1
    assert.deepEqual(a[k].slice(0, 7 * stride), b[k].slice(0, 7 * stride))
    assert.deepEqual(a[k].slice(453 * stride, 454 * stride), b[k].slice(7 * stride))
  }
})
