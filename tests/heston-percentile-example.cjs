// Reproduce the Concepts table from the two variance-percentile presets.
// The white curve is a slice of the fitted joint law, not a pooled decile.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const read = name => require('node:fs').readFileSync(require.resolve('../dist/' + name + '.js'), 'utf8')
const src = ['composer', 'heston', 'heston-model', 'heston-density', 'heston-conditional']
  .map(read)
  .join('\n')
const { simulate, build, preset } = new Function(
  src +
    `
 const mode=4,v={},spec={},alternatives={},extraSweeps={},location={},gbQuery=new URLSearchParams()
 const canvas={addEventListener(){}},$=()=>canvas,themes=[],applyTheme=()=>{}
 let gbProgress,limit,yaw,pitch
 hSample=hView=()=>{}
 planId='h4'
 hInit()
 return {simulate:HestonModel.simulate,build:HestonConditional.build,preset(id){
   const sweep=extraSweeps.h4.find(p=>p.id===id)
   hPreset(sweep)
   return {params:hParams(),rank:v.hPct,range:sweep.tracks.hRho.slice(0,2),reverse:hState.reverse}
 }}
`
)()

test('The conditional price example reports the P10 and P90 variance slice means at each correlation', () => {
  const low = preset('low-variance'),
    high = preset('high-variance')
  assert.deepEqual([low.rank, high.rank], [10, 90])
  assert.deepEqual([low.reverse, high.reverse], [false, false])
  assert.deepEqual(low.params, high.params)
  assert.deepEqual(low.range, high.range)
  const [lo, hi] = low.range
  const expected = [lo, 0, hi].map(rho => {
    const law = build(simulate({ ...low.params, rho }), false)
    const label = rho === 0 ? '0' : (rho < 0 ? '−' : '+') + Math.abs(rho).toFixed(2)
    return [label, ...[low, high].map(p => law.percentile(p.rank).mean.toFixed(2))]
  })
  const body = read('concepts').match(
    /<table\b[^>]*id="conditionalPriceExample"[^>]*>[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/
  )
  assert.ok(body, 'Missing conditional price example table')
  const actual = Array.from(body[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g), row =>
    Array.from(row[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/g), cell =>
      cell[1].replace(/<[^>]*>/g, '').trim()
    )
  )
  assert.deepEqual(actual, expected)
})

test('The analytical P90 comparison agrees with two CIR laws at the same variance level', () => {
  const { cir } = new Function(read('heston-density') + '\nreturn HestonDensity')()
  const { params: p } = preset('high-variance')
  // Approximate each point density with a narrow bin centered on v.
  const v = 0.1639,
    n = 3000,
    width = v / (n - 0.5)
  function density(b) {
    const adjusted = { ...p, kappa: b, theta: (p.kappa * p.theta) / b }
    return cir(adjusted, v + width / 2, n).at(-1) / width
  }
  const original = density(p.kappa),
    weighted = density(p.kappa - p.rho * p.xi)
  const F = p.spot * Math.exp((p.rate - p.dividend) * p.T)
  const displayed = require('./helpers/source.cjs').statement(read('concepts'), 'const heExactPrice')
  for (const result of [original.toFixed(5), weighted.toFixed(5), ((F * weighted) / original).toFixed(2)]) {
    assert.ok(displayed.includes(result), result)
  }
  assert.equal(((F * weighted) / original).toFixed(2), '71.15')
})
