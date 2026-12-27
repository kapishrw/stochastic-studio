const { test } = require('node:test')
const assert = require('node:assert/strict')
const read = name => require('node:fs').readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8')
const hFlat = new Function(
  [
    read('heston-density'),
    read('heston-model'),
    read('heston-flat'),
    read('axes'),
    "const accent='#fff';class Path2D{moveTo(){}lineTo(){}};return hFlat"
  ].join('\n')
)()

// Two distinct terminal states make it possible to test picking independently
// of the path projection used by the renderer.
const p = {
  T: 1,
  spot: 100,
  v0: 0.04,
  theta: 0.04,
  kappa: 2,
  xi: 0.42,
  rate: 0.01,
  dividend: 0,
  N: 2,
  draw: 2
}
const data = {
  steps: 2,
  dt: 0.5,
  price: [100, 95, 90, 100, 105, 110],
  variance: [0.04, 0.03, 0.01, 0.04, 0.06, 0.09],
  endV: [0.01, 0.09]
}
function render(w, h, { single = true, vol = false, bins, tMax = 1 } = {}) {
  const labels = [],
    bars = [],
    ends = []
  const c = new Proxy(
    {
      measureText: s => ({ width: 6 * s.length }),
      fillText: s => labels.push(s),
      createLinearGradient: () => ({ addColorStop() {} }),
      fillRect: (x, y, width) => bars.push([x, width]),
      arc(x, y, r) {
        if (r === 1.6) ends.push([x, y])
      }
    },
    { get: (o, k) => o[k] ?? (() => {}) }
  )
  const frame = { tMin: 0, tMax, vMin: 0, vMax: 0.16, gridV: 0.16, sMin: 80, sMax: 120 }
  const hit = hFlat(c, w, h, p, data, frame, {
    single,
    vol,
    bins,
    mean: true,
    level: true,
    focus: -1,
    ink: () => '#fff'
  })
  return { labels, bars, ends, hit }
}
test('2D paths use the full plot until Terminal bins is enabled and pick the same paths in both layouts', () => {
  for (const [w, h] of [
    [810, 460],
    [310, 218]
  ])
    for (const vol of [false, true]) {
      const right = w - (w < 480 ? 12 : 24)
      for (const bins of [undefined, false, true]) {
        const x = bins ? w - Math.max(72, w * 0.235) : right
        const { labels, bars, ends, hit } = render(w, h, { vol, bins })
        assert.equal(labels.includes('Bin mass'), !!bins)
        assert.ok(labels.some(t => t.startsWith(vol ? 'Volatility' : 'Variance')))
        assert.ok(labels.some(t => t.startsWith('T = 1')))
        assert.equal(bars.length > 0, !!bins)
        for (const [start, width] of bars) assert.ok(start > x && start + width <= w)
        assert.equal(ends.length, 2)
        for (const [i, [u, v]] of ends.entries()) {
          assert.ok(Math.abs(u - x) < 1e-9)
          assert.equal(hit(u, v), i)
          assert.equal(hit(u + 8, v), -1)
        }
      }
    }
})
test('Bins do not reserve space when T is cropped out or when viewing paired paths', () => {
  for (const opts of [{ tMax: 0.75 }, { single: false }]) {
    const off = render(760, 400, { ...opts, bins: false }),
      on = render(760, 400, { ...opts, bins: true })
    assert.deepEqual(on.labels, off.labels)
    assert.deepEqual(on.ends, off.ends)
    assert.equal(on.bars.length, 0)
    if (!opts.tMax) on.ends.forEach(([x, y], i) => assert.equal(on.hit(x, y), i % 2))
  }
})

// Inspect the actual paths sent to the canvas, including the clipped coordinates
// before rasterization. The plotted simulations are deliberately unrelated to the moments.
function bandPlot({
  kappa = 0.5,
  xi = 0.2,
  bins = false,
  band1 = true,
  single = true,
  vol = false,
  mean = true,
  tMin = 0,
  tMax = 1
} = {}) {
  const labels = [],
    fills = [],
    edges = [],
    centers = []
  let pts = [],
    clipRect
  const c = new Proxy(
    {
      measureText: s => ({ width: 6 * String(s).length }),
      fillText: s => labels.push(s),
      createLinearGradient: () => ({ addColorStop() {} }),
      rect(...r) {
        clipRect = r
      },
      beginPath() {
        pts = []
      },
      lineTo(x, y) {
        pts.push([x, y])
      },
      closePath() {
        fills.push({ pts, clipRect })
      },
      stroke() {
        if (this.strokeStyle === '#ffe0a1') edges.push(pts)
        if (this.strokeStyle === '#ffd37b') centers.push(pts)
      }
    },
    { get: (o, k) => o[k] ?? (() => {}) }
  )
  const frame = { tMin, tMax, vMin: 0, vMax: 0.16, gridV: 0.16, sMin: 80, sMax: 120 }
  const hit = hFlat(c, 800, 460, { ...p, v0: 0.02, theta: 0.1, kappa, xi }, data, frame, {
    single,
    vol,
    bins,
    mean,
    band1,
    level: true,
    focus: -1,
    ink: () => '#fff'
  })
  return { labels, fills, edges, centers, hit }
}
test('SD band is centered on the theoretical mean and follows κ at every visible time', () => {
  for (const kappa of [0.5, 8])
    for (const [tMin, tMax, bins] of [
      [0, 1, false],
      [0.12, 0.63, true],
      [0.1, 2, true]
    ]) {
      const { labels, fills, edges, centers } = bandPlot({ kappa, tMin, tMax, bins })
      assert.equal(fills.length, 1)
      assert.equal(edges.length, 2)
      const [upper, lower] = edges,
        [center] = centers
      const right = tMax >= 1 && bins ? 612 : 776
      assert.deepEqual(fills[0].clipRect, [64, 31, right - 64, 400])
      assert.equal(fills[0].pts.length, 2 * upper.length)
      assert.equal(upper[0][0], 64)
      assert.ok(
        Math.abs(upper.at(-1)[0] - (64 + ((Math.min(1, tMax) - tMin) * (right - 64)) / (tMax - tMin))) < 1e-9
      )
      for (const [i, [x, y]] of upper.entries()) {
        const t = tMin + ((x - 64) / (right - 64)) * (tMax - tMin),
          a = Math.exp(-kappa * t)
        const m = 0.1 - 0.08 * a,
          s = Math.sqrt((0.04 / kappa) * (0.05 * (1 - a * a) - 0.08 * (a - a * a)))
        assert.ok(Math.abs(y - (431 - (400 * (m + s)) / 0.16)) < 1e-6)
        assert.ok(Math.abs(lower[i][1] - (431 - (400 * (m - s)) / 0.16)) < 1e-6)
        assert.ok(Math.abs(center[i][1] - (y + lower[i][1]) / 2) < 1e-9)
      }
      assert.equal(
        labels.some(s => s === 'SD at T = ' + (kappa === 0.5 ? '0.03164' : '0.01581')),
        tMax >= 1
      )
    }
})
test('Band clips at zero, leaves picking intact and hides outside the 2D variance plot', () => {
  const band = bandPlot({ mean: false, xi: 1.2 })
  assert.ok(band.edges[1].some(pt => pt[1] > 431))
  assert.equal(band.centers.length, 0)
  assert.equal(band.hit(776, 406), 0)
  for (const opts of [
    { band1: false },
    { xi: 0 },
    { vol: true },
    { single: false },
    { tMin: 1.1, tMax: 2 }
  ]) {
    const { fills, edges } = bandPlot(opts)
    assert.equal(fills.length, 0)
    assert.equal(edges.length, 0)
  }
})
