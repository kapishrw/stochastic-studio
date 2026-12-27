const { test } = require('node:test')
const assert = require('node:assert/strict')
const read = name => require('node:fs').readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8')
const studio = read('studio')
const plotLink = studio.slice(
  studio.indexOf('// Apply the linked representation'),
  studio.indexOf('// A direct link to the range editor')
)
const src = ['heston-model', 'heston-explorer', 'heston-calls', 'heston', 'composer', 'plotrange', 'framing']
  .map(read)
  .join('\n')

// Exercise the real selector, display options, projection change and sample
// cache. A small DOM stand-in keeps this test independent of canvas geometry.
function build(query = '') {
  const nodes = {}
  class Element {
    constructor() {
      this.children = []
      this.style = {}
      this.dataset = {}
    }
    set id(id) {
      nodes[id] = this
    }
    set innerHTML(html) {
      this.content = html
      this.firstChild = { textContent: html.split('<')[0] }
    }
    setAttribute(k, v) {
      this[k] = v
    }
    append(...els) {
      // Appending the percentile control to hTools moves it out of params.
      for (const el of els) {
        if (el.parentNode) el.parentNode.children = el.parentNode.children.filter(item => item !== el)
        if (el instanceof Element) el.parentNode = this
        this.children.push(el)
      }
    }
    add(el) {
      this.append(el)
    }
    prepend(node) {
      this.children.unshift(node)
    }
    replaceChildren(...els) {
      this.children = els
    }
    remove() {
      for (const [k, node] of Object.entries(nodes))
        if (node === this || k.startsWith('hLayer-')) delete nodes[k]
    }
    closest() {
      return this
    }
    querySelector(selector) {
      const id = selector.match(/^label\[for=(\w+)\]$/)?.[1]
      if (id) return this.children.find(child => child.htmlFor === id)
      return null
    }
    querySelectorAll() {
      return []
    }
    before() {}
    after() {}
    addEventListener() {}
  }
  const document = { createElement: () => new Element() }
  const $ = id => nodes[id] ?? (id.startsWith('hLayer') ? null : (nodes[id] = new Element()))
  return new Function(
    '$',
    'document',
    'gbQuery',
    src +
      `
 const spec={},v={},alternatives={},axisNumber=String,gbm=false,ref=false,pointers=new Map()
 const location={hash:'#heston'},canvas=$('plot'),Option=function(text,value){return {text,value}}
 const noop=()=>{},syncViewChoice=noop,restoreTheme=noop,syncDisplay=noop,syncAction=noop
 let queued=0
 const updatePalettePreview=noop,resetCamera=noop,queueDraw=()=>{queued++}
 const put=(el,s)=>el.textContent=s,hLesson=noop,seriesB='#abc'
 let gbProgress=false,lastLegend,mode,limit=12,yaw,pitch,zoom,panX,panY,timer,pausedSweep=false
 hReadouts=noop;renderPlotRanges=noop
 const stopSweep=()=>{flight=null;timer=null}
 const plan={plot:{time:{lo:0,hi:1.6,unit:'absolute'},height:{lo:0,hi:.9,unit:'absolute'}}}
 renderComposer=()=>{planId='h0';sweepPlans.set(planId,plan)}
 fillTracks=keys=>{$('tracks').keys=keys;$('composerHint').textContent='Reset'}
 const numeraire=false
 heston=true;hInit();hView(hLast,true)
 ${plotLink}
 const themes=[['Prism']],applyTheme=noop,resetSweepPlan=noop,viewKey=()=>'h'+mode
 const launch=(rows={yaw:{lo:-48,hi:55}})=>{
  hState.focus=100;v.hKappa=3.4;timer=42;yaw=.91
  $('composerHint').textContent='Preview'
  flight={time:4400,rows,fit:hFrame(rows),plot:activePlotRanges(),orbitOffset:.1}
  flightRunning=true
  return flight
 }
 const draw=()=>{hDraw({},0,0);return hResult}
 return {$,state:()=>hState,draw,launch,params:hParams,view:i=>hView(i,true),reset:hReset,sweepKeys,plotAxes,
  queued:()=>queued,advance:u=>applySweepValues(flight,u),
  select(k){$('hKind').value=k;$('hKind').onchange()},
  clock:()=>({flight,timer,yaw,flightRunning}),
  scene(item){hSaved=()=>[item];hList();$('gbList').children[0].children[0].onclick()}
 }
 `
  )($, document, new URLSearchParams(query + '&view=variance'))
}

test('Heston representation switches preserve sample, playback, focus and hidden range settings', () => {
  const a = build(),
    { $ } = a
  assert.deepEqual(
    $('hKind').children.map(o => o.text),
    ['3D path sculpture', '2D Paths', 'CIR density surface']
  )
  const loop = a.launch(),
    p = a.params(),
    sample = a.draw()
  assert.equal(a.state().vol, false)
  assert.equal($('hLayer-bins'), null)
  a.select('hist')
  assert.equal($('camera').hidden, true)
  assert.equal($('hLayer-bins').checked, false)
  assert.ok(!$('tracks').keys.includes('yaw'))
  assert.equal(a.draw(), sample)
  assert.doesNotMatch($('key').content, /CIR law/)
  $('hLayer-bins').checked = true
  $('hLayer-bins').onchange()
  assert.equal(a.draw(), sample)
  assert.match($('key').content, /CIR law/)
  for (const view of ['surface', 'paths', 'hist']) {
    a.select(view)
    assert.equal(a.draw(), sample)
    assert.equal(a.state().focus, 100)
    assert.deepEqual(a.params(), p)
    assert.equal($('hPath').hidden, view === 'surface')
    assert.equal($('camera').hidden, view === 'hist')
    assert.equal(!!loop.plot.height, view === 'surface')
    assert.equal(loop.plot.time.hi, 1.6)
    assert.equal(a.clock().flight, loop)
    assert.equal(loop.time, 4400)
    assert.equal(loop.orbitOffset, 0.1)
    assert.equal(a.clock().timer, 42)
    assert.equal(a.clock().yaw, 0.91)
    assert.ok(a.clock().flightRunning)
    assert.equal($('composerHint').textContent, 'Preview')
  }
  assert.equal($('hLayer-bins').checked, true)
})
test('2D variance paths can show or hide ±1 SD independently during a κ sweep without resampling', () => {
  const a = build('plot=2d'),
    { $ } = a
  const loop = a.launch({ hKappa: { lo: 0.5, hi: 8, cycles: 1, phase: 0 } }),
    clock = a.clock()
  a.advance(0)
  let p = a.params(),
    sample = a.draw()
  assert.equal(p.kappa, 8)
  const change = (key, on) => {
    const box = $('hLayer-' + key),
      queued = a.queued()
    assert.ok(box && !box.disabled)
    box.checked = on
    box.onchange()
    assert.ok(a.queued() > queued, key + ' should request a redraw')
    assert.equal(a.state()[key], on)
    assert.equal(a.draw(), sample)
    assert.deepEqual(a.params(), p)
    assert.equal(a.clock().flight, loop)
    assert.deepEqual(a.clock(), clock)
    assert.equal(loop.time, 4400)
  }
  assert.equal($('hLayer-band1').checked, false)
  assert.doesNotMatch($('key').content, /±1 SD/)
  change('band1', true)
  assert.match($('key').content, /±1 SD/)
  change('mean', false)
  assert.equal($('hLayer-band1').checked, true)
  assert.match($('key').content, /±1 SD/)
  change('bins', true)
  assert.match($('key').content, /CIR law/)
  a.advance(0.5)
  p = a.params()
  sample = a.draw()
  assert.equal(p.kappa, 0.5)
  assert.match($('key').content, /±1 SD/)
  change('band1', false)
  assert.doesNotMatch($('key').content, /±1 SD/)
  assert.equal($('hLayer-mean').checked, false)
  assert.equal($('hLayer-bins').checked, true)
})

test('the ±1 SD link selects only 2D variance paths and remembers the choice across units and views', () => {
  const a = build('plot=2d&band=1'),
    { $ } = a
  const unit = name =>
    $('hTools')
      .children.find(el => el.className?.includes('hUnit'))
      .children.find(el => el.textContent === name)
      .onclick()
  const sample = a.draw()
  assert.equal($('pick').value, 'hKappa')
  const check = active => {
    assert.equal(a.draw(), sample)
    if (active) assert.equal($('hLayer-band1').checked, true)
    else assert.equal($('hLayer-band1'), null)
    assert.equal($('key').content.includes('±1 SD'), active)
  }
  check(true)
  unit('Volatility')
  check(false)
  unit('Variance')
  check(true)
  a.select('paths')
  check(false)
  a.select('surface')
  check(false)
  a.select('hist')
  check(true)
  for (const view of [1, 2, 3]) {
    a.view(view)
    check(false)
  }
  a.view(0)
  check(true)
  $('hXi').value = '0'
  $('hXi').oninput()
  a.draw()
  assert.match($('hLayerHint').textContent, /zero width/)
  $('hXi').value = '0.2'
  $('hXi').oninput()
  a.draw()
  assert.equal($('hLayerHint').textContent, '')
  assert.equal($('hLayer-band1').checked, true)
})

test('saved 2D variance scenes restore ±1 SD while old scenes and Reset keep it off', () => {
  const a = build('plot=2d&band=1'),
    { $ } = a
  const state = structuredClone(a.state())
  a.reset()
  assert.equal($('hKind').value, 'hist')
  assert.equal($('hLayer-band1').checked, false)
  a.scene({ state, mode: 0 })
  assert.equal($('hLayer-band1').checked, true)
  delete state.band1
  a.scene({ state, mode: 0 })
  assert.equal($('hLayer-band1').checked, false)
})

test('Old hist scenes keep bins and new scenes respect their choice', () => {
  const a = build('plot=2d&unit=volatility')
  assert.equal(a.$('hKind').value, 'hist')
  assert.ok(a.state().vol)
  assert.equal(a.state().bins, false)
  const state = structuredClone(a.state())
  delete state.bins
  a.scene({ state, mode: 0 })
  assert.equal(a.$('hLayer-bins').checked, true)
  a.scene({ state: { ...state, bins: false }, mode: 0 })
  assert.equal(a.$('hLayer-bins').checked, false)
})

test('all Heston views keep model sliders after simulation settings in the same order as both sweep menus', () => {
  const a = build(),
    { $ } = a
  const html = require('node:fs').readFileSync(require.resolve('../dist/index.html'), 'utf8')
  const order = ['hTools', 'count', 'limit', 'gbTime', 'hGrid', 'params', 'sweeps'].map(id =>
    html.indexOf('id=' + id)
  )
  assert.ok(order[0] > 0 && order.every((x, i) => !i || x > order[i - 1]))
  for (const i of [0, 1, 2, 3, 4, 5]) {
    a.view(i)
    const keys = ['hT', 'hv0', 'hTheta', 'hKappa', 'hXi']
    if (i) {
      keys.unshift('hRho')
      keys.push('hSpot', 'hRate', 'hQ')
    }
    if (i === 5) keys.unshift('hStrike')
    assert.deepEqual(
      $('hTools').children.filter(el => el.type === 'range'),
      i === 4 ? [$('hPct')] : []
    )
    assert.deepEqual(
      $('params').children.filter(el => el.type === 'range'),
      keys.map($)
    )
    if (i === 4) keys.unshift('hPct')
    assert.deepEqual(
      $('pick').children.map(option => option.value),
      [...keys, 'count']
    )
    assert.deepEqual(a.sweepKeys().slice(0, keys.length), keys)
    $('hT').value = String(0.75 + i * 0.25)
    $('hT').oninput()
    assert.equal(a.params().T, 0.75 + i * 0.25)
    if (i) {
      $('hRho').value = '-0.22'
      $('hRho').oninput()
      assert.equal(a.params().rho, -0.22)
    }
  }
})

test('old Correlation and new Joint density links open the same chart and menu option', () => {
  const app = build('view=correlation&plot=cloud')
  assert.equal(app.$('hKind').value, 'cloud')
  assert.equal(app.state().kind[3], 'cloud')
  assert.ok(app.$('hLayer-margins').checked)
  assert.equal(build('view=correlation').state().kind[3], 'mesh')
  assert.equal(build('view=joint-density&plot=cloud').$('hKind').value, 'cloud')
  assert.equal(build('view=joint-density').$('hKind').value, 'mesh')
})

test('Call pricing keeps option inputs separate from the simulation, and accepts 25% constant volatility', () => {
  const a = build('view=calls'),
    { $ } = a
  assert.equal($('pick').value, 'hStrike')
  assert.equal($('camera').hidden, true)
  assert.equal($('limitLabel').hidden, true)
  assert.deepEqual(
    a.plotAxes().map(x => x.key),
    ['strike', 'call', 'gap']
  )
  for (const key of ['hv0', 'hTheta']) {
    const input = $(key),
      steps = (0.0625 - input.min) / input.step
    assert.ok(Math.abs(Math.round(steps) - steps) < 1e-9)
  }
  assert.ok(a.sweepKeys().includes('hStrike') && !a.sweepKeys().includes('hSigma'))
  const original = a.params()
  a.state().callManual = true
  a.view(5)
  assert.ok(a.sweepKeys().includes('hSigma'))
  for (const [key, value] of [
    ['hStrike', 115],
    ['hSigma', 0.33]
  ]) {
    const input = $(key)
    input.value = value
    input.oninput()
    assert.deepEqual(a.params(), original)
  }
  a.view(4)
  assert.ok(
    a.sweepKeys().includes('hPct') && !a.sweepKeys().includes('hStrike') && !a.sweepKeys().includes('hSigma')
  )
})

test('Call pricing band controls are independent and survive switching views', () => {
  const a = build('view=calls'),
    { $ } = a
  const terminal = $('hLayer-callBand'),
    conditional = $('hLayer-callConditionalBand')
  assert.ok(terminal.checked && conditional.checked)
  const p = a.params()
  terminal.checked = false
  terminal.onchange()
  assert.equal(a.state().callBand, false)
  assert.equal(a.state().callConditionalBand, true)
  assert.deepEqual(p, a.params())
  a.view(4)
  a.view(5)
  assert.equal($('hLayer-callBand').checked, false)
  assert.equal($('hLayer-callConditionalBand').checked, true)
  $('hLayer-callConditionalBand').checked = false
  $('hLayer-callConditionalBand').onchange()
  assert.equal(a.state().callConditionalBand, false)
})
