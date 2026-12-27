const { test } = require('node:test')
const assert = require('node:assert/strict')
const source = require('node:fs').readFileSync(require.resolve('../dist/heston-render.js'), 'utf8')
const render = new Function(
  'kind',
  'vol',
  source +
    `
 const node={dataset:{}},$=()=>node,canvas={setAttribute(){}},hKind=()=>kind
 const mesh=kind==='mesh',surface=kind==='surface',joint=kind==='joint'
 const mode=mesh?3:joint?2:0,hState={vol},v={hXi:.42}
 const c={save(){},restore(){},strokeText(){},measureText:s=>({width:6*String(s).length})}
 const labels={},strokes=[],dots=[]
 const axisNumber=String,label=(_,x,y,text,ink)=>{labels[text]=ink}
 const line=(_,points,ink,width)=>{if(width===1)strokes.push(ink.slice(0,7))}
 const dot=(_,point,ink)=>dots.push(ink)
 const P=(x,y,z=0)=>[350+670*x-185*y,490+60*x+(joint?-120:120)*y-285*z]
 const p={T:2,spot:100,draw:30},f={sMin:60,sMax:140,tMin:0,tMax:3,vMin:.01,vMax:.25,zMin:0,zMax:1}
 hCoordinateKey()
 hSpaceAxes(c,1200,740,{P,startPoint:joint?P(0,.5,.22):null,
  edge:joint?0:1,across:joint?0:1,zCorner:[0,1],down:1,mesh,surface,joint,vm:vol?.5:.25,
  vLabel:x=>vol?Math.round(100*x)+'%':String(x),vol,peak:8,p,f,tau:2/3,txt:12})
 const key=[...node.innerHTML.matchAll(/color:(#[0-9a-f]{6})/g)].slice(0,3).map(m=>m[1])
 return {labels,strokes,dots,key}
`
)

for (const kind of ['paths', 'surface', 'joint', 'mesh']) {
  test('Heston ' + kind + ' matches coordinate colors to axes, labels and endpoints', () => {
    const time = '#ffda94',
      price = '#9fe5ff',
      variance = '#d5bdff',
      density = '#8ef0c7'
    for (const vol of kind === 'mesh' ? [false] : [false, true]) {
      const { labels, strokes, dots, key } = render(kind, vol)
      const check = (color, ...texts) => texts.forEach(t => assert.equal(labels[t], color, t))
      assert.equal(new Set(strokes).size, 3)
      assert.deepEqual(key, strokes)
      if (kind !== 'mesh') {
        check(time, 'Time t (years)', 'T = 2', '3')
        assert.ok(dots.includes(time))
      } else check(price, 'Terminal price', '60', '140')
      if (kind === 'joint') {
        check(price, 'Price Sₜ', 'S₀=100', '60', '140')
        assert.ok(dots.includes('#fff'))
      }
      if (kind === 'paths') check('#9fe5ff', 'Path index', '1', '30')
      if (kind === 'mesh' || kind === 'surface')
        check(density, kind === 'mesh' ? 'Joint density f' : 'Density f', '8')
      check(
        variance,
        kind === 'mesh' ? 'Terminal variance' : vol ? 'Volatility σₜ' : 'Variance Vₜ',
        vol ? '50%' : '0.25'
      )
    }
  })
}
