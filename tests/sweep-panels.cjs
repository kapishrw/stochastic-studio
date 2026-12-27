// Run the actual disclosure, playback and folded-toolbar handlers without a canvas.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const read = file => require('node:fs').readFileSync(require.resolve('../dist/' + file), 'utf8')
const html = read('index.html'),
  studio = read('studio.js')
function part(source, start, end) {
  const a = source.indexOf(start),
    b = source.indexOf(end, a + start.length)
  assert.ok(a >= 0 && b > a, start)
  return source.slice(a, b)
}

test('Custom and Uniform own their play buttons, with speed and resampling independent', () => {
  const custom = part(html, '<details id=composer>', '<details id=uniform>')
  const uniform = part(html, '<details id=uniform>', '</details>')
  assert.match(custom, /<summary>Custom sweep/)
  assert.match(custom, /id=customPlay\b[^>]*>▶ Play custom sweep/)
  assert.match(custom, /id=plotRange\b/)
  assert.match(custom, /id=tracks\b/)
  assert.match(uniform, /<summary>Uniform sweep/)
  assert.match(uniform, /id=pick\b/)
  assert.match(uniform, /id=play\b[^>]*>▶ Play uniform sweep/)
  assert.doesNotMatch(uniform, /<input|id=(?:tracks|plotRange|customPlay)\b/)
  assert.match(part(html, '<div id=sweeps', '<details id=composer>'), /id=speed\b/)
  assert.match(part(html, '<aside>', '<div id=sweeps'), /id=seed\b/)
})

const editor = new Function(`
 const noop=()=>{},nodes={},$=id=>nodes[id]??={open:false,dataset:{},scrollIntoView:noop}
 const scene={classList:{toggle(k,on){this[k]=on},contains(k){return this[k]}}}
 const numeraire=false
 const ref=true,mode=0,heston=false,gbm=false,gir=false,performance={now:()=>0}
 const v={T:1,x:.5},spec={T:['Horizon',.1,3],x:['Barrier',-2.5,2.5]}
 const put=(el,t)=>el.textContent=t,axisNumber=String,draw=noop,queueDraw=noop
 const initPlotRanges=noop,updatePlotRanges=noop,activePlotRanges=noop,checkPlotRanges=()=>true
 const planFrame=()=>({horizon:2}),chooseSweep=noop,deleteSweep=noop,speed=()=>1
 let timer,anim,barrierAnim,pausedSweep,counting,theta,lockedPath,labelLayout,layer,sweepCache,pending
 let generation=0,dir=1,counter=0
 const frames=new Set(),requestAnimationFrame=()=>{frames.add(++counter);return counter}
 const cancelAnimationFrame=id=>frames.delete(id)
 ${read('composer.js')}
 ${part(read('framing.js'), 'function sweepPosition(', 'function sweepFootprint(')}
 ${part(studio, 'function stopSweep(', 'let gir ')}
 ${part(studio, "$('play').onclick", 'function setSample(')}
 ${part(studio, 'function fold(', 'const shortScreen ')}
 ${part(studio, "$('action').onclick", "for (const id of ['play', 'turn', 'customPlay'])")}
 initComposer();stopSweep();syncSweepButton()
 $('pick').value='T';$('duration').value=12;fold(true)
 return {$,activeAction,fold,frames,flight:()=>flight,
  prepare(){prepareFlight({T:{lo:1,hi:2,cycles:1,phase:0}})},
  toggle(id,open){$(id).open=open;$(id).ontoggle()},
  click(id){$(id).onclick();syncAction()}
 }
`)

test('A queued Uniform close preserves prepared, running and paused Custom sweeps', () => {
  const e = editor()
  e.toggle('uniform', true)
  e.click('action')
  assert.equal(e.frames.size, 1)
  e.toggle('composer', true)
  assert.equal(e.$('uniform').open, false)
  assert.equal(e.frames.size, 0)
  assert.equal(e.activeAction(), 'customPlay')
  e.prepare()
  const preset = e.flight()
  for (const state of ['prepared', 'running', 'paused']) {
    if (state !== 'prepared') e.click('action')
    e.$('uniform').ontoggle()
    assert.equal(e.flight(), preset, state)
    assert.equal(e.activeAction(), 'customPlay')
    assert.equal(e.frames.size, state === 'running' ? 1 : 0)
  }
  assert.match(e.$('action').textContent, /Resume custom sweep/)
  e.toggle('uniform', true)
  assert.equal(e.$('composer').open, false)
  assert.equal(e.flight(), null)
  assert.equal(e.activeAction(), 'play')
})

test('Fullscreen Reflection routes Uniform, barrier and reflection independently', () => {
  const e = editor()
  assert.equal(e.activeAction(), 'turn')
  e.toggle('uniform', true)
  assert.equal(e.activeAction(), 'play')
  e.click('action')
  assert.match(e.$('action').textContent, /Pause/)
  e.click('action')
  assert.equal(e.frames.size, 0)
  e.toggle('composer', true)
  assert.equal(e.activeAction(), 'customPlay')
  e.toggle('uniform', true)
  e.click('quickX')
  assert.equal(e.$('pick').value, 'x')
  assert.match(e.$('quickX').textContent, /Pause barrier/)
  e.toggle('uniform', false)
  assert.equal(e.frames.size, 0)
  assert.equal(e.activeAction(), 'turn')
  e.fold(false)
  assert.ok(e.$('action').hidden && e.$('quickX').hidden)
})
