// Run saved plans through the real editor, frame calculation and playback clock.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const read = name => require('node:fs').readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8')
const studio = read('studio'),
  palette = read('themes')
const src =
  ['composer', 'sweeps', 'framing', 'plotrange', 'gbm', 'heston-explorer', 'heston', 'selection', 'girsanov']
    .map(read)
    .join('\n') +
  '\n' +
  palette.slice(0, palette.indexOf('function blend(')) +
  studio.slice(studio.indexOf('const defaults '), studio.indexOf('let zMean ')) +
  read('numerics')

const mount = new Function(
  'chapter',
  'plan',
  'location={search:""}',
  src +
    `
 const nodes={},noop=()=>{},valid=()=>true
 const $=id=>nodes[id]??={value:'',textContent:'',dataset:{},children:[],style:{},addEventListener:noop,setAttribute:noop,classList:{toggle:noop},
   focus:noop,querySelector:noop,reportValidity:valid,checkValidity:valid,selectedOptions:[]}
 const put=(el,x)=>el.textContent=x,draw=noop,queueDraw=noop,syncAction=noop,barrierText=noop
 const mode=+chapter[1],ref=chapter[0]==='r',gir=chapter[0]==='g',viewKey=()=>chapter
 const numeraire=false
 gbm=chapter[0]==='m';heston=chapter[0]==='h'
 Object.assign(v,hBase,gbDefaults,{mu:.5,years:1,hT:1})

 Object.assign(spec,gbInputs)
 gbInstallSweeps()
 if(!heston)$('limitLabel').hidden=gbm?!gbSim():ref?mode===1:mode===2
 if(gir){
  $('selection').value='hybrid'
  Object.assign($('criterion'),{value:'bars',options:[{},{}]})
 }
 const localStorage={getItem(){return this.raw},setItem(k,data){this.raw=data}}
 let generation=0,pausedSweep=false,labelLayout,layer,sweepCache,lockedPath,zoom,panX,panY,yaw=0,theta=45,timer
 let N=10000,limit=150,stream,requestNumber=0,loads=0
 let seed=637
 const prefixSize=10000,loadPrefix=(n,nextSeed)=>{N=n;seed=nextSeed;loads++}
 const requestAnimationFrame=fn=>fn,cancelAnimationFrame=noop,performance={now:()=>0},speed=()=>1
 function stopSweep(){timer=null;clearFlight()}
 let pitch=.38
 const axisNumber=String,canvas=$('plot'),applyTheme=t=>put($('themeName'),t[0])
 const studioLesson=noop,resetCamera=()=>{yaw=pitch=.48}
 const panning=false
 gbLesson=gbChoices=gbTimeControls=noop
 if(heston){
  hInit()
  hView=()=>renderComposer()
 }
 sweepMenu=()=>{$('sweepChoice').value=sweepChoices.get(planId)||'draft'}
 renderPlotRanges=noop
 // Supply just the track table fields. Range parsing and validation run in the composer.
 fillTracks=(keys,draft)=>{
   $('duration').value=draft.secs
   $('tracks').children=keys.filter(k=>draft[k]).map(key=>{
     const r=draft[key],input=x=>({value:String(x),checkValidity:valid,reportValidity:valid,focus:noop})
     const fields=[{checked:r.on},input(r.lo*rangeFactor(key)),input(r.hi*rangeFactor(key)),input(r.cycles)]
     if(key==='count')fields.pop()
     const row={dataset:{key},querySelectorAll:()=>fields}
     for(const [i,field] of ['on','lo','hi','cycles'].slice(0,fields.length).entries()){
      Object.assign(fields[i],{dataset:{field},closest:()=>row})
     }
     return row
   })
 }
 if(plan)sweepPlans.set(chapter,plan)
 initComposer();renderComposer();$('sweepName').value='Saved settings'
 return {v,$,params:hParams,kind:hKind,state:()=>hState,presets:studioPresets,select:id=>{$('sweepChoice').value=id;chooseSweep()},
   angles:(a,b)=>{yaw=a*Math.PI/180;pitch=b*Math.PI/180},fixAngles:fixCameraAngles,keys:sweepKeys,
   plan:()=>sweepPlans.get(planId),items:savedSweeps,save:$('saveSweep').onclick,reload:$('reloadSweep').onclick,
   play:$('customPlay').onclick,running:()=>flightRunning,hasFrame:()=>!!timer,
   step:i=>timer(i*100),fit:()=>flight.fit,preview:plotSuggestions,value:sweepValue,loads:()=>loads,
   rows:()=>flight.rows,bounds,seed:()=>seed,scene:()=>({pitch,gbGreek,gbLayer,gbScale,gbProgress}),look:looks[chapter]}
`
)

const track = (lo, hi = lo, on = true) => ({ on, lo, hi, cycles: 1 })
// Switch directly between presets while the previous one is running. A hidden
// track, stale representation or unreset time mode would change the next loop.
for (const chapter of ['b0', 'b1', 'b2', 'r0', 'r1', 'g0', 'g1', 'g2', 'm0', 'm1', 'm2', 'm3', 'm4']) {
  const total = ['b0', 'b1', 'r0'].includes(chapter) ? 2 : 3
  test(
    chapter + ' loads ' + total + ' distinct Studio presets and closes each loop on its preview frame',
    () => {
      const e = mount(chapter),
        presets = e.presets()
      assert.equal(presets.length, total)
      for (const key of ['id', 'name']) assert.equal(new Set(presets.map(p => p[key])).size, total)
      const close = (a, b, label) =>
        assert.ok(Math.abs(a - b) < 1e-8, label + ' expected ' + b + ', got ' + a)
      for (const p of presets) {
        e.select(p.id)
        assert.ok(!e.running() && !e.hasFrame(), p.name)
        assert.equal(e.seed(), 637)
        assert.equal(e.value('count'), 10000)
        assert.equal(e.$('themeName').textContent, p.theme ?? e.look[1])
        assert.equal(e.value('limit'), p.limit ?? e.look[4] ?? 150)
        assert.equal(e.plan().secs, p.secs)
        assert.ok(Number.isInteger(p.secs) && p.secs >= 2 && p.secs <= 600)
        const scene = e.scene()
        if (p.pitch != null) assert.equal(scene.pitch, p.pitch)
        if (chapter !== 'm4') assert.equal(scene.gbProgress, p.progress ?? true)
        if (chapter === 'm0') assert.equal(scene.gbLayer, p.gbLayer ?? 0)
        if (chapter === 'm2') assert.equal(scene.gbScale, p.gbScale ?? 0)
        if (chapter === 'm4') assert.equal(scene.gbGreek, p.gbGreek ?? 1)
        if (chapter === 'g0') {
          assert.equal(e.$('weight').value, p.weight ?? 'dynamic')
          assert.equal(e.$('criterion').value, p.criterion ?? 'bars')
          assert.equal(+e.$('cutoff').value, p.cutoffTick ?? 330)
        }
        if (chapter === 'g1') assert.equal(e.$('surface').value, p.surface)
        if (chapter === 'g2') assert.equal(e.$('route').value, p.route)
        const keys = Object.keys(p.tracks)
        assert.deepEqual(Object.keys(e.rows()).sort(), keys.slice().sort(), p.name)
        assert.ok(keys.some(k => e.rows()[k].lo < e.rows()[k].hi))
        for (const [lo, hi] of Object.values(e.preview()))
          assert.ok(Number.isFinite(lo + hi) && hi > lo, p.name)
        const values = Object.fromEntries(keys.map(k => [k, []]))
        for (const k of keys) {
          const [lo, hi, cycles, start] = p.tracks[k],
            [min, max] = e.bounds(k)
          assert.ok(min <= lo && lo <= start && start <= hi && hi <= max, p.name + ' ' + k)
          const step = ['mix', 'angle', 'count', 'limit'].includes(k) ? 1 : 0.001
          for (const x of [lo, hi]) close((x - min) / step, Math.round((x - min) / step), k + ' step')
          assert.ok(Number.isInteger(cycles) && cycles >= 1 && cycles <= 12)
          assert.equal(e.rows()[k].cycles, lo === hi ? 0 : cycles)
          close(e.value(k), start, p.name + ' ' + k)
        }
        e.play()
        assert.ok(e.running(), p.name)
        for (let j = 1; j <= p.secs * 10 + 1; j++) {
          e.step(j)
          for (const k of keys) values[k].push(e.value(k))
        }
        for (const k of keys) {
          const [lo, hi, , start] = p.tracks[k],
            xs = values[k]
          close(Math.min(...xs), lo, p.name + ' ' + k + ' min')
          close(Math.max(...xs), hi, p.name + ' ' + k + ' max')
          close(xs[0], start, p.name + ' ' + k + ' first frame')
          close(xs.at(-1), start, p.name + ' ' + k + ' loop')
        }
      }
      assert.equal(e.loads(), total)
      assert.deepEqual(e.items(), [])
    }
  )
}
for (const [chapter, key, value, time] of [
  ...['b0', 'b1', 'b2'].map(k => [k, 'mu', 0, 'T']),
  ...['r0', 'r1'].map(k => [k, 'x', -0.5, 'T']),
  ...['g0', 'g1', 'g2'].map(k => [k, 'tilt', -1, 'T']),
  ...['m0', 'm1', 'm2', 'm3', 'm4'].map(k => [k, 'vol', 0.25, 'years']),
  ...['h0', 'h1', 'h2', 'h3', 'h4'].map(k => [k, 'hv0', 0.1, 'hT']),
  ['h4', 'hPct', 77, 'hT'],
  ['h2', 'hRate', 0.055, 'hT']
]) {
  test(chapter + ' reloads fixed ' + key + ' and holds it while ' + time + ' moves', () => {
    const e = mount(chapter, { secs: 2, [key]: track(value), [time]: track(0.5, 1.5) })
    e.save()
    assert.equal(e.items().length, 1)
    const stored = e.items()[0].plan[key]
    assert.equal(+stored.lo, value)
    assert.equal(+stored.hi, value)
    e.v[key] = e.$(key).value = value + 0.01
    e.reload()
    assert.equal(e.running(), false)
    assert.equal(e.v[key], value)
    assert.equal(+e.$(key).value, value)
    e.play()
    assert.equal(e.running(), true)
    assert.ok(Number.isFinite(e.fit().horizon))
    const times = []
    for (let i = 1; i <= 24; i++) {
      e.step(i)
      assert.equal(e.v[key], value)
      times.push(e.v[time])
    }
    assert.equal(Math.min(...times), 0.5)
    assert.equal(Math.max(...times), 1.5)
  })
}
test('a saved interval can be updated to a fixed value without changing its ID', () => {
  const e = mount('h2', { secs: 2, hv0: track(0.05, 0.25), hRho: track(-1, 1) })
  e.save()
  const original = e.items()[0]
  const table = e.$('tracks'),
    row = table.children.find(r => r.dataset.key === 'hv0')
  for (const target of row.querySelectorAll('input').slice(1, 3)) {
    target.value = '0.10'
    table.oninput({ target })
  }
  assert.equal(row.dataset.fixed, 'true')
  e.$('updateSweep').onclick()
  assert.deepEqual(
    e.items().map(item => item.id),
    [original.id]
  )
  e.v.hv0 = 0.23
  e.reload()
  assert.equal(e.v.hv0, 0.1)
})
test('an all-fixed sweep applies once and leaves unchecked controls alone', () => {
  const e = mount('h2', { secs: 2, hv0: track(0.1), hT: track(0.5), hXi: track(0.3, 0.3, false) })
  e.save()
  assert.equal(e.items().length, 1)
  assert.deepEqual(e.preview().time, [0, 0.5])
  e.v.hXi = 0.65
  e.reload()
  assert.match(e.$('customPlay').textContent, /Apply fixed values/)
  e.play()
  assert.deepEqual([e.v.hv0, e.v.hT, e.v.hXi], [0.1, 0.5, 0.65])
  assert.ok(!e.running() && !e.hasFrame())
})
test('reversed parameter limits and zero-width plot windows remain invalid', () => {
  for (const plan of [
    { secs: 2, hv0: track(0.15, 0.1) },
    { secs: 2, hv0: track(0.1), plot: { price: { unit: 'absolute', lo: 90, hi: 90 } } }
  ]) {
    const e = mount('h2', plan)
    e.save()
    assert.equal(e.items().length, 0)
    e.play()
    assert.ok(!e.running() && !e.hasFrame())
  }
})

test('Girsanov keeps the random share and precise upper-tail percentile during playback', () => {
  const e = mount('g0', { secs: 2, mix: track(37), cutoff: track(99.963), tilt: track(-2, 2) })
  e.save()
  e.reload()
  assert.equal(+e.$('mix').value, 63)
  assert.equal(e.$('randomPct').textContent, '37% Random')
  e.play()
  e.step(1)
  e.step(2)
  assert.equal(e.value('mix'), 37)
  assert.equal(e.value('cutoff'), 99.963)
  assert.equal(e.$('cutPct').textContent, '99.963%')
})
test('Reflection restores zero rotation from a nonzero angle', () => {
  const e = mount('r0', { secs: 2, angle: track(0), T: track(0.5, 1.5) })
  assert.equal(e.value('angle'), 45)
  e.save()
  e.reload()
  assert.equal(e.value('angle'), 0)
  e.play()
  e.step(1)
  e.step(2)
  assert.equal(e.value('angle'), 0)
  assert.ok(Math.abs(e.fit().R - 3.6 * Math.sqrt(1.5) * 1.003) < 1e-9)
})
for (const [chapter, time] of [
  ['b0', 'T'],
  ['h2', 'hT']
]) {
  test(chapter + ' restores Orbit, sample count and draw limit once for the full loop', () => {
    const e = mount(chapter, {
      secs: 2,
      yaw: track(-45),
      count: track(500),
      limit: track(40),
      [time]: track(0.5, 1.5)
    })
    e.save()
    e.reload()
    const values = () => ['yaw', 'count', 'limit'].map(e.value)
    assert.deepEqual(values(), [-45, 500, 40])
    e.play()
    for (let i = 1; i <= 24; i++) e.step(i)
    assert.deepEqual(values(), [-45, 500, 40])
    assert.equal(+e.$('count').value, 500)
    assert.equal(+e.$('limit').value, 40)
    if (chapter === 'b0') assert.equal(e.loads(), 1)
  })
}

test('Sculpture offers Mean Reversion without overwriting a personal sweep with the same name', () => {
  const e = mount('h2', { secs: 26, hTheta: track(0.07, 0.08), yaw: track(-15, -14) })
  e.$('sweepName').value = 'mean reversion'
  e.save()
  const original = e.items()
  assert.equal(original.length, 1)
  assert.deepEqual(
    e.presets().map(p => p.name),
    ['Leverage orbit', 'Volatility bloom', 'Mean Reversion']
  )
  e.select('mean-reversion')
  assert.equal(e.$('themeName').textContent, 'Neon')
  assert.equal(e.plan().secs, 40)
  assert.deepEqual([e.v.hT, e.v.hKappa], [0.755, 7.813])
  assert.deepEqual([e.value('count'), e.value('limit')], [1500, 50])
  assert.equal(e.plan().plot, undefined)
  assert.deepEqual([e.v.hRho, e.v.hSpot, e.v.hRate, e.v.hQ], [0.381, 100.079, 0.04, 0.01])
  assert.equal(e.running(), false)
  const moving = { hT: [0.02, 2.5, 2], hKappa: [6, 8, 1] }
  const fixed = { hv0: 0.02, hTheta: 0.1, hXi: 0.2, yaw: -14.5 }
  for (const [k, x] of Object.entries(fixed)) assert.deepEqual(e.plan()[k], track(x))
  const seen = { hT: [], hKappa: [] }
  e.play()
  for (let j = 1; j <= 400; j++) {
    e.step(j)
    for (const k in moving) seen[k].push(e.value(k))
    for (const [k, x] of Object.entries(fixed)) assert.ok(Math.abs(e.value(k) - x) < 1e-12, k)
  }
  for (const k in moving) {
    const [lo, hi, cycles] = moving[k]
    assert.equal(e.plan()[k].cycles, cycles)
    assert.deepEqual([Math.min(...seen[k]), Math.max(...seen[k])], [lo, hi])
    for (const end of [lo, hi]) assert.equal(seen[k].filter(x => x === end).length, cycles)
  }
  e.reload()
  assert.equal(e.running(), false)
  assert.deepEqual([e.v.hT, e.v.hKappa, e.v.hv0, e.v.hTheta, e.v.hXi], [0.755, 7.813, 0.02, 0.1, 0.2])
  assert.deepEqual(e.items(), original)
  e.select(original[0].id)
  assert.deepEqual(e.plan(), original[0].plan)
})

test('Return to equilibrium shows opposite approaches on the same scale and clock', () => {
  const model = new Function(
    require('node:fs').readFileSync(require.resolve('../dist/heston-model.js'), 'utf8') +
      ';return HestonModel'
  )()
  const e = mount('h0', { secs: 12, hXi: track(0.2) })
  e.select('studio')
  assert.equal(e.plan().secs, 40)
  assert.ok(e.state().mean && e.state().level)
  const sample = []
  function inspect() {
    const p = e.params(),
      d = model.simulate(p)
    const m = d.endV.reduce((a, b) => a + b, 0) / p.N
    assert.ok(Math.abs(m - model.meanV(p)) < 0.002)
    assert.ok(Math.abs(m - p.theta) < 0.003)
    assert.ok(d.variance.every(z => z >= 0 && z < e.fit().vMax))
    sample.push([p.v0, p.T, p.kappa, p.theta, p.xi, Math.round(e.value('yaw')), p.seed, e.fit().vMax])
  }
  e.play()
  for (let j = 1; j <= 401; j++) {
    e.step(j)
    assert.equal(e.v.hTheta, 0.12)
    assert.equal(e.v.hXi, 0.08)
    if (j % 200 === 1) inspect()
    if (j % 200 === 101) assert.ok(Math.abs(e.v.hv0 - 0.12) < 1e-10)
  }
  const [above, below, loop] = sample
  assert.equal(above[0], 0.23)
  assert.equal(below[0], 0.01)
  assert.equal(above[1], 2.5)
  assert.deepEqual(above.slice(1), below.slice(1))
  assert.deepEqual(loop, above)
})

test('Spread and reversion varies only κ on a fixed one-year frame with the 2D band visible', () => {
  const e = mount('h0', { secs: 10, hKappa: track(2, 5) })
  e.select('variance-spread')
  assert.equal(e.kind(), 'hist')
  assert.ok(e.state().band1 && e.state().mean && !e.state().vol)
  assert.equal(e.params().progress, false)
  e.play()
  const fit = { ...e.fit() }
  const turns = []
  for (let j = 1; j <= 241; j++) {
    e.step(j)
    const { v0, theta, xi, T, kappa } = e.params()
    assert.deepEqual([v0, theta, xi, T], [0.02, 0.1, 0.2, 1])
    assert.deepEqual(e.fit(), fit)
    if ((j - 1) % 120 === 0) turns.push(kappa)
  }
  assert.deepEqual(turns, [0.5, 8, 0.5])
  e.select('moving-target')
  assert.equal(e.state().band1, false)
})

test('Variance presets restore their own representation, palette and motion when switched during playback', () => {
  const e = mount('h0', { secs: 10, hKappa: track(2, 5) })
  e.save()
  const original = e.items()
  for (const [id, kind, theme, bins, seconds] of [
    ['studio', 'paths', 'Neon', false, 40],
    ['moving-target', 'hist', 'Bloom', true, 32],
    ['breaking-wave', 'surface', 'Pulse', false, 36],
    ['shock-bloom', 'paths', 'Dusk', false, 30],
    ['alternate', 'paths', 'Aurora', false, 20],
    ['studio', 'paths', 'Neon', false, 40]
  ]) {
    e.select(id)
    assert.equal(e.kind(), kind)
    assert.equal(e.state().bins, bins)
    assert.equal(e.$('themeName').textContent, theme)
    assert.equal(e.plan().secs, seconds)
    assert.ok(!e.running() && !e.hasFrame())
    const first = e.params()
    e.play()
    for (let j = 1; j <= seconds * 5 + 1; j++) e.step(j)
    const half = e.params()
    if (id === 'moving-target')
      assert.ok(first.theta > first.v0 && half.theta < first.v0 && first.v0 === half.v0)
    if (id === 'breaking-wave') assert.ok(first.kappa > half.kappa && first.theta === half.theta)
    if (id === 'shock-bloom') assert.deepEqual([first.xi, half.xi], [0, 0.32])
    if (id === 'alternate') assert.equal(first.draw, 120)
    assert.deepEqual(e.items(), original)
  }
})

test('The curated views retain the requested cameras, names and motion', () => {
  for (const [chapter, names] of Object.entries({
    b0: ['Drift fan', 'Afterglow'],
    b1: ['Solar flare', 'Rising tide'],
    r0: ['Crossfire', 'Moving barrier'],
    r1: ['Upper mirror', 'Lower mirror', 'First passage']
  })) {
    assert.deepEqual(
      mount(chapter)
        .presets()
        .map(p => p.name),
      names
    )
  }
  for (const [ch, name, yaw, pitch] of [
    ['b0', 'Drift fan', 10, 20],
    ['b0', 'Afterglow', 10, 20],
    ['b2', 'Silver tide', 87.185, 11],
    ['b2', 'Knife edge', -10, 22.345],
    ['g1', 'Twin currents', 91.14, 7.08],
    ['g1', 'Crossing densities', null, 3.59],
    ['m1', 'Crest reversal', -82.205, 22]
  ]) {
    const e = mount(ch)
    e.select(e.presets().find(p => p.name === name).id)
    assert.deepEqual([e.rows().pitch.lo, e.rows().pitch.hi], [pitch, pitch])
    if (yaw === null) assert.ok(e.rows().yaw.lo < 111.208 && 111.208 < e.rows().yaw.hi)
    else assert.deepEqual([e.rows().yaw.lo, e.rows().yaw.hi], [yaw, yaw])
    if (name === 'Silver tide') assert.equal(e.plan().secs, 20)
    if (name === 'Knife edge') assert.deepEqual([e.rows().mu.lo, e.rows().mu.hi], [0, 0])
  }
  const e = mount('b1')
  e.select('rising-tide')
  assert.deepEqual([e.rows().mu.lo, e.rows().mu.hi, e.rows().T.cycles], [-0.94, 0.94, 2])
})
test('Elevation is available only on three-dimensional views, with Orbit', () => {
  for (const id of [
    'b0',
    'b1',
    'b2',
    'r0',
    'r1',
    'g0',
    'g1',
    'g2',
    'm0',
    'm1',
    'm2',
    'm3',
    'm4',
    'h0',
    'h1',
    'h2',
    'h3',
    'h4'
  ]) {
    const keys = mount(id).keys(),
      camera = ['b0', 'b2', 'g1', 'm0', 'm1', 'm4', 'h0', 'h2', 'h3', 'h4'].includes(id)
    assert.equal(keys.includes('pitch'), camera, id)
    if (camera) assert.equal(keys.indexOf('pitch'), keys.indexOf('yaw') + 1)
  }
})
test('A custom elevation can move independently and both angles can be captured and saved', () => {
  for (const id of ['b0', 'g1', 'm1', 'h2']) {
    const e = mount(id, { secs: 2, pitch: track(-8, 48), yaw: track(-60, 60) })
    e.play()
    const frames = []
    for (let j = 1; j <= 23; j++) {
      e.step(j)
      frames.push(e.value('pitch'))
    }
    assert.ok(Math.abs(Math.max(...frames) - 48) < 1e-7 && Math.abs(Math.min(...frames) + 8) < 1e-7)
    e.angles(451.512, 7.95)
    e.fixAngles()
    assert.equal(e.running(), false)
    e.save()
    e.angles(-70, -5)
    e.reload()
    for (const [key, val] of [
      ['yaw', 91.512],
      ['pitch', 7.95]
    ]) {
      const row = e.rows()[key]
      assert.deepEqual([row.lo, row.hi, row.cycles], [val, val, 0])
      assert.ok(Math.abs(e.value(key) - val) < 1e-6)
    }
  }
})
test('Elevation framing covers interior peaks and inverted views without resizing during playback', () => {
  const extent = new Function('flight', 'pitch', read('framing') + ';return elevationExtent')
  for (const [lo, hi] of [
    [3, 49],
    [-90, 18],
    [87, 155],
    [-180, 180],
    [5, 5]
  ]) {
    const f = { rows: { pitch: { lo, hi } }, elevationOffset: 0.25 }
    const bound = extent(f, (lo * Math.PI) / 180 + 0.25)(0.73, 0.9, 0.14)
    for (let i = 0; i <= 100; i++) {
      const a = ((lo + ((hi - lo) * i) / 100) * Math.PI) / 180 + 0.25
      const point = 0.73 * Math.abs(Math.sin(a)) + Math.max(0.9 * Math.cos(a), -0.14 * Math.cos(a))
      assert.ok(point <= bound + 1e-10)
      assert.equal(extent(f, a)(0.73, 0.9, 0.14), bound)
    }
  }
})
test('All conditional presets switch direction, projection and active tracks, and complete a loop', () => {
  const e = mount('h4')
  assert.equal(e.presets().length, 9)
  assert.equal(new Set(e.presets().map(p => p.id)).size, 9)
  for (const p of e.presets()) {
    e.select(p.id)
    assert.equal(e.plan().secs, p.secs)
    assert.equal(e.kind(), p.kind)
    assert.equal(e.state().reverse, !!p.reverse)
    assert.equal(e.state().groups, !!p.groups)
    assert.equal(e.keys().includes('hPct'), p.kind !== 'compare')
    assert.equal(e.keys().includes('yaw'), p.kind === 'conditional')
    e.play()
    assert.ok(e.running(), p.id)
    const keys = Object.keys(p.tracks)
    assert.deepEqual(Object.keys(e.rows()).sort(), keys.sort())
    const seen = Object.fromEntries(keys.map(k => [k, [e.value(k)]]))
    for (let j = 1; j <= p.secs * 10 + 1; j++) {
      e.step(j)
      for (const k of keys) seen[k].push(e.value(k))
    }
    for (const k of keys) {
      const [lo, hi, , start] = p.tracks[k]
      assert.ok(Math.abs(Math.min(...seen[k]) - lo) < 1e-7, p.id + ' min ' + k)
      assert.ok(Math.abs(Math.max(...seen[k]) - hi) < 1e-7, p.id + ' max ' + k)
      assert.ok(Math.abs(seen[k][0] - start) < 1e-7, p.id + ' preview ' + k)
      assert.ok(Math.abs(seen[k].at(-1) - start) < 1e-7, p.id + ' end ' + k)
    }
  }
})

for (const given of ['variance', 'price']) {
  test('High and low ' + given + ' slices share the same camera, shocks and correlation sweep', () => {
    const e = mount('h4')
    const samples = []
    for (const [rank, pct] of [
      ['high', 90],
      ['low', 10]
    ]) {
      e.select(rank + '-' + given)
      assert.equal(e.kind(), 'conditional')
      assert.equal(e.state().reverse, given === 'price')
      assert.equal(e.state().levelMode, false)
      assert.equal(e.state().highlight, true)
      const rows = e.rows(),
        { hPct, hRho, yaw, pitch } = rows
      assert.deepEqual(
        Object.keys(rows).filter(k => rows[k].lo !== rows[k].hi),
        ['hRho']
      )
      assert.deepEqual([hPct.lo, hPct.hi, e.value('hPct')], [pct, pct, pct])
      assert.ok(hRho.hi > 0 && hRho.hi <= 1)
      assert.equal(hRho.lo, -hRho.hi)
      assert.ok(Number.isFinite(yaw.lo) && Number.isFinite(pitch.lo))
      samples.push({ secs: e.plan().secs, hRho, yaw, pitch, model: e.params(), frame: e.fit() })
    }
    assert.deepEqual(samples[0], samples[1])
  })
}
