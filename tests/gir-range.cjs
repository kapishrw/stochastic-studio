const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const read = file => fs.readFileSync(path.join(__dirname, '../dist', file), 'utf8')
const source = [read('girsanov.js'), read('plotrange.js'), read('framing.js'), read('axes.js')].join('\n')
const run = new Function(
  'mode',
  'plot',
  'options',
  'c',
  'out',
  source +
    `
 const gir=true,ref=false,flight={fit:{R:5,horizon:2,maxTilt:1},rows:{},plot}
 const flightRunning=false,gbProgress=!!options.progress
 const v={T:1,tilt:1},yaw=0,pitch=options.pitch??Math.PI/2,zoom=1,panX=0,panY=0
 const keys={pick:'T',weight:'dynamic',selection:'hybrid',criterion:'bars',...options}
 const $=name=>({value:keys[name]})
 const put=()=>{},fmt=String,flightLabel=()=>'',customRange=()=>[1,2],stats=(...rows)=>out.stats=rows
 const blend=()=>'',legend=()=>{},chartLayout=()=>new Map(),movingInput=()=>false
 const seriesA='#112233',seriesB='#203040',accent='#abcdef',endpointInk=[],endpointCurve='',lightPalette=[]
 const singleHue=false,hybridCount=()=>0,pdf=x=>Math.exp(-x*x/2)/Math.sqrt(2*Math.PI)
 const n=2,ends=[-1,0,2],N=3,limit=1,extra=null
 const girRandomPaths=()=>[{p:[0,.5,-1]}]
 const selectedPaths=(kind,shown,d,a,chart)=>{out.sample={...a,...chart};return girRandomPaths()}
 let lastLegend
 drawG(c,700,400)
`
)
const abs = (lo, hi) => ({ unit: 'absolute', lo, hi })
function render(mode, plot, options = {}) {
  const out = { bars: [], labels: [], inks: {}, dots: [], points: [], rects: [] }
  let depth = 0
  const c = {
    save() {
      depth++
    },
    restore() {
      depth--
    },
    fill() {},
    stroke() {},
    clip() {},
    beginPath() {},
    setLineDash() {},
    rect(...a) {
      out.rects.push(a)
    },
    createLinearGradient() {
      return { addColorStop() {} }
    },
    fillRect(...a) {
      out.bars.push(a)
    },
    measureText(text) {
      return { width: 6 * String(text).length }
    },
    fillText(t) {
      out.labels.push(t)
      out.inks[t] = this.fillStyle
    },
    lineTo(x, y) {
      assert.ok(Number.isFinite(x) && Number.isFinite(y))
      out.points.push([x, y])
    },
    arc(x, y) {
      out.dots.push([x, y])
    },
    translate() {}
  }
  run(mode, plot, options, c, out)
  assert.equal(depth, 0)
  return out
}
test('Girsanov crops preserve weights, bin scores, sample statistics and the visible terminal time', () => {
  const base = render(0, {})
  const view = render(0, { state: abs(0.25, 2.75), time: abs(0.1, 1.5) })
  assert.deepEqual(view.stats, base.stats)
  assert.deepEqual(view.sample, base.sample)
  assert.equal(view.bars.length, 84)
  assert.ok(view.labels.includes('0.25') && view.labels.includes('2.75'))
  assert.ok(!view.labels.includes('B₀=0'))
  assert.equal(render(0, { time: abs(0.1, 0.9) }).bars.length, 0)
})
test('Both routes share state limits and time limits apply only to the paired path view', () => {
  const plot = { state: { unit: 'relative', lo: 25, hi: 60 }, time: abs(0.1, 0.9) }
  for (const route of ['split', 'separate', 'hist']) {
    const { labels, bars } = render(2, plot, { route })
    assert.ok(labels.includes('-2.5') && labels.includes('1'))
    assert.equal(bars.length === 0, route === 'split')
  }
})
test('Girsanov surfaces clip the highlighted crossing and handle empty time slices', () => {
  for (const surface of ['ratio', 'both', 'diff', 'p', 'q']) {
    for (const progress of [true, false]) {
      const opts = { surface, progress }
      const outside = render(1, { state: abs(-2, -1), time: abs(0.1, 0.7) }, opts)
      assert.equal(outside.dots.length, 0)
      const inside = render(1, { state: abs(0.175, 0.177), time: abs(0.1, 0.7) }, opts)
      assert.equal(inside.dots.length, ['ratio', 'both', 'diff'].includes(surface) ? 2 : 0)
      if (inside.dots.length) assert.ok(Math.abs(inside.dots[0][1] - inside.dots[1][1]) > 300)
      assert.equal(render(1, { time: abs(1.2, 1.5) }, opts).dots.length, 0)
    }
  }
})

test('Girsanov labels the height in the selected quantity and separates it from B and time', () => {
  for (const [surface, name] of [
    ['both', 'Density'],
    ['diff', 'Density change'],
    ['ratio', 'ln(1 + Z)']
  ]) {
    const { inks } = render(1, {}, { surface, pitch: 0.3 })
    assert.equal(inks.B, '#9fe5ff')
    assert.equal(inks.t, '#ffda94')
    assert.equal(inks[name], surface === 'ratio' ? '#d5bdff' : '#8ef0c7')
  }
})
