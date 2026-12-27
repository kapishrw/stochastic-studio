// Exercise the studio's actual controls, model and reporting helpers together.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const root = path.join(__dirname, '../dist')
const read = name => fs.readFileSync(path.join(root, name), 'utf8')
const src = ['heston-model.js', 'composer.js', 'heston.js'].map(read).join('\n')
const ui = new Function(
  src +
    `
  const v={...hBase},limit=150,gbProgress=false
  heston=true
  return {model:HestonModel,params:hParams,scale:hDiffusionText,value:hValue,rangeValue,hMoments}
`
)()
const p = ui.params(),
  m = ui.model
const near = (x, y, eps = 1e-12) => assert.ok(Math.abs(x - y) < eps, x + ' vs ' + y)

test('chapter template and UI copy avoid legacy labels', () => {
  const html = read('index.html')
  assert.match(html, /Chapter <span id=num>/)
  for (const name of fs.readdirSync(root).filter(n => /\.(html|js|css)$/.test(n))) {
    assert.ok(!/[·•∙]|&middot;|\\u00b7|\s\.\s|vol[- ]of[- ]vol/i.test(read(name)), name)
  }
})
test('default live quantities match the displayed SDEs', () => {
  assert.equal(ui.scale(p), '0.1050')
  near(m.diffusion(p.xi, 0.04), 0.084)
  near(m.meanV(p), 0.04 + 0.0225 * Math.exp(-2.8))
  near(m.meanArea(p), 0.056 + 0.01125 * (1 - Math.exp(-2.8)))
  near(m.meanS(p), 100 * Math.exp(0.042))
  near(m.meanV(p, 0), p.v0)
  near(m.meanArea(p, 0), 0)
  near(m.independentWeight(p.rho) ** 2 + p.rho ** 2, 1)
  assert.equal(m.meanV({ ...p, xi: 0 }), m.meanV(p))
})
test('dividend and rate ranges round-trip as percentages, independently of Cholesky weights', () => {
  assert.equal(ui.value('hRate', p.rate), '4%')
  assert.equal(ui.value('hQ', p.dividend), '1%')
  near(ui.rangeValue('hRate', '-1.2'), -0.012)
  near(ui.rangeValue('hQ', '2.5'), 0.025)
  near(+ui.rangeValue('hXi', '0.42'), 0.42)
  const params = { ...p, N: 32, draw: 8 }
  for (const xi of [0, p.xi]) {
    const a = m.simulate({ ...params, xi }),
      b = m.simulate({ ...params, xi, dividend: 0.025 })
    assert.deepEqual(a.variance, b.variance)
    assert.deepEqual(a.endV, b.endV)
    for (let i = 0; i < params.N; i++) near(b.endS[i] / a.endS[i], Math.exp(-0.015 * p.T))
  }
})
test('volatility statistics use square roots of individual values and keep RMS distinct', () => {
  const d = { endS: [80, 90, 100], endV: [0.01, 0.04, 0.09] },
    limits = { vMax: 0.08, sMin: 0, sMax: 120 }
  const run = (vol, xi = 0.42) => ui.hMoments({ N: 3, xi }, d, limits, vol, true)
  const vol = run(true),
    variance = run(false)
  near(vol.my, 0.2)
  near(vol.corr, 1)
  near(variance.my, 0.14 / 3)
  near(vol.mv, variance.my)
  assert.ok(Math.sqrt(vol.mv) > vol.my)
  assert.ok(variance.corr < 0.999)
  assert.equal(vol.outside, 1)
  assert.equal(run(true, 0).corr, null)
})

test('density axis converts normalized square-root heights back to density', () => {
  const tick = new Function(read('heston-render.js') + '\nreturn hDensityTick')()
  for (const peak of [8, 0.04, 185]) {
    for (const z of [0, 0.25, 0.5, 0.75, 1]) {
      near(Number(tick(peak, z)), Number((peak * z * z).toPrecision(3)))
    }
  }
})
test('sculpture follows the units toggle and correlation always uses terminal variance', () => {
  const node = { dataset: {} }
  const key = new Function(
    'node',
    read('heston-render.js') +
      `
  let mode,active
  const hState={},v={},$=()=>node,canvas={setAttribute(){},removeAttribute(){}}
  return (kind,vol,xi)=>{
   hState.vol=vol;mode=kind==='mesh'||kind==='cloud'?3:2;v.hXi=xi;active=kind
   hCoordinateKey();return node.innerHTML.replace(/<[^>]*>/g,'')
  }
  function hKind(){return active}
 `
  )(node)
  assert.match(key('joint', false, 0.4), /\(t, Sₜ, Vₜ\)/)
  assert.match(key('joint', true, 0.4), /\(t, Sₜ, σₜ\)/)
  assert.match(key('mesh', true, 0.4), /\(ST, VT, Z\).*joint density/)
  assert.doesNotMatch(key('mesh', true, 0), /Z|joint density/)
  assert.equal(key('cloud', true, 0.4), '(ST, VT)')
})
