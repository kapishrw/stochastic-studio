const { test } = require('node:test')
const assert = require('node:assert/strict')
const read = name => require('node:fs').readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8')
const src =
  [
    'plotrange',
    'heston-model',
    'heston-density',
    'heston-clip',
    'heston-render',
    'heston-flat',
    'heston',
    'framing'
  ]
    .map(read)
    .join('\n') +
  '\n' +
  read('axes')
const { render, clip, face } = new Function(
  src +
    `
 const v={...hBase},gbm=false,gbProgress=false,lightPalette=Array(81).fill('#c4cce2')
 const limit=30,zoom=1,panX=0,panY=0,timer=null,pausedSweep=false,accent='#abcdef',seriesA='#abcdef',seriesB='#fedcba'
 let flight,mode,yaw,pitch,flightRunning
 const resetCamera=()=>{}
 const drawAxes=hSpaceAxes
 hSpaceAxes=(c,w,h,frame)=>{c.frame=frame;drawAxes(c,w,h,frame)}
 class Path2D{moveTo(){}lineTo(){}}
 function render(c,kind,plot,vol=false,focus=-1,fullRange=false,xi=.42,spot=hBase.hSpot,angle,orbit=false){
  flightRunning=orbit
  v.hSpot=spot
  mode=({joint:2,pair:1,mesh:3,cloud:3,paths:0,surface:0,hist:0})[kind]
  hState=hInitial();hState.kind[mode]=kind
  Object.assign(hState,{vol,focus,fullRange})
  hCamera()
  if(angle!==undefined)yaw=angle
  flight=plot&&{fit:hFrame({hXi:{lo:.16,hi:.48}}),plot,rows:orbit?{yaw:{lo:-65,hi:65}}:{}}
  const p={...hParams(),xi,N:256,draw:30,steps:36,trace:-1},d=HestonModel.simulate(p)
  const f=hWindow(p,d)
  const options={...hState,vol:mode!==3&&vol,single:kind==='hist',cloud:true,projections:[true,true,true],ink:()=>seriesB}
  const args=[c,780,480,p,d,f,options]
  const hit=kind==='cloud'?hCloud(...args):h3d()?hSpace(...args,kind):hFlat(...args)
  const sample=hMoments(p,d,f,options.vol,mode!==0)
  const kde=HestonDensity.joint(d.endS,d.endV,f.gridS0,f.gridS1,f.gridV,51)
  return {f,peak:kde.peak,sample,hit}
 }
 return {render,clip:hClipSegment,face:hClipFace}
`
)()
function draw(...args) {
  const labels = [],
    prices = [],
    vertices = [],
    dots = [],
    white = /^(?:#fff(?:fff)?|white)$/i
  let spotLabel
  let depth = 0,
    faces = 0
  function finite(...xyz) {
    assert.ok(xyz.every(Number.isFinite), xyz.join(', '))
  }
  function vertex(x, y) {
    finite(x, y)
    if ('frame' in this) vertices.push([x, y])
  }
  const c = new Proxy(
    {
      save() {
        depth++
      },
      restore() {
        depth--
      },
      createLinearGradient() {
        return { addColorStop() {} }
      },
      fill() {
        faces++
      },
      lineTo: vertex,
      moveTo: vertex,
      fillRect: finite,
      rect: finite,
      arc(x, y, ...rest) {
        finite(x, y, ...rest)
        if (white.test(this.fillStyle)) dots.push([x, y])
      },
      measureText: s => ({ width: 6 * String(s).length }),
      fillText(str, x, y) {
        finite(x, y)
        labels.push(String(str))
        if (this.fillStyle === '#9fe5ff' && Number.isFinite(+str)) prices.push({ value: +str, y })
        if (/^S₀=/.test(str)) {
          assert.equal(this.fillStyle, '#9fe5ff')
          spotLabel = { x, y, r: this.measureText(str).width / 2 }
        }
      }
    },
    { get: (o, k) => o[k] ?? (() => {}) }
  )
  const result = render(c, ...args)
  assert.equal(depth, 0)
  return { ...result, labels, prices, faces, frame: c.frame, vertices, dots, spotLabel }
}
const abs = (lo, hi) => ({ unit: 'absolute', lo, hi })
const pct = (lo, hi) => ({ unit: 'relative', lo, hi })
const same = ([x, y], [u, v]) => Math.hypot(u - x, v - y) < 1e-6
test('Sculpture opens with zero below the maximum price and a back-left variance or volatility axis', () => {
  for (const vol of [false, true]) {
    const {
      frame: { P },
      vertices,
      prices,
      f
    } = draw('joint', null, vol)
    assert.equal(f.sMin, 0)
    assert.deepEqual(
      prices.map(t => t.value),
      [0, +f.sMax.toFixed(2)]
    )
    assert.ok(prices[0].y > prices[1].y, 'price tick labels match the direction of the axis')
    assert.ok(P(0, 0)[1] > P(0, 1)[1], 'stock prices rise from the bottom of the starting edge')
    const base = P(0, 1),
      top = P(0, 1, 1)
    assert.ok(base[0] < P(0, 0)[0] && base[0] < P(1, 1)[0], 'maximum price on the left at the starting time')
    assert.ok(
      vertices.some((p, i) => i > 0 && same(vertices[i - 1], base) && same(p, top)),
      'vertical axis above the back-left stock tick'
    )
    const crop = draw('joint', { price: abs(65, 145) }, vol)
    assert.deepEqual([crop.f.sMin, crop.f.sMax], [65, 145])
    const relative = draw('joint', { price: pct(25, 75) }, vol).f
    assert.ok(Math.abs(relative.sMax - 3 * relative.sMin) < 1e-9)
  }
})
test('Sculpture labels the starting spot in either unit only when the origin is visible', () => {
  const spots = (...args) => draw(...args).labels.filter(s => s.startsWith('S₀='))
  for (const vol of [false, true]) {
    assert.deepEqual(spots('joint', {}, vol), ['S₀=100'])
    assert.deepEqual(spots('joint', {}, vol, 2, true, 0.42, 117.1236), ['S₀=117.124'])
    for (const plot of [
      { time: abs(0.1, 1) },
      { price: abs(101, 140) },
      vol ? { volatility: abs(10, 24) } : { variance: abs(0.01, 0.06) }
    ]) {
      assert.deepEqual(spots('joint', plot, vol), [])
    }
  }
  for (const kind of ['mesh', 'surface', 'paths']) assert.deepEqual(spots(kind, {}), [])
})
for (const orbit of [false, true])
  test('Sculpture keeps price on the starting edge during ' + (orbit ? 'Orbit' : 'manual rotation'), () => {
    function checkEdge({ frame: { P }, vertices }) {
      // The price line runs from low to high at the first visible time, even after cropping.
      const low = P(0, 0),
        high = P(0, 1)
      assert.ok(
        vertices.some((pt, i) => i > 0 && same(vertices[i - 1], low) && same(pt, high)),
        'price axis at tMin'
      )
      assert.ok(
        vertices.some((pt, i) => i > 0 && same(vertices[i - 1], high) && same(pt, P(0, 1, 1))),
        'vertical axis stays at tMin and Smax'
      )
    }
    for (const [angle, vol, spot] of [
      [-0.54, false, 100],
      [0, false, 105],
      [0.73, true, 117.125]
    ]) {
      const view = draw('joint', { price: abs(65, 145) }, vol, -1, false, 0.42, spot, angle, orbit)
      checkEdge(view)
      const {
          frame: { P, p, f },
          vertices,
          dots,
          spotLabel
        } = view,
        s = (spot - f.sMin) / (f.sMax - f.sMin)
      const unit = vol ? Math.sqrt : v => v
      const z = (unit(p.v0) - unit(f.vMin)) / (unit(f.vMax) - unit(f.vMin))
      assert.ok(
        dots.some(pt => same(pt, P(0, s, z))),
        'white dot at (0, S₀, V₀) or (0, S₀, √V₀)'
      )
      assert.ok(
        vertices.some(pt => same(pt, P(0, s))),
        'price tick at S₀ on starting edge'
      )
      // The whole label must be on the opposite side of the edge from the grid.
      const [a, b] = P(0, 0),
        [u, v] = P(0, 1)
      const side = (x, y) => (u - a) * (y - b) - (v - b) * (x - a)
      const inside = side(...P(0.5, 0.5)),
        { x, y, r } = spotLabel
      for (const dx of [-r, r]) for (const dy of [-6, 6]) assert.ok(side(x + dx, y + dy) * inside < 0)
    }
    const crop = draw('joint', { time: abs(0.2, 1) }, false, -1, false, 0.42, 100, 0.73, orbit)
    checkEdge(crop)
    assert.equal(crop.spotLabel, undefined)
    assert.deepEqual(crop.dots, [])
  })
test('Correlation uses the full joint grid and converts cropped Z ticks to physical density', () => {
  const whole = draw('mesh', {})
  const crop = draw('mesh', { variance: pct(10, 40), price: abs(72, 137), height: abs(0.2, 0.8) })
  assert.equal(whole.peak, crop.peak)
  assert.deepEqual([crop.f.sMin, crop.f.sMax], [72, 137])
  assert.equal(crop.f.vMin, 0.1 * whole.f.vMax)
  assert.equal(crop.f.vMax, 0.4 * whole.f.vMax)
  assert.ok(crop.faces > 8 && crop.faces < whole.faces)
  for (const z of [0.2, 0.5, 0.8])
    assert.ok(crop.labels.includes(String(+(whole.peak * z * z).toPrecision(3))))
  assert.ok(crop.sample.outside > whole.sample.outside)
  for (const k of ['ms', 'mv', 'my', 'corr']) assert.equal(whole.sample[k], crop.sample[k])
})
test('Heston segments and surface faces are clipped to the selected box before projection', () => {
  assert.deepEqual(clip([-1, 0, 0], [3, 1, 1]), [
    [0, 0.25, 0.25],
    [1, 0.5, 0.5]
  ])
  assert.equal(clip([-1, 1, 1], [-0.1, 0, 0]), null)
  const vertices = face([
    [-1, -1, 0.1],
    [2, -1, 0.1],
    [2, 2, 0.9],
    [-1, 2, 0.9]
  ])
  assert.equal(vertices.length, 4)
  for (const q of vertices) for (const x of q) assert.ok(x >= 0 && x <= 1)
})
test('custom intervals override Fit tails and a pinned history, including volatility in percent', () => {
  const { f } = draw(
    'joint',
    { time: abs(0.5, 0.9), price: abs(98, 103), volatility: abs(10, 20) },
    true,
    2,
    true
  )
  assert.deepEqual([f.tMin, f.tMax, f.sMin, f.sMax], [0.5, 0.9, 98, 103])
  assert.ok(Math.abs(0.01 - f.vMin) < 1e-14 && Math.abs(0.04 - f.vMax) < 1e-14)
})
test('all Heston representations render under nonzero lower bounds and deterministic variance', () => {
  for (const kind of ['joint', 'paths', 'pair', 'surface', 'mesh', 'cloud', 'hist'])
    for (const vol of [false, true]) {
      for (const xi of [0, 0.48]) {
        const plot = {
          time: abs(0.28, 1),
          price: abs(65, 128),
          variance: abs(0.01, 0.1),
          volatility: abs(8, 35),
          height: abs(0.05, 0.7)
        }
        const { hit, labels } = draw(kind, plot, vol, 2, false, xi)
        if (hit) assert.ok(Number.isInteger(hit(250, 210)))
        if (kind === 'hist') assert.ok(!labels.includes('Bin mass'))
        if (kind === 'cloud') assert.ok(labels.includes('0.01') && labels.includes('0.1'))
        assert.ok(!labels.includes('NaN'))
      }
    }
})
