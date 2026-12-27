// Four intervals on the same compressed log-likelihood scale in every theme.
// Categorical colors distinguish the two series and event markers in other views.
const themes = [
  ['Prism', ['#4a3085', '#9c6efc', '#dde7ff', '#47e5ff', '#ffd578'], ['#b998ff', '#75ebff', '#ffcf77']],
  ['Solar', ['#193678', '#508eff', '#ffe9d5', '#ff7845', '#ffe664'], ['#76acff', '#ff8654', '#ffe664']],
  ['Aurora', ['#462174', '#b071ff', '#dafaff', '#23f2a4', '#ebfc71'], ['#c08aff', '#37efb6', '#f7ed77']],
  ['Neon', ['#123c62', '#23cceb', '#f6eaff', '#fc48a3', '#ffae62'], ['#42dbff', '#ff70b6', '#ffbb69']],
  ['Lagoon', ['#133c57', '#30baae', '#e4fafa', '#f9ae45', '#fff49e'], ['#43d9ca', '#ffb650', '#f1d4ff']],
  ['Eclipse', ['#612943', '#ff745f', '#faebff', '#9090ff', '#67f5ff'], ['#ff8c78', '#ac9aff', '#75f6ff']],
  ['Silver', ['#717171', '#8c8c8c', '#ababab', '#dddddd', '#ffffff'], ['#8c8c8c', '#dedede', '#ffffff']],
  ['Ice', ['#20668e', '#3185b0', '#4ea8d7', '#8bdbff', '#def6ff'], ['#448cbe', '#91dbff', '#ecfbff']],
  ['Amber', ['#975d12', '#bf741b', '#e59632', '#ffc660', '#fff0c6'], ['#c3792b', '#ffbe56', '#fff3cd']],
  ['Pink', ['#b00f64', '#d71b7e', '#f32691', '#ff69b9', '#ffb9df'], ['#df278b', '#ff95cf', '#fff1f8']],
  ['Ruby', ['#af1a2a', '#d11d30', '#ed2133', '#ff565a', '#ffaca5'], ['#db2639', '#ff938f', '#fff0ec']],
  ['Iris', ['#6634bd', '#7c40db', '#9350fc', '#bb94ff', '#e0ceff'], ['#9158ed', '#d1b4ff', '#faf6ff']],
  ['Tide', ['#164b9d', '#4fa2ff', '#e4e7eb', '#ffad64', '#ff812b'], ['#63aeff', '#ff9745', '#fff4e4']],
  ['Bloom', ['#00685a', '#31ceaf', '#e4e7eb', '#ff94bf', '#ff4c98'], ['#39dcbf', '#ff72ae', '#fff2f8']],
  ['Dusk', ['#512194', '#ab76ff', '#e4e7eb', '#ffdc76', '#ffbf14'], ['#b18aff', '#ffce46', '#fff8e7']],
  ['Pulse', ['#074a78', '#1dcaff', '#e4e7eb', '#ff479d', '#ff0080'], ['#21ceff', '#ff3295', '#fff5fb']],
  ['Flare', ['#252687', '#677fff', '#e4e7eb', '#ff514a', '#ff171e'], ['#7e94ff', '#ff4649', '#fff1db']],
  ['Cobalt', ['#10269c', '#215aff', '#e4e7eb', '#ff514a', '#ff171e'], ['#346aff', '#ff4649', '#fff1db']],
  ['Cherry', ['#66153f', '#ff47c1', '#e4e7eb', '#ff543a', '#ff230a'], ['#ff61d2', '#ff573c', '#fff3dd']]
]
function blend(a, b, f) {
  const channels = [1, 3, 5].map(i => {
    const channel = s => parseInt(s.slice(i, i + 2), 16)
    return Math.round(channel(a) * (1 - f) + channel(b) * f)
      .toString(16)
      .padStart(2, '0')
  })
  return '#' + channels.join('')
}
// CIE L* of a swatch or an isolated additive stroke over the navy canvas.
function lightness(rgb, opacity = 1, bg = [0, 0, 0]) {
  const linear = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  const y = rgb.reduce(
    (sum, v, i) => sum + [0.2126, 0.7152, 0.0722][i] * linear((v * opacity + bg[i]) / 255),
    0
  )
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y
}
const channelsOf = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
function evenRamp(stops) {
  const levels = stops.map(s => lightness(channelsOf(s)))
  return Array.from({ length: 81 }, (_, i) => {
    const target = levels[0] + ((levels[4] - levels[0]) * i) / 80
    let j = 0
    while (j < 3 && levels[j + 1] < target) j++
    return blend(stops[j], stops[j + 1], (target - levels[j]) / (levels[j + 1] - levels[j]))
  })
}
const monoRamps = new Map(themes.slice(6, 12).map(theme => [theme, evenRamp(theme[1])]))
const previewColors = theme => (monoRamps.get(theme)?.filter((_, i) => i % 5 === 0) || theme[1]).join(',')
let strokeCache = {}
function monoOpacities(count) {
  if (strokeCache.palette === lightPalette && strokeCache.count === count) return strokeCache.values
  const bg = [11, 15, 32],
    scale = Math.min(1, Math.sqrt(130 / count))
  const low = scale * (0.15 + 0.05 * Math.max(0, 1 - count / 150)),
    high = scale * 0.56
  const start = lightness(channelsOf(lightPalette[0]), low, bg)
  const end = lightness(channelsOf(lightPalette[80]), high, bg)
  // Precompute once per palette and draw count. No per-frame color conversion.
  const values = lightPalette.map((color, i) => {
    const rgb = channelsOf(color),
      target = start + ((end - start) * i) / 80
    let a = 0,
      b = 1
    for (let k = 0; k < 14; k++) {
      const mid = (a + b) / 2
      if (lightness(rgb, mid, bg) < target) a = mid
      else b = mid
    }
    return (a + b) / 2
  })
  strokeCache = { palette: lightPalette, count, values }
  return values
}
let endpointInk, endpointCurve, singleHue, lightPalette, surfacePalette, seriesA, seriesB, accent
function applyTheme(theme) {
  const [name, stops, roles] = theme
  singleHue = monoRamps.has(theme)
  ;[seriesA, seriesB, accent] = roles
  lightPalette =
    monoRamps.get(theme) ||
    Array.from({ length: 81 }, (_, i) => {
      const j = Math.min(3, Math.floor(i / 20))
      return blend(stops[j], stops[j + 1], i / 20 - j)
    })
  // Match the high-weight hue, keeping the distribution behind the lit paths.
  const tint = singleHue ? stops[2] : stops[3]
  const mix = f => blend('#0a0e1b', tint, f)
  endpointInk = [
    [0, 0.32],
    [0.22, 0.28],
    [0.44, 0.36],
    [0.61, 0.29],
    [1, 0.33]
  ].map(([t, f]) => [t, mix(f)])
  endpointCurve = blend('#abb3c5', tint, 0.25)
  document.documentElement.style.setProperty('--barColor', mix(0.36))
  document.documentElement.style.setProperty('--curveColor', endpointCurve)
  surfacePalette = Array.from({ length: 65 }, (_, i) => blend(seriesA, seriesB, i / 64))
  document.documentElement.style.setProperty(
    '--illumination',
    'linear-gradient(90deg,' + previewColors(theme) + ')'
  )
  updatePalettePreview()
  $('themeName').textContent = name
  for (const button of $('palettes').children)
    button.setAttribute('aria-pressed', String(button.textContent === name))
  layer = sweepCache = currentStats = null
  lastLegend = ''
  if (ref) barrierText()
  if (initialized) queueDraw()
}
const viewThemes = new Map()
function viewKey() {
  return (
    (globalThis.localVol ? 'l' : numeraire ? 'n' : heston ? 'h' : gbm ? 'm' : gir ? 'g' : ref ? 'r' : 'b') +
    mode
  )
}
function restoreTheme() {
  const key = viewKey()
  let name = viewThemes.get(key)
  try {
    name = localStorage.getItem('studio.palette.' + key) || name
  } catch {}
  const theme = themes.find(t => t[0] === name) || themes.find(t => t[0] === looks[key][1])
  applyTheme(theme)
}
function initThemes() {
  for (const theme of themes) {
    const button = document.createElement('button')
    button.textContent = theme[0]
    button.style.setProperty('--preview', 'linear-gradient(90deg,' + theme[1].join(',') + ')')
    button.onclick = () => {
      const key = viewKey()
      viewThemes.set(key, theme[0])
      try {
        localStorage.setItem('studio.palette.' + key, theme[0])
      } catch {}
      applyTheme(theme)
      updateLookInfo()
    }
    $('palettes').append(button)
  }
  restoreTheme()
}

function updatePalettePreview() {
  const weights = (globalThis.localVol && !mode) || heston || gbm || (gir && mode === 0)
  const mono = singleHue
  const duo = themes.slice(12).some(t => t[2][0] === seriesA)
  const time = !globalThis.localVol && !numeraire && !gir && !ref && mode !== 1
  for (const [i, button] of Array.from($('palettes').children).entries()) {
    const [, , [a, b, c]] = themes[i]
    const colors = weights
      ? previewColors(themes[i])
      : time
        ? a + ',' + b
        : a + ' 0 32%,transparent 32% 34%,' + b + ' 34% 66%,transparent 66% 68%,' + c + ' 68% 100%'
    const preview = 'linear-gradient(90deg,' + colors + ')'
    button.style.setProperty('--preview', preview)
    if (a === seriesA) $('palette').style.setProperty('--chip', preview)
  }
  $('paletteHint').textContent = globalThis.localVol
    ? mode
      ? 'The colors identify Heston, local volatility and matched GBM.'
      : 'Color shows annualized local volatility, from low to high.'
    : numeraire
      ? mode
        ? 'Color shows the sign of the adjustment.'
        : 'Colors distinguish the two measures and the reweighted estimate.'
      : heston
        ? hPalette()
        : gbm
          ? gbPalette()
          : weights && duo
            ? 'Left hue below 1, neutral at 1 and right hue above 1'
            : weights && mono
              ? 'Brighter paths carry more weight. The midpoint marks 1.'
              : weights
                ? 'Low weight → 1 → high weight. The scale stays fixed across themes.'
                : ref
                  ? 'Returning paths, paths beyond the barrier and first hits'
                  : time
                    ? 'Surface color follows time from left to right in the preview.'
                    : !gir
                      ? 'Paths, endpoint bars and mean'
                      : mode === 1
                        ? 'Original, transformed and overlap'
                        : 'Drifted paths, reweighted paths and exact density'
}
