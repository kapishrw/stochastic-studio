const { between } = require('./helpers/source.cjs')
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const read = name => fs.readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8')
const source = ['heston-model', 'heston-call-model', 'local-model', 'local-benchmark', 'local-charts']
  .map(read)
  .join('\n')
const model = new Function(
  source + '\n' + read('numerics') + '\nreturn {LocalModel,lvCurves,lvReadout,lvSmoothed}'
)()
const p = {
  T: 1.4,
  spot: 100,
  rate: 0.04,
  dividend: 0.01,
  v0: 0.0625,
  kappa: 2,
  xi: 0.42,
  rho: -0.72,
  theta: 0.04,
  N: 1000,
  steps: 60,
  seed: 637,
  progress: true
}
const d = model.LocalModel.solve(p)
const near = (a, b, tol = 1e-10) => assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b)

test('Thresholds use all raw outcomes strictly above s and prices use all N discounted payoffs', () => {
  const probe = d.endH[0]
  const tail = model.lvReadout(p, d, probe, false)
  const price = model.lvReadout(p, d, probe, true)
  for (const [i, draws] of [d.endH, d.endL].entries()) {
    near(tail[i], draws.filter(x => x > probe).length / p.N)
    near(price[i], (Math.exp(-p.rate * p.T) * draws.reduce((s, x) => s + Math.max(x - probe, 0), 0)) / p.N)
  }
  assert.equal(model.LocalModel.solve({ ...p, strike: 70, probe: 150 }), d)
})
test('The local and Heston price curves and standard errors agree with direct payoff samples', () => {
  const chart = model.lvCurves(p, d, [70, 130], 6, true)
  for (const [sample, curve, err, gap] of [
    [d.endH, chart.H, chart.seH, chart.dh],
    [d.endL, chart.L, chart.seL, chart.dl]
  ]) {
    for (const [j, k] of chart.xs.entries()) {
      const y = sample.map(x => Math.exp(-p.rate * p.T) * Math.max(0, x - k))
      const mean = y.reduce((a, b) => a + b, 0) / p.N
      const ss = y.reduce((a, b) => a + (b - mean) ** 2, 0)
      near(curve[j], mean)
      near(err[j], Math.sqrt(ss / (p.N * (p.N - 1))))
      near(gap[j], mean - chart.G[j])
      assert.ok(chart.uncertainty >= Math.abs(gap[j]) + 1.96 * err[j])
    }
  }
  const high = model.lvCurves(p, d, [1e6, 2e6], 2, true)
  assert.deepEqual(high.seH, [null, null, null])
  assert.deepEqual(high.seL, [null, null, null])
})
test('Both smoothed log-price samples and the matched GBM density integrate to one in price units', () => {
  const chart = model.lvCurves(p, d, [0, 700], 1400, false)
  for (const curve of [chart.H, chart.L, chart.G]) {
    assert.equal(curve[0], 0)
    near(curve.reduce((a, b) => a + b) / 2, 1, 0.0001)
  }
  const crop = model.lvCurves(p, d, [95, 105], 20, false)
  for (const k of ['H', 'L', 'G', 'dh', 'dl']) near(chart[k][200], crop[k][10])
})
test('Matched GBM tail is the negative discounted strike derivative with discount removed', () => {
  const stock = 100
  const [g0, g1] = [stock - 0.001, stock + 0.001].map(k => model.lvReadout(p, d, k, true)[2])
  near((-(g1 - g0) / 0.002) * Math.exp(p.rate * p.T), model.lvReadout(p, d, stock, false)[2], 1e-6)
})
test('All ten presets use distinct IDs in their views, valid tracks, and finite unclipped frame ranges', () => {
  const specs = between(read('heston'), 'const hSpec', 'const hBase')
  const hooks = ['themes', 'sweeps', 'composer', 'framing', 'plotrange', 'local'].map(read).join('\n')
  const result = new Function(
    'globalThis',
    source +
      '\n' +
      read('numerics') +
      '\n' +
      specs +
      hooks +
      `
 const v={},spec={},canvas={addEventListener(){}},location={hash:''},$=id=>({})
 const numeraire=false,heston=false,gir=false,gbm=false,ref=false
 const result=[]
 lvInit()
 for(var mode=0;mode<3;mode++){
  planId=viewKey()
  const opts=studioPresets(),keys=sweepKeys()
  for(const o of opts){
   const rows={}
   for(const [key,[lo,hi,cycles,z]] of Object.entries(o.tracks)){
    const [a,b]=bounds(key)
    if(!keys.includes(key)||lo<a||hi>b||lo>hi||z<lo||z>hi)throw Error(o.name+' '+key)
    rows[key]={lo,hi,cycles,phase:lo===hi?0:Math.acos(2*(z-lo)/(hi-lo)-1)}
   }
   if(o.id==='widening-gap'){
    if(!o.vsH||!o.fourier||o.secs!==24||rows.count.lo!==10000||rows.lProbe.lo!==100||rows.lProbe.hi!==140)throw Error('Incorrect strike comparison')
    if(Object.entries(rows).some(([k,r])=>k!=='lProbe'&&r.lo!==r.hi))throw Error('Only strike should move')
    for(const axis of lvAxes())if(plotProblem(axis,o.plot[axis.key]))throw Error('Invalid zoom')
   }
   lvState.vsH=!!o.vsH;lvState.fourier=!!o.fourier
   const fit=lvFrame(rows)
   for(const axis of lvAxes()){
    const [lo,hi]=fit[axis.key]
    if(!Number.isFinite(lo+hi)||hi<=lo)throw Error(o.name+' '+axis.key)
   }
   result.push(planId+'/'+o.id)
  }
 }
 return result
 `
  )({ localVol: true })
  assert.equal(new Set(result).size, 10)
})

test('Widening gap compares both models with Fourier Heston while only the strike changes', () => {
  const inputs = { ...p, T: 2.4, steps: 120, N: 10000 }
  const sample = model.LocalModel.solve(inputs)
  const compare = { fourier: true, vsH: true }
  const chart = model.lvCurves(inputs, sample, [100, 140], 2, true, compare)
  const simulated = model.lvCurves(inputs, sample, [100, 140], 2, true)
  assert.equal(chart.fourier, true)
  assert.deepEqual(chart.seH, [null, null, null])
  assert.deepEqual(chart.L, simulated.L)
  assert.deepEqual(chart.seL, simulated.seL)
  assert.deepEqual(chart.G, simulated.G)
  for (const [i, k] of chart.xs.entries()) {
    near(chart.H[i], [15.5400024, 6.885291, 2.338807][i], 0.000002)
    near(chart.dg[i], [0.395535, 1.602389, 1.950972][i], 0.000002)
    near(chart.dl[i], chart.L[i] - chart.H[i])
    near((chart.dg[i] / chart.H[i]) * 100, [2.55, 23.27, 83.42][i], 0.01)
    const point = model.lvReadout(inputs, sample, k, true, chart.H[i])
    assert.deepEqual(point, [chart.H[i], chart.L[i], chart.G[i]])
    assert.equal(model.LocalModel.solve({ ...inputs, strike: k }), sample)
  }
  const differentSeed = { ...inputs, seed: 638, N: 500 }
  const repeat = model.lvCurves(
    differentSeed,
    model.LocalModel.solve(differentSeed),
    [100, 140],
    2,
    true,
    compare
  )
  assert.deepEqual(repeat.dg, chart.dg)
  assert.notDeepEqual(repeat.L, chart.L)
  const curve = model.lvCurves(inputs, sample, [100, 160], 600, true, compare)
  const peak = curve.xs[curve.dg.indexOf(Math.max(...curve.dg))]
  assert.ok(peak > 135 && peak < 138, 'Peak strike ' + peak)
})
test('Fourier fallback preserves the simulated reference and never changes the marginal view', () => {
  const extreme = { ...p, rho: 1, kappa: 0.6, xi: 1.2, theta: 0.005, v0: 0.001, T: 2.4 }
  const data = model.LocalModel.solve(extreme)
  const compare = { fourier: true, vsH: true }
  const chart = model.lvCurves(extreme, data, [90, 110], 2, true, compare)
  assert.equal(chart.fourier, false)
  assert.deepEqual(chart.H, model.lvCurves(extreme, data, [90, 110], 2, true).H)
  assert.deepEqual(
    chart.dl,
    chart.L.map((x, i) => x - chart.H[i])
  )
  assert.deepEqual(
    model.lvCurves(p, d, [20, 220], 16, false, compare),
    model.lvCurves(p, d, [20, 220], 16, false)
  )
})
