// The host typesets the chapter once and retains its disclosures across views.
function numeraireTheory({ group, fold, math, eqBox }) {
  const indexed = (name, measure, sub = 't') =>
    '<span class="driver">' + name + '<span><sup>' + measure + '</sup><sub>' + sub + '</sub></span></span>'
  const EN = indexed('𝔼', 'N'),
    EM = indexed('𝔼', 'M'),
    cov = indexed('Cov', 'N')
  const N = 'ℚ<sup>N</sup>',
    M = 'ℚ<sup>M</sup>'
  const X = 'X<sub>T</sub>',
    sx = 'σ<sub>X</sub>'
  const muN = 'μ<sup>N</sup>',
    muM = 'μ<sup>M</sup>'
  const dB = 'd' + indexed('B', 'N'),
    dBM = 'd' + indexed('B', 'M')
  const dw = (i, m) => 'd' + indexed('W', m, i + ',t')
  const w1 = dw(1, 'N'),
    w2 = dw(2, 'N'),
    v1 = dw(1, 'M'),
    v2 = dw(2, 'M')
  const root = '√(1 − ρ²)'
  const sM = 'σ<sub>M</sub>',
    sN = 'σ<sub>N</sub>',
    bM = 'b<sub>M</sub>',
    bN = 'b<sub>N</sub>'

  return (
    group(
      'Two independent shocks and the drift of X',
      `
<p>A <strong>numeraire</strong> is a positive, self-financing investment used as a unit of account. Let Nₜ and Mₜ be two numeraires with pricing measures ${N} and ${M}. How does switching from N to M change the drift of a separate process Xₜ?</p>
<h3>Write all three dynamics under ${N}</h3>
<p>Start with two independent Brownian motions ${indexed('W', 'N', '1,t')} and ${indexed('W', 'N', '2,t')}. Both numeraires use the first shock. Let ρ be the correlation between that shock and the Brownian shock ${dB} driving X. Use the Cholesky decomposition to express that correlation in terms of the independent shocks.</p>
${math(dB + ' = ρ ' + w1 + ' + ' + root + ' ' + w2)}
<p>Write ${muN} and ${sx} for the drift and diffusion of X in level units. For each numeraire, b and σ denote its proportional drift and volatility under ${N}. All coefficients are constant.</p>
${math(
  'dXₜ = ' + muN + ' dt + ' + sx + ' ' + dB,
  '= ' + muN + ' dt + ρ' + sx + ' ' + w1 + ' + ' + sx + root + ' ' + w2,
  'dNₜ / Nₜ = ' + bN + ' dt + ' + sN + ' ' + w1,
  'dMₜ / Mₜ = ' + bM + ' dt + ' + sM + ' ' + w1
)}
<p>The ratio Rₜ = Mₜ/Nₜ is a martingale under ${N}. Its drift is zero, so ${bM} − ${bN} = ${sN}(${sM} − ${sN}). Only the difference in the two volatilities drives the ratio.</p>
${math('λ = ' + sM + ' − ' + sN, 'dRₜ / Rₜ = λ ' + w1)}

<h3>Shift each independent Brownian motion</h3>
<p>For each driver i, let σ<sub>Mi</sub> and σ<sub>Ni</sub> be its coefficients in the proportional changes of M and N. Girsanov’s theorem shifts that driver by their difference.</p>
${math(
  'λ<sub>i</sub> = σ<sub>Mi</sub> − σ<sub>Ni</sub>',
  dw('i', 'N') + ' = ' + dw('i', 'M') + ' + λ<sub>i</sub> dt'
)}
<p>Read the coefficients from the two numeraire equations. Neither contains the second shock.</p>
${math(
  'λ₁ = ' + sM + ' − ' + sN + ' = λ &emsp; λ₂ = 0 − 0 = 0',
  w1 + ' = ' + v1 + ' + λ dt',
  w2 + ' = ' + v2
)}
<p>Substitute both increments into the shock driving X. Group the random terms into ${dBM}, the Brownian shock to X under ${M}.</p>
${math(
  dB + ' = ρ (' + v1 + ' + λ dt) + ' + root + ' ' + v2,
  '= (ρ ' + v1 + ' + ' + root + ' ' + v2 + ') + ρλ dt',
  '= ' + dBM + ' + ρλ dt',
  'dXₜ = (' + muN + ' + ρ' + sx + 'λ) dt + ' + sx + ' ' + dBM
)}
<p>Call the new drift ${muM}. Each shock contributes its coefficient in dXₜ times its own drift shift.</p>
${eqBox(
  muM + ' − ' + muN + ' = (ρ' + sx + ')λ₁ + ' + sx + root + ' λ₂',
  '= ρ' + sx + '(' + sM + ' − ' + sN + ')'
)}
<p><strong>Can a numeraire depend on fewer shocks than X?</strong> Yes. In this basis X generally uses both shocks. Each numeraire has zero exposure to the second shock. A numeraire can even be deterministic. At a constant interest rate r, the money market account Nₜ = N₀e<sup>rt</sup> has no random shocks.</p>
${fold(
  'Worked example with a drift increase of 6 units per year',
  `
<p>Take ρ = 0.8, ${sx} = 25, ${sM} = 0.55 and ${sN} = 0.25. The two coefficients of X are 0.8 × 25 = 20 and 25√(1 − 0.8²) = 15.</p>
${math(
  'dXₜ = ' + muN + ' dt + 20 ' + w1 + ' + 15 ' + w2,
  muM + ' − ' + muN + ' = 20 × (0.55 − 0.25) + 15 × 0 = 6'
)}
<p>Only the first shock changes the drift. Both still contribute to the variance of the next increment, (20² + 15²) dt = 25² dt.</p>`
)}
`,
      'nuDrivers'
    ) +
    group(
      'How the numeraire changes the weights',
      `
<p>Measure M in units of N. Under ${N}, the ratio Rₜ = Mₜ/Nₜ is a martingale. The weight Zₜ tracks its growth since time zero. Starting at t, only the growth over the time horizon τ = T − t matters.</p>
${math('Zₜ = Rₜ / R₀', 'L = Z<sub>T</sub> / Zₜ = (M<sub>T</sub> / N<sub>T</sub>) / (Mₜ / Nₜ)')}
<p>If M gains 20% relative to N, that path gets 1.2 times its original weight. Write ${EN} and ${EM} for expectations given what we know at t. Since ${EN}[R<sub>T</sub>] = Rₜ, the average weight is one.</p>
<p>To find the expected terminal level of X under ${M}, multiply each outcome by its weight and average under ${N}.</p>
${eqBox(EN + '[L] = 1 &emsp; ' + EM + '[' + X + '] = ' + EN + '[L ' + X + ']')}
${fold(
  'Why does the price of a payoff stay the same?',
  `
<p>Let H<sub>T</sub> be a cash payoff at T. Under each measure, divide by the matching terminal numeraire, take the expectation and convert back at today’s value.</p>
${math(
  'Mₜ ' + EM + '[H<sub>T</sub> / M<sub>T</sub>]',
  '= Mₜ ' + EN + '[(M<sub>T</sub> Nₜ / (N<sub>T</sub> Mₜ)) × H<sub>T</sub> / M<sub>T</sub>]',
  '= Nₜ ' + EN + '[H<sub>T</sub> / N<sub>T</sub>]'
)}
<p>The units cancel. Both calculations give the same price, even when the two expectations of the cash payoff itself differ.</p>`
)}
`,
      'nuWeights'
    ) +
    group(
      'How covariance changes drift and expectation',
      `
<h3>At one instant</h3>
<p>Why does the same drift adjustment appear as a covariance? The ratio Rₜ = Mₜ/Nₜ has exposure λ = ${sM} − ${sN} to the first shock. By Itô’s formula,</p>
${math('d ln Rₜ = −½λ² dt + λ ' + w1)}
<p>Multiply by dXₜ. The two independent shocks have zero cross product in Itô calculus. Only the shared term survives.</p>
${math('dXₜ d ln Rₜ = (ρ' + sx + ' ' + w1 + ')(λ ' + w1 + ') = ρ' + sx + 'λ dt')}
${eqBox(
  muM + ' − ' + muN + ' = ' + cov + '(dXₜ, d ln Rₜ) / dt',
  '= ρ' + sx + '(σ<sub>M</sub> − σ<sub>N</sub>)'
)}
<h3 id="nuTerminalMean">How does the drift change the terminal mean?</h3>
<p>Start at time t. The time horizon is τ = T − t and the weight for this interval is L = Z<sub>T</sub>/Zₜ. Since ${EN}[L] = 1, the conditional covariance gives the difference between the two means.</p>
${math(
  cov + '(' + X + ', L) = ' + EN + '[L ' + X + '] − ' + EN + '[' + X + '] ' + EN + '[L]',
  '= ' + EM + '[' + X + '] − ' + EN + '[' + X + ']'
)}
${eqBox(EM + '[' + X + '] = ' + EN + '[' + X + '] + ' + cov + '(' + X + ', Z<sub>T</sub>/Zₜ)')}
<p>We can also calculate both means directly from the dynamics. Here the drift and diffusion of X are constant. Integrate under ${M} from t to T.</p>
${math(
  'dX<sub>u</sub> = ' + muM + ' du + ' + sx + ' d' + indexed('B', 'M', 'u'),
  X + ' = Xₜ + ' + muM + '(T − t) + ' + sx + ' (' + indexed('B', 'M', 'T') + ' − ' + indexed('B', 'M') + ')'
)}
<p>The Brownian increment has conditional mean zero under its own measure. Taking expectations under ${M} and repeating the calculation under ${N} gives</p>
${math(EM + '[' + X + '] = Xₜ + ' + muM + '(T − t)', EN + '[' + X + '] = Xₜ + ' + muN + '(T − t)')}
<p>At t = 0, the first mean is X₀ + ${muM}T. It reduces to ${muM}T only when X₀ = 0.</p>
<p>Substitute both means into the boxed identity.</p>
${math('Xₜ + ' + muM + '(T − t) = Xₜ + ' + muN + '(T − t) + ' + cov + '(' + X + ', L)')}
<p>Cancel Xₜ on both sides and subtract ${muN}(T − t). Then use the drift adjustment from the shared shock.</p>
${eqBox(
  cov + '(' + X + ', Z<sub>T</sub>/Zₜ) = (' + muM + ' − ' + muN + ')(T − t)',
  '= ρ' + sx + '(' + sM + ' − ' + sN + ')(T − t)'
)}
<p>In short, the constant drift adjustment accumulates for τ years. With λ = ${sM} − ${sN}, this gives ${cov}(${X}, L) = ρ${sx}λτ. If the drift varies over time or with the state, the general covariance identity still holds, but today’s drift change alone need not determine the terminal mean shift.</p>
<p>When X tends to rise as M outperforms N, higher values of ${X} receive more weight. Reverse that relationship and the mean falls. If ρ = 0 or σ<sub>M</sub> = σ<sub>N</sub>, both means coincide.</p>
${fold(
  'A three-outcome example',
  `
<p>Suppose 80, 100 and 120 are equally likely under ${N}. Their mean is 100. Give them weights 0.6, 0.9 and 1.5. The new probabilities are 20%, 30% and 50%.</p>
${math(
  EM + '[' + X + '] = 0.2 × 80 + 0.3 × 100 + 0.5 × 120 = 106',
  cov + '(' + X + ', L) = [(−20)(−0.4) + 0(−0.1) + 20(0.5)] / 3 = 6'
)}
<p>The six-point increase comes from giving the lowest outcome less weight and the highest outcome more.</p>`
)}
`,
      'nuCovariance'
    ) +
    group(
      'Three ways to find the same conditional mean',
      `
<p>The original mean ${EN}[${X}] = Xₜ + ${muN}τ is the baseline. All three calculations below target ${EM}[${X}]. Over the interval from t to T, ΔB is the Brownian increment driving X and ΔW is the first driver’s increment, W<sub>1,T</sub> − W<sub>1,t</sub>. The superscript identifies the measure.</p>
<h3>1. Simulate under ${M}</h3>
<p>Use the adjusted drift and average the resulting endpoints.</p>
${math(X + ' = Xₜ + ' + muM + 'τ + ' + sx + ' ΔB<sup>M</sup>')}
<h3>2. Reweight paths under ${N}</h3>
<p>Keep the original drift. For each path, use its paired shocks to calculate the endpoint and the growth of M relative to N. Average the products L × ${X}.</p>
${math(X + ' = Xₜ + ' + muN + 'τ + ' + sx + ' ΔB<sup>N</sup>', 'L = exp(λ ΔW<sup>N</sup> − ½λ²τ)')}
<h3>3. Calculate the mean directly</h3>
<p>The Brownian increment under ${M} has mean zero. Substitute the adjusted drift in the first equation.</p>
${eqBox(
  EM + '[' + X + '] = Xₜ + (' + muN + ' + ρ' + sx + 'λ)τ',
  '= ' + EN + '[' + X + '] + ' + cov + '(' + X + ', L)'
)}
<p>The first two estimates fluctuate around this exact value. Reweighting can be noisier when a few paths carry large weights.</p>
`,
      'nuRoutes'
    )
  )
}
