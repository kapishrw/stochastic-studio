const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const read = name => fs.readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8')
const close = (a, b, eps = 1e-12) => assert.ok(Math.abs(a - b) < eps, a + ' ≠ ' + b)

// Use a fixed prefix to isolate the grouped draws and the cumulative tails.
const stream = new Function(
  read('sample') +
    `
 let N,seed=637,zMean,zVar,lockedPath,layer,sweepCache
 const paths=[],ends=[],maxima=[],minima=[]
 prefix={seed,paths,ends:Array(prefixSize).fill(0),maxima,minima}
 const draws=sampleStream(seed)
 return {
  draws,
  inspect(){
   const tail=[0,.25,.9,1.5,3.7].flatMap(z=>[extraTails(z,false),extraTails(z,true)])
   return {N,zMean,zVar,tail,values:ends.slice(),freq:extra.freq.slice(0,ends.length)}
  }
 }
`
)

test('Grouped Brownian estimates and both barrier tails survive pauses, extensions and odd batch sizes', () => {
  const a = stream(),
    b = stream()
  a.draws.extend(17899)
  a.draws.commit()
  const first = a.inspect()
  assert.equal(first.tail[0][0], 7899)
  assert.equal(first.tail[1][0], 7899)
  assert.equal(first.tail[0][1] + first.tail[1][1], 7899)
  a.draws.extend(67432)
  assert.deepEqual(a.inspect(), first)
  a.draws.commit()
  const result = a.inspect()
  assert.deepEqual(a.inspect(), result)
  b.draws.extend(67432)
  b.draws.commit()
  assert.deepEqual(result, b.inspect())
  assert.equal(
    result.freq.reduce((x, y) => x + y, 0),
    result.N
  )
  assert.ok(result.values.slice(10001).every((value, i) => value > result.values[i + 10000]))
  for (const [hits, beyond] of result.tail) assert.ok(hits >= beyond && beyond >= 0)
})

test('Girsanov weights, both means and effective sample size match ungrouped draws', () => {
  const measure = new Function(read('girsanov') + '\nreturn measureSample')()
  for (const tilt of [-2, 0, 1.5]) {
    const grouped = measure([-1, 0, 2], 1.7, tilt, [2, 1, 3])
    const exact = measure([-1, -1, 0, 2, 2, 2], 1.7, tilt)
    for (const field of ['total', 'weighted', 'direct', 'ess']) close(grouped[field], exact[field])
  }
})

// The prefix can arrive in any path order. Only the remaining group means
// arrive sorted. Choose multiplicities that straddle all three cutoffs.
const render = new Function(
  'location',
  'mode',
  'z',
  'size',
  'freq',
  'layer',
  read('gbm') +
    `
 const seed=1,N=freq.reduce((a,b)=>a+b,0),prefixSize=size,extra=N>size?{freq}:null
 const v={...gbDefaults,spot:100,drift:.08,years:1,vol:.4},limit=1,n=2
 const flight=null,paths=[{p:[0,0,z[0]]}],ends=z,panX=0,panY=0,zoom=1,pitch=.4,yaw=.2
 const grey='',accent='',seriesA='',seriesB='',lightPalette=['#aaa']
 const $=()=>({}),noop=()=>{},fmt=String,pct=fmt,plotBounds=(key,a,b)=>[a,b],plotCustom=()=>false
 const c=new Proxy({canvas:{clientWidth:720,clientHeight:400},measureText:()=>({width:20})},{get:(o,k)=>o[k]??noop})
 const axisLetter=noop,axisNumber=String,tickNumber=String,line=noop,legend=noop,dot=noop,label=noop,timeTick=noop
 const chartLayout=()=>new Map(),floorLabels=noop,curveMask=()=>({add:noop})
 let evaluations=0,observed
 const pdf=x=>{evaluations++;return Math.exp(-x*x/2)/Math.sqrt(2*Math.PI)}
 const stats=(...rows)=>observed=rows.map(row=>Number(row[1]))
 gbLayer=layer
 if(mode===2)gbFlat(c,720,400,null)
 else gbSurface(c,720,400,null)
 return {observed,evaluations}
`
)

test('GBM wealth shares agree with sorting every path, including partial groups', () => {
  for (const [values, freq] of [
    [
      [0, 1, 2, -1],
      [1, 1, 1, 1]
    ],
    [
      [0, 1, 2, -1, -1.2, 0.8, 1.6, 3],
      [1, 1, 1, 1, 139, 36, 15, 6]
    ]
  ]) {
    const input = values.slice()
    const { observed } = render({ search: '' }, 2, input, 4, freq, 0)
    assert.deepEqual(input, values)
    const prices = values
      .flatMap((v, i) => Array(freq[i]).fill(100 * Math.exp(0.4 * v)))
      .sort((a, b) => b - a)
    const total = prices.reduce((x, y) => x + y, 0)
    close(observed[0], total / prices.length)
    for (const [i, share] of [0.01, 0.05, 0.1].entries()) {
      const top = prices.reduce((s, p, j) => s + p * Math.min(1, Math.max(0, prices.length * share - j)), 0)
      close(observed[i + 1], top / total)
    }
  }
})

test('GBM Paths only skips density evaluations and keeps every moment unchanged', () => {
  const view = layer => render({ search: '' }, 0, [-1, 0, 1], 3, [1, 1, 1], layer)
  const paths = view(1),
    both = view(0)
  assert.equal(paths.evaluations, 0)
  assert.ok(both.evaluations > 0)
  assert.deepEqual(paths.observed, both.observed)
})
