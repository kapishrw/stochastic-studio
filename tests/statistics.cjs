const { test } = require('node:test')
const assert = require('node:assert/strict')
const read = name => require('node:fs').readFileSync(require.resolve('../dist/' + name), 'utf8')
const studio = read('studio.js')
const section = (a, b) => studio.slice(studio.indexOf(a), studio.indexOf(b, studio.indexOf(a)))

// Use the real delegated change handler and both statistics rendering paths.
const mount = new Function(
  '$',
  'chapter',
  'mode',
  `
 const numeraire=chapter==='nu',globalThis={localVol:chapter==='lv'},nuState={stats:true},lvState={stats:true}
 const heston=chapter==='he',gir=chapter==='gir',ref=chapter==='r',gbm=chapter==='gb'
 const hState={stats:true},queueDraw=()=>{},requestAnimationFrame=fn=>fn()
 ${section('let pathStats ', 'function chooseView(')}
 ${section('const display ', 'function overlays(')}
 ${section('function syncDisplay(', "$('zero').onclick")}
 ${section('let currentStats', 'function put(')}
 return {stats,display,preferences:()=>[otherStats,pathStats,hState.stats,nuState.stats,lvState.stats]}
`
)

test('Statistics toggles live readouts in all 24 views and preserves independent preferences', () => {
  for (const [chapter, count] of Object.entries({ g: 3, r: 2, gir: 3, gb: 5, he: 6, nu: 2, lv: 3 })) {
    for (let mode = 0; mode < count; mode++) {
      const view = chapter + ' ' + mode
      const panel = {
        set innerHTML(html) {
          this.values = Array.from(html.matchAll(/<b\b[^>]*>(.*?)<\/b>/g), m => ({ textContent: m[1] }))
        },
        querySelectorAll(tag) {
          assert.equal(tag, 'b')
          return this.values
        }
      }
      let scrolled
      const readouts = {
        scrollIntoView() {
          scrolled = true
        }
      }
      const elements = {
        readouts,
        stats: panel,
        showMean: { checked: true },
        showStats: {},
        layers: {},
        tailbox: {}
      }
      const { stats, display, preferences } = mount(id => elements[id], chapter, mode)
      const expected = preferences(),
        slot =
          chapter === 'lv'
            ? 4
            : chapter === 'nu'
              ? 3
              : chapter === 'he'
                ? 2
                : chapter === 'gir' && !mode
                  ? 1
                  : 0
      stats(['Mean', '1'], ['SD', '2'])
      assert.deepEqual(
        panel.values.map(n => n.textContent),
        ['1', '2'],
        view
      )
      for (const checked of [false, true, false, true]) {
        scrolled = false
        elements.showStats.checked = checked
        elements.layers.onchange({ target: elements.showStats })
        assert.equal(scrolled, checked, view)
        expected[slot] = checked
        assert.deepEqual(preferences(), expected, view)
        assert.equal(display.stats, checked, view)
        assert.equal(panel.hidden, !checked, view)
        assert.equal(elements.tailbox.hidden, chapter !== 'r' || !checked, view)
        const row = checked ? ['5', '6'] : ['3', '4']
        stats(['Mean', row[0]], ['SD', row[1]])
        assert.deepEqual(
          panel.values.map(n => n.textContent),
          row,
          view
        )
        assert.equal(panel.hidden, !checked, view)
      }
    }
  }
})

test('Statistics and its toggle stay together through fullscreen and resizing', () => {
  const article = read('index.html').split('<article>')[1].split('</article>')[0]
  assert.match(
    article,
    /id=["']?readouts\b[\s\S]*id=["']?layers\b[\s\S]*id=["']?showStats\b[\s\S]*id=["']?stats\b/
  )
  const shortScreen = { matches: false },
    readouts = {}
  let full = false,
    position
  const side = {
    prepend: node => {
      assert.equal(node, readouts)
      position = 'sidebar'
    }
  }
  const scene = { classList: { contains: () => full }, querySelector: () => side }
  const key = {
    after: node => {
      assert.equal(node, readouts)
      position = 'plot'
    }
  }
  const place = new Function(
    'scene',
    'shortScreen',
    '$',
    section('function placeReadouts(', 'shortScreen.addEventListener') + '\nreturn placeReadouts'
  )(scene, shortScreen, id => ({ key, readouts })[id])
  for (const [big, short, location] of [
    [false, true, 'plot'],
    [true, true, 'sidebar'],
    [true, false, 'plot'],
    [true, true, 'sidebar'],
    [false, true, 'plot']
  ]) {
    full = big
    shortScreen.matches = short
    place()
    assert.equal(position, location)
  }
})
