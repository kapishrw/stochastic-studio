// Exercise the nested editor's real input/change handlers, sweep controller,
// framing, saved plans and playback against an in-memory document and clock.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const source = ['sweeps', 'plotrange', 'composer', 'framing', 'heston']
  .map(name => fs.readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8'))
  .join('\n')

class Element {
  constructor(tag) {
    this.tagName = tag.toUpperCase()
    this.children = []
    this.dataset = {}
    this.value = ''
    this.textContent = ''
    this.classList = { toggle() {} }
    this.style = {
      setProperty(k, v) {
        this[k] = v
      }
    }
  }
  set value(v) {
    this.raw = String(v)
  }
  get value() {
    return this.raw
  }
  setAttribute(k, v) {
    this[k] = String(v)
  }
  focus() {
    this.focused = true
  }
  append(...nodes) {
    for (const n of nodes) {
      n.parent = this
      this.children.push(n)
    }
  }
  add(n) {
    this.append(n)
  }
  replaceChildren(...nodes) {
    this.children = []
    this.append(...nodes)
  }
  closest(selector) {
    return this.matches(selector) ? this : this.parent?.closest(selector)
  }
  matches(s) {
    if (s[0] === '.') return this.className === s.slice(1)
    if (s[0] === '#') return this.id === s.slice(1)
    if (s === 'input:invalid') return this.tagName === 'INPUT' && !this.checkValidity()
    if (s.startsWith('input['))
      return (
        this.tagName === 'INPUT' &&
        s.includes('[type=' + this.type + ']') &&
        (!s.includes('data-side') || s.includes('[data-side=' + this.dataset.side + ']'))
      )
    return this.tagName === s.toUpperCase()
  }
  querySelectorAll(s) {
    return this.children.flatMap(n => (n.matches(s) ? [n] : n.querySelectorAll(s)))
  }
  querySelector(s) {
    return this.querySelectorAll(s)[0]
  }
  get selectedOptions() {
    return this.querySelectorAll('option').filter(x => x.value === this.value)
  }
  checkValidity() {
    return (!this.required || this.value !== '') && !(+this.value < this.min || +this.value > this.max)
  }
  reportValidity() {
    return this.checkValidity()
  }
}
class Option extends Element {
  constructor(text, value) {
    super('option')
    this.value = value
    this.textContent = text
  }
}
const init = new Function(
  '$',
  'document',
  'Option',
  'localStorage',
  'chapter',
  source +
    `
 const gir=chapter==='g1',mode=gir?1:3,gbm=false,ref=false,gbProgress=false
 const numeraire=false
 heston=!gir
 const v={...hBase,T:1,tilt:1},speed=()=>1,viewKey=()=>chapter,axisNumber=String
 let generation=0,pausedSweep=false,labelLayout,layer,sweepCache,lockedPath,zoom,panX,panY,yaw=0,timer
 const put=(el,t)=>el.textContent=t,draw=()=>{},queueDraw=()=>{},syncAction=()=>{}
 const requestAnimationFrame=fn=>fn,cancelAnimationFrame=()=>{},stopSweep=()=>{timer=null;clearFlight()}
 looks.h3=['Ridge','Prism',25,{hRho:[-.98,.98,1],hXi:[.16,.48,2]}]
 alternatives.h3=['Only correlation',20,{hRho:[-1,1,1]}]
 // Only the existing track table uses innerHTML. Supply its checked inputs.
 fillTracks=(keys,plan)=>{
  $('duration').value=plan.secs
  $('tracks').replaceChildren()
  for(const k of keys){
   const track=plan[k]
   if(!track?.on)continue
   const row=document.createElement('div')
   row.dataset.key=k
   for(const key of ['on','lo','hi','cycles']){
    const input=document.createElement('input')
    input.checked=true;input.value=track[key];row.append(input)
   }
   $('tracks').append(row)
  }
 }
 initComposer();renderComposer()
 return {read:()=>flight,playing:()=>flightRunning,step:()=>timer(performance.now()+120),
  items:savedSweeps,window:()=>hWindow({N:1},{}),bounds:plotBounds,
  view:kind=>{stopSweep();hState.kind[mode]=kind;renderComposer()}}
`
)
function editor(chapter = 'h3') {
  const nodes = {},
    document = { createElement: t => new Element(t) }
  const $ = id =>
    nodes.plotAxes?.querySelector('#' + id) ??
    (nodes[id] ??= new Element(id === 'sweepChoice' ? 'select' : 'div'))
  const storage = new Map()
  const api = init(
    $,
    document,
    Option,
    { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
    chapter
  )
  const box = k => $('plotAxes').querySelector('#range-' + k)
  const choose = (k, value) => {
    const target = box(k).querySelector('select')
    target.value = value
    $('plotAxes').onchange({ target })
  }
  const field = (k, side, type = 'number') =>
    box(k).querySelector('input[type=' + type + '][data-side=' + side + ']')
  const set = (k, side, value, type) => {
    const target = field(k, side, type)
    target.value = value
    $('plotAxes').oninput({ target })
  }
  $('plotRange').open = true
  $('plotRange').ontoggle()
  return { ...api, $, box, field, set, choose, play: () => $('customPlay').onclick() }
}
test('Plot range is a collapsed subsection of Custom sweep, separate from animation tracks', () => {
  const html = fs.readFileSync(require.resolve('../dist/index.html'), 'utf8')
  const start = html.indexOf('<details id=composer>')
  assert.ok(start >= 0)
  const end = html.indexOf('</details>', html.indexOf('id=removeSweep', start))
  assert.ok(end > start && end < html.indexOf('<div id=animate>') && end < html.indexOf('<div id=mirror>'))
  const section = html.slice(start, html.indexOf('id=tracks', start))
  assert.match(section, /<details id=plotRange>\s*<summary>Plot range/)
  assert.ok(section.indexOf('id=plotAxes') < section.indexOf('</details>'))
})
test('Absolute limits can be initialized from the current percentage crop', () => {
  const a = editor()
  a.choose('price', 'relative')
  a.set('price', 'lo', 20)
  a.set('price', 'hi', 80)
  const relative = a.window()
  a.choose('price', 'absolute')
  const fixed = a.window()
  assert.ok(Math.abs(relative.sMin - fixed.sMin) < 0.01)
  assert.ok(Math.abs(relative.sMax - fixed.sMax) < 0.01)
  assert.equal(a.field('price', 'hi', 'range'), undefined)
  assert.equal(a.read().plot.price.unit, 'absolute')
  a.set('price', 'lo', -1)
  assert.equal(a.$('plotBadge').dataset.state, 'error')
  a.set('price', 'lo', 0)
  assert.equal(a.window().sMin, 0)
})
test('Heston Correlation previews percent limits and keeps the framing fixed as the model moves', () => {
  const a = editor(),
    badge = a.$('plotBadge')
  assert.equal(badge.textContent, 'Auto')
  assert.ok(!a.box('time') && a.box('price') && a.box('variance') && a.box('height'))
  a.choose('variance', 'relative')
  const f = a.read(),
    full = f.fit.vMax
  assert.equal(a.playing(), false)
  assert.deepEqual(Object.keys(f.rows), ['hRho', 'hXi'])
  a.set('variance', 'hi', 40, 'range')
  assert.equal(a.field('variance', 'hi').value, '40')
  assert.equal(a.window().vMax, 0.4 * full)
  assert.match(a.$('hint-variance').textContent, /^Visible 0 to /)
  a.choose('price', 'absolute')
  a.set('price', 'lo', 75)
  a.set('price', 'hi', 130)
  assert.equal(badge.textContent, '2 fixed')
  a.play()
  a.step()
  a.step()
  assert.ok(a.playing() && f.time > 0)
  const { sMin, sMax, vMax } = a.window()
  assert.deepEqual([sMin, sMax, vMax], [75, 130, 0.4 * full])
  a.set('variance', 'lo', 50, 'range')
  assert.equal(a.field('variance', 'lo').value, '39.9')
  a.choose('price', 'auto')
  assert.equal(a.window().sMin, f.fit.sMin)
  assert.equal(a.read(), f)
  a.$('resetPlot').onclick()
  assert.equal(a.window().vMax, full)
  assert.equal(badge.textContent, 'Auto')
  assert.ok(a.$('resetPlot').hidden)
})
test('Invalid limits cannot be saved or played from an existing preview', () => {
  const a = editor()
  a.choose('height', 'absolute')
  a.$('sweepName').value = 'Check'
  for (const value of ['', 1.1, 0, -1]) {
    a.set('height', 'hi', value)
    assert.equal(a.$('plotBadge').dataset.state, 'error')
    assert.equal(a.field('height', 'hi')['aria-invalid'], 'true')
    a.$('saveSweep').onclick()
    assert.equal(a.items().length, 0)
    a.play()
    assert.equal(a.playing(), false)
  }
  a.set('height', 'hi', 0.75)
  a.play()
  assert.equal(a.playing(), true)
  assert.equal(a.window().zMax, 0.75)
})
test('Updating a saved Heston sweep retains the ID, plot limits and hidden mesh settings', () => {
  const a = editor()
  a.choose('height', 'absolute')
  a.set('height', 'lo', 0.2)
  a.choose('variance', 'relative')
  a.set('variance', 'hi', 55)
  a.$('sweepName').value = 'Ridge study'
  a.$('saveSweep').onclick()
  const [original] = a.items()
  assert.equal(original.plan.plot.height.lo, 0.2)
  assert.equal(a.$('updateSweep').disabled, true)
  a.view('cloud')
  assert.ok(!a.box('height'))
  a.set('variance', 'hi', 35)
  assert.equal(a.$('updateSweep').disabled, false)
  assert.ok(!a.read().plot.height)
  a.$('updateSweep').onclick()
  const [updated] = a.items()
  assert.equal(a.items().length, 1)
  assert.equal(updated.id, original.id)
  assert.equal(updated.plan.plot.variance.hi, 35)
  assert.deepEqual(updated.plan.plot.height, original.plan.plot.height)
  a.view('mesh')
  a.$('resetPlot').onclick()
  assert.equal(a.$('updateSweep').disabled, false)
  a.$('reloadSweep').onclick()
  assert.equal(a.window().zMin, 0.2)
  assert.equal(a.playing(), false)
  a.play()
  assert.equal(a.field('variance', 'hi').value, '35')
  assert.equal(a.window().zMin, 0.2)
})
test('Girsanov supports a signed position axis and independent time limits', () => {
  const a = editor('g1')
  assert.ok(!a.box('price') && a.box('time') && a.box('state'))
  a.choose('time', 'relative')
  a.set('time', 'lo', 25)
  a.set('time', 'hi', 75)
  a.choose('state', 'absolute')
  a.set('state', 'lo', -3)
  a.set('state', 'hi', 1)
  a.play()
  a.step()
  assert.ok(a.playing())
  assert.deepEqual(a.bounds('state', -12, 12), [-3, 1])
  assert.deepEqual(a.bounds('time', 0, a.read().fit.horizon), [0.75, 2.25])
  a.set('time', 'hi', 101)
  assert.equal(a.$('plotBadge').dataset.state, 'error')
  assert.deepEqual(a.bounds('time', 0, 3), [0.75, 2.25])
})

test('Custom follows the built-in sweeps and precedes personal saves', () => {
  const a = editor('g1')
  const names = () =>
    a
      .$('sweepChoice')
      .querySelectorAll('option')
      .map(o => o.textContent)
  assert.deepEqual(names(), ['Twin currents', 'Crossing densities', 'Golden seam', 'Custom'])
  a.$('sweepName').value = 'My new preset'
  a.$('saveSweep').onclick()
  assert.deepEqual(names().slice(-2), ['Custom', 'My new preset'])
})
