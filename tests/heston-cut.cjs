const { test } = require('node:test')
const assert = require('node:assert/strict')
const code = require('node:fs').readFileSync(require.resolve('../dist/heston-cut.js'), 'utf8')
const hDrawCuts = new Function(code + ';return hDrawCuts')()
const colors = ['#42dbff', '#ffbb69', '#ff70b6']
const m = { x: new Float64Array([0, 10, 20, 30, 40]), unconditional: { pdf: [0, 0.02, 0.06, 0.02, 0] } }
const rows = [
  { pdf: [0, 0.05, 0.05, 0, 0], mean: 15, q10: 7, q90: 23 },
  { pdf: [0, 0.03, 0.04, 0.03, 0], mean: 20, q10: 8, q90: 32 },
  { pdf: [0, 0, 0.05, 0.05, 0], mean: 25, q10: 17, q90: 33 }
]
const curves = rows.map((row, i) => ({ row, color: colors[i], name: 'P' + (10 + i * 40) }))
function draw(options = {}, w = 810, h = 410) {
  const strokes = [],
    labels = [],
    dots = [],
    fills = [],
    stack = []
  let pts = [],
    dash = []
  const c = {
    save() {
      stack.push([this.font, this.textAlign, dash])
    },
    restore() {
      ;[this.font, this.textAlign, dash] = stack.pop()
    },
    beginPath() {
      pts = []
    },
    moveTo(x, y) {
      pts.push([x, y])
    },
    lineTo(x, y) {
      pts.push([x, y])
    },
    closePath() {},
    rect() {},
    clip() {},
    fill() {
      if (pts.length) fills.push(pts)
    },
    stroke() {
      if (pts.length) strokes.push({ color: this.strokeStyle, dash, pts })
    },
    setLineDash(d) {
      dash = d
    },
    arc(x, y) {
      dots.push([x, y])
    },
    createLinearGradient() {
      return { addColorStop() {} }
    },
    measureText(t) {
      return { width: String(t).length * 0.61 * parseInt(this.font.match(/(\d+)px/)[1]) }
    },
    fillText(t, x, y) {
      const width = this.measureText(t).width
      const left = x - (this.textAlign === 'center' ? width / 2 : this.textAlign === 'right' ? width : 0)
      labels.push({ t, x, y, left, right: left + width, color: this.fillStyle })
    }
  }
  hDrawCuts(c, w, h, { m, lo: 0, hi: 40, curves, ...options })
  assert.equal(stack.length, 0)
  for (const { pts } of strokes)
    for (const [x, y] of pts) {
      assert.ok(x >= 0 && x <= w && y >= 0 && y <= h, `stroke at ${x},${y} outside ${w} by ${h}`)
    }
  for (const [i, row] of labels.entries()) {
    assert.ok(row.left >= 0 && row.right <= w && row.y >= 0 && row.y <= h, 'label ' + JSON.stringify(row))
    for (const prior of labels.slice(0, i))
      if (Math.abs(row.y - prior.y) < 11) {
        assert.ok(
          row.right + 1 <= prior.left || prior.right + 1 <= row.left,
          'overlapping labels ' + JSON.stringify([row, prior])
        )
      }
  }
  return { strokes, labels, dots, fills }
}
test('Compare uses actual densities on one shared vertical axis and the marginal is optional', () => {
  const { strokes, labels, dots, fills } = draw({ showBand: true, showMarginal: true })
  assert.equal(fills.length, 3)
  assert.equal(dots.length, 0)
  assert.ok(labels.find(l => l.t === 'Terminal price' && l.color === '#9fe5ff'))
  assert.ok(labels.find(l => l.t === 'Density' && l.color === '#8ef0c7'))
  const lines = colors.map(color => strokes.find(s => s.color === color).pts)
  const [a, b, c] = lines.map(pts => pts[4][1] - pts[2][1])
  assert.ok(Math.abs(a / b - 5 / 4) < 1e-10)
  assert.equal(a, c)
  assert.ok(strokes.some(s => s.dash.length && s.color.startsWith('#e9efff')))
  assert.ok(!draw().strokes.some(s => s.dash.length))
})
test('Single slice shades the central interval and marks only a visible mean', () => {
  const one = { curves: [curves[0]], showBand: true, showMean: true }
  const { fills, dots, labels } = draw(one)
  assert.equal(fills.length, 2)
  const [a, b] = fills.map(f => f.at(-1)[0] - f[0][0])
  assert.ok(Math.abs(b / a - 16 / 40) < 1e-10)
  assert.equal(dots.length, 1)
  assert.ok(labels.some(l => l.t === 'Mean 15.00'))
  const cropped = draw({ ...one, lo: 16, hi: 17 })
  assert.equal(cropped.dots.length, 0)
  assert.equal(cropped.fills.length, 2)
  assert.deepEqual(cropped.fills[0], cropped.fills[1])
  assert.equal(draw({ ...one, showBand: false }).fills.length, 1)
})
test('Narrow crops interpolate sloping edges and preserve the original height scale', () => {
  const one = { curves: [curves[0]] }
  const getLine = opts => draw({ ...one, ...opts }).strokes.find(s => s.color === colors[0]).pts
  const full = getLine({}),
    narrow = getLine({ lo: 2, hi: 4 })
  assert.equal(narrow.length, 2)
  const [zero, high] = [full[0][1], full[1][1]]
  assert.ok(Math.abs((zero - narrow[0][1]) / (zero - high) - 0.2) < 1e-10)
  assert.ok(Math.abs((zero - narrow[1][1]) / (zero - high) - 0.4) < 1e-10)
  assert.ok(draw({ ...one, lo: 60, hi: 70 }).labels.some(l => l.t.includes('Outside')))
})
test('Coincident means spread their labels without moving their markers on small and large charts', () => {
  for (const [w, h] of [
    [280, 150],
    [335, 226],
    [440, 200],
    [668, 340],
    [1230, 588]
  ]) {
    const lines = curves.map(({ row, ...k }) => ({ ...k, row: { ...row, mean: 0.030301 } }))
    const { dots, labels } = draw(
      { m: { ...m, x: m.x.map(v => v / 1000) }, hi: 0.04, curves: lines, showMean: true, reverse: true },
      w,
      h
    )
    assert.equal(dots.length, 3)
    assert.ok(dots.every(pt => pt[0] === dots[0][0]))
    for (const color of colors) assert.ok(labels.some(l => l.color === color))
    assert.ok(labels.some(l => l.t === 'Terminal variance' && l.color === '#d5bdff'))
  }
})
test('Axis labels clear the corner for tight fractional windows on a compact inset', () => {
  for (const [lo, hi] of [
    [13.33, 188.72],
    [0.1, 0.100000001],
    [0.000175, 0.0001835]
  ]) {
    const { labels } = draw({ lo, hi, showMean: true }, 280, 150)
    assert.ok(labels.some(l => l.t === String(lo)))
    assert.ok(labels.some(l => l.t === String(hi)))
  }
})
