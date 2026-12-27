// Load the Studio's actual view names, lesson markup, slider callbacks, model
// readouts and sweep clock. The DOM double only handles markup used by the panel.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const read = file => fs.readFileSync(require.resolve('../dist/' + file), 'utf8')
const page = read('index.html'),
  studio = read('studio.js'),
  gb = read('gbm.js'),
  he = read('heston.js')
const { between: part, statement } = require('./helpers/source.cjs')
const dataKey = name => name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())

function fixture(query = '', initialChapter = '') {
  const dirty = new Map()
  class MutationObserver {
    constructor(fn) {
      this.fn = fn
      this.roots = new Set()
    }
    observe(el) {
      this.roots.add(el)
      el.observers.add(this)
    }
    disconnect() {
      for (const el of this.roots) el.observers.delete(this)
      this.roots.clear()
    }
  }
  function flush() {
    for (let i = 0; dirty.size; i++) {
      assert.ok(i < 10, 'Observer loop')
      const pending = [...dirty]
      dirty.clear()
      for (const [o, changes] of pending) o.fn(changes)
    }
  }
  class Node {
    constructor(tag) {
      this.tag = tag
      this.attrs = {}
      this.dataset = {}
      this.children = []
      this.className = ''
      this.observers = new Set()
      this.handlers = {}
      this.style = { setProperty() {} }
      this.classList = { toggle() {} }
    }
    changed() {
      for (let n = this; n; n = n.parentElement)
        for (const o of n.observers) {
          if (!dirty.has(o)) dirty.set(o, [])
          dirty.get(o).push({ target: this })
        }
    }
    setAttribute(key, value) {
      this.attrs[key] = value
      if (key.startsWith('data-')) this.dataset[dataKey(key)] = value
      if (key === 'id') this.id = value
      if (key === 'class') this.className = value
      if (key === 'open') this.open = true
      this.changed()
    }
    removeAttribute(k) {
      delete this.attrs[k]
      if (k.startsWith('data-')) delete this.dataset[dataKey(k)]
    }
    addEventListener(k, fn) {
      this.handlers[k] = fn
    }
    scrollIntoView() {
      this.scrolled = true
    }
    get childElementCount() {
      return this.children.length
    }
    get previousElementSibling() {
      const a = this.parentElement.children
      return a[a.indexOf(this) - 1]
    }
    get isConnected() {
      return this === document || !!this.parentElement?.isConnected
    }
    append(...nodes) {
      for (const n of nodes) {
        n.parentElement = this
        this.children.push(n)
      }
      this.changed()
    }
    before(n) {
      const p = this.parentElement
      n.parentElement = p
      p.children.splice(p.children.indexOf(this), 0, n)
      p.changed()
    }
    remove() {
      const p = this.parentElement
      if (p) p.children.splice(p.children.indexOf(this), 1)
      this.parentElement = null
    }
    replaceChildren(...nodes) {
      this.children = []
      this.append(...nodes)
    }
    set textContent(value) {
      this.children = []
      this.text = String(value)
      this.changed()
    }
    get textContent() {
      return (this.text || '') + this.children.map(n => n.textContent + (n.tail || '')).join('')
    }
    set innerHTML(html) {
      this.children = []
      this.text = ''
      this.changed()
      let n = this
      for (const x of html.match(/<[^>]+>|[^<]+/g) || []) {
        if (x.startsWith('</')) {
          n = n.parentElement
          continue
        }
        // Keep text following an inline symbol in place, e.g. L<sub>t</sub> = ln(…).
        if (!x.startsWith('<')) {
          const last = n.children.at(-1)
          if (last) last.tail = (last.tail || '') + x
          else n.text = (n.text || '') + x
          continue
        }
        const child = new Node(x.match(/^<([\w-]+)/)[1])
        for (const [, attr, a, b] of x.matchAll(/\s([\w-]+)(?:="([^"]*)"|=([^\s>]+))?/g))
          child.setAttribute(attr, a ?? b ?? '')
        n.append(child)
        if (!['br', 'input'].includes(child.tag)) n = child
      }
    }
    matches(s) {
      if (s[0] === '.') return this.className.split(' ').includes(s.slice(1))
      if (s[0] === '#') return this.id === s.slice(1)
      if (s === '[id]') return !!this.id
      if (s.startsWith('[data-')) return Object.hasOwn(this.dataset, dataKey(s.slice(1, -1)))
      if (s === 'button[aria-pressed="true"]')
        return this.tag === 'button' && this.attrs['aria-pressed'] === 'true'
      return this.tag === s
    }
    querySelectorAll(s) {
      if (s.includes(' > ')) {
        const [base, child] = s.split(' > ')
        return (base === ':scope' ? [this] : this.querySelectorAll(base)).flatMap(n =>
          n.children.filter(x => x.matches(child))
        )
      }
      if (s.includes(' ')) {
        const [base, rest] = s.split(' ')
        return this.querySelectorAll(base).flatMap(x => x.querySelectorAll(rest))
      }
      return this.children.flatMap(n => [...(n.matches(s) ? [n] : []), ...n.querySelectorAll(s)])
    }
    querySelector(s) {
      return this.querySelectorAll(s)[0] || null
    }
  }
  const document = new Node('document')
  document.head = new Node('head')
  document.createElement = t => new Node(t)
  const $ = (document.getElementById = id => document.querySelector('#' + id))
  document.innerHTML =
    part(page, '<header>', '</header>') +
    '</header>' +
    part(page, '<details id=lesson>', '</details>') +
    '</details>' +
    part(page, '<select id=viewChoice', '</div><button id=full') +
    '</div><button id=customPlay></button>' +
    part(page, '<div class=row id=reflectionChoice', '<div id=sweeps role')
  const nav = document.querySelector('header nav')
  const source = [
    part(read('progression.js'), 'function gbNormals(', 'function gbMakeBank('),
    read('heston-model.js'),
    read('heston-lesson.js'),
    he,
    read('numeraire-lesson.js'),
    statement(read('numeraire.js'), 'const nuNames'),
    statement(read('local.js'), 'const lvNames'),
    part(gb, 'const gbNames ', 'const gbViews '),
    part(gb, 'function gbIntro(', 'function gbThetaGuide()'),
    read('numerics.js'),
    read('axes.js'),
    statement(studio, 'function put('),
    part(studio, 'function brownianViews(', 'document.addEventListener('),
    read('composer.js'),
    read('framing.js')
  ].join('\n')
  const model = new Function(
    '$',
    'nav',
    'document',
    'MutationObserver',
    'flush',
    'gbQuery',
    'initialChapter',
    source +
      `
 const names=brownianViews
 const chapters={g:names(false,false),r:names(false,true),gir:names(true,false),gb:gbNames,he:hViews,nu:nuNames,lv:lvNames}
 const v={...hBase,...gbDefaults},gbProgress=false,limit=100,gir=false,ref=false
 const canvas=document.createElement('canvas'),Option=function(){return document.createElement("option")},requestAnimationFrame=fn=>{if(!flight)fn();return fn}
 const speed=()=>1,syncAction=()=>{},stopSweep=()=>{flight=null;flightRunning=false},checkPlotRanges=()=>true
 let mode=0,gbm=false,numeraire=false,gbFrozen=null,timer,generation=0
 function draw(){
  if(heston){const p=hParams();hUpdateLesson(p,HestonModel.meanV(p))}
  if(gbm)gbMoments()
  flush()
 }
 const queueDraw=draw
 function select(id,i){
  stopSweep()
  mode=i;heston=id==='he';gbm=id==='gb';numeraire=id==='nu'
  for(const button of nav.children)button.setAttribute('aria-pressed',String(button.id===id))
  setViewNames(chapters[id]);syncViewChoice()
  if(heston)hLesson()
  if(gbm)gbIntro()
  draw()
 }
 function adjust(k,value){
  const el=$(k),input=el
  if(heston){${statement(he, 'input.oninput')}}
  else{${statement(gb, 'el.oninput')}}
  el.value=String(value);el.oninput()
 }
 function sweep(k){
  const [lo,hi]=k==='hRho'?[-1,1]:[.5,2]
  flight={period:1000,time:0,rows:{[k]:{lo,hi,cycles:1,phase:0}}}
  toggleFlight()
  return ()=>{timer(performance.now()+200);timer(performance.now()+300)}
 }
 for(const k of ['hXi','hQ','hT','hv0','hKappa','hTheta','hRho','years','vol','rate','drift']){
  const el=document.createElement('input');el.id=k;document.append(el)
 }
 $('lesson').open=!gbQuery.has('panel')
 if(initialChapter==='lv')select('lv',({surface:0,marginals:1,calls:2})[gbQuery.get('view')]??0)
 else if(['returns','scaling','sampling'].includes(gbQuery.get('panel')))select('gb',0)
 else if(['drivers','terminal-mean'].includes(gbQuery.get('panel')))select('nu',gbQuery.get('view')==='covariance'?1:0)
 else if(gbQuery.has('panel'))select('he',({conditional:4,calls:5})[gbQuery.get('view')]??2)
 else select('g',0)
 ;${read('concepts.js')}
 flush()
 return {chapters,select,adjust,sweep,
  vol(on){hState.vol=on;hLesson();draw()},
  kind(name){hState.kind[mode]=name;hLesson();draw()},
  bins(on){hState.bins=on;hLesson();draw()},
  condition(settings){Object.assign(hState,settings);hLesson();draw()},
  open(on){$('lesson').open=on;$('lesson').handlers.toggle();draw()}
 }
 `
  )($, nav, document, MutationObserver, flush, new URLSearchParams(query), initialChapter)
  const panel = () => $('lesson').querySelector('[data-studio-concepts]')
  const core = () => panel().querySelector('[data-core]')
  const metrics = () => {
    const host = core().querySelector('[data-moments]')
    assert.ok(host && !host.hidden, 'Metrics must be visible')
    return {
      labels: host.querySelectorAll('span').map(n => n.textContent),
      values: host.querySelectorAll('b').map(n => n.textContent),
      caption: host.querySelector('p').textContent
    }
  }
  return { ...model, $, panel, core, metrics, flush }
}

const guides = app => app.panel().querySelectorAll('[data-plot-guide]')
const content = guide => guide.querySelector('[data-plot-content]')
const plotName = guide => guide.querySelector('[data-plot-name]').textContent.trim()

test('All 24 plot guides remain accessible in tab order from every view in their chapter', () => {
  assert.match(page, /numeraire-lesson\.js.*numeraire\.js.*studio\.js/s)
  assert.match(page, /studio\.js[^>]*><\/script>\s*<script src="concepts\.js/)
  const app = fixture(),
    notes = new Set()
  assert.equal(Object.keys(app.chapters).length, 7)
  for (const [key, names] of Object.entries(app.chapters)) {
    app.select(key, 0)
    const theory = app.core().querySelector('h2'),
      folds = app.core().querySelectorAll('details')
    assert.ok(theory && folds.length)
    for (const d of folds) d.open = true
    const initial = guides(app)
    assert.deepEqual(initial.map(plotName), names)
    assert.ok(initial.every(g => g.tag === 'details' && !g.open && content(g).textContent.length > 50))
    const topics = initial.map(row => row.querySelector('.plotTopic').textContent.trim())
    assert.ok(topics.every(label => label && label !== 'undefined'))
    assert.equal(new Set(topics).size, names.length)
    const texts = initial.map(row => content(row).textContent)
    const ids = app
      .panel()
      .querySelectorAll('[id]')
      .map(el => el.id)
    assert.equal(new Set(ids).size, ids.length, 'Guide and theory IDs must be unique in ' + key)
    const index = app.panel().querySelector('[data-plot-group]')
    index.open = initial[0].open = true
    for (const [i, name] of names.entries()) {
      app.select(key, i)
      assert.ok(app.core().querySelector('h2') === theory)
      assert.ok(
        folds.every(d => d.isConnected && d.open && app.core().querySelectorAll('details').includes(d))
      )
      const rows = guides(app)
      assert.deepEqual(rows.map(plotName), names)
      assert.ok(
        rows.every((row, j) => content(row).textContent === texts[j]),
        'Each guide follows its own plot'
      )
      assert.ok(index.open && rows.every((row, j) => row === initial[j]))
      assert.deepEqual(rows.filter(row => row.open).map(plotName), [names[0]])
      assert.deepEqual(index.querySelectorAll('[data-current-plot]').map(plotName), [name])
      assert.equal(index.querySelectorAll('[data-reading]').length, 1)
      assert.ok(index.querySelector('[data-reading]') === content(rows[i]))
      const note = content(rows[i]).textContent
      assert.ok(note.length > 50 && !notes.has(note), name)
      notes.add(note)
    }
  }
  assert.equal(notes.size, 24)
  app.$('modes').querySelector('button[aria-pressed="true"]').textContent = 'Unknown view'
  app.flush()
  assert.equal(app.panel(), null)
})
test('Each chapter index expands and collapses all topics including every plot guide', () => {
  const app = fixture()
  for (const [chapter, views] of Object.entries(app.chapters)) {
    app.select(chapter, 0)
    const panel = app.panel(),
      index = panel.querySelector('.conceptIndex')
    const expand = index.querySelector('[data-expand]'),
      collapse = index.querySelector('[data-collapse]')
    const groups = app.core().querySelectorAll('.conceptGroup')
    const plot = panel.querySelectorAll('.conceptGroup').find(group => group.querySelector('[data-reading]'))
    assert.ok(groups.length >= 2 && plot, chapter)
    assert.equal(panel.querySelectorAll('.conceptGroup').at(-1), plot, chapter)
    assert.match(plot.querySelector('summary').textContent, new RegExp('^Reading the plots.*' + views.length))
    assert.doesNotMatch(
      app.core().textContent,
      /Plot range|Fit tails|Shape slider|Lighting and path selection|density slices|Custom sweep/i
    )
    assert.match(plot.textContent, /Plot range/)
    for (const group of [...groups, plot]) {
      assert.equal(group.tag, 'details')
      assert.ok(group.querySelector(':scope > summary')?.textContent.trim())
    }
    assert.ok(
      panel.querySelectorAll('details').every(d => !d.open),
      chapter
    )
    expand.onclick()
    assert.ok(
      panel.querySelectorAll('details').every(d => d.open),
      chapter
    )
    app.select(chapter, views.length - 1)
    assert.ok(
      groups.every(group => group.open && group.isConnected),
      chapter
    )
    assert.ok(plot.open && plot.isConnected && plot.textContent.includes(views.at(-1)), chapter)
    collapse.onclick()
    assert.ok(
      panel.querySelectorAll('details').every(d => !d.open),
      chapter
    )
    assert.ok(app.$('lesson').open, 'The index remains accessible after collapsing all topics')
  }
})

test('Reading the plots follows the active plot and keeps display conventions out of theory', () => {
  const app = fixture('panel=plots')
  const guide = app.panel().querySelector('[data-plot-group]')
  const active = guide.querySelector('[data-current-plot]')
  assert.ok(guide.open && (guide.scrolled || active.scrolled) && app.$('lesson').open)
  assert.deepEqual(
    guides(app)
      .filter(row => row.open)
      .map(plotName),
    ['Sculpture']
  )
  assert.ok(
    app
      .core()
      .querySelectorAll('details')
      .every(d => !d.open)
  )
  const read = (chapter, mode) => {
    app.select(chapter, mode)
    assert.equal(app.panel().children.at(-1), guide)
    return guide.querySelector('[data-reading]').textContent
  }
  assert.match(read('g', 0), /slices spaced/)
  assert.doesNotMatch(read('g', 1), /slices spaced/)
  assert.match(read('r', 1), /interpolates the first hit/)
  assert.match(read('gir', 0), /grouped endpoint.*Brownian bridge/)
  assert.match(read('gir', 1), /slices spaced/)
  assert.doesNotMatch(read('gir', 1), /bars scaled/)
  assert.match(read('gir', 2), /bars scaled/)
  assert.match(read('gb', 0), /Shape slider/)
  assert.match(read('gb', 4), /grid of remaining maturities/)
  assert.doesNotMatch(read('gb', 4), /Shape slider/)
})

test('Index link opens a compact Heston outline and individual groups retain their state across plots', () => {
  const app = fixture('panel=index')
  assert.ok(app.$('lesson').open)
  app.open(true)
  const panel = app.panel(),
    rho = app.$('heCorrelation'),
    spread = app.$('heDispersion')
  assert.ok(panel.querySelector('.conceptIndex'))
  assert.ok(panel.querySelectorAll('details').every(d => !d.open))
  assert.ok(spread.querySelector('details'))
  assert.ok(rho.querySelector('details'))
  assert.doesNotMatch(rho.textContent, /How much independent variance remains/)
  assert.equal(rho.querySelectorAll('table').length, 1, 'Only the terminal comparison table remains')
  const marginal = app.$('heMarginals')
  rho.open = marginal.open = true
  app.adjust('hRho', 0.9)
  assert.equal(app.$('hRhoFree').textContent, '19%')
  app.select('he', 3)
  app.kind('cloud')
  assert.ok(rho.open && marginal.open && !spread.open)
  assert.equal(app.$('heMarginals'), marginal)
  panel.querySelector('[data-collapse]').onclick()
  assert.ok(!rho.open && !marginal.open)
  app.adjust('hRho', 0)
  panel.querySelector('[data-expand]').onclick()
  assert.ok(rho.open && marginal.open && spread.open)
  assert.equal(app.$('hRhoFree').textContent, '100%')
})

test('Heston controls and sweep retain variance area and display RMS volatility only in volatility mode', () => {
  const app = fixture()
  app.select('he', 0)
  const verify = (last = 'hArea') => {
    const { values, labels } = app.metrics()
    assert.deepEqual(
      values,
      ['hVolAtZero', 'hDiffAtZero', 'hMeanV', last].map(k => app.$(k).textContent)
    )
    assert.match(labels[3], last === 'hArea' ? /area/i : /price/i)
    return values
  }
  const start = verify()
  app.adjust('hXi', 0.8)
  assert.notEqual(verify()[1], start[1])
  app.vol(true)
  assert.match(app.metrics().labels[2], /RMS|root mean square/i)
  assert.match(verify()[2], /%/)
  const advance = app.sweep('hT'),
    first = verify()
  advance()
  assert.notEqual(verify()[3], first[3])
  for (const i of [1, 2, 3, 4]) {
    app.select('he', i)
    assert.match(app.metrics().labels[2], i >= 3 ? /variance/i : /RMS|root mean square/i)
    const price = verify('hMeanS')[3]
    app.adjust('hQ', 0.01 * i + 0.02)
    assert.notEqual(verify('hMeanS')[3], price)
  }
  app.select('he', 0)
  app.vol(false)
  verify()
})
function conceptTopic(app, title) {
  const group = app
    .core()
    .querySelectorAll('.conceptGroup')
    .find(g => g.querySelector('summary').textContent.trim() === title)
  assert.ok(group, title)
  const body = group.querySelector('.conceptBody')
  const text = body.textContent.normalize('NFKC').replace(/&(?:nbsp|emsp|thinsp);/g, ' ')
  return {
    text,
    formula: text.replace(/\s/g, ''),
    subscripts: body.querySelectorAll('sub').map(s => s.textContent.trim())
  }
}

test('All 24 Concepts guides and the theory render indices with HTML markup', () => {
  const app = fixture()
  for (const [chapter, views] of Object.entries(app.chapters)) {
    for (const i of views.keys()) {
      app.select(chapter, i)
      const panel = app.panel()
      assert.doesNotMatch(panel.textContent, /[₀-₉ₜₓᵢⱼ²³]/u, chapter + ' ' + views[i])
      assert.ok(
        app
          .core()
          .querySelectorAll('sub')
          .some(n => n.textContent === 't'),
        chapter
      )
      if (chapter !== 'r')
        assert.ok(
          app
            .core()
            .querySelectorAll('sup')
            .some(n => n.textContent === '2'),
          chapter
        )
    }
  }
})

test('Local volatility derives both marginal PDEs before using uniqueness and comparing calls', () => {
  const app = fixture('panel=projection', 'lv')
  const proof = app.$('lvProjection'),
    local = app.$('lvLocal')
  assert.ok(app.$('lesson').open && proof.open && proof.scrolled)
  assert.deepEqual(
    app
      .core()
      .querySelectorAll('details')
      .filter(d => d.open),
    [proof]
  )
  assert.equal(local.querySelectorAll('tbody tr').length, 5)
  const match = local.textContent.replace(/\s/g, '')
  assert.ok(match.includes('σloc2(t,s)=𝔼H[Vt∣St=s]'))
  assert.ok(match.includes('√0.075≈27.39%'))
  assert.ok(match.includes('q(t,s,v)/pH(t,s)'))
  const bump = proof
    .querySelector('polyline')
    .attrs.points.split(' ')
    .map(point => point.split(',').map(Number))
  assert.ok(bump.filter(([x]) => x <= 40 || x >= 120).every(([, y]) => y === 92))
  assert.equal(bump[80][1], 8)
  assert.equal(proof.querySelectorAll('h3').length, 6)
  const agreement = proof.querySelectorAll('.outcome').map(box => box.textContent.replace(/\s/g, ''))
  assert.ok(agreement.includes('𝔼H[df(St)∣St=s]=𝔼L[df(St)∣St=s]'))
  assert.match(proof.textContent, /same boundary conditions.*at most one nonnegative solution/s)
  const order = [
    'Itô’s formula',
    '𝔼H[df(St)∣St=s]',
    '𝔼L[df(St)∣St=s]',
    'tower property',
    'integration by parts',
    '[fA]0∞',
    '[f′B−f∂sB]0∞',
    'compact support',
    'Fokker–Planck',
    'nonnegative bump',
    '∂tpH=−∂s',
    '∂tpL=−∂s',
    'same point mass',
    'Uniqueness',
    'pH(t,s)=pL(t,s)',
    'Gyöngy'
  ]
  let rest = proof.textContent.replace(/\s/g, '')
  for (const step of order) {
    const expected = step.replace(/\s/g, '')
    assert.ok(rest.includes(expected), step)
    rest = rest.slice(rest.indexOf(expected) + expected.length)
  }
  const text = app.core().textContent.replace(/\s/g, '')
  assert.ok(text.includes('σG2=θ+(V0−θ)(1−e−κT)/(κT)'))
  assert.ok(text.includes('∫∞K(s−K)p(T,s)ds'))
  assert.ok(text.includes('CH(0,K,T)=CL(0,K,T)'))
  assert.match(text, /Barrieroptions.*Asianoptions/)
  for (const i of [1, 2, 0]) {
    app.select('lv', i)
    assert.ok(proof.open && proof === app.$('lvProjection'))
  }
})
test('Local volatility separates the original match from conditional prices and a fresh projection', () => {
  const app = fixture('', 'lv'),
    example = app.$('lvTwoDates')
  const text = app.core().textContent.replace(/\s/g, '')
  assert.ok(text.includes('𝔼[g(ST)]=e−rT∫∞0g(s)p(T,s)ds'))
  assert.ok(text.includes('𝔼[g(ST)∣St=90]'))
  assert.ok(text.includes('jointdistributionof(St,ST)'))
  assert.ok(text.includes('σnew2(u,x)=𝔼H[Vu∣Su=x,St=s,Vt=v]'))
  assert.ok(example && !example.open)
  assert.match(example.textContent, /½\(2 \+ 14\) = 8.*½\(4 \+ 12\) = 8/s)
})
test('Local volatility plot links target one guide and keep simulation details out of the proof', () => {
  for (const [i, view] of ['surface', 'marginals', 'calls'].entries()) {
    const app = fixture('panel=plots&view=' + view, 'lv')
    const plot = app.panel().querySelector('[data-plot-group]')
    assert.ok(plot.open && plot.scrolled && app.$('lesson').open)
    assert.deepEqual(
      guides(app)
        .filter(g => g.open)
        .map(plotName),
      [app.chapters.lv[i]]
    )
    assert.doesNotMatch(app.core().textContent, /QE-M|log-Euler|Gaussian kernel/)
    const guide = plot.querySelector('[data-reading]').textContent
    assert.match(
      guide,
      [
        /1st to 99th.*QE-M.*Gaussian kernel.*Time progression/s,
        /log-Euler.*smoothing.*log price/s,
        /every zero.*Black–Scholes/s
      ][i]
    )
  }
  // A legacy Heston topic must not try to open a Heston-only element here.
  const app = fixture('panel=call-bands&view=calls', 'lv')
  assert.ok(!app.panel().querySelector('[data-current-plot]').open)
})

test('Numeraire opens the two independent drivers before reweighting and shifts only the shared shock', () => {
  const app = fixture('panel=drivers')
  const drivers = app.$('nuDrivers')
  assert.ok(drivers.open && drivers.scrolled && app.$('lesson').open)
  assert.equal(app.core().querySelector('.conceptGroup'), drivers)
  const formula = drivers.textContent.replace(/\s|&emsp;/g, '')
  const order = [
    'dBNt=ρdWN1,t+√(1−ρ2)dWN2,t',
    'dXt=μNdt+σXdBNt=μNdt+ρσXdWN1,t+σX√(1−ρ2)dWN2,t',
    'dNt/Nt=bNdt+σNdWN1,t',
    'dMt/Mt=bMdt+σMdWN1,t',
    'λi=σMi−σNi',
    'dWNi,t=dWMi,t+λidt',
    'λ1=σM−σN=λ',
    'λ2=0−0=0',
    'dWN1,t=dWM1,t+λdt',
    'dWN2,t=dWM2,t',
    '=dBMt+ρλdt',
    'dXt=(μN+ρσXλ)dt+σXdBMt',
    'μM−μN=(ρσX)λ1+σX√(1−ρ2)λ2=ρσX(σM−σN)',
    'Nt=N0ert',
    '20×(0.55−0.25)+15×0=6'
  ]
  let end = 0
  for (const expr of order) {
    const pos = formula.indexOf(expr, end)
    assert.ok(pos >= 0, expr)
    end = pos + expr.length
  }
  app.select('nu', 1)
  assert.equal(app.$('nuDrivers'), drivers)
  assert.ok(drivers.open)
})

test('Numeraire separates likelihood weights, local covariance and the three estimates of the new mean', () => {
  const app = fixture()
  app.select('nu', 0)
  const formula = id => app.$(id).textContent.replace(/\s|&emsp;/g, '')
  const weights = formula('nuWeights'),
    covariance = formula('nuCovariance'),
    routes = formula('nuRoutes')
  assert.ok(weights.includes('L=ZT/Zt=(MT/NT)/(Mt/Nt)'))
  assert.ok(weights.includes('𝔼Mt[XT]=𝔼Nt[LXT]'))
  assert.ok(weights.includes('Mt𝔼Mt[HT/MT]') && weights.includes('=Nt𝔼Nt[HT/NT]'))
  assert.ok(covariance.includes('μM−μN=CovNt(dXt,dlnRt)/dt=ρσX(σM−σN)'))
  assert.ok(covariance.includes('CovNt(XT,L)=ρσXλτ'))
  assert.match(covariance, /80.*100.*120.*=106.*=6/)
  assert.ok(routes.includes('XT=Xt+μMτ+σXΔBM'))
  assert.ok(routes.includes('XT=Xt+μNτ+σXΔBN'))
  assert.ok(routes.includes('L=exp(λΔWN−½λ2τ)'))
  assert.ok(routes.includes('𝔼Mt[XT]=Xt+(μN+ρσXλ)τ=𝔼Nt[XT]+CovNt(XT,L)'))
})

test('Numeraire shows both conditional levels before cancelling the current level to obtain the covariance', () => {
  const app = fixture('view=covariance&panel=terminal-mean')
  const group = app.$('nuCovariance'),
    target = app.$('nuTerminalMean')
  assert.ok(group.open && app.$('lesson').open && target.scrolled)
  assert.equal(
    app
      .panel()
      .querySelectorAll('details')
      .filter(d => d.open).length,
    1
  )
  const text = group.textContent.replace(/\s/g, '')
  let start = 0
  for (const expr of [
    '𝔼Mt[XT]=𝔼Nt[XT]+CovNt(XT,ZT/Zt)',
    'dXu=μMdu+σXdBMu',
    'XT=Xt+μM(T−t)+σX(BMT−BMt)',
    '𝔼Mt[XT]=Xt+μM(T−t)',
    '𝔼Nt[XT]=Xt+μN(T−t)',
    'X0+μMT',
    'X0=0',
    'Xt+μM(T−t)=Xt+μN(T−t)+CovNt(XT,L)',
    'CovNt(XT,ZT/Zt)=(μM−μN)(T−t)=ρσX(σM−σN)(T−t)'
  ]) {
    const at = text.indexOf(expr, start)
    assert.ok(at >= 0, expr)
    start = at + expr.length
  }
  app.select('nu', 0)
  assert.equal(app.$('nuTerminalMean'), target)
  assert.ok(group.open)
})

test('GBM defines the log return within the Shape explanation itself', () => {
  const app = fixture('panel=returns')
  app.open(true)
  const returns = app.$('gbReturns')
  assert.ok(returns.open && returns.scrolled)
  assert.equal(
    app
      .panel()
      .querySelectorAll('details')
      .filter(d => d.open).length,
    1
  )
  const { text, formula, subscripts } = conceptTopic(app, 'From log returns to prices')
  assert.match(text, /log(?:arithmic)?[ -]return/i)
  assert.match(formula, /Lt(?::?=|≔)(?:lnXt=)?ln\(St\/S0\)/)
  assert.ok(subscripts.includes('t'), 'Use subscript markup for the time index')
})

test('Scaling shows the same 256 steps over one and two years in all four chapters', () => {
  const app = fixture()
  for (const chapter of ['g', 'r', 'gir', 'gb']) {
    app.select(chapter, 0)
    const { formula } = conceptTopic(app, 'Sampling and time steps')
    const [scaling, progression] = formula.split(/Timeprogression/i)
    assert.match(scaling, /Δt=T[\/÷]256/, chapter)
    assert.match(scaling, /1\/256.*2\/256/, chapter)
    assert.match(scaling, /(6|six)months.*(1|one)year/i, chapter)
    assert.doesNotMatch(scaling, /uT|εj|Var\(|exp\(/, chapter)
    assert.ok(progression?.length, chapter)
    const plots = app.$('samplingGrid').querySelectorAll('polyline')
    assert.equal(plots.length, 2)
    const points = plots.map(p => p.attrs.points.split(' ').map(pair => pair.split(',').map(Number)))
    for (const [i, path] of points.entries()) {
      assert.equal(path.length, 257)
      assert.equal(path[128][0], 128 * (i + 1))
      assert.equal(path[256][0], 256 * (i + 1))
    }
    assert.equal(points[0][0][1], points[1][0][1])
    assert.ok(
      points[1][128][1] < points[0][128][1],
      'The example rises higher at the midpoint of the longer path'
    )
  }
})

test('Sampling compares drawn paths and terminal samples with binning details collapsed', () => {
  const app = fixture()
  for (const chapter of ['g', 'r', 'gir', 'gb']) {
    app.select(chapter, 0)
    const section = app.$('samplingGrid')
    const rows = section.querySelectorAll('tbody tr')
    assert.deepEqual(
      rows.map(row => row.children.map(cell => cell.textContent.trim())),
      [
        ['100', '100', '100', '0'],
        ['10,000', '1,000', '10,000', '0'],
        ['1,000,000', '1,000', '10,000', '990,000']
      ],
      chapter
    )
    const bins = section.querySelector('#samplingBins')
    assert.equal(bins?.tag, 'details', chapter)
    assert.ok(!bins.open, chapter)
    assert.match(bins.textContent, /1\/16,384/, chapter)
    assert.doesNotMatch(section.textContent.replace(bins.textContent, ''), /1\/16,384/, chapter)
  }
  app.select('he', 0)
  assert.equal(app.$('samplingGrid'), null)
  assert.equal(app.$('samplingBins'), null)
})

test('Sampling link goes directly to the efficiency example with binning collapsed', () => {
  const app = fixture('panel=sampling')
  assert.ok(app.$('lesson').open)
  assert.ok(app.$('samplingGrid').open)
  assert.ok(app.$('sampling').scrolled)
  assert.ok(!app.$('samplingBins').open)
})

test('GBM Scaling link opens only the sampling example', () => {
  const app = fixture('panel=scaling')
  assert.ok(app.$('lesson').open)
  app.open(true)
  assert.deepEqual(
    app
      .panel()
      .querySelectorAll('details')
      .filter(d => d.open)
      .map(d => d.id),
    ['samplingGrid']
  )
  assert.ok(app.$('samplingGrid').scrolled)
})

test('GBM updates gross return moments for drift, risk-free rate, volatility and horizon sweeps', () => {
  const app = fixture()
  for (let i = 0; i < 5; i++) {
    app.select('gb', i)
    const verify = () => {
      const { values, caption } = app.metrics()
      assert.deepEqual(
        values,
        [0, 1, 2].map(k => app.$('gbMoment' + k).textContent)
      )
      assert.ok(caption.includes(app.$('gbHorizon').textContent))
      assert.match(caption, i >= 3 ? /b = r/ : /b = μ/)
      return values
    }
    const before = verify()
    app.adjust(i >= 3 ? 'rate' : 'drift', 0.015 + i * 0.01)
    assert.notEqual(verify()[0], before[0])
    app.adjust('vol', 0.16 + i * 0.1)
    assert.notEqual(verify()[1], before[1])
    const advance = app.sweep('years'),
      first = verify()
    advance()
    assert.notEqual(verify()[1], first[1])
  }
})

test('Heston alternate representations change only the guide and the live metrics refresh on reopening', () => {
  const app = fixture()
  app.select('he', 0)
  const disclosure = app.core().querySelector('details')
  disclosure.open = true
  const text = () => app.panel().querySelector('[data-reading]').textContent
  const baseline = text()
  assert.match(baseline, /gold surface/)
  assert.match(app.core().textContent, /Does volatility also mean revert/)
  app.kind('hist')
  assert.match(text(), /Turn on Terminal bins/)
  app.bins(true)
  assert.match(text(), /CIR probability/)
  app.vol(true)
  assert.match(text(), /long-run RMS volatility/)
  app.vol(false)
  const hist = text()
  app.kind('surface')
  assert.match(text(), /density/i)
  assert.notEqual(hist, text())
  app.kind('paths')
  assert.equal(text(), baseline)
  app.select('he', 3)
  const mesh = text()
  app.kind('cloud')
  assert.match(text(), /point|cloud/i)
  assert.notEqual(mesh, text())
  app.open(false)
  app.adjust('hXi', 0.36)
  app.open(true)
  assert.equal(app.metrics().values[1], (0.36 * 0.25).toFixed(4))
  assert.ok(app.core().querySelector('details') === disclosure && disclosure.open)
  app.select('gb', 3)
  app.open(false)
  app.adjust('years', 0.25)
  app.open(true)
  assert.equal(app.metrics().values[0], Math.exp(0.04 * 0.25).toFixed(5))
})

test('Heston joint and conditional estimates stay in Reading the plots across both directions', () => {
  const app = fixture(),
    guide = () => app.panel().querySelector('[data-reading]')
  assert.equal(app.chapters.he[4], 'Conditional distributions')
  app.select('he', 3)
  const theory = app.core().querySelector('h2')
  app.$('heDispersion').open = true
  assert.doesNotMatch(app.core().textContent, /Gaussian kernel|trapezoids across|whole group/)
  for (const view of ['mesh', 'cloud']) {
    app.kind(view)
    assert.match(guide().textContent, /Keep the pairs.*QE-M simulation/s)
    assert.match(guide().textContent, /50 \/ 1,500.*3.33%.*0.167.*Gaussian kernel/s)
    assert.match(guide().textContent, /fS∣V.*fV∣S.*trapezoids across/s)
    assert.match(guide().textContent, /13\.61%.*14\.29%/s)
  }
  const joint = guide().querySelector('#joint-heConditionalMethod')
  joint.open = true
  app.select('he', 4)
  const method = () => guide().querySelector('#heConditionalMethod')
  assert.ok(joint.open && !method().open, 'The two guides have independent disclosures')
  method().open = true
  assert.match(guide().textContent, /Price given variance.*highlighted curve.*P50.*g = gmax Z2/s)
  assert.doesNotMatch(guide().textContent, /Fit tails/)
  app.condition({ reverse: true, levelMode: true })
  assert.match(guide().textContent, /Variance given price.*Fixed value.*same price/s)
  assert.doesNotMatch(guide().textContent, /P50 follows/)
  app.kind('slice')
  assert.match(guide().textContent, /horizontal axis shows variance.*Middle 80%/s)
  assert.doesNotMatch(guide().textContent, /gmax Z2/)
  app.kind('compare')
  assert.match(guide().textContent, /10th, 50th and 90th percentiles of price/)
  app.condition({ groups: true })
  assert.match(guide().textContent, /bottom 10%.*45th to 55th.*top 10%/s)
  app.adjust('hRho', 0.7)
  assert.ok(method().open && app.$('heDispersion').open)
  assert.equal(app.core().querySelector('h2'), theory)
  app.condition({ reverse: false })
  assert.match(guide().textContent, /Price given variance.*Rank paths by variance/s)
  app.select('he', 1)
  assert.equal(method(), null)
  assert.ok(app.$('heConditionalMethod').open && app.$('joint-heConditionalMethod').open)
})

test('Heston keeps inactive guides in sync with shared units and their own representations', () => {
  const app = fixture()
  app.select('he', 0)
  const [variance, paired, sculpture, joint, conditional] = guides(app)
  app.panel().querySelector('[data-plot-group]').open = true
  paired.open = joint.open = conditional.open = true
  app.kind('hist')
  app.vol(true)
  assert.match(content(variance).textContent, /2D Paths.*sample mean volatility/s)
  assert.match(content(paired).textContent, /follow its volatility below/)
  assert.match(content(sculpture).textContent, /volatility σt = √Vt/)
  assert.match(content(joint).textContent, /width and tilt/)
  assert.match(content(conditional).textContent, /Price given variance/)
  app.select('he', 3)
  app.kind('cloud')
  app.select('he', 4)
  app.condition({ reverse: true })
  app.kind('slice')
  app.select('he', 2)
  app.vol(false)
  assert.match(content(variance).textContent, /2D Paths.*±1 SD/s)
  assert.match(content(paired).textContent, /follow its variance below/)
  assert.match(content(joint).textContent, /price histogram above/)
  assert.match(content(conditional).textContent, /horizontal axis shows variance/)
  assert.deepEqual(
    guides(app)
      .filter(row => row.open)
      .map(plotName),
    ['Paired paths', 'Joint density', 'Conditional distributions']
  )
})

test('Conditional mean link keeps the fixed price table and the path derivation together', () => {
  const app = fixture('view=conditional&panel=conditional-mean')
  const plot = app.panel().querySelector('[data-plot-group]')
  const topic = () => plot.querySelector('#heConditionalMean')
  assert.ok(app.$('lesson').open && plot.open && topic().open && topic().scrolled)
  assert.deepEqual(
    guides(app)
      .filter(row => row.open)
      .map(plotName),
    ['Conditional distributions']
  )
  assert.equal(topic().querySelectorAll('details').length, 0)
  const table = () => topic().querySelector('#conditionalPriceExample')
  const original = table(),
    fixed = original.textContent
  const lesson = topic().textContent
  assert.ok(lesson.includes('𝔼[ST ∣ VT = v]') && lesson.includes('JV − ρIT'))
  assert.ok(lesson.includes('𝔼[ST] = S0 exp[(r − δ)T] = F'))
  assert.ok(lesson.includes('M(ρ) = 𝔼[ST ∣ 𝒱T]'))
  assert.ok(
    topic()
      .querySelectorAll('.outcome')
      .some(box => box.textContent.includes('𝔼[ST ∣ VT] = 𝔼[M(ρ) ∣ VT]'))
  )
  assert.ok(lesson.includes('102.28'))
  app.open(true)
  app.adjust('hRho', 0.4)
  app.condition({ reverse: true })
  app.kind('slice')
  assert.ok(topic().open)
  assert.equal(table().textContent, fixed)
  app.select('he', 3)
  assert.ok(topic().open && table() === original)
  assert.equal(table().textContent, fixed)
  assert.ok(!plot.querySelector('[data-reading]').querySelector('#heConditionalMean'))
  assert.ok(plot.querySelector('#heConditionalMethod'))
})

test('Conditional links open the correct guide even when another Heston chart is selected', () => {
  for (const panel of ['conditional-mean', 'gold-line']) {
    const app = fixture('view=sculpture&panel=' + panel)
    const plot = app.panel().querySelector('[data-plot-group]')
    assert.ok(app.$('lesson').open && plot.open && app.$('heConditionalMean').open)
    assert.equal(plotName(plot.querySelector('[data-current-plot]')), 'Sculpture')
    assert.deepEqual(
      guides(app)
        .filter(row => row.open)
        .map(plotName),
      ['Conditional distributions']
    )
    assert.ok(app.$(panel === 'gold-line' ? 'heForwardMean' : 'heConditionalMean').scrolled)
  }
})

test('Gold line link opens the conditional example at the two separate arguments', () => {
  const app = fixture('view=conditional&panel=gold-line')
  const topic = app.$('heConditionalMean')
  assert.ok(app.$('lesson').open && topic.open && app.$('heForwardMean').scrolled)
  const heading = app.$('heForwardMean')
  const text = topic.textContent.split(heading.textContent)[1]
  const headings = topic.querySelectorAll('h3')
  const pricing = text.split(headings[headings.indexOf(heading) + 1]?.textContent)[0]
  assert.ok(pricing.includes('exp[−(r − δ)T] 𝔼[ST] = S0'))
  assert.ok(!pricing.includes('tower property') && topic.textContent.includes('tower property'))
  assert.ok(topic.textContent.includes('𝔼[ST ∣ VT] = 𝔼[𝔼[ST ∣ 𝒱T]'))
  assert.ok(!topic.textContent.includes('𝔼[M(ρ)] = F'))
})

test('Heston rectangle, fixed slice and band examples reproduce the same 1,500 paired observations', () => {
  const { simulate } = new Function(read('heston-model.js') + '\nreturn HestonModel')()
  const { endS, endV } = simulate({
    N: 1500,
    draw: 0,
    steps: 120,
    seed: 637,
    T: 1.4,
    v0: 0.0625,
    kappa: 2,
    theta: 0.04,
    xi: 0.42,
    rho: -0.72,
    spot: 100,
    rate: 0.04,
    dividend: 0.01
  })
  let rectangle = 0,
    band = 0
  for (let i = 0; i < endS.length; i++)
    if (endV[i] > 0.02 && endV[i] < 0.04) {
      band++
      if (endS[i] > 90 && endS[i] < 100) rectangle++
    }
  assert.deepEqual([rectangle, band], [50, 350])
  assert.equal((rectangle / (1500 * 10 * 0.02)).toFixed(3), '0.167')
  assert.equal(((100 * rectangle) / band).toFixed(2), '14.29')
  // The conditional PDF is piecewise linear, so a midpoint integrates
  // each clipped segment exactly, including partial bins at 90 and 100.
  const { build } = new Function(
    read('heston-density.js') + '\n' + read('heston-conditional.js') + '\nreturn HestonConditional'
  )()
  const fit = build({ endS, endV }),
    { x } = fit,
    { pdf } = fit.slice(0.03)
  let mass = 0
  for (let i = 1; i < x.length; i++) {
    const a = Math.max(90, x[i - 1]),
      b = Math.min(100, x[i])
    if (a >= b) continue
    const t = ((a + b) / 2 - x[i - 1]) / (x[i] - x[i - 1])
    mass += (b - a) * (pdf[i - 1] * (1 - t) + pdf[i] * t)
  }
  assert.equal((100 * mass).toFixed(2), '13.61')
})

test('Heston puts controls, units and scales in the active plot guide and keeps dispersion theory in place', () => {
  const app = fixture()
  app.select('he', 0)
  const theory = app.core(),
    spread = app.$('heDispersion')
  const guide = () => app.panel().querySelector('[data-reading]').textContent
  spread.open = true
  assert.doesNotMatch(
    theory.textContent,
    /Fit tails|Plot range|Spread and reversion|±1 SD|2D Paths|Correlation only|Cloud \+ contours|Density surface|top tick|histogram/i
  )
  assert.match(guide(), /Depth separates paths.*Fit tails/s)
  app.kind('hist')
  assert.match(guide(), /±1 SD.*Spread and reversion.*0\.03164.*0\.01581/s)
  app.vol(true)
  assert.match(guide(), /sample mean volatility.*sample RMS/s)
  assert.doesNotMatch(guide(), /0\.03164/)
  app.kind('surface')
  assert.match(guide(), /Height Z.*Plot range/s)
  assert.doesNotMatch(guide(), /Fit tails/)
  app.select('he', 3)
  assert.match(guide(), /Correlation only.*width and tilt.*top tick.*all terminal pairs/s)
  app.kind('cloud')
  assert.match(guide(), /Marginals.*price histogram.*variance histogram/s)
  assert.doesNotMatch(guide(), /Height Z/)
  assert.equal(app.$('heDispersion'), spread)
  assert.ok(spread.open)
})

test('Heston dispersion links open the worked example and live settings track controls across all five views', () => {
  const app = fixture('panel=dispersion')
  const section = app.$('heDispersion')
  assert.ok(app.$('lesson').open && section.open && section.scrolled)
  app.open(true)
  const cells = () => section.querySelectorAll('td').map(td => td.textContent)
  const example = [
    '0.05148',
    '0.09997',
    '39.35%',
    '99.97%',
    '0.001482',
    '0.003600',
    '0.001001',
    '0.000250',
    '67.6%',
    '6.9%',
    '0.03164',
    '0.01581'
  ]
  const live = () => ['T', 'QV', 'Share', 'SD'].map(k => app.$('hSpread' + k).textContent)
  for (const [k, n] of Object.entries({ hv0: 0.02, hTheta: 0.1, hT: 1, hXi: 0.2, hKappa: 0.5 }))
    app.adjust(k, n)
  assert.deepEqual(cells(), example)
  assert.deepEqual(live(), ['1', '0.001482', '67.6%', '0.031640'])
  app.adjust('hKappa', 8)
  assert.deepEqual(live(), ['1', '0.003600', '6.9%', '0.015807'])
  for (const i of [0, 1, 2, 3, 4]) {
    app.select('he', i)
    app.vol(true)
    assert.equal(app.$('heDispersion'), section)
    assert.ok(section.open)
    assert.deepEqual(live(), ['1', '0.003600', '6.9%', '0.015807'])
  }
  app.open(false)
  app.adjust('hXi', 0)
  app.open(true)
  assert.deepEqual(live(), ['1', '0.000000', '—', '0.000000'])
  app.adjust('hXi', 0.2)
  app.adjust('hv0', 0.1)
  const start = live()
  app.adjust('hKappa', 0.5)
  assert.equal(live()[1], start[1])
  assert.notEqual(live()[3], start[3])
  const advance = app.sweep('hT'),
    before = live()
  advance()
  assert.notEqual(live()[3], before[3])
  assert.deepEqual(cells(), example)
  app.select('gb', 0)
  assert.equal(app.$('heDispersion'), null)
})

test('Heston dispersion integrates both unweighted and mean-reversion-weighted QV increments', () => {
  const moments = new Function(
    read('heston-model.js') + '\n' + read('heston-lesson.js') + '\nreturn hDispersion'
  )()
  for (const kappa of [0.2, 0.5, 8])
    for (const T of [0.02, 0.1, 1, 3]) {
      const p = { kappa, T, theta: 0.1, v0: 0.02, xi: 0.2 },
        m = moments(p)
      let qv = 0,
        variance = 0
      const n = 20000,
        dt = T / n
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) * dt,
          inc = p.xi ** 2 * (p.theta + (p.v0 - p.theta) * Math.exp(-kappa * u)) * dt
        qv += inc
        variance += Math.exp(-2 * kappa * (T - u)) * inc
      }
      assert.ok(Math.abs(m.qv - qv) < 1e-10)
      assert.ok(Math.abs(m.variance - variance) < 1e-10)
      assert.ok(Math.abs(m.sd - Math.sqrt(variance)) < 1e-8)
      assert.ok(Math.abs(m.retained - variance / qv) < 1e-8)
    }
})

test('Correlation links open the fixed comparison and update the shock split independently of the chart', () => {
  const app = fixture('panel=correlation')
  const section = app.$('heCorrelation')
  assert.ok(app.$('lesson').open && section.open && section.scrolled)
  assert.ok(!app.$('heDispersion').open)
  app.open(true)
  const charts = section.querySelectorAll('canvas')
  assert.equal(charts.length, 3)
  const split = () => ['Live', 'Weight', 'Shared', 'Free'].map(k => app.$('hRho' + k).textContent)
  const sample = () =>
    section
      .querySelectorAll('table')
      .at(-1)
      .querySelectorAll('td')
      .map(el => el.textContent)
  const example = ['122.65', '69.53', '−0.637', '104.59', '103.28', '0.015', '86.46', '151.91', '0.647']
  assert.deepEqual(sample(), example)
  for (const rho of [-0.9, 0.9]) {
    app.adjust('hRho', rho)
    assert.deepEqual(split(), [String(rho), '0.436', '81%', '19%'])
  }
  app.select('he', 3)
  for (const name of ['cloud', 'mesh']) {
    app.kind(name)
    assert.equal(section, app.$('heCorrelation'))
    assert.equal(charts[0], section.querySelector('canvas'))
    assert.ok(section.open)
    assert.deepEqual(sample(), example)
    assert.match(
      app.panel().querySelector('[data-reading]').textContent,
      name === 'cloud' ? /fan out/ : /Correlation only/
    )
  }
  app.adjust('hRho', 0)
  assert.deepEqual(split(), ['0', '1', '0%', '100%'])
  const advance = app.sweep('hRho')
  advance()
  assert.notEqual(split()[0], '0')
  assert.equal(parseFloat(split()[2]) + parseFloat(split()[3]), 100)
  app.open(false)
  app.adjust('hRho', -1)
  app.open(true)
  assert.deepEqual(split(), ['-1', '0', '100%', '0%'])
  assert.deepEqual(sample(), example)
  app.select('gb', 0)
  assert.equal(app.$('heCorrelation'), null)
})

test('Heston ridge link reveals both skew and tilt in one disclosure', () => {
  const app = fixture('panel=ridge')
  assert.ok(app.$('lesson').open)
  app.open(true)
  const panel = app.panel(),
    ridge = app.$('heRidge')
  const openTopics = () =>
    panel
      .querySelectorAll('details')
      .filter(d => d.open)
      .map(d => d.id)
  assert.deepEqual(openTopics(), ['heCorrelation', 'heRidge'])
  assert.ok(ridge.scrolled)
  assert.equal(ridge.querySelectorAll('details').length, 0, 'No extra click for the tilt derivation')
  const headings = ridge.querySelectorAll('h3').map(h => h.textContent)
  assert.equal(headings.length, 2)
  assert.ok(headings.some(h => /skew/i.test(h)))
  assert.ok(headings.some(h => /tilt/i.test(h)))
  panel.querySelector('[data-collapse]').onclick()
  assert.deepEqual(openTopics(), [])
  assert.ok(app.$('lesson').open)
})

test('Heston marginal link targets the path and distribution comparison inside Correlation', () => {
  const app = fixture('panel=marginals')
  app.open(true) // Dispatch the browser's toggle event in the DOM double.
  const section = app.$('heCorrelation'),
    title = app.$('heMarginals')
  assert.equal(title.tag, 'details')
  assert.ok(app.$('lesson').open && section.open && title.open && title.scrolled)
  assert.ok(!app.$('heDispersion').open)
  const proof = title.querySelectorAll('.eq').find(eq => eq.textContent.includes('N(0, t)'))
  assert.match(proof.textContent, /ρ2 \+ q2\)t\) = N\(0, t\)/)
  assert.deepEqual(
    proof.querySelectorAll('sup').map(x => x.textContent),
    ['S', '2', '2']
  )
  app.select('he', 3)
  app.kind('cloud')
  assert.match(
    app.panel().querySelector('[data-reading]').textContent,
    /price histogram above.*variance histogram on the right/
  )
  app.kind('mesh')
  assert.equal(app.$('heMarginals'), title)
  assert.ok(section.open && title.open)
})
test('Girsanov connects the signed area to probability and distinguishes the ratio from displayed height', () => {
  const app = fixture()
  app.select('gir', 1)
  const reading = app.panel().querySelector('[data-reading]')
  assert.match(reading.textContent, /signed area over an interval/)
  assert.match(reading.textContent, /Z = 0.20 . 0.10 = 2/)
  assert.match(reading.textContent, /ln 3 ≈ 1.10/)
  assert.match(reading.textContent, /Probability calculations use Z/)
  app.select('r', 1)
  assert.match(app.panel().querySelector('[data-reading]').textContent, /Next path.*same sample.*Resample/)
})

test('The analytical link explains the density ratio separately from the simulated price guide', () => {
  const app = fixture('view=conditional&panel=analytical-mean')
  const explanation = app.$('heConditionalMean'),
    analytic = app.$('heExactPrice')
  assert.ok(analytic.open && analytic.scrolled && !explanation.open)
  assert.ok(guides(app)[4].open)
  assert.match(
    explanation.textContent,
    /How the Studio estimates it.*Same endpoint, different paths.*Same path, different prices.*independent standard normal draw.*tower property.*ρκ\/ξ/s
  )
  assert.match(analytic.textContent, /Girsanov.*κ − ρξ.*71.15.*72.73/s)
  app.condition({ reverse: true })
  assert.ok(analytic.open)
})

test('Call pricing guide compares two payoffs, equal targets and separate sampling bands', () => {
  const app = fixture('view=calls&panel=plots')
  const plot = app.panel().querySelector('[data-plot-group]')
  assert.ok(app.$('lesson').open && plot.open)
  const calls = guides(app).find(r => plotName(r) === 'Call pricing')
  assert.ok(calls.open)
  assert.match(
    calls.textContent,
    /all N simulated variance paths.*one terminal stock price.*per variance path.*payoff is zero.*path still counts/s
  )
  assert.ok(calls.textContent.includes('(0 + 0 + 15) / 3 = 5'))
  assert.match(calls.textContent, /Terminal MC.*independent standard normal.*Conditional MC.*M Φ.*K Φ/s)
  assert.match(calls.textContent, /Var\(Y\) = Var\(C\).*Compare pricing bands.*95% gap interval.*1\.96.*√N/s)
  assert.doesNotMatch(app.core().textContent, /95% gap interval/)
  const theory = app.core().querySelector('h2')
  app.select('he', 3)
  assert.equal(app.core().querySelector('h2'), theory)
  assert.ok(guides(app).includes(calls))
})

test('Variance shock link opens the pricing example and the Studio reproduces the 95% widths and tail observations', () => {
  const app = fixture('view=calls&panel=call-bands'),
    topic = app.$('heShockWidths')
  assert.ok(app.$('lesson').open && app.panel().querySelector('[data-plot-group]').open)
  assert.deepEqual(
    guides(app)
      .filter(row => row.open)
      .map(plotName),
    ['Call pricing']
  )
  assert.ok(topic.open && topic.scrolled)
  const { simulate, compare } = new Function(
    read('heston-model.js') +
      '\n' +
      read('heston-call-model.js') +
      '\nreturn {simulate:HestonModel.simulate,compare:HestonCalls.compare}'
  )()
  const rows = topic.querySelector('tbody').querySelectorAll('tr')
  assert.equal(rows.length, 7)
  for (const row of rows) {
    const xi = Number(row.querySelector('th').textContent)
    const expected = []
    for (const rho of [-0.72, 0.72]) {
      const p = {
        calls: true,
        N: 1500,
        steps: 120,
        seed: 637,
        T: 1.4,
        v0: 0.0625,
        kappa: 2,
        theta: 0.04,
        xi,
        rho,
        spot: 100,
        rate: 0.04,
        dividend: 0.01
      }
      const d = simulate(p),
        r = compare(p, d, [100]).rows[0]
      expected.push((3.92 * r.se).toFixed(2), (3.92 * r.conditionalSE).toFixed(2))
      if (rho < 0 && [0.82, 0.1].includes(xi)) {
        const sum = d.endS
          .slice()
          .sort()
          .slice(-15)
          .reduce((a, s) => a + Math.max(s - 100, 0), 0)
        assert.ok(topic.textContent.includes(String(r.hits)))
        assert.ok(topic.textContent.includes(((Math.exp(-p.rate * p.T) * sum) / 15).toFixed(2)))
      }
    }
    assert.deepEqual(
      row.querySelectorAll('td').map(td => td.textContent),
      expected
    )
  }
  assert.match(topic.textContent, /At exactly ξ = 0|At ξ = 0/)
  assert.match(topic.textContent, /zero width.*Terminal MC still draws a random stock price/s)
  app.select('he', 2)
  assert.ok(topic.open && app.$('heShockWidths') === topic)
})

test('Conditional band link shows the path inputs and isolates M and w for the same two histories', () => {
  const app = fixture('view=calls&panel=conditional-band')
  const topic = app.$('heShockWidths'),
    heading = app.$('heConditionalBand')
  assert.ok(app.$('lesson').open && app.panel().querySelector('[data-plot-group]').open)
  assert.deepEqual(
    guides(app)
      .filter(row => row.open)
      .map(plotName),
    ['Call pricing']
  )
  assert.ok(topic.open && heading.scrolled)
  const body = topic.textContent.split(heading.textContent)[1]
  for (const fragment of [
    'accumulated variance IT',
    'signed cumulative shock JV',
    'M = F exp(ρJV − ½ρ2IT)',
    'w = (1 − ρ2) IT',
    'ST = M exp(−w/2 + √w G)'
  ])
    assert.ok(body.includes(fragment), fragment)
  const compare = new Function(
    read('heston-model.js') + '\n' + read('heston-call-model.js') + '\nreturn HestonCalls.compare'
  )()
  const example = topic.querySelector('details').textContent
  for (const rho of [-0.4, 0.4]) {
    const p = { T: 1, spot: 100, v0: 0.04, theta: 0.04, kappa: 2, xi: 0.4, rho, rate: 0, dividend: 0 }
    const M = area => 100 * Math.exp((rho * p.kappa * (area - 0.04)) / p.xi - 0.5 * rho * rho * area)
    const C = (meanArea, shockArea) => {
      const forward = [M(meanArea)],
        residual = [(1 - rho * rho) * shockArea]
      return compare(p, { forward, residual, endS: forward }, [100]).rows[0].conditional
    }
    const a = C(0.03, 0.03),
      mid = C(0.05, 0.03),
      b = C(0.05, 0.05)
    for (const x of [a, mid, b, Math.abs(a - b)]) assert.ok(example.includes(x.toFixed(2)), String(x))
  }
})

test('The Widening gap link opens only the call guide and its fixed three-strike comparison', () => {
  const app = fixture('view=calls&panel=widening-gap', 'lv'),
    example = app.$('lvGapExample')
  assert.ok(app.$('lesson').open && example.open && example.scrolled)
  assert.deepEqual(
    guides(app)
      .filter(g => g.open)
      .map(plotName),
    ['Call pricing']
  )
  assert.equal(example.querySelectorAll('tbody tr').length, 3)
  assert.match(example.textContent, /59.58%.*52.24%.*83.4%.*D′.*near K = 136/s)
  const guide = app.panel().querySelector('[data-reading]').textContent
  assert.match(guide, /0\.44 across 120 runs.*Fourier.*MC fallback/s)
})
