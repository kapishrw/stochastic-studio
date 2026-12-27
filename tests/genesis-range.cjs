const { test } = require('node:test')
const assert = require('node:assert/strict')
const read = name => require('node:fs').readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8')
const src = read('studio')
const section = (from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)))
const drawing = [
  read('numerics'),
  section('const $ ', 'const speed '),
  section('const bands ', 'function syncDisplay('),
  read('axes'),
  section('function movingInput(', 'let lastLegend '),
  section('function put(', "$('play').onclick"),
  section('let cached,', "const canvas = $('plot')"),
  ...['plotrange', 'framing', 'progression', 'reflection'].map(read)
].join('\n')

// Run the drawing code with one reproducible sample, recording what the
// on-screen axes and terminal histogram would show without a browser.
function render({ plot, ref, mode, progress, theta = 0 }) {
  const marks = [],
    inks = {},
    rects = [],
    bars = []
  let depth = 0
  function finite(...coords) {
    assert.ok(coords.every(Number.isFinite))
  }
  const c = new Proxy(
    {
      canvas: { width: 700, height: 400 },
      save() {
        depth++
      },
      restore() {
        depth--
      },
      rect(...coords) {
        finite(...coords)
        rects.push(coords)
      },
      arc: finite,
      lineTo: finite,
      moveTo: finite,
      fillRect(...coords) {
        finite(...coords)
        bars.push(coords)
      },
      fillText(str, x, y) {
        finite(x, y)
        marks.push(str)
        inks[str] = this.fillStyle
      },
      measureText(s) {
        return { width: 6 * s.length }
      }
    },
    { get: (o, k) => o[k] || (() => {}) }
  )
  const document = {
    getElementById: () => ({ value: 'T', querySelectorAll: () => [] }),
    createElement: () => ({ getContext: () => c })
  }
  const renderPlot = new Function(
    'document',
    'c',
    'setup',
    drawing +
      `
   ref=setup.ref;mode=setup.mode;theta=setup.theta;N=limit=5;simulate()
   const gbProgress=setup.progress,extra=null,prefixSize=N,prefix={paths,ends,seed},gbInputs={years:[0,0,3]}
   const numeraire=false
 const heston=false,gir=false,gbm=false,pending=0,heldSlider=null,counting=false,flightRunning=false
   const flight={rows:{},fit:{horizon:2,R:5,minSD:1},plot:setup.plot}
   const customRange=k=>[v[k],v[k]],viewKey=()=>'test',lightPalette=[],surfacePalette=Array(65).fill('#abcdef')
   const Path2D=class {moveTo(){}lineTo(){}}
   const flightLabel=()=>'',context=()=>[c,700,400],legend=()=>{},accent='#fff',seriesA='#aabbcc',seriesB='#ddffcc'
   let values
   const stats=(...rows)=>values=rows
   display.stats=false
   draw()
   return values`
  )
  const stats = renderPlot(document, c, { ref, mode, plot, progress, theta })
  assert.equal(depth, 0)
  return { marks, rects, bars, stats, inks }
}
const plot = { state: { lo: 55, hi: 65, unit: 'relative' }, time: { lo: 0.2, hi: 0.8, unit: 'absolute' } }
test('time cuts hide out-of-window endpoints and origin while retaining full-sample statistics', () => {
  for (const progress of [false, true]) {
    const settings = { ref: false, mode: 1, progress }
    const full = render(settings),
      crop = render({ ...settings, plot })
    assert.equal(full.bars.length, 60)
    assert.equal(crop.bars.length, 0)
    assert.deepEqual(crop.stats, full.stats)
    assert.ok(full.marks.includes('X₀=0'))
    assert.ok(!crop.marks.includes('X₀=0'))
    for (const value of ['0.5', '1.5', '0.2', '0.8']) assert.ok(crop.marks.includes(value))
  }
})
test('reflection crop leaves crossing statistics unchanged and shows actual axis limits', () => {
  for (const mode of [0, 1])
    for (const progress of [false, true])
      for (const theta of [0, 120]) {
        const settings = { ref: true, mode, progress, theta }
        const full = render(settings),
          crop = render({ ...settings, plot })
        assert.deepEqual(crop.stats, full.stats)
        assert.ok(crop.rects.length > 0)
        assert.ok(crop.marks.includes('0.5') && crop.marks.includes('1.5'))
      }
})
test('a cropped Genesis floor hides the off-plot origin in both 3D views', () => {
  for (const mode of [0, 2])
    for (const progress of [false, true]) {
      const settings = { ref: false, mode, progress }
      const full = render(settings),
        crop = render({ ...settings, plot })
      assert.deepEqual(crop.stats, full.stats)
      assert.ok(!crop.marks.some(x => x.includes('X₀')))
      assert.equal(crop.inks['0.5'], '#9fe5ff')
      assert.equal(crop.inks['0.8'], '#ffda94')
      assert.equal(crop.inks.Density, '#8ef0c7')
      assert.ok(crop.marks.includes('0.5') && crop.marks.includes('1.5'))
    }
})
