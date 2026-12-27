const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const src = ['sweeps.js', 'composer.js']
  .map(n => fs.readFileSync(require.resolve('../dist/' + n), 'utf8'))
  .join('\n')

// Model a view where a saved Orbit track is temporarily hidden.
function editor() {
  const nodes = {}
  const $ = id =>
    (nodes[id] ??= {
      value: '',
      textContent: '',
      dataset: {},
      classList: { toggle() {} },
      focus() {},
      select() {},
      selectedOptions: []
    })
  const put = (el, t) => (el.textContent = t)
  const first = {
    id: 'saved-111',
    name: 'Orbit',
    plan: {
      secs: 26,
      T: { lo: 0.1, hi: 1, cycles: 1, on: true },
      yaw: { lo: 0, hi: 90, cycles: 2, on: true }
    }
  }
  const other = { ...first, id: 'saved-222', name: 'Arc' }
  const storage = {
    raw: JSON.stringify([other, first]),
    getItem() {
      return this.raw
    },
    setItem(k, v) {
      this.raw = v
    }
  }
  const init = new Function(
    '$',
    'put',
    'localStorage',
    src +
      `
   planId='b0'
   let valid=true
   sweepKeys=()=>['T']
   readSweepRows=()=>valid
   sweepMenu=()=>{$('sweepChoice').value=sweepChoices.get(planId)||'draft';updateLookInfo()}
   renderComposer=sweepMenu
   const stopSweep=()=>{},syncAction=()=>{},draw=()=>{},gbm=false,gir=false
   sweepPlans.set(planId,newPlan(26,{T:[.1,3,1]}))
   const select=id=>{$('sweepChoice').value=id;chooseSweep()}
   return {select,save:saveSweep,items:savedSweeps,valid:x=>valid=x,
     plan:()=>sweepPlans.get(planId),edit:sweepEdited,chosen:()=>sweepChoices.get(planId)}
 `
  )
  const api = init($, put, storage)
  api.select(first.id)
  $('sweepName').value = first.name
  return { ...api, first, other, $, storage }
}
test('editing keeps the selected ID and updates only the chosen item with its hidden tracks', () => {
  const a = editor()
  a.plan().secs = '37'
  a.plan().T.cycles = '3'
  a.edit()
  assert.equal(a.chosen(), a.first.id)
  assert.equal(a.$('updateSweep').disabled, false)
  assert.deepEqual(a.items(), [a.other, a.first])
  a.save('update')
  const expected = structuredClone(a.first)
  expected.plan.secs = '37'
  expected.plan.T.cycles = '3'
  assert.deepEqual(a.items(), [a.other, expected])
  assert.equal(a.$('updateSweep').disabled, true)
  a.plan().secs = 45
  a.edit()
  a.select(a.first.id)
  assert.deepEqual(a.plan(), expected.plan)
})
test('copy keeps the source and rejects duplicate names', () => {
  const a = editor()
  a.$('sweepName').value = 'arc'
  a.save()
  assert.equal(a.items().length, 2)
  a.plan().secs = 9
  a.$('sweepName').value = 'Short'
  a.edit(true)
  a.save()
  const [copy, ...rest] = a.items()
  assert.equal(copy.plan.secs, 9)
  assert.notEqual(copy.id, a.first.id)
  assert.deepEqual(rest, [a.other, a.first])
})
test('a matching draft requires an explicit replacement and preserves hidden tracks', () => {
  const a = editor()
  a.select('draft')
  a.plan().secs = 35
  a.$('sweepName').value = 'Orbit'
  a.save()
  assert.equal(a.$('replaceSweep').hidden, false)
  assert.deepEqual(a.items(), [a.other, a.first])
  a.save('replace')
  const [other, item] = a.items()
  assert.equal(item.id, a.first.id)
  assert.equal(item.plan.secs, 35)
  assert.deepEqual(item.plan.yaw, a.first.plan.yaw)
  assert.deepEqual(other, a.other)
})
test('invalid edits and stale copies cannot overwrite stored sweeps', () => {
  const a = editor()
  a.plan().secs = 45
  a.edit()
  a.valid(false)
  a.save('update')
  assert.deepEqual(a.items(), [a.other, a.first])
  a.valid(true)
  a.storage.raw = JSON.stringify([a.other, { ...a.first, name: 'Changed elsewhere' }])
  a.save('update')
  assert.equal(a.items()[1].name, 'Changed elsewhere')
  assert.equal(a.plan().secs, 45)
  assert.equal(a.$('saveNote').dataset.state, 'error')
})
