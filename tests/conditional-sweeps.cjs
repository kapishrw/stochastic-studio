const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const src = ['sweeps.js', 'composer.js']
  .map(n => fs.readFileSync(require.resolve('../dist/' + n), 'utf8'))
  .join('\n')

function editor(settings = {}, swept = false) {
  const state = {
    kind: 'slice',
    reverse: false,
    levelMode: false,
    groups: false,
    fixedS: 102,
    fixedV: 0.05,
    pct: 45,
    cutMean: true,
    cutBand: true,
    cutMarginal: true,
    highlight: true,
    ...settings
  }
  const nodes = {},
    $ = id => (nodes[id] ??= { value: '', dataset: {}, classList: { toggle() {} }, selectedOptions: [] })
  const storage = {
    getItem() {
      return this.raw
    },
    setItem(key, value) {
      this.raw = value
    }
  }
  const api = new Function(
    '$',
    'put',
    'localStorage',
    'state',
    src +
      `
  planId='h4'
  const hConditionalSettings=()=>({...state})
  const hRestoreConditional=settings=>Object.assign(state,settings)
  const gir=false,gbm=false,stopSweep=()=>{},syncAction=()=>{},draw=()=>{}
  studioPresets=()=>[]
  sweepKeys=()=>state.kind==='compare'||state.levelMode?['hRho']:['hRho','hPct']
  readSweepRows=()=>true
  sweepMenu=()=>{
   $('sweepChoice').value=sweepChoices.get(planId)||'draft'
   $('sweepName').value=sweepEdits.get(planId)?.name||''
   updateLookInfo()
  }
  renderComposer=sweepMenu
  sweepPlans.set(planId,newPlan(26,{hRho:[-.8,.8,1],hPct:[10,90,1]}))
  return {
   plan:sweepPlans.get(planId),save:saveSweep,items:savedSweeps,
   load(id){$('sweepChoice').value=id;chooseSweep()},
   dirty(){updateLookInfo();return !$('updateSweep').disabled}
  }
 `
  )($, (el, t) => (el.textContent = t), storage, state)
  api.plan.hPct.on = swept
  $('sweepName').value = 'Conditional'
  api.save()
  return { ...api, state }
}
test('conditional sweeps restore the direction, slice and display on save and update', () => {
  const a = editor(),
    [item] = a.items()
  assert.deepEqual(item.conditional, a.state)
  Object.assign(a.state, { kind: 'compare', reverse: true, groups: true })
  assert.equal(a.dirty(), true)
  a.load(item.id)
  assert.deepEqual(a.state, item.conditional)
  assert.equal(a.dirty(), false)
  Object.assign(a.state, { reverse: true, levelMode: true, fixedS: 75, cutBand: false })
  a.save('update')
  a.state.fixedS = 21
  a.load(item.id)
  assert.equal(a.items().length, 1)
  assert.deepEqual(a.state, {
    ...item.conditional,
    reverse: true,
    levelMode: true,
    fixedS: 75,
    cutBand: false
  })
})
test('moving a swept percentile has no effect on the saved sweep dirty state', () => {
  for (const swept of [true, false]) {
    const a = editor({}, swept)
    a.state.pct = 64
    assert.equal(a.dirty(), !swept)
  }
})
test('dirty checks ignore inactive conditioning controls and respect visible layers', () => {
  for (const [settings, hidden, visible] of [
    [
      { kind: 'compare' },
      ['fixedS', 'fixedV', 'pct', 'levelMode', 'highlight', 'cutBand'],
      ['cutMarginal', 'cutMean', 'groups']
    ],
    [
      { kind: 'slice', levelMode: true },
      ['fixedS', 'pct', 'groups', 'highlight'],
      ['fixedV', 'cutMean', 'cutBand', 'cutMarginal']
    ],
    [
      { kind: 'conditional', levelMode: true, reverse: true },
      ['fixedV', 'pct', 'groups', 'cutBand', 'cutMarginal'],
      ['fixedS', 'highlight', 'cutMean']
    ]
  ]) {
    const a = editor(settings)
    const toggle = k => (a.state[k] = typeof a.state[k] === 'boolean' ? !a.state[k] : a.state[k] + 1)
    for (const k of hidden) {
      toggle(k)
      assert.equal(a.dirty(), false, k)
    }
    for (const k of visible) {
      const old = a.state[k]
      toggle(k)
      assert.equal(a.dirty(), true, k)
      a.state[k] = old
    }
  }
})
test('visible interval and event bounds are restored in both directions', () => {
  for (const reverse of [false, true]) {
    const e = editor({ reverse, interval: true, probability: true, sLo: 90, sHi: 100, vLo: 0.02, vHi: 0.04 })
    const id = e.items()[0].id
    for (const key of ['sLo', 'sHi', 'vLo', 'vHi']) {
      e.state[key] += 0.001
      assert.ok(e.dirty())
      e.save('update')
      const expected = e.state[key]
      e.state[key] = 0
      e.load(id)
      assert.equal(e.state[key], expected)
    }
  }
})
