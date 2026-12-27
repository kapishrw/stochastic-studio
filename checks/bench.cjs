// Median wall times measure model work in Node, with no DOM, drawing or I/O
// inside the timed region. Pass the dist folder of an earlier checkout as argv[2].
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const { performance } = require('node:perf_hooks')
const { deepStrictEqual } = require('node:assert')
const directory = resolve(process.argv[2] || 'dist')
const code = ['heston-model', 'heston-call-model', 'local-model', 'local-charts']
  .map(id => readFileSync(resolve(directory, id + '.js'), 'utf8'))
  .join('\n')
const { LocalModel, HestonModel, lvReadout } = new Function(
  code + '\nreturn {LocalModel,HestonModel,lvReadout}'
)()
const numeraire = require(resolve(directory, 'numeraire-model.js'))
const params = {
  spot: 100,
  v0: 0.0625,
  theta: 0.04,
  kappa: 2,
  xi: 0.42,
  rho: -0.72,
  rate: 0.04,
  dividend: 0.01,
  seed: 637,
  steps: 240,
  N: 10000,
  T: 1.4,
  draw: 0,
  progress: false
}
function time(name, run, n = 5) {
  const expected = run()
  const times = []
  for (let i = 0; i < n; i++) {
    const start = performance.now()
    const result = run()
    times.push(performance.now() - start)
    deepStrictEqual(result, expected)
  }
  times.sort((a, b) => a - b)
  console.log(times[Math.floor(n / 2)].toFixed(2).padStart(9) + ' ms   ' + name)
}
console.log(
  'Node ' + process.version + ' on ' + process.platform + ' ' + process.arch + '. Median after one warmup.'
)
// Alternate two settings so that no measured call can reuse the last fit.
time('Two local surface fits (10,000 paths, 240 steps each, warm shocks)', () => {
  const a = LocalModel.solve({ ...params, rho: -0.55 })
  const b = LocalModel.solve(params)
  return a.endL[0] + b.endL[0]
})
const sample = LocalModel.solve(params)
time('100 call strike changes on a fixed fit (10,000 endpoints per model)', () => {
  let sum = 0
  for (let i = 0; i < 100; i++) {
    const [h, l, g] = lvReadout(params, sample, 50 + i, true)
    sum += h + l + g
  }
  return sum
})
time(
  'Heston count sweep (39 sizes, 256 to 9,984 paths, two steps used)',
  () => {
    // A separate seed invalidates the previous sweep's normal cache.
    HestonModel.simulate({ ...params, N: 1, T: 0.02, progress: true, seed: 638 })
    let sum = 0
    for (let N = 256; N <= 9984; N += 256) {
      sum += HestonModel.simulate({ ...params, N, T: 0.02, progress: true }).endS[N - 1]
    }
    return sum
  },
  3
)
time('10 new seeds in Numeraire (1,000 endpoints, 52 pairs requested)', () => {
  let sum = 0
  for (let seed = 0; seed < 10; seed++) {
    const p = { n: 1000, x: 100, mu: 0, sx: 20, sn: 0.1, sm: 0.5, rho: 0.75, tau: 0.5, seed }
    sum += numeraire.simulate(p, { draw: 52, cloud: false }).weighted
  }
  return sum
})
