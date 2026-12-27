function chapterGuide() {
  const set = (title, body, walk) => {
    $('conceptTitle').textContent = title
    $('intuition').textContent = body
    $('walk').innerHTML = walk
  }
  if (!gir && !ref) {
    set(
      'How random steps become a distribution',
      'Start every path at zero. During an interval of length Δt, drift adds μΔt and the random shock has standard deviation σ√Δt. Independent shocks accumulate, so the center moves linearly while the width grows as the square root of time.',
      `
  <div class=eq>ΔX = μΔt + σ√Δt ε,\u3000 ε ∼ N(0, 1)<br>f(t,x) = exp[−(x − μt)²/(2σ²t)] / (σ√(2πt)),\u3000 t &gt; 0</div>
  <h3>Reading the three views</h3>
  <p>In <strong>Paths</strong>, each bar estimates terminal density as the bin count divided by N times the bin width. The bars and the exact white curve share a horizontal scale. Automatic bounds allow four standard deviations on each side of the mean. A narrower plot range crops the display and keeps every simulation in the statistics.</p>
  <p>In <strong>Density</strong> and <strong>Sculpture</strong>, height is proportional to f(t, x). The same multiplier applies across the surface. Doubling the density doubles the height. Slice color tracks time, and the bright edge marks T.</p>
  <p>Each complete density slice has area one. Sweep σ upward to see it spread out and fall in height. The projected paths on the floor use the same time and position coordinates. Overlapping strokes add light.</p>`
    )
    return
  }
  if (ref) {
    $('formula').innerHTML = 'τ<sub>x</sub> = inf {t ≥ 0 ∣ B(t) = x}'
    $('note').textContent =
      'A hit by time T means τₓ ≤ T. If the path never reaches x, we set τₓ = ∞. At x = 0 we start on the barrier, so τ₀ = 0 and the hit probability is 1.'
    set(
      'First hitting time',
      'Let B be standard Brownian motion starting at B(0) = 0. The first hitting time τₓ records when the path first touches x.',
      `
  <div class="barrierGuide">
   <div class="barrierCases">
    <div>
     <h3>Upper barrier &nbsp; x &gt; 0</h3>
     <p>The path starts below x. By continuity, it hits x by T exactly when its maximum reaches or exceeds x.</p>
     <div class="eq">
      <span>P(τ<sub>x</sub> ≤ T)</span>
      <span>= P(max<sub>0 ≤ t ≤ T</sub> B(t) ≥ x)</span>
      <span>= 2P(B(T) ≥ x)</span>
      <span>= 2Φ(−x / √T)</span>
     </div>
    </div>
    <div>
     <h3>Lower barrier &nbsp; x &lt; 0</h3>
     <p>The path starts above x. By continuity, it hits x by T exactly when its minimum reaches or falls below x.</p>
     <div class="eq">
      <span>P(τ<sub>x</sub> ≤ T)</span>
      <span>= P(min<sub>0 ≤ t ≤ T</sub> B(t) ≤ x)</span>
      <span>= 2P(B(T) ≤ x)</span>
      <span>= 2Φ(x / √T)</span>
     </div>
    </div>
   </div>
   <p>For either barrier and T &gt; 0, the hit probability depends only on the distance |x| from the start. Here Φ is the standard normal cumulative distribution function.</p>
   <div class="eq">P(τ<sub>x</sub> ≤ T) = 2Φ(−|x| / √T)</div>
   <h3>Where does the path finish, given a hit?</h3>
   <p><strong>First hit at time s.</strong> Suppose the path hits x for the first time at <span>0 ≤ s &lt; T</span>. By the strong Markov property, Brownian motion starts afresh at x. The remaining increment is independent of the past and normally distributed with mean zero and variance <span>T − s</span>.</p>
   <div class="eq">B(T) ∣ τ<sub>x</sub> = s &nbsp; ∼ &nbsp; N(x, T − s)</div>
   <p><strong>Hit by time T.</strong> If we know only that the path hit by T, we average over possible hit times. Each normal distribution is centered at x, so the mixture is symmetric around x. The two tails are equal at any distance <span>a ≥ 0</span>.</p>
   <div class="eq"><span>P(B(T) ≥ x + a ∣ τ<sub>x</sub> ≤ T)</span> <span>= P(B(T) ≤ x − a ∣ τ<sub>x</sub> ≤ T)</span></div>
   <p>Set a = 0. Among paths that hit, half finish above the barrier and half finish below it.</p>
   <div class="eq"><span>P(B(T) ≥ x ∣ τ<sub>x</sub> ≤ T)</span> <span>= P(B(T) ≤ x ∣ τ<sub>x</sub> ≤ T) = ½</span></div>
   <p><strong>Why the factor of two?</strong> For x ≠ 0, every path that finishes beyond the barrier must have hit it. Those paths account for half of all hits. The other half hit and return to the starting side.</p>
   <h3>What to watch</h3>
   <p>Dots mark the first hit. Choose <strong>Single path</strong> and rotate through 180° to reflect the path about x after it hits. For example, with x = −1, an endpoint at −0.6 reflects to −1.4. Both are 0.4 from the barrier.</p>
   <div class="eq"><span>B̃(t) = B(t) &nbsp; for t ≤ τ<sub>x</sub></span><br><span>B̃(t) = 2x − B(t) &nbsp; for t &gt; τ<sub>x</sub></span></div>
   <p>Negating the increments after the first hit preserves their law. The plot keeps the original sample for its statistics. The intermediate rotation angles show how the reflection works. They have no effect on the hit count.</p>
   <div class="eq"><span>P(τ<sub>x</sub> ≤ T)</span> <span>= <em class="leftTail">P(B(T) ≤ −|x|)</em></span> <span>+ <em class="rightTail">P(B(T) ≥ |x|)</em></span></div>
   <h3>Why the tail plot keeps the same shape</h3>
   <p>The main chart shows B(t) in its original units. The inset divides the terminal value and both cutoffs by √T. Its height is proportional to the standard normal density φ. As T changes, the cutoffs move while the bell curve stays fixed.</p>
   <div class=eq>U = B(T)/√T ∼ N(0, 1)<br>P(τₓ ≤ T) = P(U ≤ −|x|/√T) + P(U ≥ |x|/√T)</div>
   <p>The opposite tail has the same probability as the paths that hit and return. Their actual endpoints can land anywhere on the starting side of x.</p>
  </div>`
    )
    return
  }
  set(
    'Same paths, different probabilities',
    'Under ℙ the coordinate process B is standard Brownian motion. A positive θ gives more weight to paths with high endpoints. Under the resulting measure ℚ the same coordinate process has drift θ. The path itself can stay in place while its probability changes.',
    `
 <h3>Why the exponential shifts the mean</h3>
 <p>At time t, the likelihood ratio depends only on the endpoint x. Multiplying the original density by this ratio completes a square in the exponent.</p>
 <div class=eq>f<sub>ℙ</sub>(t,x) = exp[−x²/(2t)] / √(2πt)<br>
 f<sub>ℚ</sub>(t,x) = exp[θx − θ²t/2] f<sub>ℙ</sub>(t,x)<br>
 = exp[−(x − θt)²/(2t)] / √(2πt)</div>
 <p>Both densities have variance t. For θ ≠ 0 they agree where the exponent of the likelihood ratio is zero, at x = θt/2. For θ = 0 they coincide everywhere.</p>
 <h3>Illuminated paths</h3>
 <p><strong>Original measure ℙ</strong> gives every path weight one. The bars count endpoints equally and the pale curve shows N(0, T). Sweeping θ leaves this reference distribution unchanged.</p>
 <p><strong>Terminal</strong> colors the whole path using its final weight Z(T). <strong>Dynamic</strong> colors each short segment using Z(t) at its end. A path can be bright halfway through and dim by the finish. At time t the current weight is the conditional expectation of its final weight.</p>
 <div class=eq>Z(t) = 𝔼<sub>ℙ</sub>[Z(T) ∣ ℱ<sub>t</sub>]\u3000\u3000 Z(0) = 1</div>
 <p>At T the two modes agree on every path, even for a single draw. Both use the same normalized Z(T) weights for the endpoint bars and the same exact ℚ curve N(θT, T). More paths help the bars approximate the curve. Read the gradient from low to high. Its center marks Z = 1, where the two measures give equal weight. The color scale compresses log weights. For an isolated stroke, weights ¼ and 4 give approximately equal changes in lightness on opposite sides of 1. Two-color themes use one hue below 1 and another above 1, meeting at neutral gray. A minimum brightness keeps faint single-color paths visible. Overlapping strokes add light. The histogram uses the original weights before this color transform.</p>
 <div class=eq>Color position = ½[1 + tanh(0.42 ln Z)]</div>
 <p>Z = 1 maps to the midpoint. The extremes approach 0 and 1, so doubling a weight need not double the brightness.</p>
 <p>In <strong>Time progression</strong>, keep θ fixed and set the random share to 100% to follow the same paths. New segments light up as T advances. Terminal lighting can recolor earlier segments because Z(T) changes. With hybrid or weighted sampling, the selected paths can change too, as the weights and bar heights are recalculated at each T.</p>
 <h3>Which paths are drawn?</h3>
 <p><strong>Hybrid sampling.</strong> Choose how to rank paths, then set the random share and the minimum percentile. Each eligible path has the same chance of being drawn. We exclude paths already drawn and sample without replacement.</p>
 <p><strong>Individual weight.</strong> With 10,000 simulations and 150 displayed paths, the default split keeps 105 random paths. The 90th percentile leaves the top 1,000 by weight. After removing overlaps with the random draw, we pick 45 from that pool. If too few remain, we include the next highest weights until we have 45. At 100% this recovers the highest-weight selection. At 0% the whole display is random.</p>
 <p><strong>Why the tail flips at zero.</strong> Positive θ favors high endpoints and negative θ favors low ones. Crossing zero reverses the ranking even though each weight changes smoothly. When all weights tie, the display uses a random sample.</p>
 <div class=eq>log Zᵢ(T) − log Zⱼ(T) = θ [Bᵢ(T) − Bⱼ(T)]</div>
 <p><strong>Weighted bar height.</strong> Each path gets the height of its endpoint bar. P99 selects the top 1% of paths by that score, including everyone tied at the cutoff. A single tall bar can contain more than 1% of the paths. Small marks beside the bars show the eligible region. If needed, we add the next tallest bars. P100 starts with the tallest bar. Original lighting ranks the ℙ bars instead.</p>
 <p><strong>Tilt + T + random share.</strong> Choose this preset under Custom sweep. It uses Hybrid sampling with weighted bar height. In 36 seconds at 1×, tilt oscillates three times, the horizon once between 2.5 and 3.0 and the random share twice. The percentile stays fixed. Pause to adjust it.</p>
 <p><strong>Weighted sampling</strong> draws in proportion to Z(T). A path can appear multiple times in the same place. Dynamic lighting still uses Z(t) along each selected path. With equal weights, individual weight and weighted sampling show the original random sample.</p>
 <p>Only the drawing changes. Bars and statistics use the full simulation. In Custom sweep, changing the plot range keeps the same endpoint bins and sampling weights. Terminal bars appear when T lies inside the visible time interval. Time progression reuses the same random numbers as weights change to keep the weighted sample visually stable. You may see different selected paths in the two time modes even when their terminal statistics agree.</p>
 <h3>Density surfaces</h3>
 <p>Time and position lie on the floor. Both densities use a common linear height scale in Overlay. Color distinguishes ℙ from ℚ. Difference plots f<sub>ℚ</sub> − f<sub>ℙ</sub>, with the two colors separating gains from losses. Its signed area at each time is zero.</p>
 <p>The likelihood ratio can span many orders of magnitude, so its surface compresses large values with a logarithm. Here Z is the likelihood ratio and H is the plotted function before fitting the camera.</p>
 <div class=eq>Z = f<sub>ℚ</sub> / f<sub>ℙ</sub>\u3000\u3000 H = ln(1 + Z)\u3000\u3000 Z = exp(H) − 1</div>
 <p>The highlighted intersection corresponds to Z = 1, hence H = ln 2. The original ratio is used for probability calculations.</p>
 <h3>Two routes to the same law</h3>
 <div class=eq>𝔼<sub>ℚ</sub>[g(B(T))] = 𝔼<sub>ℙ</sub>[Z(T)g(B(T))]<br>= 𝔼<sub>ℙ</sub>[g(B(T) + θT)]</div>
 <p><strong>Reweighted paths</strong> keep B fixed and use Z(T) to assign weights. <strong>Drifted paths</strong> add θt to the same draws and give each path equal weight. In <strong>Separate densities</strong>, the same terminal value lines up vertically across both panels. The bars use identical scales and the dashed curve shows the analytical N(θT, T) density in each panel. In <strong>Terminal density overlay</strong>, compare the reweighted bars with the stepped outline of the drifted histogram. At θ = 0 they agree path by path. At large |θ| the weighted estimate may be dominated by a few endpoints.</p>
 <div class=eq>wᵢ = Zᵢ(T) / ∑ⱼ Zⱼ(T)\u3000\u3000 ESS = 1 / ∑ᵢ wᵢ²</div>
 <p>For a bin of width Δx, the reweighted density is the sum of its wᵢ divided by Δx. The drifted density is its count divided by NΔx. The display fits both to one scale. A tall bar can change that scale as θ moves. Off-screen endpoints still contribute to the denominator.</p>
 <p>Effective sample size (ESS) measures weight concentration. Try increasing |θ| at fixed T, then resample to see why the weighted estimate becomes less stable.</p>`
  )
  $('formula').innerHTML =
    'Z(t) = dℚ/dℙ on ℱ<sub>t</sub> = exp[θB(t) − θ²t/2]<br>W<sup>ℚ</sup>(t) = B(t) − θt<br>dB(t) = θ dt + dW<sup>ℚ</sup>(t)'
  $('note').textContent =
    'For constant θ and finite T, Z is a positive martingale with expectation one. Girsanov’s theorem makes W under ℚ a standard Brownian motion. This fixes the sign convention throughout the chapter.'
  $('method').textContent =
    'The normalized terminal weights, means and histograms use the entire sample. The drifted and reweighted estimates share random draws. The density surfaces are analytical and begin at a positive time to avoid the point mass at zero. Histogram heights share a scale that adjusts to the tallest peak. Display brightness never enters a probability calculation.'
}
function syncGView() {
  $('mix').step = flight ? 1 : 5
  syncMix()
  $('pathType').hidden = mode !== 0
  $('surfaceType').hidden = mode !== 1
  const hint = {
    diff: 'Above the floor, ℚ gains density. Below it, ℚ loses density. The gains and losses balance at each time.',
    ratio:
      'Z is the ℚ density divided by the ℙ density. Height uses ln(1 + Z) to compress large ratios. Equal densities give ln 2 ≈ 0.693.'
  }[$('surface').value]
  $('surfaceHint').hidden = !hint
  put($('surfaceHint'), hint || '')
  $('routeType').hidden = mode !== 2
  $('camera').hidden = $('guide').hidden = mode !== 1
  $('limitLabel').hidden = mode === 1 || (mode === 2 && $('route').value !== 'split')
  canvas.style.cursor = mode === 1 ? (panning ? 'move' : 'grab') : 'default'
}
function measureSample(values, T, d, freq) {
  const root = Math.sqrt(T),
    shift = d * T,
    weights = new Float64Array(values.length)
  const correction = (d * shift) / 2
  let total = 0,
    ss = 0,
    mean = 0,
    raw = 0,
    count = 0
  for (let i = 0; i < values.length; i++) {
    const b = values[i] * root,
      z = d === 0 ? 1 : Math.exp(d * b - correction)
    const m = freq ? freq[i] : 1
    // An endpoint group represents m independent draws. Its contribution to
    // the ESS denominator is m * z², not the square of the group's weight.
    const mass = m * z
    weights[i] = mass
    total += mass
    ss += mass * z
    mean += mass * b
    raw += m * b
    count += m
  }
  return { weights, total, weighted: mean / total, direct: raw / count + shift, ess: (total * total) / ss }
}
// Keep the statistical grid at its original width. Changing the visible
// domain must never change a bin score, a simulation weight or a path draw.
function girPlotRange(R, Tm) {
  const showTime = mode !== 2 || $('route').value === 'split'
  if (!plotCustom('state') && !(showTime && plotCustom('time'))) return
  const [lo, hi] = plotBounds('state', -R, R)
  const [tMin, tMax] = showTime ? plotBounds('time', 0, Tm) : [0, Tm]
  return { lo, hi, tMin, tMax }
}
function drawG(c, w, h) {
  const T = v.T,
    d = v.tilt,
    root = Math.sqrt(T),
    shift = d * T,
    k = $('pick').value
  const fit = flight?.fit
  const Tm = fit?.horizon ?? (flight ? customRange('T')[1] : gbProgress || k === 'T' ? spec.T[2] : T)
  const dm =
    fit?.maxTilt ?? (flight ? Math.max(...customRange('tilt').map(Math.abs)) : k === 'tilt' ? 3 : Math.abs(d))
  const lighting = $('weight').value,
    equal = mode === 0 && lighting === 'equal'
  const R = fit?.R ?? 3.6 * Math.sqrt(Tm) + (gbProgress && equal ? 0 : dm * Tm)
  const range = girPlotRange(R, Tm)
  const { lo, hi, tMin, tMax } = range || { lo: -R, hi: R, tMin: 0, tMax: Tm }
  const shown = Math.min(N, limit)
  const law = equal ? 'ℙ' : 'ℚ',
    center = equal ? 0 : shift
  put(
    $('sample'),
    ($('limitLabel').hidden ? '' : shown + ' drawn out of ') + N.toLocaleString('en-US') + ' simulated'
  )
  put(
    $('live'),
    flight ? flightLabel() : k === 'count' ? 'N = ' + N.toLocaleString('en-US') : 'θ = ' + axisNumber(d)
  )
  put(
    $('step'),
    flight
      ? 'Custom ranges active'
      : k === 'count'
        ? mode === 1
          ? 'N changes the sample. Exact density surfaces stay fixed.'
          : countHint
        : spec[k][1] + ' to ' + spec[k][2] + ' with fixed scale and draws'
  )
  if (mode === 1) {
    stats(
      ['Mean under ℙ', '0.00', seriesA],
      ['Mean under ℚ', fmt(shift), seriesB],
      ['Std. dev. under both', fmt(root)],
      ['Intersection at T', d === 0 ? 'All x' : fmt(shift / 2), accent]
    )
    return drawSurfaces(c, w, h, T, d, Tm, dm, R, range)
  }
  const history = gbProgress ? gbHistory(T) : null,
    values = history?.z || ends
  const a = measureSample(values, T, equal ? 0 : d, extra?.freq)
  if (mode === 0)
    stats(
      [equal ? 'Sample mean under ℙ' : 'Weighted mean under ℚ', fmt(a.weighted), '#9ab4d9'],
      ['Mean under ' + law, fmt(center)],
      ['Exact std. dev.', fmt(root)],
      ['Effective paths', a.ess.toLocaleString('en-US', { maximumFractionDigits: 1 })]
    )
  else
    stats(
      ['Reweighted mean', fmt(a.weighted), seriesB],
      ['Drifted mean', fmt(a.direct), seriesA],
      ['Target mean', fmt(shift), accent],
      ['Effective paths', a.ess.toLocaleString('en-US', { maximumFractionDigits: 1 })]
    )
  const bins = 84,
    left = new Float64Array(bins),
    right = mode === 2 ? new Float64Array(bins) : null,
    bw = (2 * R) / bins
  const byBar = mode === 0 && $('selection').value === 'hybrid' && $('criterion').value === 'bars'
  const chart = byBar ? { heights: left, bin: new Int16Array(values.length) } : null
  for (let i = 0; i < values.length; i++) {
    const b = values[i] * root,
      j = Math.floor((b + R) / bw)
    if (chart) chart.bin[i] = j >= 0 && j < bins ? j : -1
    if (j >= 0 && j < bins) left[j] += a.weights[i] / a.total / bw
    if (right) {
      const l = Math.floor((b + shift + R) / bw)
      if (l >= 0 && l < bins) right[l] += (extra ? extra.freq[i] : 1) / N / bw
    }
  }
  const target = x => pdf((x - center) / root) / root
  const peak =
    Math.max(
      ...left,
      mode === 2 ? Math.max(...right) : 0,
      pdf(0) / Math.sqrt(flight ? customRange('T')[0] : gbProgress || k === 'T' ? spec.T[1] : T)
    ) * 1.06
  if (mode === 2 && $('route').value !== 'split') {
    return routeDensities(c, w, h, R, peak, left, right, target, $('route').value === 'hist', range)
  }
  const visible =
    mode === 0
      ? selectedPaths($('selection').value, shown, equal ? 0 : d, a, chart, history)
      : girRandomPaths(history, shown)
  const last = history ? Math.ceil(n * T) : n,
    dt = history ? 1 / n : T / n,
    amplitude = history ? 1 : root
  const stacked = mode === 2 && w < 760 && h >= 270
  function panel(ox, oy, W, H, direct) {
    c.save()
    c.translate(ox, oy)
    c.beginPath()
    c.rect(0, 0, W, H)
    c.clip()
    const px = (W * (mode === 2 ? 0.66 : 0.75) - 40) / (tMax - tMin)
    const X = t => 40 + (t * T - tMin) * px,
      Y = y => H * 0.5 + 4 - ((y - (hi + lo) / 2) * (H - 78)) / (hi - lo)
    if (mode === 2) {
      const title = direct ? 'Drifted paths' : 'Reweighted paths'
      const formula = direct ? 'D(t) = B(t) + θt' : 'B(t) with Z(T)'
      c.save()
      c.font = '600 12px system-ui'
      label(c, 40, 18, title, blend(direct ? seriesA : seriesB, '#ffffff', 0.26))
      if (W >= 285) {
        c.font = '11px monospace'
        c.textAlign = 'right'
        label(c, W - 10, 18, formula)
      }
      c.restore()
    }
    if (mode === 0) {
      const kind = $('selection').value,
        flat = equal || d === 0,
        top = hybridCount(shown)
      const side = d > 0 ? 'upper' : 'lower'
      const desc = byBar
        ? chart.selected
          ? shown - top + ' random + ' + top + ' peak above P' + cutoffUnits() / 1000
          : 'Random sample'
        : flat
          ? 'Random with equal weights'
          : kind === 'weighted'
            ? 'Weighted by Z(T)'
            : top === 0 || !cutoffUnits()
              ? 'Random sample'
              : shown - top + ' random + ' + top + ' ' + side + ' tail beyond P' + cutoffUnits() / 1000
      const counts =
        shown +
        (kind === 'weighted' && !flat ? ' draws' : ' drawn') +
        ' from ' +
        N.toLocaleString('en-US') +
        ' simulated'
      c.save()
      c.font = '11px monospace'
      c.textAlign = 'right'
      c.fillStyle = '#d1d9ed'
      c.fillText(desc, W - 12, 14, W - 60)
      c.fillStyle = '#a8b3d0'
      c.fillText(counts, W - 12, 29, W - 60)
      c.restore()
    }
    if (range) {
      c.save()
      c.beginPath()
      c.rect(40, Y(hi), W - 40, Y(lo) - Y(hi))
      c.clip()
    }
    for (let j = -2; j <= 2; j++) {
      const y = range ? lo + ((j + 3) * (hi - lo)) / 6 : (j * R) / 3
      line(
        c,
        [
          [40, Y(y)],
          [W - 12, Y(y)]
        ],
        Math.abs(y) > 1e-12 ? '#20273d' : '#4b5875'
      )
    }
    for (let j = 0; j <= 4; j++) {
      const x = X((tMin + (j * (tMax - tMin)) / 4) / T)
      line(
        c,
        [
          [x, 36],
          [x, H - 29]
        ],
        '#252e46'
      )
    }
    if (range) {
      c.save()
      c.beginPath()
      c.rect(40, Y(hi), (tMax - tMin) * px, Y(lo) - Y(hi))
      c.clip()
    }
    const uniform = direct || (mode === 0 && lighting === 'equal'),
      dynamic = mode === 0 && lighting === 'dynamic'
    const step = dynamic ? (shown > 350 ? 16 : 8) : last
    const alpha = Math.min(1, Math.sqrt(130 / shown))
    const mono = singleHue && !direct ? monoOpacities(shown) : null
    c.globalCompositeOperation = 'lighter'
    for (let i = 0; T >= tMin && i < shown; i++) {
      const { p, end: tip } = visible[i]
      for (let j = 0; j < last; j += step) {
        const end = Math.min(last, j + step),
          time = end === last ? T : end * dt
        const value = history && end === last ? tip : amplitude * p[end]
        const L = uniform ? 0 : d * (value - 0.5 * d * time)
        const tone = Math.round(40 + 40 * Math.tanh(L * 0.42))
        c.strokeStyle = direct ? seriesA : lightPalette[tone]
        c.globalAlpha = mono ? mono[tone] : alpha * (0.035 + 0.72 / (1 + Math.exp(1.1 - L)))
        c.lineWidth = mono ? 0.85 : tone > 65 ? 1.55 : 0.85
        c.beginPath()
        for (let l = j; l <= end; l++) {
          const t = l === last ? T : l * dt,
            b = history && l === last ? tip : amplitude * p[l]
          c.lineTo(40 + (t - tMin) * px, Y(direct ? b + d * t : b))
        }
        c.stroke()
      }
    }
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
    if (range) c.restore()
    if (!range || (T >= tMin - 1e-12 && T <= tMax + 1e-12)) {
      const scale = (W * (mode === 2 ? 0.3 : 0.21)) / peak,
        arr = direct ? right : left
      let ink
      if (mode === 0) {
        ink = c.createLinearGradient(X(1), 0, X(1) + W * 0.21, 0)
        for (const [t, color] of endpointInk) ink.addColorStop(t, color)
      }
      c.fillStyle = mode === 0 ? ink : (direct ? seriesA : seriesB) + 'bc'
      const binHeight = Y(0) - Y(bw),
        gap = mode === 0 ? binHeight * (binHeight >= 6 ? 0.4 : 0.32) : binHeight * 0.19
      for (let i = 0; i < bins; i++)
        c.fillRect(X(1), Y(-R + (i + 1) * bw) + gap / 2, scale * arr[i], binHeight - gap)
      if (chart?.selected) {
        c.fillStyle = seriesB
        for (const i of chart.selected)
          c.fillRect(X(1) - 3, Y(-R + (i + 1) * bw) + gap / 2, 2, binHeight - gap)
      }
      line(
        c,
        Array.from({ length: 260 }, (_, i) => {
          const x = range ? lo + ((hi - lo) * i) / 259 : R * (i / 129.5 - 1)
          return [X(1) + scale * target(x), Y(x)]
        }),
        mode === 0 ? endpointCurve : accent,
        mode === 0 ? 1.1 : 1.75
      )
    }
    if (range) c.restore()
    pathAxes(c, W, H, X, Y, R, T, direct ? 'D' : 'B', range)
    c.restore()
  }
  if (mode === 0) {
    panel(0, 0, w, h, false)
    const key = 'illumination-' + lighting
    if (lastLegend !== key) {
      lastLegend = key
      const scale = equal
        ? '<span>All path weights = 1</span>'
        : '<span class="lightScale">Path weight ' +
          (lighting === 'dynamic' ? 'Z(t)' : 'Z(T)') +
          '<span class="ramp"><span>0.25</span><span>1</span><span>4</span></span></span>'
      $('key').innerHTML =
        scale +
        '<span class="endKey"><span class="bars">' +
        (equal ? 'Original' : 'Weighted') +
        ' endpoints under ' +
        law +
        '</span><span class="exact">Exact ' +
        law +
        '</span></span>'
    }
  } else {
    const W = stacked ? w : w / 2,
      H = stacked ? h / 2 : h
    panel(0, 0, W, H, false)
    panel(stacked ? 0 : W, stacked ? H : 0, W, H, true)
    line(
      c,
      stacked
        ? [
            [0, H],
            [w, H]
          ]
        : [
            [W, 0],
            [W, h]
          ],
      '#454661'
    )
    legend([seriesB, 'Reweighted paths'], [seriesA, 'Drifted paths'], [accent, 'Exact ℚ'])
  }
}
// Keep the same analytical slices and include the exact cut faces. The
// intersection at x=θt/2 can enter and leave between two scheduled slices.
function girSurfaceTimes(T, d, sliceRate, range) {
  const steps = gbProgress ? Math.ceil(T * sliceRate - 1e-10) - 1 : 60
  const times = Array.from({ length: steps + 1 }, (_, i) =>
    gbProgress ? (i === steps ? T : (i + 1) / sliceRate) : (T * (1 + (31 * i) / steps)) / 32
  )
  if (!range) return times
  const start = Math.max(times[0], range.tMin),
    end = Math.min(T, range.tMax)
  if (end < start) return []
  const visible = times.filter(t => t > start && t < end)
  visible.push(start)
  if (start !== end) visible.push(end)
  if (d)
    for (const x of [range.lo, range.hi]) {
      const t = (2 * x) / d
      if (t > start && t < end) visible.push(t)
    }
  return [...new Set(visible)].sort((a, b) => a - b)
}
function drawSurfaces(c, w, h, T, d, Tm, dm, R, range) {
  const { lo, hi, tMin, tMax } = range || { lo: -R, hi: R, tMin: 0, tMax: Tm }
  const kind = $('surface').value,
    ratio = kind === 'ratio',
    diff = kind === 'diff',
    both = kind === 'both'
  const A = Math.cos(yaw),
    B = Math.sin(yaw),
    C = Math.cos(pitch),
    S = Math.sin(pitch)
  const fit = flight?.fit
  const width = fit ? sweepFootprint(1.32, 0.82) : 1.32 * Math.abs(A) + 0.82 * Math.abs(B)
  const depth = fit ? sweepFootprint(0.82, 1.32) : 1.32 * Math.abs(B) + 0.82 * Math.abs(A)
  const up = diff ? 0.68 : 0.88,
    down = diff ? 0.68 : 0
  const roomX = (w - (fit && w < 500 ? 64 : 92)) / (2 * width)
  const top = elevationExtent(depth, up, down),
    bottom = elevationExtent(depth, down, up)
  const roomY = (h - (fit && h < 250 ? 42 : 64)) / (top + bottom)
  const sx = zoom * Math.min(roomX, roomY * (fit ? 1.62 : 1)),
    sy = zoom * Math.min(roomY, roomX * (fit ? 1.2 : 1))
  const X = w * (0.5 + panX),
    Y = h * (0.5 + panY) + (sy * (top - bottom)) / 2
  const proj = (t, x, z = 0) => {
    const u = ((t - tMin) / (tMax - tMin) - 0.5) * 2.64,
      v = (-(x - (hi + lo) / 2) / ((hi - lo) / 2)) * 0.82
    return [X + sx * (A * u - B * v), Y + sy * (S * (B * u + A * v) - C * z)]
  }
  const soft = y => (y > 40 ? y : Math.log1p(Math.exp(y)))
  // Fixed dates and one height scale keep completed slices in place.
  const sliceRate = 24,
    first = gbProgress
      ? 1 / sliceRate
      : (flight ? customRange('T')[0] : $('pick').value === 'T' ? 0.1 : T) / 32
  const factor = ratio
    ? up / soft(dm * Math.max(R, Math.abs(lo), Math.abs(hi)))
    : diff
      ? up / (0.242 * Math.max(dm, 0.1))
      : (up * Math.sqrt(first)) / pdf(0)
  const times = girSurfaceTimes(T, d, sliceRate, range),
    steps = times.length - 1
  const goldLine = [],
    cols = 96,
    mask = curveMask(w, h)
  for (let j = 0; j <= 10; j++) {
    const x = range ? lo + (j * (hi - lo)) / 10 : R * (j / 5 - 1),
      t = tMin + ((tMax - tMin) * j) / 10
    line(c, [proj(tMin, x), proj(tMax, x)], Math.abs(x) < 1e-12 ? '#657197' : '#27304a')
    line(c, [proj(t, lo), proj(t, hi)], '#27304a')
  }
  const types = both ? ['p', 'q'] : [kind]
  for (const type of types) {
    const q = type === 'q',
      base = q ? seriesB : seriesA
    const rails = []
    for (let j = 0; j <= steps; j++) {
      const index = S * B < 0 ? steps - j : j
      const t = times[index],
        s = Math.sqrt(t),
        m = d * t,
        cross = m / 2,
        mu = q ? m : 0
      if (type === types[0] && (!range || (cross >= lo - 1e-12 && cross <= hi + 1e-12))) {
        goldLine.push(proj(t, cross, factor * (ratio ? Math.LN2 : diff ? 0 : pdf(cross / s) / s)))
      }
      for (const side of diff ? [-1, 1] : [0]) {
        const color = ratio ? seriesB : diff ? (side * d > 0 ? seriesB : seriesA) : base
        // Intersect each signed half of a difference slice separately so its
        // color cannot cross x=θt/2. Sample the exact density at the trimmed edges.
        const pts = [],
          reach = Math.abs(cross) + 3.6 * s
        let start = lo,
          end = hi
        if (range && !ratio) {
          start = Math.max(lo, diff ? cross + (side < 0 ? -reach : 0) : mu - 3.6 * s)
          end = Math.min(hi, diff ? cross + (side > 0 ? reach : 0) : mu + 3.6 * s)
          if (start >= end) continue
          if (side < 0) [start, end] = [end, start]
        }
        for (let i = 0; i <= cols; i++) {
          const r = i / cols,
            z = (r - 0.5) * 7.2
          const x = range
            ? start + r * (end - start)
            : ratio
              ? R * (2 * r - 1)
              : diff
                ? cross + side * r * reach
                : mu + s * z
          const f = ratio
            ? soft(d * (x - cross))
            : diff
              ? (pdf((x - m) / s) - pdf(x / s)) / s
              : pdf(range ? (x - mu) / s : z) / s
          const point = proj(t, x, f * factor)
          pts.push(point)
          if (i % 8 === 0) (rails[i + (side + 1) * 100] ??= []).push(point)
        }
        mask.add(pts)
        c.globalAlpha = j === 0 || j === steps ? 0.98 : 0.48
        line(c, pts, color, j === 0 || j === steps ? 1.8 : 0.85)
        if (!ratio) {
          c.globalAlpha = 0.047
          if (range) {
            c.lineTo(...proj(t, end))
            c.lineTo(...proj(t, start))
          }
          c.fillStyle = color
          c.fill()
        }
      }
    }
    c.globalAlpha = 0.32
    for (const [index, rail] of rails.entries())
      if (rail) {
        const gain = index < 100 ? d < 0 : d > 0
        line(c, rail, ratio ? accent : diff ? (gain ? seriesB : seriesA) : base, 0.8)
      }
    c.globalAlpha = 1
  }
  floorLabels(c, w, h, {
    at: x => proj(tMin, x),
    lo,
    hi,
    symbol: 'B',
    T,
    end: proj(T, lo),
    mask,
    height: {
      name: ratio ? 'ln(1 + Z)' : diff ? 'Density change' : 'Density',
      density: !ratio,
      rise: -sy * C * up
    },
    timeEdge: proj(tMax, lo),
    ...(range ? { tMin, tMax } : {})
  })
  if (!both && !diff && !ratio)
    return legend([kind === 'p' ? seriesA : seriesB, kind === 'p' ? 'ℙ density' : 'ℚ density'])
  if (d !== 0 && goldLine.length) {
    c.shadowBlur = 9
    c.shadowColor = accent
    line(c, goldLine, accent, 2)
    c.shadowBlur = 0
    for (const point of [goldLine[0], goldLine.at(-1)]) dot(c, point, accent, 3)
  }
  const mark = [accent, d === 0 ? 'ℙ = ℚ everywhere' : 'Z = 1 at x = θt/2']
  if (ratio) legend([seriesB, 'ln(1 + Z)'], mark)
  else if (diff) legend([seriesB, 'Density gained'], [seriesA, 'Density lost'], mark)
  else legend([seriesA, 'ℙ density'], [seriesB, 'ℚ density'], mark)
}

// Both rows use identical bin edges, position scale and density scale.
function routeDensities(c, w, h, R, peak, left, right, target, overlay, range) {
  const { lo, hi } = range || { lo: -R, hi: R }
  const bins = left.length,
    x0 = w < 420 ? 38 : 49,
    x1 = w - 24
  const rows = overlay ? 1 : 2,
    step = (h - 34) / rows
  const X = x => x0 + (x1 - x0) * (range ? (x - lo) / (hi - lo) : 0.5 + x / (2 * R))
  const start = X(-R),
    dx = ((x1 - x0) / bins) * ((2 * R) / (hi - lo))
  const ticks = w < 510 ? 4 : 8
  c.save()
  c.font = '11px monospace'
  for (let row = 0; row < rows; row++) {
    const top = row * step + (overlay ? 10 : h < 190 ? 22 : 32),
      bottom = (row + 1) * step - 5
    const Y = y => bottom - ((bottom - top) * y) / peak
    const col = row ? seriesA : seriesB
    c.textAlign = 'left'
    c.font = '600 13px system-ui'
    if (!overlay)
      label(c, x0, top - 9, row ? 'Drifted paths' : 'Reweighted paths', blend(col, '#ffffff', 0.26))
    c.font = '11px monospace'
    c.textAlign = 'right'
    if (!overlay && w > 350) label(c, x1, top - 9, row ? 'B(T) + θT' : 'B(T) with Z(T)')
    for (let j = 0; j <= 2; j++) {
      const y = (peak * j) / 2
      if (j !== 1) label(c, x0 - 7, Y(y) + 4, tickNumber(y))
      line(
        c,
        [
          [x0, Y(y)],
          [x1, Y(y)]
        ],
        j ? '#242c42' : '#49526c'
      )
    }
    c.textAlign = 'center'
    for (let j = 0; j <= ticks; j++) {
      const x = range ? lo + (j * (hi - lo)) / ticks : R * ((2 * j) / ticks - 1)
      line(
        c,
        [
          [X(x), top],
          [X(x), bottom]
        ],
        Math.abs(x) < 1e-12 ? '#36405b' : '#1d263d'
      )
      if (row === rows - 1 && (j === 0 || j === ticks)) label(c, X(x), bottom + 15, tickNumber(x))
    }
    if (range) {
      c.save()
      c.beginPath()
      c.rect(x0, top, x1 - x0, bottom - top)
      c.clip()
    }
    const arr = row ? right : left
    const fill = c.createLinearGradient(0, top, 0, bottom)
    fill.addColorStop(0, col + 'e0')
    fill.addColorStop(1, col + '45')
    const gap = Math.min(2, dx * 0.18)
    for (let i = 0; i < bins; i++) {
      if (!arr[i]) continue
      const x = start + i * dx + gap / 2,
        y = Y(arr[i])
      c.fillStyle = fill
      c.fillRect(x, y, dx - gap, bottom - y)
      c.fillStyle = col
      c.fillRect(x, y, dx - gap, Math.min(2, bottom - y))
    }
    if (overlay) {
      const outline = []
      for (let i = 0; i < bins; i++) {
        const y = Y(right[i])
        outline.push([start + i * dx, y], [start + (i + 1) * dx, y])
      }
      line(c, outline, '#050915', 4)
      line(c, outline, seriesA, 2.4)
      for (let i = 0; i < bins; i++)
        if (Y(right[i]) < bottom - 2)
          dot(c, [start + (i + 0.5) * dx, Y(right[i])], seriesA, Math.min(2.7, dx * 0.28))
    }
    const curve = Array.from({ length: 501 }, (_, i) => {
      const x = range ? lo + ((hi - lo) * i) / 500 : R * (i / 250 - 1)
      return [X(x), Y(target(x))]
    })
    c.setLineDash([6, 4])
    line(c, curve, '#050915aa', 3.5)
    line(c, curve, '#f5f7ff', 1.6)
    c.setLineDash([])
    if (range) c.restore()
  }
  label(c, (x0 + x1) / 2, h - 3, 'Terminal position at ' + horizonLabel(v.T))
  c.restore()
  const key = 'route-density-' + overlay
  if (lastLegend !== key) {
    lastLegend = key
    $('key').innerHTML =
      '<span class="routeBar" style="--ink:' +
      seriesB +
      '">Reweighted paths</span><span class="' +
      (overlay ? 'routeStep' : 'routeBar') +
      '" style="--ink:' +
      seriesA +
      '">Drifted paths</span><span class="routeExact">Exact ℚ density</span>'
  }
}
