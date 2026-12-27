const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const read = name => fs.readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8')

function editor(raw) {
  const nodes = {}
  const $ = id =>
    (nodes[id] ??= { value: '', textContent: '', dataset: {}, children: [], classList: { toggle() {} } })
  const localStorage = {
    raw,
    writes: 0,
    getItem() {
      return this.raw
    },
    setItem(key, value) {
      this.raw = value
      this.writes++
    }
  }
  const api = new Function(
    '$',
    'localStorage',
    read('composer') +
      '\n' +
      read('sweeps') +
      `
  const put=(node,text)=>node.textContent=text
  planId='b0'
  const original={id:'saved-1',name:'Orbit',plan:newPlan(20,{T:[1,2,1]})}
  sweepEdits.set(planId,{name:original.name,original})
  sweepPlans.set(planId,structuredClone(original.plan))
  $('sweepName').value=original.name
  $('sweepChoice').value=original.id
  readSweepRows=()=>true
  sweepMenu=updateLookInfo=()=>{}
  return {original,save:saveSweep,remove:deleteSweep,items:savedSweeps}
 `
  )($, localStorage)
  return { ...api, $, localStorage }
}

test('a second tab cannot delete a sweep changed since it was loaded', () => {
  const e = editor()
  e.localStorage.raw = JSON.stringify([e.original])
  e.remove()
  assert.equal(e.localStorage.writes, 0)
  const latest = { ...e.original, name: 'Edited in another tab' }
  e.localStorage.raw = JSON.stringify([latest])
  e.remove()
  assert.equal(e.localStorage.writes, 0)
  assert.deepEqual(e.items(), [latest])
  assert.equal(e.$('saveNote').dataset.state, 'error')
})

test('a damaged or temporarily unreadable sweep collection cannot be overwritten by Save as new', () => {
  for (const raw of ['', '[', 'null', '{}', null]) {
    const e = editor(raw)
    if (raw === null)
      e.localStorage.getItem = () => {
        throw Error('read unavailable')
      }
    e.$('sweepName').value = 'Another sweep'
    e.save()
    assert.equal(e.localStorage.writes, 0)
    assert.equal(e.$('saveNote').dataset.state, 'error')
  }
})

test('deletion preserves unrecognized records and unrelated sweeps', () => {
  const e = editor(),
    other = { ...e.original, id: 'saved-2', name: 'Other' }
  const future = { version: 2, data: [] }
  e.localStorage.raw = JSON.stringify([future, e.original, other])
  assert.deepEqual(e.items(), [e.original, other])
  e.remove()
  e.remove()
  assert.deepEqual(JSON.parse(e.localStorage.raw), [future, other])
})

test('reopening a percentage row never turns an empty bound into a zero rate', () => {
  const render = new Function(
    'lo',
    read('composer') +
      `
  const nodes={},$=id=>nodes[id]??={children:[],dataset:{}},put=()=>{}
  const heston=true,numeraire=false,gir=false,hPercent=()=>true,spec={hRate:['Rate',-.03,.15]}
  fillTracks(['hRate'],{secs:10,hRate:{on:true,lo,hi:.05,cycles:1}})
  return $('tracks').innerHTML
 `
  )
  for (const lo of ['', 'incomplete']) {
    const html = render(lo)
    assert.match(html, /data-field="lo"[^>]*value=""/)
    assert.match(html, /data-field="hi"[^>]*value="5"/)
  }
})

test('a count sweep retries incomplete work and skips identical rounded sizes without skipping frames', () => {
  const run = new Function(
    read('composer') +
      `
  const steps=[],frames=[],node={},$=()=>node,put=()=>{},syncAction=()=>{}
  const draw=()=>frames.push(flight.position),checkPlotRanges=()=>true
  const speed=()=>1,performance={now:()=>0},requestAnimationFrame=callback=>callback
  let generation=0,timer
  flight={rows:{count:{lo:100,hi:101}},time:0,period:1000}
  advanceSampleCount=size=>steps.push(size)>1
  applySweepValues=(f,position)=>f.position=position
  toggleFlight()
  for(let j=1;j<=12;j++)timer(100*j)
  return {steps,frames}
 `
  )
  const { steps, frames } = run()
  assert.deepEqual(steps, [100, 100, 101, 100])
  assert.equal(frames.length, 12)
  assert.ok(frames.includes(1))
})

test('Girsanov peak selection reuses priorities across filters and invalidates them with the sample', () => {
  const check = new Function(
    'assert',
    read('selection') +
      `
  const N=120000,ends=new Float64Array(21000),flight={rows:{}},counting=false
  let seed=637,reads=0
  const freq=new Uint32Array(ends.length).fill(10).fill(1,0,10000)
  const sample=()=>({get freq(){reads++;return freq}})
  let extra=sample()
  const chart={bin:Int16Array.from(ends,(_,i)=>i%4)}
  for(const [bars,random,need,reuse] of [
   [[0,1,2,3],0,1000,false],[[3,0],32,100,true],[[1,2,3],99,8,true],[[0,1],60,120,false]
  ]){
   if(!reuse){extra=sample();seed++}
   const selected=new Set(bars)
   const size=N*bars.length/4-random
   const expected=thinPeak(chart,selected,false,random,(2*need+32)/size)
   reads=0
   const actual=peakCandidates(chart,selected,false,random,size,need)
   assert.deepEqual(actual,expected)
   assert.equal(reads===0,reuse)
  }
 `
  )
  check(assert)
})
