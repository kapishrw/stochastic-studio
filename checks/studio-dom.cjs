// Exercises real scripts and DOM interactions. Canvas drawing is recorded, not rasterized.
const { JSDOM, VirtualConsole } = require('jsdom')
const { readFileSync } = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const root = path.resolve(__dirname, '../dist')
const index = readFileSync(path.join(root, 'index.html'), 'utf8')
const no = () => {}
function context(canvas, calls) {
  const track = (...coords) => {
    if (!coords.every(x => typeof x !== 'number' || Number.isFinite(x)))
      throw Error('Non-finite coordinates ' + coords)
    if (canvas.id === 'plot') calls.count++
  }
  return new Proxy(
    {
      canvas,
      globalAlpha: 1,
      lineWidth: 1,
      createLinearGradient: () => ({ addColorStop: no }),
      createRadialGradient: () => ({ addColorStop: no }),
      getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
      measureText: text => ({ width: String(text).length * 7 }),
      lineTo: track,
      moveTo: track,
      fillText: track,
      arc: track,
      rect: track,
      fillRect: track,
      strokeRect: track,
      drawImage: track
    },
    { get: (obj, key) => (key in obj ? obj[key] : no) }
  )
}
class Path2D {
  moveTo() {}
  lineTo() {}
  arc() {}
  closePath() {}
  rect() {}
}
const ids = ['g', 'r', 'gir', 'gb', 'he', 'nu', 'lv']
const hashes = ['', '#reflection', '#girsanov', '#gbm', '#heston', '#numeraire', '#local-vol']
const views = [
  ['sculpture', 'paths', 'density'],
  ['ensemble', 'single'],
  ['illuminated', 'surfaces', 'routes'],
  ['transform', 'density', 'wealth', 'payoff', 'greeks'],
  ['variance', 'paired', 'sculpture', 'joint-density', 'conditional', 'calls'],
  ['paths', 'covariance'],
  ['surface', 'marginals', 'calls']
]
const scenarios = [
  ['#heston', 4, 2],
  ['#local-vol', 6, 0],
  ['#numeraire', 5, 0],
  ['', 0, 0],
  ['#gbm', 3, 0],
  ['#reflection', 1, 0],
  ['#girsanov', 2, 0],
  ['?view=sculpture&sweep=mean-reversion#heston', 4, 2, 'mean-reversion'],
  ['?view=correlation&plot=cloud#heston', 4, 3],
  ['?view=conditional&given=price&plot=slice&panel=analytical-mean#heston', 4, 4],
  ['?view=calls&panel=conditional-band#heston', 4, 5],
  ['?view=covariance&sweep=turning-point&panel=drivers#numeraire', 5, 1, 'studio'],
  ['?view=calls&sweep=widening-gap&panel=widening-gap#local-vol', 6, 2, 'widening-gap'],
  ['?view=marginals&panel=projection#local-vol', 6, 1],
  ['?view=greeks&sweep=gamma-ridge#gbm', 3, 4, 'studio'],
  ['?view=single&sweep=upper-mirror#reflection', 1, 1, 'studio'],
  ['?view=surfaces&sweep=twin-currents#girsanov', 2, 1, 'studio'],
  ['?view=density&sweep=silver-tide', 0, 2, 'studio']
]
const tomorrow = () => new Promise(resolve => setTimeout(resolve, 0))
const run = async (route, chapter, mode, sweep) => {
  const errors = [],
    virtualConsole = new VirtualConsole()
  virtualConsole.on('jsdomError', error => {
    errors.push(error.cause || error)
  })
  const dom = new JSDOM(index, {
    url: 'https://example.test/' + route,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole
  })
  const w = dom.window,
    d = w.document,
    $ = id => d.getElementById(id),
    sandbox = dom.getInternalVMContext()
  const state = code => vm.runInContext(code, sandbox)
  const calls = { count: 0 },
    frames = new Map()
  let frame = 0,
    time = w.performance.now()
  w.requestAnimationFrame = fn => {
    frames.set(++frame, fn)
    return frame
  }
  w.cancelAnimationFrame = id => frames.delete(id)
  w.matchMedia = () => ({ matches: false, addEventListener: no })
  w.ResizeObserver = class {
    observe() {}
  }
  w.structuredClone = structuredClone
  w.Path2D = Path2D
  w.HTMLElement.prototype.scrollIntoView = no
  w.HTMLCanvasElement.prototype.getContext = function () {
    return (this.__context ??= context(this, calls))
  }
  for (const [key, n] of [
    ['clientWidth', 1010],
    ['clientHeight', 520]
  ])
    Object.defineProperty(w.HTMLCanvasElement.prototype, key, { get: () => n })
  const flush = async () => {
    await tomorrow()
    for (let i = 0; frames.size && i < 8; i++) {
      const tasks = [...frames]
      frames.clear()
      time += 16
      for (const [, task] of tasks) task(time)
      await tomorrow()
    }
    if (errors.length) throw errors[0]
    assert.equal(frames.size, 0, 'frames should settle')
  }
  const inspect = async (i, view) => {
    await flush()
    assert.equal(d.querySelector('header nav [aria-pressed=true]')?.id, ids[i])
    assert.equal($('viewChoice').options.length, views[i].length)
    const active = $('viewChoice').selectedIndex
    if (view !== undefined) assert.equal(active, view, 'view ' + active + ' for ' + route)
    assert.equal(state('mode'), active)
    assert.equal(d.querySelectorAll('[data-current-plot]').length, 1, 'active concept')
    assert.equal(d.querySelectorAll('[data-plot-guide]').length, views[i].length, 'guide count')
    assert.equal(
      d.querySelector('[data-current-plot] [data-plot-name]').textContent,
      $('viewChoice').selectedOptions[0].textContent
    )
    assert.ok($('plotTitle').textContent.trim(), 'title')
    assert.ok(!/NaN|[+-]?Infinity/.test($('stats').textContent), 'numbers ' + $('stats').textContent)
    if (i < 4)
      assert.ok(state('!!prefix && paths.length > 0 && ends.length > 0'), 'Brownian population ready')
    assert.ok(calls.count > 0, 'main plot drawn')
    calls.count = 0
  }
  let step = 'boot'
  try {
    for (const script of d.querySelectorAll('script')) {
      const filename = script.src ? path.join(root, new URL(script.src).pathname) : 'inline.js'
      const src = script.src ? readFileSync(filename, 'utf8') : script.textContent
      vm.runInContext(src, sandbox, { filename })
    }
    await inspect(chapter, mode)
    if (sweep !== undefined) assert.equal($('sweepChoice').value, sweep, 'preset')
    if (chapter >= 4)
      assert.ok(!state('prefix'), 'no shared Brownian bank on direct load of independent chapter')
    const jump = async i => {
      step = ids[i]
      $(ids[i]).click()
      await inspect(i)
    }
    let presets = 0
    if (route === hashes[chapter]) {
      for (let i = 0; i < ids.length; i++) {
        if (i !== chapter) await jump(i)
        if (!route) {
          for (let j = 0; j < views[i].length; j++) {
            step = ids[i] + ' / ' + views[i][j]
            if ($('viewChoice').selectedIndex !== j) {
              $('modes').children[j].click()
              await inspect(i, j)
            }
            if (!process.argv.includes('--quick')) {
              $('composer').open = true
              await flush()
              const choices = Array.from(
                $('sweepChoice').querySelectorAll('optgroup[label="Studio"] option'),
                o => o.value
              )
              assert.ok(choices.length > 0)
              for (const choice of choices) {
                step = ids[i] + ' / ' + views[i][j] + ' / ' + choice
                $('sweepChoice').value = choice
                $('sweepChoice').dispatchEvent(new w.Event('change', { bubbles: true }))
                await inspect(i, j)
                assert.ok(state('!!flight'), step + ' ' + $('composerHint').textContent)
                assert.ok(state('!!readSweepRows(null,true)'), step + ' valid inputs')
                $('customPlay').click()
                assert.ok(state('flightRunning'), step + ' start')
                // Run two scheduled animation frames before pausing. Never drain a
                // running loop like the one-shot tasks in flush().
                for (let k = 0; k < 2; k++) {
                  const tasks = [...frames]
                  frames.clear()
                  time = Math.max(time, w.performance.now()) + 16
                  assert.ok(tasks.length, step + ' scheduled')
                  for (const [, fn] of tasks) fn(time)
                }
                assert.ok(state('flightRunning && flight.time > 0'), step + ' advanced')
                $('customPlay').click()
                await inspect(i, j)
                assert.ok(state('!flightRunning'), step + ' pause')
                presets++
              }
            }
          }
        }
        if (i !== chapter) await jump(chapter)
      }
    } else if (chapter !== 0) await jump(0)
    console.log('PASS', route || '/', presets ? presets + ' presets loaded, played and paused' : '')
  } catch (error) {
    console.error('FAIL', route || '/', step, error.stack)
    process.exitCode = 1
  } finally {
    w.close()
  }
}
;(async () => {
  const picks = process.argv.slice(2).filter(arg => arg !== '--quick')
  for (const scenario of scenarios)
    if (!picks.length || picks.includes(scenario[0] || '/')) await run(...scenario)
})()
