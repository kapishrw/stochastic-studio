const { test } = require('node:test')
const assert = require('node:assert/strict')
const read = name => require('node:fs').readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8')
const studio = read('studio')
const mount = new Function(
  'location',
  'kind',
  'plot',
  [
    ...['gbm', 'framing', 'plotrange'].map(read),
    read('numerics'),
    read('axes'),
    'let heldSlider = null;',
    studio.slice(studio.indexOf('function movingInput'), studio.indexOf('let lastLegend')),
    `
 const numeraire=false
 const mode=4,heston=false,ref=false,gir=false,viewKey=()=>'m4'
 const accent='#aaa',seriesA='#abc',seriesB='#def',lightPalette=['#fff'],ends=[]
 const panX=0,panY=0,zoom=1,timer=null,anim=null,barrierAnim=null,$=()=>({}),stats=()=>{},legend=()=>{}
 const v={...gbViews[4]},looks={},alternatives={},extraSweeps={}
 gbm=true;gbInstallSweeps()
 const [name,theme,secs,main,,opts]=looks.m4,[alt,duration,second,other]=alternatives.m4
 const preset=[{tracks:main,...opts},{tracks:second,...other},extraSweeps.m4[0]][kind]
 gbGreek=preset.gbGreek??1
 const pitch=preset.pitch,rows={}
 let yaw=0,flightRunning
 for(const [k,[lo,hi,cycles,start]] of Object.entries(preset.tracks)){
  rows[k]={lo,hi,cycles,phase:lo===hi?0:Math.acos(2*(start-lo)/(hi-lo)-1)}
 }
 const flight={plot,rows},customRange=k=>rows[k]?[rows[k].lo,rows[k].hi]:[v[k],v[k]]
 flight.fit=planFrame(flight)
 return (c,w,h,progress,running)=>{
  flightRunning=running
  for(const [k,row] of Object.entries(rows)){
   const z=sweepPosition(row,progress)
   if(k==='yaw')yaw=z*Math.PI/180
   else v[k]=z
  }
  gbSurface(c,w,h)
 }
 `
  ].join('\n')
)
function frame(draw, w, h, progress, running = true) {
  const labels = []
  const c = new Proxy(
    {
      measureText: t => ({ width: t.length * (w < 500 ? 6 : 7.25) }),
      fillText(text, x, y) {
        labels.push({ text, x, y, ink: this.fillStyle })
      }
    },
    { get: (obj, k) => obj[k] ?? (() => {}) }
  )
  draw(c, w, h, progress, running)
  return labels
}
for (const [i, [name, high, t]] of [
  ['Gamma ridge', '190', '2.9 years'],
  ['Theta valley', '190', 'T = 1.8 years'],
  ['Delta wave', '214.4', 'T = 1.9 years']
].entries()) {
  test(name + ' keeps both axes and endpoints visible in orbit, restoring spot guides on pause', () => {
    const draw = mount({ search: '' }, i, {})
    for (const [w, h] of [
      [375, 340],
      [760, 420],
      [1450, 660]
    ]) {
      for (let j = 0; j <= 8; j++) {
        const result = frame(draw, w, h, j / 8)
        const labels = result.map(p => p.text)
        for (const text of ['S', 'τ', '25', high, '0.02 years', t])
          assert.ok(labels.includes(text), String(labels))
        assert.ok(!labels.some(t => t.includes('S₀')))
        const ink = label => result.find(p => p.text === label)?.ink
        for (const label of ['S', '25', high]) assert.equal(ink(label), '#9fe5ff')
        for (const label of ['τ', '0.02 years', t]) assert.equal(ink(label), '#ffda94')
        assert.equal(ink(name.split(' ')[0]), '#d5bdff')
        for (const { x, y } of result) assert.ok(x >= 0 && x <= w && y >= 0 && y <= h)
      }
      assert.ok(frame(draw, w, h, 0.5, false).some(p => p.text === 'S₀=100'))
    }
  })
}
test('A cropped Greek sweep labels the actual limits even when the current horizon falls outside them', () => {
  const draw = mount({ search: '' }, 2, {
    price: { unit: 'absolute', lo: 55, hi: 162 },
    time: { unit: 'absolute', lo: 0.15, hi: 1.45 }
  })
  const labels = frame(draw, 730, 440, 0.25).map(p => p.text)
  for (const text of ['55', '162', '0.15 years', '1.45 years', 'S', 'τ'])
    assert.ok(labels.includes(text), String(labels))
})
