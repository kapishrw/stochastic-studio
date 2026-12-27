const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const source = ['scenes', 'gbm', 'heston']
  .map(n => fs.readFileSync(require.resolve('../dist/' + n + '.js'), 'utf8'))
  .join('\n')

function setup(chapter, raw) {
  const nodes = {}
  const element = () => ({
    children: [],
    textContent: '',
    value: '',
    replaceChildren() {
      this.children = []
    },
    append(...items) {
      this.children.push(...items)
    },
    setAttribute() {}
  })
  const document = { createElement: element },
    $ = id => (nodes[id] ??= element())
  const storage = {
    raw,
    writes: 0,
    getItem(key) {
      assert.equal(key, 'studio.' + chapter + '.scenes.v1')
      return this.raw
    },
    setItem(key, value) {
      assert.equal(key, 'studio.' + chapter + '.scenes.v1')
      this.raw = value
      this.writes++
    }
  }
  $('building').hidden = true
  $('gbName').value = 'Fresh'
  const api = new Function(
    'document',
    '$',
    'localStorage',
    'location',
    'chapter',
    source +
      `
  const put=(el,s)=>el.textContent=s
  const N=1000,seed=637,mode=0,limit=10,v={...hBase},flight=null,display={stats:true}
  const sweepPlans=new Map(),speed=()=>1,viewKey=()=>'sample'
  gbRemember=hRemember=()=>{}
  return chapter==='gbm'?{save:gbSave,list:gbList,read:gbSaved}:{save:hSave,list:hList,read:hSaved}
 `
  )(document, $, storage, { search: '' }, chapter)
  return { ...api, $, storage, remove: () => $('gbList').children[0].children[1].onclick() }
}

for (const chapter of ['gbm', 'heston']) {
  const scene = { name: 'Same name', mode: 0, state: { kind: ['paths'], picks: ['hXi'] } }
  const other = { ...scene, theme: 'Dusk' }
  test(chapter + ' keeps malformed and unreadable scene collections intact', () => {
    for (const raw of ['', '[', 'null', '{}', '42', null]) {
      const e = setup(chapter, raw)
      if (raw === null)
        e.storage.getItem = () => {
          throw Error('denied')
        }
      e.list()
      e.save()
      assert.equal(e.storage.writes, 0)
      assert.equal(e.$('gbName').value, 'Fresh')
      assert.match(e.$('gbStatus').textContent, /read saved scenes/)
    }
  })
  test(chapter + ' rejects stale deletion, refreshes and requires fresh confirmation', () => {
    const e = setup(chapter, JSON.stringify([scene]))
    e.list()
    e.remove()
    e.storage.raw = JSON.stringify([other, scene])
    e.remove()
    assert.equal(e.storage.writes, 0)
    assert.match(e.$('gbStatus').textContent, /changed/)
    assert.equal(e.$('gbList').children.length, 2)
    e.remove()
    assert.equal(e.storage.writes, 0)
    e.remove()
    assert.deepEqual(JSON.parse(e.storage.raw), [scene])
  })
  test(chapter + ' retains unfamiliar records and reports read or write failures during deletion', () => {
    const e = setup(chapter, JSON.stringify([null, {}, scene, other]))
    e.list()
    const { getItem, setItem } = e.storage
    e.remove()
    e.storage.getItem = () => {
      throw Error('unavailable')
    }
    e.remove()
    assert.equal(e.storage.writes, 0)
    assert.match(e.$('gbStatus').textContent, /read saved scenes/)
    e.storage.getItem = getItem
    e.storage.setItem = () => {
      throw Error('quota')
    }
    e.remove()
    assert.match(e.$('gbStatus').textContent, /Could not save/)
    e.storage.setItem = setItem
    e.remove()
    assert.deepEqual(JSON.parse(e.storage.raw), [null, {}, other])
  })
  test(chapter + ' adds scenes to the latest list and treats a missing key as empty', () => {
    const e = setup(chapter, null)
    e.save()
    assert.equal(JSON.parse(e.storage.raw)[0].name, 'Fresh')
    e.storage.raw = JSON.stringify([null, other])
    e.$('gbName').value = 'Next'
    e.save()
    const [newItem, ...old] = JSON.parse(e.storage.raw)
    assert.equal(newItem.name, 'Next')
    assert.deepEqual(old, [null, other])
  })
}
test('GBM converts legacy Density scenes only in memory and can still delete them', () => {
  const legacy = {
    mode: 1,
    name: 'Density',
    state: { logMix: 0.3, pick: 'logMix' },
    ranges: { logMix: [0.2, 0.8] }
  }
  const e = setup('gbm', JSON.stringify([legacy]))
  e.list()
  assert.equal(e.read()[0].state.morph, 0.7)
  assert.deepEqual(JSON.parse(e.storage.raw), [legacy])
  e.remove()
  e.remove()
  assert.deepEqual(JSON.parse(e.storage.raw), [])
})
