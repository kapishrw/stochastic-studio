// The view changes the explanation, never the model. Slider and sweep updates
// only patch the numeric fields, so the lesson stays put while a sweep runs.
// Concepts can show any plot guide without switching the active plot.
// The per-tab representation and shared settings come from the same hState.
function hConditionalGuide(index = mode) {
  const kind = hState.kind[index]
  const reverse = hState.reverse
  const [given, outcome, c, d] = reverse ? ['price', 'variance', 'S', 'V'] : ['variance', 'price', 'V', 'S']
  const at = c + '<sub>T</sub>',
    result = d + '<sub>T</sub>'
  const opening = `<strong>${reverse ? 'Variance given price' : 'Price given variance'}.</strong> Suppose you know the terminal ${given} ${at}. Which values of the terminal ${outcome} ${result} are likely?`
  const insight = reverse
    ? 'With negative ρ, look for a shift toward higher variance at low prices. As ρ turns positive, check the high-price end instead.'
    : 'With negative ρ, higher variance tends to shift prices lower. At ρ = 0 the conditional mean price is constant in the model, yet the spread can still change. Sampling and smoothing can make the estimated means differ.'
  const area = `Open <strong>Probability in a ${outcome} range</strong> to shade a specific interval. Statistics then reports the area under each fitted curve between your limits. Close the range to restore the usual statistics.`
  if (kind === 'compare') {
    const groups = hState.groups
      ? `Rank paths by ${given}. The three curves pool the bottom 10%, the middle 10% (45th to 55th percentiles) and the top 10%. The Studio smooths the ${outcome} values within each group and gives every curve area one. Paths tied at a boundary share its weight.`
      : `The three curves show ${outcome} at the 10th, 50th and 90th percentiles of ${given}. Each curve represents a single ${given} level. Switch to <strong>Groups</strong> to pool a range of levels.`
    return `${opening}</p><p>${groups}</p><p>The dashed <strong>Marginal</strong> curve uses all paths. <strong>Mean</strong> marks the average for each conditional curve.</p><p>${area}</p><p>${insight}`
  }
  const choice =
    kind === 'slice' && hState.interval
      ? `<strong>Interval</strong> keeps paths with terminal ${given} strictly between your two limits. The Studio smooths the ${outcome} values in those pairs to draw a density once at least 20 paths qualify.`
      : hState.levelMode
        ? `<strong>Fixed value</strong> keeps the same ${given} as you vary the horizon or model parameters. A level far into the tails may have too little support for a reliable slice.`
        : `<strong>Percentile</strong> follows a rank in the simulated ${given} distribution. P50 follows the median. Choose <strong>Fixed value</strong> to hold the ${given} itself constant.`
  const guide =
    kind === 'slice'
      ? `The horizontal axis shows ${outcome} and the vertical axis shows conditional density. The <strong>Middle 80%</strong> spans the 10th to 90th percentiles of this conditional distribution. Compare with <strong>Marginal</strong> to see the distribution across all paths. <strong>Mean</strong> marks the conditional average.</p><p>${area} A custom range replaces the middle 80% shading.`
      : `The highlighted curve cuts the surface at the selected ${given}. Across ${outcome} values, each complete conditional density has area one. A tall peak can appear even at a rare ${given} level. <strong>Mean</strong> traces the conditional average along the surface.`
  return `${opening}</p><p>${guide}</p><p>${choice}</p><p>${insight}`
}
function hViewGuide(index = mode) {
  if (index === 5)
    return 'The upper plot compares two estimates of the same European call price with the dashed constant-volatility GBM benchmark. The lower plot subtracts GBM from each estimate. Above zero, the Heston estimate is higher.</p><p>Move the strike K to compare the two 95% sampling bands. The small vertical bars straddle the strike marker so you can see both intervals at the same K. Use the two checkboxes to isolate either band.'
  if (index === 4) return hConditionalGuide(index)
  const vol = index < 3 && hState.vol,
    unit = vol ? 'volatility' : 'variance'
  const gold = vol ? 'RMS volatility √E[Vₜ]' : 'expected variance E[Vₜ]'
  const green = vol ? 'long-run RMS volatility √θ' : 'long-run variance θ'
  const spread = vol
    ? 'The heights now measure volatility √Vₜ. The spread calculations in Mean reversion and dispersion still refer to variance Vₜ.'
    : 'At a fixed time t, compare the heights of the paths. Their spread estimates SD(Vₜ).'
  const rms = vol
    ? '</p><p>Set V₀ = θ = 0.04 and raise ξ. The theoretical root mean square (RMS) volatility stays at 20%. In Statistics, compare the sample mean volatility with the sample RMS as the paths spread.'
    : ''
  const band = vol
    ? '</p><p>Switch to <strong>Variance</strong> to enable the ±1 SD band.'
    : '</p><p><strong>±1 SD</strong> draws dashed edges one standard deviation above and below the gold mean, E[Vₜ] ± SD(Vₜ). The exact CIR moments set the width, independent of how many paths you draw. The lower edge can fall below zero and out of view. The fraction of paths inside can differ from 68%.' +
      '</p><p>Play <strong>Spread and reversion</strong> under Custom sweep. Compare the distance from the mean to either edge at the same time t. At one year it falls from 0.03164 at κ = 0.5 to 0.01581 at κ = 8.'
  const bins = hState.bins
    ? 'At T, the bars show the fraction of all simulations in each bin. The lilac curve shows the CIR probability of the same bin. Both use the largest bin probability as their scale.' +
      (vol ? ' Taking square roots changes bin widths and preserves probabilities.' : '') +
      ' Bins appear only when the time range includes T.'
    : 'Turn on Terminal bins to compare the simulated distribution at T with the CIR law.'
  const correlation =
    'Play <strong>Correlation only</strong> to vary ρ while holding the other parameters fixed. Follow the high-variance end of the distribution. It tends toward lower prices for negative ρ and higher prices for positive ρ. At ρ = 0 the points can still fan out. The sample correlation of terminal prices and variances can differ from the shock correlation ρ.'
  return {
    paths: `Time runs along the floor and ${unit} is the height. Depth separates paths by index. The order is arbitrary. ${spread}</p><p>The gold surface shows ${gold} and the green plane marks ${green}. With one path, both appear as lines. Color tracks √Vₜ up to 60%. Set ξ to zero, then raise it to see the paths spread around the same reference.${rms}`,
    hist: `In 2D Paths, each simulation shows ${unit} against time. The gold curve shows ${gold} and the dashed green line marks ${green}. Color tracks √Vₜ up to 60%.${rms}${band}</p><p>${bins}`,
    surface: `Each slice uses the CIR probability in a bin divided by its width in ${unit}. Changing the sample size affects the statistics only. At ξ = 0 the surface becomes a single curve. On the floor, gold shows ${gold} and green marks ${green}.${rms}`,
    pair: `Trace a price path above and follow its ${unit} below. Color in both panels follows √Vₜ and saturates at 60%. Gold shows expected price above and ${gold} below. Green marks ${green}.</p><p>Sweep ρ while watching the same path. The price changes while its variance history stays fixed. Look for larger price moves during periods of high volatility.`,
    joint: `Time t runs along the first axis in years, price Sₜ along the second and ${vol ? 'volatility σₜ = √Vₜ' : 'variance Vₜ'} up the third. The white dot marks the common starting point. Color tracks √Vₜ and saturates at 60% volatility.</p><p>Tap a path and turn on its projections. Sweep ρ to see the price change while the time × ${unit} projection stays fixed. ${spread}`,
    mesh: `${correlation}</p><p>Switch to <strong>Cloud + contours</strong> to inspect the same pairs. The ridge can curve because paths with the same terminal variance can have different integrated variances. As |ρ| rises, less independent noise can make the ridge sharper even while prices spread out. Compare the width and tilt of the contours across frames. The expected price S₀ exp[(r − δ)T] stays fixed.`,
    cloud: `Each point shows a terminal price S<sub>T</sub> horizontally and variance V<sub>T</sub> vertically. Color shows terminal volatility √V<sub>T</sub> up to 60%. Trace one, then switch to Paired paths to see how it got there.</p><p>${correlation}</p><p>Turn on <strong>Marginals</strong>. Watch the price histogram above the cloud change while the variance histogram on the right stays fixed. Each histogram scales its largest visible bin to fill the available width or height.</p><p>Contours mark 5%, 15%, 35% and 65% of the estimated joint density peak. Switch to <strong>Density surface</strong> to see these levels as heights. At ξ = 0 all variances coincide, so correlation is undefined.`
  }[hState.kind[index]]
}
function hRangeGuide(index = mode) {
  const kind = hState.kind[index]
  const tails =
    index >= 4 || kind === 'surface'
      ? ''
      : `<p><strong>Fit tails</strong> expands automatic axes to include ${index === 3 ? 'all terminal pairs' : 'all simulated endpoints and the paths drawn'}. Fixed limits take priority over Fit tails and tracing.</p>`
  return `<details class="hRange"><summary><span>Plot range${tails ? ' and Fit tails' : ''}</span></summary><div>
  <p>In <strong>Custom sweep</strong>, use <strong>Plot range</strong> to set the visible part of each axis. Relative limits use percentages of the automatic range for the full loop. Absolute limits use axis units. ${index === 4 ? 'Cropping changes the visible window. Conditional moments use the full density estimate before cropping.' : 'All N simulations still count in the statistics.'}</p>
  ${tails}
 </div></details>`
}
function hDensityGuide(index = mode) {
  const kind = hState.kind[index]
  if (index === 4) {
    if (kind !== 'conditional') return ''
    return `<div class="hDensityGuide">
   <h3>How is conditional density mapped to height?</h3>
   <p>Let g be the conditional density. Height and color use the same reference peak g<sub>max</sub> across all slices in a frame. Vertical ticks give g.</p>
   <div class="eq hParts"><span>Z = √(g / g<sub>max</sub>)</span><span>g = g<sub>max</sub> Z²</span></div>
   <p>At half height, the density is one quarter of the peak. To measure probability, integrate g across the outcome interval. The square root only changes the display.</p>
  </div>`
  }
  const mesh = kind === 'mesh'
  if (!mesh && kind !== 'surface') return ''
  return `<div class="hDensityGuide">
  <h3>How is density mapped to height?</h3>
  <p>${mesh ? 'The floor coordinates are terminal price S<sub>T</sub> and terminal variance V<sub>T</sub>. Smoothing the simulated pairs gives an estimate f(s, v) of their joint density. The third coordinate Z is the scaled height.' : 'For each time t the CIR law gives the density f of the selected variable. The third coordinate Z is the scaled height.'} Here f<sub>max</sub> is the largest density on the full grid in this frame, before cropping.</p>
  <div class="eq hParts"><span>Z = √(f / f<sub>max</sub>)</span><span>f = f<sub>max</sub> Z²</span></div>
  <p>Dividing by the peak puts every frame on a 0 to 1 scale. The square root lifts the tails. If f<sub>max</sub> = 8 and f = 2, then Z = √(2/8) = 0.5. At Z = 0.5 the density is one quarter of the peak.</p>
  <p>During a sweep, height and surface color show Z. The vertical ticks give the underlying density f. With the full height visible, the top tick gives the peak. If you set Height Z to 0–0.5, the top tick gives 25% of that peak. Cropping the surface keeps the same reference peak.${mesh ? ' Contours mark 5%, 15%, 35% and 65% of the peak density. At ξ = 0 all pairs share one variance, so correlation is undefined and only the points are shown.' : ''}</p>
 </div>`
}
function hLesson() {
  const single = mode === 0,
    vol = mode < 3 && hState.vol
  const panel = $('hNotes')
  const expanded = panel.querySelector('.hMethod')?.open
  const rangeOpen = panel.querySelector('.hRange')?.open
  const state = `<div>
  <h3>Variance</h3>
  <div class="eq">dVₜ = κ(θ − Vₜ) dt + <span class="hVar">ξ√Vₜ</span> dWₜ<sup>V</sup></div>
  <p>Starting from V₀, variance reverts toward the long-run variance θ at speed κ. The variance shock scale ξ multiplies current volatility √Vₜ. The full variance diffusion coefficient is <b class="hVar">ξ√Vₜ</b>.</p>
 </div>`
  const stock = `<div>
  <h3>Stock price</h3>
  <div class="eq">dSₜ = (r − δ)Sₜ dt + <span class="hStock">Sₜ√Vₜ</span> dWₜ<sup>S</sup></div>
  <p>The stock starts at S₀. Under the pricing measure ℚ, the drift of returns is the risk-free rate r less the continuous dividend yield δ. The instantaneous return volatility is σₜ = √Vₜ.</p>
 </div>`
  const mean = `<div>
  <h3>Expected variance</h3>
  <div class="eq">E[Vₜ] = θ + (V₀ − θ) exp(−κt)</div>
  <p>The gap between expected variance and θ halves every ln(2)/κ years. Raising ξ changes the dispersion of paths while leaving this mean unchanged.</p>
 </div>`
  const flow = `<div class="hDerivation">
   <h3>How do we simulate the terminal stock price?</h3>
   <p>Apply Itô’s formula to ln Sₜ. The quadratic variation of returns gives the drift correction −Vₜ/2. Integrate to T and exponentiate.</p>
   <div class="eq">
    <div>d ln Sₜ = (r − δ − ½Vₜ) dt + √Vₜ dWₜ<sup>S</sup></div>
    <div>S<sub>T</sub> = S₀ exp[(r − δ)T − ½I<sub>T</sub> + J<sub>S</sub>]</div>
    <div class="hParts"><span>I<sub>T</sub> = ∫₀ᵀ Vₜ dt</span><span>J<sub>S</sub> = ∫₀ᵀ √Vₜ dWₜ<sup>S</sup></span></div>
   </div>
   <p>Two paths can end at the same V<sub>T</sub> with different areas I<sub>T</sub>. And when ξ &gt; 0 and ρ ≠ 0, drawing a fresh shock for all of J<sub>S</sub> would lose its dependence on the variance path.</p>
   <h3>Separate the shared shock</h3>
   <p>To simulate variance first, assign W₁ to variance. Cholesky splits the stock shock between W₁ and an independent W₂.</p>
   <div class="eq hParts"><span>dW<sup>V</sup> = dW₁</span><span>dW<sup>S</sup> = ρ dW₁ + q dW₂</span><span>q = √(1 − ρ²)</span></div>
   <div class="eq hParts"><span>J<sub>S</sub> = ρJ<sub>V</sub> + qJ₂</span><span>J<sub>V</sub> = ∫₀ᵀ √Vₜ dW₁</span><span>J₂ = ∫₀ᵀ √Vₜ dW₂</span></div>
   <p>Integrating the variance equation gives V<sub>T</sub> − V₀ = κθT − κI<sub>T</sub> + ξJ<sub>V</sub>. For ξ &gt; 0, subtract the drift to recover the shared shock.</p>
   <div class="eq">J<sub>V</sub> = (V<sub>T</sub> − V₀ − κθT + κI<sub>T</sub>) / ξ</div>
   <p>Given the variance path, the weights √Vₜ are fixed and W₂ remains independent of the path. Thus J₂ is normal with mean zero and variance I<sub>T</sub>. Its conditional law depends only on the area, so knowing (V<sub>T</sub>, I<sub>T</sub>) leaves just one draw.</p>
   <div class="hFinal">
    <div>S<sub>T</sub> = S₀ exp[<span class="hVar">(r − δ)T − ½I<sub>T</sub> + ρJ<sub>V</sub></span> <span class="hStock">+ q√I<sub>T</sub> G</span>]</div>
    <div class="hParts"><span class="hVar">Known given V<sub>T</sub> and I<sub>T</sub></span><span class="hStock">One independent draw G ∼ N(0, 1)</span></div>
   </div>
   <p>At ξ = 0, variance follows its mean exactly. The stock still fluctuates, with log return (r − δ)T − ½I<sub>T</sub> + √I<sub>T</sub> G.</p>
  </div>`
  const metric = (title, formula, id) =>
    `<div><span>${title}</span><output id="${id}"></output><span>${formula}</span></div>`
  panel.innerHTML = `<h2>${single ? 'How variance evolves' : 'How variance drives the stock price'}</h2>
  <p class="hTip"><strong>${hTitle()}</strong> ${hViewGuide()}</p>
  ${hDensityGuide()}
  ${hRangeGuide()}
  <div class="hEquations">${state}${single ? mean : stock}</div>
  <div class="hMeasures">
   ${metric('Initial volatility', '√V₀', 'hVolAtZero')}
   ${metric('Initial variance diffusion', 'ξ√V₀', 'hDiffAtZero')}
   ${vol ? metric('RMS volatility at T', '√E[V<sub>T</sub>]', 'hMeanV') : metric('Expected variance at T', 'E[V<sub>T</sub>]', 'hMeanV')}
   ${single ? metric('Expected area', 'E[I<sub>T</sub>]', 'hArea') : metric('Expected price at T', 'S₀ exp[(r − δ)T]', 'hMeanS')}
  </div>
  ${
    single
      ? `<h3>Variance and volatility</h3>
    <p>The annualized volatility σₜ = √Vₜ is 20% when Vₜ = 0.04. Switching units transforms the same paths. Gold shows root mean square (RMS) volatility √E[Vₜ], which tends to √θ. Mean volatility E[√Vₜ] is lower whenever the paths have nonzero dispersion at t.</p>
    <div class="eq">I<sub>T</sub> = ∫₀ᵀ Vₜ dt<br>E[I<sub>T</sub>] = θT + (V₀ − θ)(1 − exp(−κT)) / κ</div>
    <p>Price depends on the area under variance as well as the endpoint. In Paired paths, look for wide price moves during intervals of high variance.</p>`
      : `<p><strong>Shock correlation ρ</strong> links the Brownian increments through dW<sup>V</sup> dW<sup>S</sup> = ρ dt. With negative ρ, upward variance shocks tend to accompany downward price shocks. The sample correlation of S<sub>T</sub> with ${vol ? 'σ' : 'V'}<sub>T</sub> can differ from ρ. It is undefined when variance is deterministic.</p>${flow}`
  }
  ${single ? '' : '<p>The conditional formula is exact. The studio draws whole paths using a time-step approximation.</p>'}
  <details class="hMethod" ${expanded ? 'open' : ''}><summary>Simulation and time steps</summary>
   <p>The studio simulates paths using Andersen’s quadratic-exponential approximation with martingale correction (QE-M). Each step matches the conditional mean and variance of the Cox–Ingersoll–Ross (CIR) variance process. ${single ? 'The bin comparison and density surface use the CIR transition law.' : 'It estimates the variance area by the trapezoid rule and corrects the price drift to preserve E[Sₜ] = S₀ exp[(r − δ)t].'} At ξ = 0 the studio integrates deterministic variance exactly.</p>
   <p>For V₀ &gt; 0, the <strong>Feller condition</strong> 2κθ ≥ ξ² keeps zero out of reach in continuous time. Otherwise variance can touch zero. A simulated zero can also arise from the numerical approximation.</p>
   <p><strong>Scaling</strong> spreads the selected steps over T years. <strong>Time progression</strong> keeps a fixed three-year grid and adjusts the last partial step. Sweeps reuse random draws. Statistics use all N simulations, even when fewer paths are drawn.</p>
  </details>`
  if (rangeOpen) panel.querySelector('.hRange').open = true
  canvas.setAttribute('aria-label', 'Heston ' + hTitle())
}
// Exact moments for a fixed starting variance. The studio's κ is strictly positive.
function hDispersion(p) {
  const qv = p.xi * p.xi * HestonModel.meanArea(p)
  const variance = HestonModel.varianceV(p)
  return { qv, variance, sd: Math.sqrt(variance), retained: qv > 0 ? variance / qv : null }
}
function hUpdateLesson(p, expectedV) {
  if (!$('lesson').open) return
  put($('hVolAtZero'), pct(Math.sqrt(p.v0)))
  put($('hDiffAtZero'), hDiffusionText(p))
  put($('hMeanV'), mode < 3 && hState.vol ? pct(Math.sqrt(expectedV)) : expectedV.toFixed(4))
  if (mode === 0) put($('hArea'), HestonModel.meanArea(p).toFixed(4))
  else put($('hMeanS'), fmt(HestonModel.meanS(p)))
  if ($('hRhoLive')) {
    const q = HestonModel.independentWeight(p.rho)
    const share = x => Number((100 * x).toFixed(2)) + '%'
    put($('hRhoLive'), axisNumber(p.rho))
    put($('hRhoWeight'), axisNumber(q))
    put($('hRhoShared'), share(p.rho * p.rho))
    put($('hRhoFree'), share(q * q))
  }
  // Refresh even when V₀ = θ and changing κ leaves the other readouts unchanged.
  if ($('hSpreadSD')) {
    const { qv, sd, retained } = hDispersion(p)
    const number = x => (x > 0 && x < 0.00001 ? x.toExponential(2) : x.toFixed(6))
    put($('hSpreadT'), String(+p.T.toFixed(3)))
    put($('hSpreadQV'), number(qv))
    put($('hSpreadShare'), retained === null ? '—' : (100 * retained).toFixed(1) + '%')
    put($('hSpreadSD'), number(sd))
  }
}
