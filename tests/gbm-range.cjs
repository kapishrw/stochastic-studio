const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const read = file => fs.readFileSync(path.join(__dirname, '../dist', file), 'utf8')
const src =
  ['gbm.js', 'plotrange.js', 'framing.js', 'progression.js'].map(read).join('\n') +
  '\n' +
  [read('numerics.js'), read('axes.js')].join('\n')
const run = new Function(
  'location',
  'mode',
  'options',
  'plot',
  'c',
  'out',
  src +
    `
 gbm=true;gbScale=options.linear?1:0;gbProgress=options.progress;gbGreek=options.greek??1
 const n=8,v={...gbDefaults,years:1},seed=1,N=3,limit=3,prefixSize=3,extra=null
 const ends=[-.5,0,.5],paths=ends.map(z=>({p:Array.from({length:n+1},(_,i)=>z*i/n)}))
 const history=gbProgress?{z:ends,curves:paths.map(x=>x.p),T:1,lastStep:n}:null
 const numeraire=false
 const heston=false,gir=false,ref=false,pitch=.5,yaw=-.45,panX=0,panY=0,zoom=1
 const rows={years:{lo:.1,hi:2,cycles:1,phase:1}},flight={plot,rows},flightRunning=false
 const customRange=k=>k==='years'?[.1,2]:[v[k],v[k]]
 const stats=(...values)=>out.stats=values,legend=()=>{},chartLayout=()=>new Map(),movingInput=()=>false
 const accent='#aaa',grey='#bbb',seriesA='#abc',seriesB='#def',lightPalette=['#fff']
 flight.fit=planFrame(flight)
 out.axis=gbPlotSuggestions()
 if(gb3d())gbSurface(c,720,420,history);else gbFlat(c,720,420,history)
`
)
const abs = (lo, hi) => ({ unit: 'absolute', lo, hi })
function render(mode, plot, options = {}) {
  const out = { labels: [], inks: {}, bars: 0, dots: [] }
  const point = (x, y) => assert.ok(Number.isFinite(x) && Number.isFinite(y))
  let depth = 0
  const c = {
    canvas: { clientWidth: 720, clientHeight: 420 },
    save() {
      depth++
    },
    restore() {
      depth--
    },
    fill() {},
    stroke() {},
    clip() {},
    rect() {},
    beginPath() {},
    setLineDash() {},
    moveTo: point,
    lineTo: point,
    fillText(t) {
      out.labels.push(t)
      out.inks[t] = this.fillStyle
    },
    measureText(t) {
      return { width: 6 * String(t).length }
    },
    fillRect() {
      out.bars++
    },
    createLinearGradient() {
      return { addColorStop() {} }
    },
    arc(x, y) {
      point(x, y)
      out.dots.push([x, y])
    }
  }
  run({ search: '' }, mode, options, plot, c, out)
  assert.equal(depth, 0)
  return out
}
test('GBM time and price crops preserve all estimates with empty or partial views', () => {
  for (const mode of [0, 1, 2, 3, 4])
    for (const progress of [false, true]) {
      const base = render(mode, {}, { progress })
      for (const time of [abs(0.1, 0.7), abs(1.2, 1.4), abs(0.2, 1.4)]) {
        const price = abs(135, 140),
          view = render(mode, { time, price, logPrice: price }, { progress })
        assert.deepEqual(view.stats, base.stats)
        assert.deepEqual(view.axis, base.axis)
        if (mode === 2 || mode === 3) assert.equal(view.bars > 0, time.lo < 1 && time.hi > 1)
        else assert.equal(view.dots.length, time.lo < 1 && time.hi > 1 ? 1 : 0)
      }
    }
})
test('Linear and logarithmic wealth have independent limits in price units', () => {
  const plot = { price: abs(70, 150), logPrice: abs(55, 185) }
  const linear = render(2, plot, { linear: true }),
    log = render(2, plot)
  assert.ok(linear.labels.includes('70') && linear.labels.includes('150'))
  assert.ok(log.labels.includes('55') && log.labels.includes('185'))
  assert.deepEqual(log.stats, linear.stats)
})
test('Transform draws segments crossing a narrow window even if both ends are outside', () => {
  const points = [],
    trace = new Function('location', src + '\nreturn gbWindowTrace')({ search: '' })
  const add = trace(
    { moveTo: (x, y) => points.push([x, y]), lineTo: (x, y) => points.push([x, y]) },
    (x, y) => [x, y]
  )
  add(-1, -1)
  add(2, 2)
  assert.deepEqual(points, [
    [0, 0],
    [1, 1]
  ])
})
test('GBM handles very low positive spots on a cropped Gamma surface', () => {
  const price = abs(1e-323, 109)
  const view = render(4, { price, time: abs(0.02, 0.35) })
  assert.deepEqual(view.stats, render(4, {}).stats)
})

test('Transform and Density distinguish time, displayed price and surface height', () => {
  for (const mode of [0, 1]) {
    const { inks } = render(mode, {})
    assert.equal(inks.t, '#ffda94')
    assert.equal(inks.Y, '#9fe5ff')
    assert.equal(inks.Density, '#8ef0c7')
  }
})
