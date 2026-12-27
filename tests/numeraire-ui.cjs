const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const model = require('../dist/numeraire-model.js')
const source = ['themes', 'sweeps', 'composer', 'framing', 'plotrange', 'numeraire', 'numeraire-surface']
  .map(name => fs.readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8'))
  .join('\n')

// Exercise the production composer and both renderers with a recording canvas.
function studio(mode = 0) {
  const data = {},
    $ = id => (data[id] ??= { children: [] }),
    noop = () => {}
  const result = { dots: [], bars: [], labels: [], paths: [], clips: [] }
  let points = [],
    rect
  const canvas = {
    save: noop,
    restore: noop,
    setLineDash: noop,
    beginPath() {
      points = []
      rect = null
    },
    moveTo(x, y) {
      points.push([x, y])
    },
    lineTo(x, y) {
      points.push([x, y])
    },
    rect(...coords) {
      rect = coords
    },
    clip() {
      if (rect) result.clips.push(rect)
    },
    stroke() {
      if (points.length > 2) result.paths.push(points)
    },
    fill: noop,
    strokeText: noop,
    fillText: t => result.labels.push(t),
    fillRect: (_x, _y, width) => result.bars.push(width),
    measureText: s => ({ width: s.length * 7 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    setAttribute: noop
  }
  const api = new Function(
    'NumeraireModel',
    'mode',
    '$',
    'canvas',
    'result',
    source +
      `
  const spec={},v={},location={hash:''},ref=false,gbm=false,heston=false,gir=false
  const gbLabels={},hLabels={},fmt=x=>x.toFixed(2),pdf=z=>Math.exp(-z*z/2)/Math.sqrt(2*Math.PI)
  const put=(el,t)=>el.textContent=t,stats=(...r)=>result.stats=r.map(row=>row[1])
  const legend=()=>{},line=()=>{},label=(_c,_x,_y,t)=>result.labels.push(t)
  const tickNumber=String,dot=(_c,p,radiusColor,r)=>result.dots.push({p,r})
  let limit=52,pausedSweep=false,timer=null,zoom=1,yaw=-.42,pitch=.43,panX=0,panY=0
  ;[seriesA,seriesB,accent]=themes[3][2]
  numeraire=true;nuInit();planId=viewKey();$('pick').value=nuState.picks[mode]
  return {v,sweepNames,state:nuState,params:nuParams,sample:nuSample,frame:nuFrame,keys:sweepKeys(),bounds,
   id:planId,axes:plotAxes(),presets:studioPresets(),format:nuFormat,
   draw(plot=null,drawn=52,{uniform=false,rows={},phase}={}){
    for(const a of [result.dots,result.labels,result.paths,result.clips,result.bars])a.length=0
    timer=uniform?1:null
    if(uniform)$('pick').value='nTau'
    flight=plot?{plot,rows,fit:planFrame({rows})}:null
    if(phase!==undefined)applySweepValues(flight,phase)
    limit=drawn;nuDraw(canvas,880,466)
   }}
 `
  )(model, mode, $, canvas, result)
  return { ...api, result, $ }
}

// Capture one pair in pixel coordinates so a correct simulation projected onto
// a stretching axis (or a partial step drawn as a full step) also fails here.
function pair(app, tau, options = {}, plot = null) {
  app.v.nTau = tau
  app.draw(plot, 1, options)
  const [left, , width] = app.result.clips[0]
  const paths = app.result.paths.slice()
  assert.equal(paths.length, 2)
  return { paths, fraction: path => (path.at(-1)[0] - left) / width }
}

test('Manual and uniform horizons move the tip on the same three-year time axis', () => {
  const app = studio()
  app.sample(100)
  assert.equal(app.state.progress, true)
  const first = pair(app, 1),
    second = pair(app, 2),
    rewind = pair(app, 1)
  assert.deepEqual(rewind.paths, first.paths)
  for (const [i, path] of first.paths.entries()) {
    assert.equal(path.length, 257)
    assert.equal(second.paths[i].length, 513)
    assert.deepEqual(second.paths[i].slice(0, 257), path)
    assert.ok(Math.abs(first.fraction(path) - 1 / 3) < 1e-12)
    assert.ok(Math.abs(second.fraction(second.paths[i]) - 2 / 3) < 1e-12)
  }
  assert.deepEqual(pair(app, 1, { uniform: true }).paths, first.paths)
  app.state.progress = false
  const scaledYear = pair(app, 1)
  for (const uniform of [false, true]) {
    const scaled = pair(app, 1.5, { uniform })
    for (const [i, path] of scaled.paths.entries()) {
      assert.equal(path.length, scaledYear.paths[i].length)
      assert.ok(Math.abs(scaled.fraction(path) - 0.5) < 1e-12)
    }
  }
})

test('A fractional horizon keeps all finished 1/256-year steps and adds just the partial tip', () => {
  const app = studio(),
    tau = 1 + 1 / 1024
  app.sample(100)
  const before = pair(app, 1),
    tip = pair(app, tau)
  for (const [i, path] of tip.paths.entries()) {
    assert.deepEqual(path.slice(0, -1), before.paths[i])
    assert.ok(Math.abs(tip.fraction(path) - tau / 3) < 1e-12)
  }
})

test('Custom sweep reveals and rewinds on its own fixed time frame and respects Plot range', () => {
  const app = studio(),
    rows = { nTau: { lo: 0.5, hi: 2, cycles: 1, phase: Math.PI } }
  app.sample(100)
  const at = (phase, plot = {}) => pair(app, 0.5, { rows, phase }, plot)
  const start = at(0),
    end = at(0.5)
  assert.deepEqual(at(1).paths, start.paths)
  for (const [i, path] of start.paths.entries()) {
    assert.equal(path.length, 129)
    assert.deepEqual(end.paths[i].slice(0, 129), path)
    assert.ok(Math.abs(start.fraction(path) - 0.25) < 1e-12)
    assert.ok(Math.abs(end.fraction(end.paths[i]) - 1) < 1e-12)
  }
  const stats = app.result.stats
  const cut = at(0, { time: { unit: 'absolute', lo: 0.25, hi: 1.5 } })
  for (const path of cut.paths) assert.ok(Math.abs(cut.fraction(path) - 0.2) < 1e-12)
  assert.deepEqual(app.result.stats, stats)
  at(0.5, { time: { unit: 'absolute', lo: 0.25, hi: 1.5 } })
  assert.equal(app.result.dots.length, 0)
})

test('Numeraire distinguishes the sweep horizon from elapsed time on the path axis', () => {
  const paths = studio()
  for (const app of [paths, studio(1)]) assert.equal(app.sweepNames.nTau, 'Time horizon τ (years)')
  paths.draw()
  assert.equal(paths.axes[0].label, 'Elapsed time (years)')
  assert.ok(paths.result.labels.includes(paths.axes[0].label))
})

test('Numeraire presets use the correct plot, control units and legal sweep bounds', () => {
  const paths = studio(),
    surface = studio(1)
  assert.deepEqual([paths.id, surface.id], ['n0', 'n1'])
  assert.deepEqual(
    paths.axes.map(a => a.key),
    ['time', 'state']
  )
  assert.deepEqual(
    surface.axes.map(a => a.key),
    ['rho', 'sm']
  )
  assert.deepEqual(paths.bounds('limit'), [1, 160])
  assert.deepEqual(paths.bounds('count'), [1, 100000])
  assert.equal(paths.format('nSm', 0.405), '0.405')
  assert.equal(paths.format('nSn', 0.012), '0.012')
  for (const app of [paths, surface]) {
    assert.ok(app.presets.length >= 2)
    assert.equal(app.keys.includes('count'), app === paths)
    assert.equal(app.keys.includes('pitch'), app === surface)
    for (const preset of app.presets) {
      const rows = {}
      for (const [k, [lo, hi, cycles, start]] of Object.entries(preset.tracks)) {
        const [a, b] = app.bounds(k)
        assert.ok(
          app.keys.includes(k) && a <= lo && lo <= start && start <= hi && hi <= b && cycles >= 1,
          preset.name + ' ' + k
        )
        rows[k] = { lo, hi }
      }
      const fit = app.frame(rows)
      assert.ok(fit.horizon >= rows.nTau.hi)
      assert.ok(fit.low < 100 && fit.high > 100)
    }
  }
})

test('The covariance frame covers the whole sweep and only mean shift scales with the time horizon', () => {
  const app = studio(1),
    rows = { nSn: { lo: 0.05, hi: 0.45 }, nSx: { lo: 5, hi: 30 }, nTau: { lo: 1, hi: 2 } }
  const mean = app.frame(rows)
  app.state.terminal = false
  const drift = app.frame(rows)
  assert.equal(mean.zMax, 2 * drift.zMax)
  assert.ok(Math.abs(drift.zMax - 30 * (0.6 - 0.05)) < 1e-10)
})

test('Clipping X and drawing a single pair leave all three estimates and baseline unchanged', () => {
  const a = studio()
  a.sample(1e6)
  assert.equal(a.params().n, 100000)
  a.sample(2500)
  const m = model.simulate(a.params())
  a.draw({ state: { unit: 'absolute', lo: 80, hi: 110 } }, 1)
  assert.deepEqual(
    a.result.stats,
    [m.meanN, m.meanM, m.weighted, 106].map(n => n.toFixed(2))
  )
  assert.match(a.$('sample').textContent, /1 pair.*2,500/)
  assert.ok(a.result.bars.some(w => w > 0) && a.result.bars.every(Number.isFinite))
  const det = studio()
  det.v.nSx = 0
  det.draw()
  assert.ok(det.result.labels.includes('Point mass'))
  assert.equal(det.result.stats.at(-1), '100.00')
})

test('Cropping the saddle hides a selection outside its axes but keeps the analytical values', () => {
  const a = studio(1),
    b = studio(1)
  a.draw()
  b.draw({ rho: { unit: 'absolute', lo: -1, hi: -0.2 } })
  assert.ok(a.result.dots.length > 0)
  assert.equal(b.result.dots.length, 0)
  assert.deepEqual(b.result.stats, a.result.stats)
  assert.deepEqual(a.result.stats, ['0.00', '6.00', '100.00', '106.00'])
})

test('Style-only redraws reuse the numeraire sample while model edits invalidate it', () => {
  let runs = 0
  const cached = new Function('NumeraireModel', source + '\nreturn nuSimulation')({
    simulate(p, options) {
      return { ...p, ...options, run: ++runs }
    }
  })
  const p = { rho: 0.4, n: 100, seed: 637, tau: 0.25, progress: true }
  const original = cached(p, 10)
  assert.equal(cached({ ...p }, 10), original)
  for (const [key, value] of Object.entries({ rho: -0.3, n: 101, seed: 900, tau: 0.5, progress: false })) {
    const old = cached(p, 10)
    p[key] = value
    assert.notEqual(cached(p, 10), old)
  }
  const prev = cached(p, 10)
  assert.notEqual(cached(p, 25), prev)
})
