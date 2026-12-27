const { test } = require('node:test')
const assert = require('node:assert/strict')
const read = name => require('node:fs').readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8')
const render = new Function(
  'line',
  ['heston-model', 'heston-clip', 'heston-render'].map(read).join('\n') + '\nreturn hPathReferences'
)
const p = { T: 1.4, v0: 0.0625, theta: 0.04, kappa: 2, draw: 24 }
function draw({
  mean = true,
  level = true,
  vol = false,
  count = p.draw,
  tMin = 0,
  tMax = 2,
  lo = 0,
  hi = 0.1
} = {}) {
  const edges = [],
    faces = []
  let overlay = false
  const plot = render((c, pts, ink, width, fill) => {
    if (fill) faces.push(pts)
    if (overlay && width < 2) edges.push(pts)
  })
  const c = { createLinearGradient: () => ({ addColorStop() {} }) },
    axis = vol ? Math.sqrt : x => x
  const front = plot(
    c,
    (x, y, z) => [x, y, z],
    { ...p, draw: count },
    { tMin, tMax, horizon: tMax },
    { mean, level },
    t => (t - tMin) / (tMax - tMin),
    v => (axis(v) - axis(lo)) / (axis(hi) - axis(lo))
  )
  overlay = true
  front?.()
  return { edges, faces }
}
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, a + ' vs ' + b)
test('Each path reference spans the drawn path slots only through T, with the selected units', () => {
  for (const vol of [false, true]) {
    const { faces, edges } = draw({ vol })
    assert.equal(faces.length, 2)
    for (const points of faces) assert.deepEqual(new Set(points.map(q => q[1])), new Set([0, 1]))
    for (const [i, points] of edges.entries()) {
      close(points[0][0], 0)
      close(points.at(-1)[0], p.T / 2)
      for (const [x, , height] of points) {
        const v = p.theta + (i ? (p.v0 - p.theta) * Math.exp(-p.kappa * 2 * x) : 0)
        close(height, vol ? Math.sqrt(v / 0.1) : v / 0.1)
      }
    }
  }
})
test('References can be switched independently, clip to time and state limits and center on a single path', () => {
  assert.equal(draw({ mean: false, level: false }).faces.length, 0)
  for (const mean of [false, true]) {
    assert.equal(draw({ mean, level: !mean }).faces.length, 1)
    const { faces, edges } = draw({ count: 1, mean, level: !mean })
    assert.equal(faces.length, 0)
    assert.equal(edges.length, 1)
    assert.ok(edges[0].every(pt => pt[1] === 0.5))
  }
  const crop = draw({ tMin: 0.1, tMax: 1.15, lo: 0.045, hi: 0.05 })
  assert.equal(crop.faces.length, 1)
  close(crop.edges[0][0][2], 1)
  close(crop.edges[0].at(-1)[2], 0)
  for (const p of crop.faces[0]) assert.ok(p.every(x => x >= -1e-10 && x <= 1 + 1e-10))
  assert.equal(draw({ tMin: 1.5 }).edges.length, 0)
})
