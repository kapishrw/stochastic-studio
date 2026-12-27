// Use the Studio's real Heston inputs and layer callbacks with a small DOM stand-in.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const read = name => require('node:fs').readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8')
const source = ['plotrange', 'heston-model', 'heston'].map(read).join('\n')
const mount = new Function(
  'kind',
  'limit',
  source +
    `
 const mode=({paths:0,hist:0,surface:0,pair:1,joint:2,mesh:3,cloud:3})[kind]
 hState.kind[mode]=kind
 const gbm=false,gbProgress=false,timer=null,pausedSweep=false,v={...hBase}
 const nodes={},$=id=>nodes[id],queueDraw=()=>{},put=(el,s)=>el.textContent=s
 const document={createElement:()=>({setAttribute(){},append(el){if(el.id)nodes[el.id]=el}})}
 nodes.showStats={closest:()=>({before(){}})}
 hLayers()
 const p=hParams(),d=HestonModel.simulate(p)
 let flight=null
 function draw(plot=null,xi=p.xi){
  flight=plot?{fit:hFrame(),plot}:null
  const f=hWindow(p,d)
  hLayerStatus({...p,xi},f)
  return {f,report:hMoments(p,d,f,false,mode!==0),hint:$('hLayerHint').textContent}
 }
 const box=key=>$('hLayer-'+key)
 function change(key,on){
  const input=box(key)
  if(input.disabled)throw new Error('Disabled '+key)
  input.checked=on;input.onchange()
 }
 return {draw,change,box,d,state:hState}
`
)

test('Fit tails covers every terminal draw and visible excursion, even with Draw up to set to one', () => {
  for (const kind of ['paths', 'hist', 'pair', 'joint', 'mesh', 'cloud']) {
    for (const limit of [1, 150]) {
      const { draw, change, d } = mount(kind, limit),
        normal = draw()
      assert.ok(normal.report.outside > 0, kind)
      change('fullRange', true)
      const { f, report } = draw()
      assert.equal(report.outside, 0, kind)
      for (const key of ['ms', 'my', 'mv', 'corr']) assert.equal(normal.report[key], report[key])
      if (!['mesh', 'cloud'].includes(kind)) {
        assert.ok(
          d.variance.every(x => x <= f.vMax),
          kind
        )
        if (kind === 'pair' || kind === 'joint')
          assert.ok(
            d.price.every(x => x >= f.sMin && x <= f.sMax),
            kind
          )
      }
      change('fullRange', false)
      assert.deepEqual(draw().f, normal.f)
    }
  }
})

test('Fixed axes keep their bounds and release the saved setting on Auto', () => {
  const { change, draw, box, state } = mount('joint', 1)
  change('fullRange', true)
  const price = { unit: 'absolute', lo: 88, hi: 105 },
    volatility = { unit: 'absolute', lo: 5, hi: 25 }
  state.vol = true
  const partial = draw({ price })
  assert.deepEqual([partial.f.sMin, partial.f.sMax], [88, 105])
  assert.match(partial.hint, /volatility only/)
  assert.equal(box('fullRange').disabled, false)
  const fixed = draw({ price, volatility })
  assert.equal(box('fullRange').disabled, true)
  assert.equal(box('fullRange').checked, false)
  assert.match(fixed.hint, /Plot range/)
  assert.equal(fixed.f.vMax, 0.0625)
  assert.ok(fixed.report.outside > 0)
  assert.equal(draw().report.outside, 0)
  assert.equal(box('fullRange').checked, true)
  assert.equal(box('fullRange').disabled, false)
})

test('No change in scale is explained and a fixed variance axis disables Fit tails', () => {
  const { draw, d, box, change } = mount('paths', 1)
  d.endV.fill(0.04)
  d.variance.fill(0.04)
  change('fullRange', true)
  assert.match(draw().hint, /already fit/)
  draw({ variance: { unit: 'absolute', lo: 0, hi: 0.1 } })
  assert.ok(box('fullRange').disabled)
  assert.equal(mount('surface', 1).box('fullRange'), undefined)
})

test('Correlation makes deterministic points explicit and restores the layer settings when ξ rises', () => {
  for (const kind of ['mesh', 'cloud']) {
    const { draw, box } = mount(kind, 1)
    assert.match(draw(null, 0).hint, /without contours/)
    assert.equal(box('contours').disabled, true)
    assert.equal(box('contours').checked, false)
    if (kind === 'mesh') {
      assert.equal(box('cloud').disabled, true)
      assert.equal(box('cloud').checked, true)
    }
    assert.equal(draw().hint, '')
    assert.equal(box('contours').checked, true)
    assert.equal(box('contours').disabled, false)
    if (kind === 'mesh') {
      assert.equal(box('cloud').disabled, false)
      assert.equal(box('cloud').checked, false)
    }
  }
})
