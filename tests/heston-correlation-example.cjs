// Reproduce the fixed run in Heston Concepts using the Studio's own defaults.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const read = file => fs.readFileSync(require.resolve('../dist/' + file), 'utf8')
const { simulate } = new Function(read('heston-model.js') + '\nreturn HestonModel')()
const { base, hMoments } = new Function(
  read('heston.js') +
    `
  const v=hBase,gbProgress=hState.progress,limit=hState.N
  return {base:hParams(),hMoments}
`
)()

const mean = xs => xs.reduce((sum, x) => sum + x, 0) / xs.length
function sd(xs) {
  const m = mean(xs)
  return Math.sqrt(mean(xs.map(x => (x - m) ** 2)))
}

test('Correlation example compares the same low and high variance paths across shock correlations', () => {
  const { N, seed, steps, T, progress } = base
  assert.deepEqual(
    { N, seed, steps, T, progress },
    { N: 1500, seed: 637, steps: 120, T: 1.4, progress: false }
  )
  const concepts = read('concepts.js')
  const { exampleParams, rhoCases } = new Function(
    concepts.slice(concepts.indexOf('const rhoCases ='), concepts.indexOf('function drawRhoCloud(')) +
      'return {exampleParams,rhoCases}'
  )()
  assert.deepEqual(
    rhoCases.map(x => x[0]),
    [-0.9, 0, 0.9]
  )
  for (const key of Object.keys(exampleParams))
    if (key !== 'draw') assert.equal(exampleParams[key], base[key], key)
  const baseline = simulate({ ...base, rho: 0 })
  const rank = Array.from(baseline.endV.keys()).sort((i, j) => baseline.endV[i] - baseline.endV[j])
  const decile = N / 10
  const area = i => {
    let sum = 0
    const start = i * (steps + 1)
    for (let j = start; j < start + steps; j++) sum += baseline.variance[j] + baseline.variance[j + 1]
    return (sum * baseline.dt) / 2
  }
  assert.equal(mean(rank.slice(0, decile).map(area)).toFixed(4), '0.0457')
  assert.equal(mean(rank.slice(-decile).map(area)).toFixed(4), '0.1079')
  for (const [rho, lowMean, highMean, corr] of [
    [-0.9, '122.65', '69.53', '-0.6371'],
    [0, '104.59', '103.28', '0.0146'],
    [0.9, '86.46', '151.91', '0.6468']
  ]) {
    const p = { ...base, rho }
    const d = rho === 0 ? baseline : simulate(p)
    assert.deepEqual(d.variance, baseline.variance)
    assert.deepEqual(d.endV, baseline.endV)
    const low = rank.slice(0, decile).map(i => d.endS[i])
    const high = rank.slice(-decile).map(i => d.endS[i])
    assert.equal(mean(low).toFixed(2), lowMean)
    assert.equal(mean(high).toFixed(2), highMean)
    assert.equal(
      hMoments(p, d, { vMax: Infinity, sMin: 0, sMax: Infinity }, false, true).corr.toFixed(4),
      corr
    )
    if (rho === 0) {
      assert.equal(sd(low).toFixed(2), '22.62')
      assert.equal(sd(high).toFixed(2), '38.28')
    }
  }
})
