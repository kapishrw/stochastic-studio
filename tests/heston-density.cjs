const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const js = fs.readFileSync(require.resolve('../dist/heston-density.js'), 'utf8')
const { cir, joint } = vm.runInNewContext(js + '\nHestonDensity')
function close(x, y, tol = 1e-11) {
  assert.ok(Math.abs(x - y) < tol, x + ' ≠ ' + y)
}

// Noncentral chi-square reference masses from scipy.stats.ncx2 for both
// Feller regimes and for a narrow distribution split at its mean.
for (const [p, max, ref] of [
  [
    { T: 1, v0: 0.04, kappa: 2, theta: 0.06, xi: 0.3 },
    0.2,
    [0.495129680163187, 0.389930468525465, 0.095533696920229, 0.016595682386691]
  ],
  [
    { T: 0.1, v0: 0.04, kappa: 0.2, theta: 0.005, xi: 1.2 },
    0.16,
    [0.722431562342996, 0.09687320741171, 0.063585171294893, 0.041523237497506]
  ],
  [
    { T: 0.1, v0: 0.08, kappa: 1.5, theta: 0.08, xi: 0.0001 },
    0.16,
    [0, 0.50001086235292, 0.49998913764708, 0]
  ]
]) {
  const bins = cir(p, max, 4)
  assert.equal(bins.length, 4)
  bins.forEach((v, i) => close(v, ref[i], 1e-9))
}
const base = { T: 1, v0: 0.02, kappa: 2, theta: 0.06, xi: 0 }
assert.deepEqual([...cir(base, 0.16, 4)], [0, 1, 0, 0])
assert.deepEqual([...cir({ ...base, T: 0, xi: 0.5 }, 0.16, 4)], [1, 0, 0, 0])
assert.deepEqual([...cir(base, 0.03, 4)], [0, 0, 0, 0])
assert.deepEqual([...cir({ ...base, xi: 1e-25 }, 0.16, 4)], [0, 1, 0, 0])

// Trapezoid rule includes only half the kernel on each physical boundary.
function mass({ grid }, n = 49) {
  let total = 0
  grid.forEach((p, k) => {
    const i = k % n,
      j = Math.floor(k / n)
    assert.ok(Number.isFinite(p) && p >= 0)
    total += p * (i === 0 || i === n - 1 ? 0.5 : 1) * (j === 0 || j === n - 1 ? 0.5 : 1)
  })
  return (total * 200 * 0.24) / (n - 1) ** 2
}
const corner = joint([0], [0], 0, 200, 0.24, 49)
const center = joint([100], [0.12], 0, 200, 0.24, 49)
close(mass(corner), 1)
close(mass(center), 1)
close(corner.peak, 4 * center.peak)
close(center.grid[24 * 49 + 24], center.peak)
const mix = joint([0, 100, 10000], [0.12, 0, 0.1], 0, 200, 0.24, 49)
assert.equal(mix.inside, 2)
close(mass(mix), 2 / 3)
assert.equal(joint([], [], 0, 200, 0.24).peak, 0)
assert.equal(joint([100], [0.1], 0, 200, 0.24).grid.length, 48 * 48)
console.log('Heston density tests passed')
