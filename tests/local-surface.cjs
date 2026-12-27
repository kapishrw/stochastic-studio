const { test } = require('node:test')
const assert = require('node:assert/strict')
const read = file => require('node:fs').readFileSync(require.resolve('../dist/' + file + '.js'), 'utf8')
const source = ['framing', 'heston-clip', 'local-surface'].map(read).join('\n')
const render = new Function(
  'config',
  source +
    `
 const {w=840,h=420,yaw=-.54,pitch=.18,T=1.5,zoom=1,panX=0,panY=0,flight=null}=config
 const lightPalette=Array.from({length:81},(_,i)=>'color'+i),accent='#ffbb69'
 const texts=[],paths=[],dots=[],noop=()=>{}
 let current=[]
 const c={save:noop,restore:noop,beginPath(){current=[]},closePath:noop,fill:noop,setLineDash:noop,
  moveTo(x,y){current.push([x,y])},lineTo(x,y){current.push([x,y])},
  stroke(){paths.push({points:current,ink:this.strokeStyle})},
  strokeText:noop,measureText:text=>({width:text.length*6}),
  fillText(text,x,y){texts.push({text,x,y,ink:this.fillStyle})}}
 const line=(_,points,ink)=>paths.push({points,ink})
 const dot=(_,position,ink)=>dots.push({position,ink})
 const p={T,spot:100,v0:.04}
 const d={sigma:.2,support:t=>[100-30*t,100+35*t],local(t,s){
  const [lo,hi]=this.support(t)
  if(t<0||t>T||s<lo-1e-10||s>hi+1e-10)throw Error('Outside price fan')
  return .2+(100-s)*.002
 }}
 lvSurface(c,w,h,p,d,{time:[0,2],stock:[40,160],vol:[.05,.35],...config.bounds},
  {plane:true,mesh:true,terminal:true,probe:100,...config.opts})
 return {texts,paths,dots,find:text=>texts.find(t=>t.text===text),
  count:ink=>paths.filter(p=>p.ink===ink&&p.points.length).length}
`
)

test('Local vol opens with high prices at the back and three distinct scales', () => {
  const view = render({})
  const labels = ['Time t (years)', 'Stock price s', 'Local volatility σ'].map(t => view.find(t).ink)
  assert.equal(new Set(labels).size, 3)
  for (const [i, text] of ['T = 1.5', 'S₀=100', '35%'].entries()) assert.equal(view.find(text).ink, labels[i])
  assert.ok(view.find('160').y < view.find('40').y)
  assert.ok(view.find('35%').x < view.find('160').x)
  assert.ok(view.dots.some(d => d.ink === '#fff'))
  assert.ok(view.dots.some(d => d.ink === '#ffbb69'))
})

test('Local vol checks the time, stock and volatility crop before projecting the rim and markers', () => {
  const view = render({})
  for (const ink of ['#ffffff', '#69efc4', '#e0f7ff72']) assert.ok(view.count(ink))
  const plain = render({ opts: { plane: false, mesh: false, terminal: false } })
  for (const ink of ['#ffffff', '#69efc4', '#e0f7ff72']) assert.equal(plain.count(ink), 0)
  for (const bounds of [{ time: [0.3, 0.9] }, { stock: [60, 82] }, { vol: [0.23, 0.3] }]) {
    const v = render({ bounds })
    assert.ok(!v.find('S₀=100'))
    assert.ok(!v.dots.some(d => d.ink === '#fff' || d.ink === '#ffbb69'))
    assert.equal(v.count('#ffffff'), bounds.time ? 0 : 1)
  }
  assert.ok(!render({ opts: { probe: 155 } }).dots.some(d => d.ink === '#ffbb69'))
})

test('The frame and previous mesh slices stay fixed while the terminal time advances', () => {
  const a = render({ T: 1 }),
    b = render({ T: 1.5 })
  assert.deepEqual(a.paths[0], b.paths[0])
  const slices = v => v.paths.filter(p => p.ink === '#e0f7ff72')
  assert.deepEqual(slices(a), slices(b).slice(0, slices(a).length))
  for (const yaw of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const v = render({ w: 342, h: 260, yaw, pitch: yaw, zoom: 1.4, panX: 0.1, panY: -0.1 })
    assert.ok(v.paths.every(p => p.points.every(pt => pt.every(Number.isFinite))))
  }
})
