const { test } = require('node:test')
const assert = require('node:assert/strict')
const { theory, simulate } = require('../dist/numeraire-model.js')
const base = { x: 100, mu: 0, sx: 20, sn: 0.1, sm: 0.5, tau: 1, rho: 0.75, seed: 637, n: 1000 }
const run = changes => simulate({ ...base, ...changes })
function near(y, x, tol = 1e-10) {
  assert.ok(Math.abs(y - x) <= tol, y + ' vs ' + x + ' exceeds ' + tol)
}
const sum = a => a.reduce((s, x) => s + x, 0)
const mean = a => sum(a) / a.length
function se(a) {
  const m = mean(a)
  return Math.sqrt(sum(a.map(x => (x - m) ** 2)) / (a.length * (a.length - 1)))
}

test('the drift shift is a rate, and the conditional mean shift accumulates over τ', () => {
  assert.deepEqual(theory(base), { lambda: 0.4, shift: 6, muM: 6, exactN: 100, exactM: 106, cov: 6 })
  for (const [sm, sn, rho, shift] of [
    [0.5, 0.1, -0.75, -6],
    [0.1, 0.5, 0.75, -6],
    [0.1, 0.5, -0.75, 6],
    [0.1, 0.1, -0.75, 0],
    [0.5, 0.1, 0, 0]
  ]) {
    const a = theory({ ...base, mu: -2, tau: 2.5, sm, sn, rho })
    near(a.shift, shift)
    near(a.muM, -2 + shift)
    near(a.exactN, 95)
    near(a.cov, shift * 2.5)
    near(a.exactM, a.exactN + a.cov)
  }
})

test('direct paths share innovations and their endpoints match the terminal cloud', () => {
  const a = run({ n: 100000, tau: 1.7, mu: -7.1, rho: -0.61 })
  assert.equal(a.points.length, 2000)
  assert.equal(a.paths.length, 160)
  a.paths.forEach(({ xn, xm }, i) => {
    assert.equal(xn.length, Math.ceil(1.7 * 256) + 1)
    assert.equal(xm.length, xn.length)
    assert.equal(xn[0], base.x)
    assert.equal(xm[0], base.x)
    assert.equal(xn.at(-1), a.points[i].xn)
    assert.equal(xm.at(-1), a.points[i].xm)
    for (let j = 0; j < xn.length; j++) near(xm[j] - xn[j], a.shift * a.times[j])
  })
})

test('reseed, shrink and extend preserve the original deterministic prefix', () => {
  const a = run({ n: 55, seed: 47 })
  const b = run({ n: 501, seed: 47 })
  assert.deepEqual(b.points.slice(0, 55), a.points)
  assert.deepEqual(b.paths.slice(0, 55), a.paths)
  assert.notDeepEqual(run({ seed: 46, n: 501 }).points, b.points)
  assert.deepEqual(run({ seed: 47, n: 501 }), b)
  assert.deepEqual(run({ seed: 47, n: 55 }), a)
})

test('X under Qᴺ stays fixed as ρ changes and L follows the original shared shock', () => {
  const p = { n: 68, mu: 2, tau: 1.7, seed: 0 }
  const plus = run({ ...p, rho: 1 }),
    minus = run({ ...p, rho: -1 })
  const independent = run({ ...p, rho: 0 })
  const a = run({ ...p, rho: 0.6 })
  for (let i = 0; i < p.n; i++) {
    const { L, xn } = plus.points[i]
    const correction = 0.5 * plus.lambda ** 2 * p.tau
    near(Math.log(L), (plus.lambda * (xn - plus.exactN)) / base.sx - correction)
    near(Math.log(minus.points[i].L), -Math.log(L) - 2 * correction)
    const w = 0.6 * (Math.log(L) + correction) + 0.8 * (Math.log(independent.points[i].L) + correction)
    near(Math.log(a.points[i].L), w - correction)
    assert.deepEqual(a.paths[i].xn, minus.paths[i].xn)
  }
  assert.equal(independent.meanM, independent.meanN)
  assert.ok(independent.ess < p.n)
})

test('raw weights, standard errors and centered empirical covariance use the entire sample', () => {
  const a = run({ n: 411, sn: 0.4, sm: 0.03, tau: 2.1 })
  const L = a.points.map(o => o.L),
    xn = a.points.map(o => o.xn),
    xm = a.points.map(o => o.xm)
  const wx = a.points.map(o => o.xn * o.L)
  near(a.avgL, mean(L))
  near(a.ess, sum(L) ** 2 / sum(L.map(l => l * l)))
  near(a.weighted, mean(wx))
  near(a.meanN, mean(xn))
  near(a.meanM, mean(xm))
  near(a.sampleCov, mean(xn.map((x, i) => (x - a.meanN) * (L[i] - a.avgL))))
  near(a.weighted, a.meanN * a.avgL + a.sampleCov)
  near(a.seN, se(xn))
  near(a.seM, se(xm))
  near(a.seW, se(wx))
})

test('direct and weighted simulations agree with the appropriate analytical targets', () => {
  for (const rho of [-1, -0.6, 0, 0.6, 1]) {
    const n = 100000,
      tau = 1.5
    const a = run({ rho, tau, n })
    near(a.meanN, a.exactN, 4 * a.seN)
    near(a.meanM, a.exactM, 4 * a.seM)
    near(a.weighted, a.exactM, 4 * a.seW)
    near(a.avgL, 1, 4 * Math.sqrt(Math.expm1(a.lambda ** 2 * tau) / n))
    near(a.sampleCov, a.cov, 0.4)
    near(a.seN, base.sx * Math.sqrt(tau / n), 0.001)
    near(a.weighted, a.meanN * a.avgL + a.sampleCov)
  }
})

test('zero horizon, identical exposures, deterministic X and a single observation', () => {
  const a = run({ tau: 0, rho: -1 })
  assert.equal(a.exactM, base.x)
  assert.equal(a.weighted, base.x)
  assert.equal(a.seW, 0)
  assert.equal(a.ess, base.n)
  for (const p of a.points) assert.deepEqual(p, { xn: base.x, xm: base.x, L: 1 })
  const b = run({ sn: 0.3, sm: 0.3, rho: -0.7 })
  assert.equal(b.sampleCov, 0)
  assert.equal(b.meanM, b.meanN)
  assert.equal(b.weighted, b.meanN)
  assert.equal(b.seW, b.seN)
  const c = run({ sx: 0, mu: 10 })
  assert.equal(c.meanN, 110)
  assert.equal(c.meanM, 110)
  assert.equal(c.sampleCov, 0)
  near(c.weighted, 110 * c.avgL)
  const d = run({ n: 1, tau: 3, rho: -1, sn: 0.6, sm: 0, sx: 30, x: 50, mu: -10 })
  assert.equal(d.ess, 1)
  assert.equal(d.sampleCov, 0)
  assert.equal(d.points.length, 1)
  assert.equal(d.paths.length, 1)
  assert.equal(d.weighted, d.points[0].L * d.points[0].xn)
})

test('Progression reveals a common three-year history, including undrawn endpoints and weights', () => {
  const p = { n: 2100, mu: -3, seed: 775 },
    a = run({ ...p, tau: 0.625 }),
    b = run({ ...p, tau: 3 })
  assert.equal(a.times.length, 161)
  assert.equal(b.times.length, 769)
  b.times.forEach((t, j) => assert.equal(t, j / 256))
  for (const [i, path] of a.paths.entries()) {
    for (const k of ['xn', 'xm']) assert.deepEqual(b.paths[i][k].slice(0, 161), path[k])
  }
  // Seek across all three years and force the bounded midpoint cache to turn over.
  for (const tau of [0.13, 1.87, 2.55, 2.3, 0.02, 0.95, 2.99, 1.4, 1.05]) run({ ...p, tau })
  assert.deepEqual(run({ ...p, tau: 0.625 }), a)
  const large = run({ ...p, tau: 0.625, n: 10000 })
  assert.deepEqual(large.endN.slice(0, p.n), a.endN)
  assert.deepEqual(large.weights.slice(0, p.n), a.weights)
  assert.deepEqual(run({ ...p, tau: 0.625 }), a)
})

test('A partial step scales both Brownian shocks with the square root of the fraction', () => {
  const p = { n: 450, mu: 2, seed: 492 },
    l = 1 + 12 / 256,
    h = l + 1 / 256,
    t = l + 0.25 / 256
  const a = run({ ...p, tau: l }),
    b = run({ ...p, tau: h }),
    c = run({ ...p, tau: t })
  assert.equal(c.times.at(-1), t)
  assert.deepEqual(c.times.slice(0, -1), a.times)
  const W = (z, i, time) => (Math.log(z.weights[i]) + 0.5 * z.lambda ** 2 * time) / z.lambda
  const B = (z, i) => (z.endN[i] - z.exactN) / base.sx
  for (let i = 0; i < p.n; i++) {
    near(B(c, i), 0.5 * (B(a, i) + B(b, i)))
    near(W(c, i, t), 0.5 * (W(a, i, l) + W(b, i, h)))
  }
})

test('Scaling and progression coincide at one year, then scaling reuses 256 shocks', () => {
  const p = { mu: -2, seed: 12 },
    year = run({ ...p, tau: 1 })
  assert.deepEqual(run({ ...p, progress: false, tau: 1 }), year)
  const double = run({ ...p, progress: false, tau: 2 })
  assert.equal(double.times.length, 257)
  for (let j = 0; j <= 256; j++) {
    const t = year.times[j]
    assert.equal(double.times[j], 2 * t)
    for (const [name, drift] of [
      ['xn', p.mu],
      ['xm', year.muM]
    ]) {
      const noise = year.paths[0][name][j] - base.x - drift * t
      near(double.paths[0][name][j], base.x + drift * 2 * t + Math.SQRT2 * noise)
    }
  }
})

test('New elapsed years add independent increments to X and the weight driver across the simulation sample', () => {
  const n = 40000,
    p = { n, seed: 719, mu: 1.5 }
  const a = run({ ...p, tau: 0.75 }),
    b = run({ ...p, tau: 2.25 })
  const B = (z, i) => (z.endN[i] - z.exactN) / base.sx
  const W = (z, i, t) => (Math.log(z.weights[i]) + 0.5 * z.lambda ** 2 * t) / z.lambda
  let varB = 0,
    varW = 0,
    cov = 0,
    pastB = 0,
    pastW = 0
  for (let i = 0; i < n; i++) {
    const b0 = B(a, i),
      w0 = W(a, i, 0.75),
      db = B(b, i) - b0,
      dw = W(b, i, 2.25) - w0
    varB += db * db
    varW += dw * dw
    cov += db * dw
    pastB += db * b0
    pastW += dw * w0
  }
  near(varB / n, 1.5, 0.05)
  near(varW / n, 1.5, 0.05)
  near(cov / n, base.rho * 1.5, 0.05)
  near(pastB / n, 0, 0.03)
  near(pastW / n, 0, 0.03)
})

test('Limiting or hiding drawn paths leaves both weighted and direct statistics unchanged', () => {
  const input = { ...base, n: 512, seed: 913, tau: 1.37 }
  const complete = simulate(input)
  for (const draw of [0, 1, 52]) {
    const limited = simulate(input, { draw, cloud: false })
    assert.deepEqual(limited, { ...complete, points: [], paths: complete.paths.slice(0, draw) })
  }
})

test('Growing the endpoint bank in stages uses the same random stream as a direct request', () => {
  const options = { draw: 0, cloud: false }
  const input = { ...base, n: 100000, tau: 1.625, seed: 194 }
  const direct = simulate(input, options)
  simulate({ ...input, n: 1, seed: 195 }, options)
  for (const n of [1, 159, 160, 161, 511, 1025, 8192]) {
    const prefix = simulate({ ...input, n }, options)
    assert.deepEqual(prefix.endN, direct.endN.subarray(0, n))
    assert.deepEqual(prefix.weights, direct.weights.subarray(0, n))
  }
  assert.deepEqual(simulate(input, options), direct)
})
