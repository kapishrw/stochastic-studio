// Run with node --test tests/local-benchmark.cjs.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { curve } = new Function(
  fs.readFileSync(path.join(__dirname, '../dist/local-benchmark.js'), 'utf8') + '\nreturn LocalBenchmark'
)()
const p = {
  T: 2.4,
  spot: 100,
  v0: 0.0625,
  theta: 0.04,
  kappa: 2,
  xi: 0.42,
  rho: -0.72,
  rate: 0.04,
  dividend: 0.01
}
function near(prices, expected, tolerance = 2e-8) {
  assert.ok(prices)
  assert.equal(prices.length, expected.length)
  for (let i = 0; i < prices.length; i++)
    assert.ok(Math.abs(prices[i] - expected[i]) < tolerance, prices[i] + ' vs ' + expected[i])
}

test('Default Heston calls agree with reference prices from 70 to 150', () => {
  const strikes = [70, 80, 90, 95, 100, 105, 110, 115, 120, 130, 140, 150]
  near(
    curve(p, strikes),
    [
      35.883879, 28.295461, 21.458458, 18.375226, 15.540002, 12.966846, 10.665142, 8.638731, 6.885291,
      4.156228, 2.338807, 1.228929
    ],
    5.1e-7
  )
})

test('Independent P1 and P2 Fourier integrals at short maturity, high ξ and strong correlation', () => {
  // Reference values from separate adaptive quadratures on u and u − i.
  for (const [params, prices] of [
    [{}, [28.2954608321, 15.5400024027, 2.3388070128]],
    [{ rho: 1 }, [25.9122925721, 15.0361506401, 6.1585324549]],
    [{ rho: -1 }, [28.4715972794, 15.4574512015, 1.4761342198]],
    [{ rho: 0.99, xi: 1.2, kappa: 0.2 }, [25.2775355557, 8.7119541137, 7.2215663417]],
    [{ rho: 0.72, xi: 1.2, kappa: 0.2 }, [26.2844716563, 10.8979082088, 5.993596402]],
    [
      { rho: 0.95, kappa: 0.6, xi: 1.2, theta: 0.25, v0: 0.25, T: 3 },
      [37.6593880619, 34.088888956, 30.2983354297]
    ],
    [{ T: 0.02 }, [20.0439765043, 1.4319955604, 0]]
  ])
    near(curve({ ...p, ...params }, [80, 100, 140]), prices)
})

test('Deterministic variance reduces to a lognormal call using integrated variance', () => {
  near(curve({ ...p, T: 1, v0: 0.04, xi: 0, rate: 0, dividend: 0 }, [100]), [7.965567455405804], 1e-12)
  const expected = [27.689947939833026, 15.935537071835705, 4.289778535672519]
  near(curve({ ...p, xi: 0 }, [80, 100, 140]), expected, 1e-11)
  near(curve({ ...p, xi: 1e-8 }, [80, 100, 140]), expected, 1e-7)
  near(curve({ ...p, T: 0 }, [0, 80, 100, 120]), [100, 20, 0, 0], 1e-12)
})

test('Repeated and reordered strikes, spot and interest rates are independent of cached transform', () => {
  const c = curve(p, [80, 100, 120])
  near(curve(p, [120, 80, 80, 100]), [c[2], c[0], c[0], c[1]], 1e-12)
  near(
    curve({ ...p, spot: 150 }, [120, 150, 180]),
    c.map(v => 1.5 * v),
    1e-10
  )
  near(
    curve({ ...p, rate: 0.05, dividend: 0.02 }, [80, 100, 120]),
    c.map(v => Math.exp(-0.01 * p.T) * v),
    1e-10
  )
})

test('Call curve stays decreasing and convex throughout variance shock sweep', () => {
  const strikes = Array.from({ length: 121 }, (_, i) => 40 + i)
  for (const xi of [0, 0.25, 0.5, 0.75, 1, 1.2]) {
    const c = curve({ ...p, xi }, strikes)
    assert.ok(c)
    for (let i = 1; i < c.length; i++) {
      assert.ok(c[i] <= c[i - 1] + 1e-8)
      if (i > 1) assert.ok(c[i] + c[i - 2] >= 2 * c[i - 1] - 1e-8)
    }
  }
})

test('Unresolved transform and invalid parameters return null without poisoning later curves', () => {
  const extreme = { ...p, rho: 1, kappa: 0.6, xi: 1.2, theta: 0.005, v0: 0.001 }
  assert.equal(curve(extreme, [100]), null)
  assert.equal(curve(extreme, [90, 100]), null)
  assert.equal(curve({ ...p, rho: 1.1 }, [100]), null)
  assert.equal(curve({ ...p, v0: NaN }, [100]), null)
  assert.equal(curve(p, [NaN]), null)
  near(curve(p, [100]), [15.5400024027])
})
