const { test } = require('node:test')
const assert = require('node:assert/strict')
const read = name => require('node:fs').readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8')
const source = read('studio')
function part(a, b) {
  const i = source.indexOf(a),
    j = source.indexOf(b, i)
  assert.ok(i >= 0 && j > i, a)
  return source.slice(i, j)
}
// Exercise both the cached reflected layer and the live path renderer.
// The fake canvas records the projected endpoints after swapping paths.
const mount = new Function(
  'gbProgress',
  'barrier',
  'time',
  'angle',
  'count',
  `
 const nodes={},marks=[]
 const c=new Proxy({canvas:{width:640,height:350},arc:(x,y)=>marks.push([x,y])},
  {get:(o,k)=>o[k]??(()=>{})})
 const document={getElementById:id=>nodes[id]??={},createElement:()=>({getContext:()=>c})}
 ${read('numerics')}
 ${part('const $ ', 'const speed ')}
 ${read('axes')}
 ${part('function flatContent(', 'function reflect(')}
 ${read('progression')}
 ${read('reflection')}
 const prefixSize=N=count,gbInputs={years:[0,0,3]},extra=null
 let prefix,layer,sweepCache
 ref=true;mode=1;theta=angle;v.x=barrier;v.T=time
 const flight={rows:{},time:1789,fit:{horizon:time}}
 const movingInput=()=>false,put=(el,t)=>el.textContent=t
 const legend=()=>{},overlays=()=>{},accent='#fff',seriesA='#eee',seriesB='#bbb'
 class Path2D{moveTo(){}lineTo(){}}
 function reset(){simulate();prefix={paths:paths.slice(),ends:ends.slice(),seed}}
 function draw(){
  marks.length=0
  flatContent(c,640,350,null,t=>500*t,x=>175-x*20,5,v.T,0,Math.sqrt(v.T),v.x,1,flight.fit.horizon)
 }
 ${part("$('nextPath').onclick", 'function barrierText(')}
 reset();draw()
 return {v,draw,flight,button:$('nextPath'),status:$('reflectionStatus'),
  state:()=>({seed,theta,N,prefix,flight,clock:flight.time}),selection:()=>reflectionChoice,
  marks:()=>marks.slice(),resample(){seed++;reset();draw()}}
`
)
for (const progression of [false, true])
  for (const x of [0.9, -0.85]) {
    test(
      (progression ? 'Time progression' : 'Scaling') + ' cycles through returning paths at x = ' + x,
      () => {
        for (const angle of [0, 90, 180]) {
          const e = mount(progression, x, 2.25, angle, 100),
            before = e.state()
          const { index, returns } = e.selection()
          assert.ok(returns.length > 1 && returns.includes(index))
          assert.equal(e.button.disabled, false)
          const first = e.marks()
          e.button.onclick()
          assert.notEqual(e.selection().index, index)
          assert.notDeepEqual(e.marks(), first)
          assert.equal(e.status.textContent, 'Path ' + (e.selection().index + 1) + ' hit and returned')
          const seen = new Set([index])
          for (let i = 1; i < returns.length; i++) {
            seen.add(e.selection().index)
            e.button.onclick()
          }
          assert.deepEqual(seen, new Set(returns))
          assert.equal(e.selection().index, index)
          assert.deepEqual(e.marks(), first)
          assert.equal(e.state().prefix, before.prefix)
          assert.equal(e.state().flight, before.flight)
          assert.deepEqual(e.state(), before)
          e.resample()
          assert.notEqual(e.selection().sample, before.prefix)
          assert.ok(e.selection().returns.includes(e.selection().index))
        }
      }
    )
  }
test('First passage selects at the full horizon and keeps the new path through a rewind', () => {
  const e = mount(true, -0.85, 2.25, 0, 100)
  e.v.T = 0.19
  e.draw()
  e.button.onclick()
  const { index } = e.selection()
  for (const t of [0.19, 0.64, 1.3, 2.25, 0.32, 2.25]) {
    e.v.T = t
    e.draw()
    assert.equal(e.selection().index, index)
  }
  assert.match(e.status.textContent, /hit and returned/)
})
test('Next path disables for a sample without another returning path', () => {
  for (const progression of [true, false]) {
    const e = mount(progression, 2.5, 0.1, 0, 1)
    assert.equal(e.button.disabled, true)
    assert.match(e.button.title, /Resample/)
  }
})
