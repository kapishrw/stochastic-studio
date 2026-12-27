// Exercise both Play buttons with the actual sweep clock, frame and Heston model.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const read = name => require('node:fs').readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8')
const studio = read('studio')
const part = (a, b) => studio.slice(studio.indexOf(a), studio.indexOf(b, studio.indexOf(a) + a.length))
const src =
  ['composer', 'plotrange', 'heston', 'framing', 'heston-model'].map(read).join('\n') +
  '\n' +
  part('function stopSweep(', 'let gir ') +
  '\n' +
  part("$('play').onclick", "$('pick').onchange") +
  '\n' +
  part('function activeAction(', 'const shortScreen ')
const editor = new Function(
  'enabled',
  'main=.10',
  'seconds=6',
  'rate=1',
  `
 const nodes={},$=id=>nodes[id]??={dataset:{},value:'',addEventListener(){},classList:{contains:()=>false}}
 const scene=$('scene'),canvas=$('plot'),location={hash:'#heston'},gbQuery=new URLSearchParams('view=sculpture')
 const v={},spec={},alternatives={},mode=2,limit=3,gbProgress=false,ref=false,gir=false,gbm=false
 const noop=()=>{},queueDraw=noop,sweepEdited=noop,chooseSweep=noop,deleteSweep=noop,saveSweep=noop
 const put=(el,text)=>el.textContent=text,axisNumber=String,speed=()=>rate,performance={now:()=>0}
 let zoom,panX,panY,labelLayout,lockedPath,layer,sweepCache,generation=0,timer,pending,anim,barrierAnim,pausedSweep,counting,dir=1
 let next
 const requestAnimationFrame=cb=>{next=cb;return 1},cancelAnimationFrame=noop
 const starts=[]
 function draw(){starts.push(HestonModel.simulate(hParams()).variance[0])}
 ${src}
 const numeraire=false
 heston=true;hInit();initComposer()
 v.hv0=main;hState.N=4;hState.steps=3
 $('pick').value='hRho';$('composer').open=true;planId='h2'
 const plan=newPlan(seconds,{hRho:[-1,1,1]})
 plan.hv0={on:enabled,lo:.001,hi:.25,cycles:1}
 sweepPlans.set(planId,plan)
 const box=$('tracks');box.children=[]
 fillTracks(['hv0','hRho'],plan)
 $('duration').reportValidity=()=>true
 box.children=['hv0','hRho'].map(key=>{
  const row={dataset:{key}}
  const inputs=['on','lo','hi','cycles'].map(field=>({
   dataset:{field},value:String(plan[key][field]),type:field==='on'?'checkbox':'number',
   checked:plan[key].on,closest:()=>row,reportValidity:()=>true
  }))
  row.querySelectorAll=()=>inputs;row.querySelector=()=>inputs[0]
  return row
 })
 const [on,lo,hi]=box.children[0].querySelectorAll('input')
 // Editing a prepared sweep invalidates its old playback state.
 prepareFlight(readSweepRows())
 lo.value='0.05';box.oninput({target:lo})
 hi.value='0.25';box.oninput({target:hi})
 return {on,plan,$,bounds,starts,run(button,frames=62){
  $(button).onclick()
  for(let i=1;i<=frames;i++)next(i*100)
  return [Math.min(...starts),Math.max(...starts)]
 }}
`
)
for (const button of ['hPlay', 'customPlay'])
  for (const enabled of [true, false]) {
    test(
      button +
        ' applies custom V₀ below and above 0.10 with an initially ' +
        (enabled ? 'checked' : 'unchecked') +
        ' row',
      () => {
        const e = editor(enabled)
        assert.equal(e.on.checked, true)
        assert.equal(e.plan.hv0.on, true)
        assert.match(e.$('hPlay').textContent, /Custom sweep/)
        const [min, max] = e.run(button)
        assert.ok(Math.abs(min - 0.05) < 1e-12 && Math.abs(max - 0.25) < 1e-12)
        assert.match(e.$('hPlay').textContent, /Pause/)
      }
    )
  }
test('V₀ input limits match the model controls and allow both sweep endpoints', () => {
  const e = editor(true)
  assert.deepEqual(e.bounds('hv0'), [0.001, 0.25])
  const fields = e
    .$('tracks')
    .innerHTML.match(/<input [^>]*aria-label="Initial variance V₀ (minimum|maximum)"[^>]*>/g)
  assert.equal(fields.length, 2)
  for (const field of fields) assert.match(field, /min="0.001" max="0.25" step="0.0005"/)
})
test('unchecking an edited V₀ keeps it fixed during the correlation sweep', () => {
  const e = editor(true)
  e.on.checked = false
  e.$('tracks').oninput({ target: e.on })
  assert.deepEqual(e.run('customPlay'), [0.1, 0.1])
})
test('fast custom playback renders the low and high even when both fall between frames', () => {
  const e = editor(true, 0.0625, 2, 8)
  const range = e.run('customPlay', 8)
  assert.equal(e.starts[0], 0.0625)
  assert.deepEqual(range, [0.05, 0.25])
  assert.ok(e.starts.indexOf(0.05) < e.starts.indexOf(0.25))
})
