(()=>{
"use strict";
// Theory and all plot guides stay mounted while a chapter is active.
// Use real indices in authored text and generated guides. Glyph-only subscripts
// have different baselines (and sometimes missing letters) across mobile fonts.
function typeset(html){
  return html.replace(/<[^>]*>|[₀-₉ₜₓᵢⱼ]+|[²³]+/gu,token=>{
    if(token.startsWith('<'))return token;
    const tag=/[²³]/u.test(token)?'sup':'sub';
    return '<'+tag+'>'+token.normalize('NFKC')+'</'+tag+'>';
  });
}
const math = (...rows) => '<div class="eq">'+rows.map(line=>'<div>'+line+'</div>').join('')+'</div>';
// Native disclosures also handle keyboard navigation and expose expanded state.
const fold = (name,html,id='') => `<details${id?' id="'+id+'"':''}><summary><span>${name}</span></summary><div>${html}</div></details>`;
const group = (name,html,id='') => `<details class="conceptGroup"${id?' id="'+id+'"':''}>
  <summary><h2>${name}</h2></summary><div class="conceptBody">${html}</div>
</details>`;
const int = (t,lower='0') => '<span class="integral">∫<span><sup>'+t+'</sup><sub>'+lower+'</sub></span></span>';
const W = (driver,t='t') => '<span class="driver">W<span><sup>'+driver+'</sup><sub>'+t+'</sub></span></span>';
const dW = (driver,t) => 'd'+W(driver,t);
const eqBox = (...rows) => '<div class="outcome">'+math(...rows)+'</div>';
function dispersionExample(){
  const cases=[.5,8].map(kappa=>{
    const p={kappa,T:1,v0:.02,theta:.10,xi:.20};
    return {...hDispersion(p),mean:HestonModel.meanV(p),gap:-Math.expm1(-kappa*p.T)};
  });
  const row=(label,format)=>'<tr><th scope="row">'+label+'</th>'+
    cases.map(d=>'<td>'+format(d)+'</td>').join('')+'</tr>';
  return `<table aria-label="One-year dispersion for two reversion speeds">
    <thead><tr><th scope="col">At one year</th><th scope="col">κ = 0.5</th><th scope="col">κ = 8</th></tr></thead>
    <tbody>
      ${row('Mean 𝔼[V₁]',d=>d.mean.toFixed(5))}
      ${row('Gap to θ closed',d=>(100*d.gap).toFixed(2)+'%')}
      ${row('Expected QV',d=>d.qv.toFixed(6))}
      ${row('Var(V₁)',d=>d.variance.toFixed(6))}
      ${row('Share retained',d=>(100*d.retained).toFixed(1)+'%')}
      ${row('Spread SD(V₁)',d=>d.sd.toFixed(5))}
    </tbody>
  </table>`;
}
const dispersion = group('Mean reversion and dispersion', `
<h3>Spread at your current settings</h3>
<div class="metrics">
  <div><span>Horizon T (years)</span><b id="hSpreadT"></b></div>
  <div><span>Expected QV</span><b id="hSpreadQV"></b></div>
  <div><span>Share retained</span><b id="hSpreadShare"></b></div>
  <div><span>Spread SD(V<sub>T</sub>)</span><b id="hSpreadSD"></b></div>
</div>
<p class="aside">These calculations describe the variance process Vₜ. QV means quadratic variation. The share retained is the fraction of expected QV that contributes to the variance across paths at T. At ξ = 0 all variance paths coincide and the retained share is undefined.</p>

${fold('Path dispersion and quadratic variation', `
<h3>Across paths at a fixed time</h3>
<p>Fix a time t and compare the values of Vₜ across independent paths. Write mₜ = 𝔼[Vₜ] for their population mean. The standard deviation (SD) measures the <strong>spread across paths</strong>.</p>
${math('SD(Vₜ) = √Var(Vₜ) = √𝔼[(Vₜ − mₜ)²]')}
<p>At t = 0 all paths start at V₀, so their spread is zero. The instantaneous volatility of Vₜ, ξ√Vₜ, already sets the size of the next shock.</p>

<h3>Quadratic variation along one path</h3>
<p>On a time grid π, let ΔV<sub>i</sub> be the change in variance over step i. Sum the squared changes along one path as the largest time step ‖π‖ shrinks to zero. Write Iₜ for the area under the variance path up to t. Only the Brownian term contributes to quadratic variation (QV), since (dt)² and dt dW vanish.</p>
${math('(dVₜ)² = (ξ√Vₜ)² ('+dW('V')+')² = ξ²Vₜ dt',
'[V]ₜ = lim<sub>‖π‖→0</sub> ∑<sub>i</sub> (ΔV<sub>i</sub>)² = ξ² '+int('t')+'V<sub>u</sub> du = ξ²Iₜ')}

<h3>Expected quadratic variation</h3>
<p>Average over paths. At time u, the expected rate of squared movement is ξ²m<sub>u</sub>. Substituting m<sub>u</sub> = θ + (V₀ − θ)e<sup>−κu</sup> gives</p>
${math('Aₜ = 𝔼[[V]ₜ] = ξ² '+int('t')+'m<sub>u</sub> du',
'= ξ² [θt + (V₀ − θ)(1 − e<sup>−κt</sup>) / κ]')}
`)}

${fold('Deriving Var(Vₜ) with Itô isometry', `
<p>Fix t. The integrating factor solution gives the variance level on one path. To find the spread across paths, isolate the random part of that solution.</p>
${math('Vₜ = <span class="variance">θ + (V₀ − θ)e<sup>−κt</sup></span> + ξ '+int('t')+'e<sup>−κ(t−u)</sup>√V<sub>u</sub> '+dW('V','u'))}
<p>The integrand is adapted and square-integrable, so the Itô integral has mean zero. Subtracting <span class="variance">mₜ = θ + (V₀ − θ)e<sup>−κt</sup></span> leaves only the stochastic integral multiplied by ξ.</p>
${math('Var(Vₜ) = 𝔼[(Vₜ − mₜ)²]',
'= ξ² 𝔼[('+int('t')+'e<sup>−κ(t−u)</sup>√V<sub>u</sub> '+dW('V','u')+')²]')}
<p><strong>Itô isometry</strong> gives the second moment of a stochastic integral by integrating the squared integrand and taking its expectation.</p>
${math('𝔼[('+int('t')+'f<sub>u</sub> '+dW('V','u')+')²] = 𝔼['+int('t')+'f<sub>u</sub>² du]')}
<p>Here f<sub>u</sub> = e<sup>−κ(t−u)</sup>√V<sub>u</sub>. Squaring doubles the exponent and turns √V<sub>u</sub> into V<sub>u</sub>.</p>
${math('Var(Vₜ) = ξ² 𝔼['+int('t')+'(e<sup>−κ(t−u)</sup>√V<sub>u</sub>)² du]',
'= ξ² 𝔼['+int('t')+'e<sup>−2κ(t−u)</sup>V<sub>u</sub> du]')}
<p>Move the expectation inside the ordinary integral. Only V<sub>u</sub> is random, so we can substitute its mean.</p>
${math('Var(Vₜ) = ξ² '+int('t')+'e<sup>−2κ(t−u)</sup>𝔼[V<sub>u</sub>] du',
'= ξ² '+int('t')+'e<sup>−2κ(t−u)</sup>[θ + (V₀ − θ)e<sup>−κu</sup>] du')}
${fold('Evaluating the deterministic integral', `
<p>Split the two terms and use e<sup>−2κ(t−u)</sup>e<sup>−κu</sup> = e<sup>−2κt</sup>e<sup>κu</sup>.</p>
${math('Var(Vₜ) = ξ²e<sup>−2κt</sup>[θ '+int('t')+'e<sup>2κu</sup> du + (V₀ − θ) '+int('t')+'e<sup>κu</sup> du]',
'= ξ² [θ(1 − e<sup>−2κt</sup>) / (2κ) + (V₀ − θ)(e<sup>−κt</sup> − e<sup>−2κt</sup>) / κ]')}
<p>Collect the V₀ and θ terms and factor out 1 − e<sup>−κt</sup>.</p>
${eqBox('Var(Vₜ) = (ξ² / κ)(1 − e<sup>−κt</sup>)[V₀e<sup>−κt</sup> + ½θ(1 − e<sup>−κt</sup>)]')}`)}
`)}

${fold('How much of each shock contributes to the spread?', `
<p>Write m<sub>u</sub> = 𝔼[V<sub>u</sub>] for mean variance at time u and A<sub>u</sub> for expected quadratic variation up to u. Each <span class="stock">increment of expected quadratic variation, dA<sub>u</sub> = ξ²m<sub>u</sub> du</span>, contributes to the variance at t with a <span class="variance">weight that decays with time</span>. Mean reversion reduces the effect of earlier shocks while leaving the QV recorded along each path intact.</p>
${eqBox('Var(Vₜ) = '+int('t')+'<span class="variance">e<sup>−2κ(t−u)</sup></span> <span class="stock">ξ²m<sub>u</sub> du</span>',
'= '+int('t')+'<span class="variance">e<sup>−2κ(t−u)</sup></span> <span class="stock">dA<sub>u</sub></span>',
'sₜ = SD(Vₜ) = √Var(Vₜ)')}
<p>For Aₜ &gt; 0, the <strong>share retained</strong> is the fraction of expected QV that contributes to variance at t.</p>
${math('Share retained = Var(Vₜ) / Aₜ &emsp; sₜ = √Aₜ × √(share retained)')}
${fold('When does the spread grow or shrink?', `
<p>Hold κ fixed. Differentiating the weighted integral with respect to t adds the newest shocks at full weight and reduces the weight of older shocks.</p>
${math('d Var(Vₜ) / dt = <span class="stock">ξ²mₜ</span> − <span class="variance">2κ Var(Vₜ)</span>')}
<p>Since Var(Vₜ) = sₜ², the chain rule gives 2sₜ dsₜ/dt on the left. For sₜ &gt; 0, the rate of change of the standard deviation is</p>
${math('dsₜ / dt = (<span class="stock">ξ²mₜ</span> − <span class="variance">2κsₜ²</span>) / (2sₜ)')}
<p>The spread grows when <span class="stock">new shocks add variance</span> faster than <span class="variance">mean reversion removes it</span>. It shrinks when the reverse holds. When the two rates balance, the spread is momentarily steady even though individual paths keep moving.</p>`)}
`)}

${fold('One year at two reversion speeds', `
<p>Fix V₀ = 0.02, θ = 0.10 and ξ = 0.20. The mean closes a fraction 1 − e<sup>−κt</sup> of the initial gap to θ. Closing 95% takes ln(20) / κ years, about <strong>6 years</strong> at κ = 0.5 and <strong>4½ months</strong> at κ = 8.</p>
${dispersionExample()}
<p>With κ = 0.5, the mean closes only 39% of the gap, yet the paths have <strong>twice the spread</strong>. They accumulate less expected QV, but 67.6% contributes to terminal variance. With κ = 8, only 6.9% does.</p>
<p>At very short horizons the order can reverse. Starting below θ, faster reversion raises Vₜ and the shock size ξ√Vₜ sooner.</p>
`, 'heSpeedExample')}
`, 'heDispersion');
// One fixed comparison, independent of the current controls. Calculate it only
// on first expansion, never on slider ticks. Draw all three on identical axes.
const rhoCases = [
  [-.9,'−0.9','High variance tends to pair with lower prices.'],
  [0,'0','Prices fan out as variance increases.'],
  [.9,'+0.9','High variance tends to pair with higher prices.']
];
const exampleParams={N:1500,seed:637,steps:120,draw:0,progress:false,T:1.4,
  spot:100,v0:.0625,theta:.04,kappa:2,xi:.42,rate:.04,dividend:.01};
function drawRhoCloud(canvas,rho){
  const {endS,endV}=HestonModel.simulate({...exampleParams,rho});
  const rank=Array.from(endV.keys()).sort((i,j)=>endV[i]-endV[j]);
  const c=canvas.getContext('2d');
  c.setTransform(2,0,0,2,0,0);
  const X=s=>46+s*1.02,Y=v=>192-v*810;
  c.font='14px system-ui, sans-serif';
  c.fillStyle='#b9c8e4';
  c.fillText('Terminal variance',8,18);
  c.textAlign='center';
  c.fillText('Terminal price',X(125),237);
  c.lineWidth=1;
  for(let s=0;s<=250;s+=50){
    c.fillText(s,X(s),213);
    c.strokeStyle=s===100?'#9eafc8':'#293751';
    c.setLineDash(s===100?[4,4]:[]);
    c.beginPath();c.moveTo(X(s),Y(0));c.lineTo(X(s),Y(.2));c.stroke();
  }
  c.textAlign='right';
  for(let j=0;j<=4;j++){
    c.fillText((j*.05).toFixed(2),X(0)-6,Y(j*.05)+4);
    c.beginPath();c.moveTo(X(0),Y(j*.05));c.lineTo(X(250),Y(j*.05));c.stroke();
  }
  const tenth=rank.length/10;
  for(const [k,i] of rank.entries()){
    if(endS[i]>250||endV[i]>.20)continue;
    const low=k<tenth,high=k>=rank.length-tenth;
    c.fillStyle=low?'#60e4ff9e':high?'#ff90baa8':'#c6bffb54';
    c.beginPath();c.arc(X(endS[i]),Y(endV[i]),low||high?1.85:1.45,0,2*Math.PI);c.fill();
  }
}
function bindRhoExample(section){
  section.addEventListener('toggle',function render(){
    if(!section.open)return;
    section.removeEventListener('toggle',render);
    section.querySelectorAll('canvas').forEach((canvas,i)=>drawRhoCloud(canvas,rhoCases[i][0]));
  });
}
const correlation = group('Correlation and joint density', `
<h3>Shock split at your current settings</h3>
<div class="metrics">
  <div><span>Shock correlation ρ</span><b id="hRhoLive"></b></div>
  <div><span>Independent weight q</span><b id="hRhoWeight"></b></div>
  <div><span>Shared variance ρ²</span><b id="hRhoShared"></b></div>
  <div><span>Independent variance q²</span><b id="hRhoFree"></b></div>
</div>
<p class="aside">The stock’s Brownian shock has a component shared with variance (weight ρ) and an independent component (weight q = √(1 − ρ²)). Squaring the weights gives the two percentages.</p>

${fold('Comparing three correlations on the same paths', `
<p>Follow the <strong class="highV">highest 10% of terminal variances</strong> across the three plots. Each dot is one pair (S<sub>T</sub>, V<sub>T</sub>). The same variance paths drive all three plots, so each dot keeps its height. Only its price can move.</p>
<div class="rhoClouds">
  ${rhoCases.map(([,label,description])=>`<figure><figcaption>ρ = ${label}</figcaption>
    <canvas width="640" height="496" role="img" aria-label="Terminal price and variance at ρ = ${label}. ${description}"></canvas></figure>`).join('')}
</div>
<p class="aside">The dashed line marks S₀ = 100. <strong class="lowV">Cyan</strong> marks the lowest 10% of V<sub>T</sub> and <strong class="highV">pink</strong> the highest 10%. The plots share a fixed window. The calculations include points outside it.</p>
<h3>What changes at the two ends of the cloud?</h3>
<p>Rank the 1,500 paths above by V<sub>T</sub> and compare the mean price for the lowest 150 and highest 150. The first column is the correlation between instantaneous shocks. The last measures the correlation between the two endpoints across all paths.</p>
<table aria-label="Mean terminal prices by variance group and sample terminal correlation">
  <thead><tr><th scope="col">Shock ρ</th><th scope="col" class="lowV">Mean S<sub>T</sub><br>Low V<sub>T</sub></th><th scope="col" class="highV">Mean S<sub>T</sub><br>High V<sub>T</sub></th><th scope="col">Sample corr<br>(S<sub>T</sub>, V<sub>T</sub>)</th></tr></thead>
  <tbody>
    <tr><th scope="row">−0.9</th><td>122.65</td><td>69.53</td><td>−0.637</td></tr>
    <tr><th scope="row">0</th><td>104.59</td><td>103.28</td><td>0.015</td></tr>
    <tr><th scope="row">+0.9</th><td>86.46</td><td>151.91</td><td>0.647</td></tr>
  </tbody>
</table>
<p>At ρ = 0 the two groups have almost the same mean price. Yet the standard deviation of price rises from <strong class="lowV">22.62</strong> to <strong class="highV">38.28</strong>. Independent shocks can still produce dependent endpoints.</p>
${fold('Why does the mean stay level at zero correlation?', `
<p>Write I<sub>T</sub> for the area under the variance path. For ρ = 0, conditioning on that path leaves S<sub>T</sub> = F exp(−½I<sub>T</sub> + √I<sub>T</sub> G), where F = S₀ exp[(r − δ)T]. For a standard normal G, 𝔼[exp(aG)] = exp(½a²). The factors cancel in the mean.</p>
${math('𝔼[S<sub>T</sub> ∣ variance path] = F exp(−½I<sub>T</sub>) exp(½I<sub>T</sub>) = F',
'𝔼[S<sub>T</sub>² ∣ variance path] = F² exp(−I<sub>T</sub>) exp(2I<sub>T</sub>) = F² exp(I<sub>T</sub>)',
'Var(S<sub>T</sub> ∣ variance path) = F² [exp(I<sub>T</sub>) − 1]')}
<p>Every variance path gives the same conditional mean, so grouping by V<sub>T</sub> also gives mean F in theory. The spread depends on the area. In this run, the average area I<sub>T</sub> was <strong class="lowV">0.0457</strong> in the low-V<sub>T</sub> group and <strong class="highV">0.1079</strong> in the high-V<sub>T</sub> group. Sampling explains the small difference in group means.</p>`)}
<p class="aside">Fixed example with S₀ = 100, V₀ = 0.0625, θ = 0.04, κ = 2, ξ = 0.42, r = 4%, δ = 1% and T = 1.4 years. The simulation uses 120 steps in Scaling mode and seed 637.</p>
`, 'heCloudExample')}

${fold('Why is only the price distribution sensitive to ρ?', `
<p><strong>Individual paths.</strong> Choose the Cholesky split that assigns W₁ to variance. With independent Brownian motions W₁ and W₂, volatility σₜ = √Vₜ and q = √(1 − ρ²), we get</p>
${math('<span class="variance">dVₜ = κ(θ − Vₜ) dt + ξσₜ dW₁</span>',
'<span class="stock">dSₜ / Sₜ = (r − δ) dt + σₜ (<span class="variance">ρ dW₁</span> + q dW₂)</span>')}
<p>Here the shock correlation ρ appears only in the stock equation. With the same draws, changing ρ changes the stock paths and leaves every variance path fixed.</p>
<p><strong>Marginal distributions.</strong> The stock driver has the same law for every ρ because the squared weights sum to one.</p>
${math(W('S')+' = ρ W₁(t) + q W₂(t) ∼ N(0, (ρ² + q²)t) = N(0, t)')}
<p><strong class="variance">Terminal variance V<sub>T</sub>.</strong> Sₜ never enters the variance equation. Under either Cholesky ordering, changing ρ leaves the distribution of V<sub>T</sub> unchanged.</p>
<p><strong class="stock">Terminal stock price S<sub>T</sub>.</strong> Vₜ enters the stock equation through √Vₜ. The parameter ρ links today’s return shock to the variance shock that shapes tomorrow’s volatility. That dependence generally changes the distribution of S<sub>T</sub>. The expected price S₀ exp[(r − δ)T] stays fixed. If ξ = 0, variance is deterministic and both laws stay fixed.</p>
`, 'heMarginals')}

${fold('How does ρ affect skew and the link between returns and variance?', `
<h3>Why the tail skews</h3>
<p><strong>Negative ρ.</strong> A price drop tends to coincide with a rise in variance. Subsequent moves in either direction get larger, starting from a lower price. This leverage effect often gives log returns a longer left tail.</p>
<p><strong>Zero ρ.</strong> A rise in variance gives no directional clue about the simultaneous stock shock. Higher variance still magnifies later moves in either direction.</p>
<p><strong>Positive ρ.</strong> A price rise tends to coincide with a rise in variance. Larger moves now follow gains, favoring a longer right tail in log returns. Exponentiating log returns to recover prices stretches large gains even further.</p>

<h3>How the shared shock tilts expected log returns</h3>
<p>Compare paths with the same integrated variance I<sub>T</sub> but different terminal variances. For a positive variance shock scale ξ, a higher endpoint requires a larger shared shock J<sub>V</sub>.</p>
${math('J<sub>V</sub> = (V<sub>T</sub> − V₀ − κθT + κI<sub>T</sub>) / ξ',
'ΔJ<sub>V</sub> = ΔV<sub>T</sub> / ξ &emsp; (I<sub>T</sub> fixed)')}
<p>For the log return R<sub>T</sub> = ln(S<sub>T</sub>/S₀), the independent draw averages to zero. Only ρJ<sub>V</sub> changes the conditional mean when the area stays fixed.</p>
${eqBox('Δ𝔼[R<sub>T</sub> ∣ V<sub>T</sub>, I<sub>T</sub>] = (ρ / ξ) ΔV<sub>T</sub>')}
<p>For ξ = 0.42, raising V<sub>T</sub> by 0.042 at fixed I<sub>T</sub> shifts the mean log return by −0.09 at ρ = −0.9 and by +0.09 at ρ = +0.9. At ρ = 0 the mean is unchanged.</p>
`, 'heRidge')}

${fold('How tightly do returns cluster for a given variance path?', `
<p>Imagine replaying <strong>one entire variance path</strong> with a fresh independent stock shock each time. For ξ &gt; 0, that path fixes both its area I<sub>T</sub> and the shared shock J<sub>V</sub>. Let R<sub>T</sub> = ln(S<sub>T</sub>/S₀) be the log return and q = √(1 − ρ²) the independent shock weight. With risk-free rate r and dividend yield δ,</p>
${math('R<sub>T</sub> = <span class="variance">(r − δ)T − ½I<sub>T</sub> + ρJ<sub>V</sub></span> + <span class="stock">q √I<sub>T</sub> G</span>')}
<p>The first three terms are fixed. Only the standard normal draw G varies. Its variance is one, so the <strong>magnitude of ρ</strong> controls how much log-return variance remains.</p>
${eqBox('Var(R<sub>T</sub> ∣ variance path) = (q √I<sub>T</sub>)² Var(G)',
'= <span class="stock">(1 − ρ²) I<sub>T</sub></span>')}
<p>At ρ = 0, all of I<sub>T</sub> remains. At ρ = ±0.9, only <strong>19%</strong> remains. Returns can cluster more tightly for a given variance path even if the overall spread of prices grows.</p>
<p><strong>Can prices still differ at ρ = ±1?</strong> The independent term vanishes for a given path. Two paths can finish at the same V<sub>T</sub> after spending very different amounts of time at high variance, so their areas I<sub>T</sub> and prices can differ.</p>
<p>At ξ = 0, variance is deterministic and reveals no shock. Then Var(R<sub>T</sub> ∣ variance path) = I<sub>T</sub> for every ρ.</p>
`)}
`, 'heCorrelation');

const heston = `
${group('Stock and variance dynamics', `
<p>In Heston, the stock’s instantaneous volatility √Vₜ changes randomly. Write t for elapsed years and T for the horizon. Under the pricing measure ℚ, assume a constant risk-free rate r and no dividends. The stock price Sₜ and its return variance Vₜ follow</p>
${math('<span class="stock">dSₜ = rSₜ dt + Sₜ√Vₜ '+dW('S')+'</span>',
'<span class="variance">dVₜ = κ(θ − Vₜ) dt + ξ√Vₜ '+dW('V')+'</span>')}
<p>The initial price and variance are S₀ and V₀. Variance reverts toward its long-run level θ at speed κ. The parameter ξ scales the variance shock. The Brownian motions W<sup>S</sup> and W<sup>V</sup> have instantaneous correlation ρ, so</p>
${math('('+dW('S')+')² = ('+dW('V')+')² = dt &emsp; '+dW('S')+' '+dW('V')+' = ρ dt')}
<div data-moments="he"></div>
`)}

${group('The Heston pricing PDE', `
<p>A European call with strike K pays max(S<sub>T</sub> − K, 0) at maturity T. Even at the same stock price s, a different variance v changes the distribution of S<sub>T</sub>. That is why we apply Itô’s formula to a function of both states, C(t, s, v). Subscripts on C denote partial derivatives. For example, C<sub>sv</sub> differentiates once in price and once in variance.</p>
${math('dC = C<sub>t</sub> dt + C<sub>s</sub> dS + C<sub>v</sub> dV + <span class="nowrap">½ C<sub>ss</sub>(dS)²</span> + <span class="nowrap mix">C<sub>sv</sub> dS dV</span> + <span class="nowrap">½ C<sub>vv</sub>(dV)²</span>')}
<p>To evaluate the three quadratic products, multiply the shock terms from the two SDEs. All terms containing (dt)² or dt dW vanish.</p>
${math('<span class="stock">(dS)² = (s√v)² ('+dW('S')+')² = s²v dt</span>',
'<span class="variance">(dV)² = (ξ√v)² ('+dW('V')+')² = ξ²v dt</span>',
'<span class="mix">dS dV = (s√v)(ξ√v) '+dW('S')+' '+dW('V')+' = ρξsv dt</span>')}
<p>Since C<sub>sv</sub> = C<sub>vs</sub>, the two mixed terms combine with coefficient ½ + ½ = 1. Collecting the coefficients of dt gives the call’s drift b.</p>
${math('b = C<sub>t</sub> + rs C<sub>s</sub> + κ(θ − v) C<sub>v</sub> + ½s²v C<sub>ss</sub> + <span class="mix">ρξsv C<sub>sv</sub></span> + ½ξ²v C<sub>vv</sub>')}
<p>Under ℚ the discounted call is a martingale. Its drift e<sup>−rt</sup>(b − rC) must vanish. Setting b = rC gives the Heston PDE.</p>
${eqBox('C<sub>t</sub> + rs C<sub>s</sub> + κ(θ − v) C<sub>v</sub> + ½s²v C<sub>ss</sub> + <span class="mix">ρξsv C<sub>sv</sub></span> + ½ξ²v C<sub>vv</sub> − rC = 0',
'C(T, s, v) = max(s − K, 0)')}
<p class="aside">For a continuous dividend yield δ, use r − δ in the stock drift throughout. The discount term stays −rC.</p>
`)}

${group('Exact solutions along a path', `
${fold('Stock price and Itô’s formula for ln Sₜ', `
<p>Taking logs removes the stock-price multiplier. Since (dSₜ)² = Sₜ²Vₜ dt, the Itô correction is −½Vₜ dt.</p>
${math('d ln Sₜ = dSₜ / Sₜ − ½(dSₜ)² / Sₜ² = (r − ½Vₜ) dt + √Vₜ '+dW('S'),
'Iₜ = '+int('t')+'V<sub>u</sub> du &emsp; J<sub>S</sub>(t) = '+int('t')+'√V<sub>u</sub> '+dW('S','u'))}
<p>Integrate and exponentiate. Equivalently, the integrating factor Mₜ = exp[−rt + ½Iₜ − J<sub>S</sub>(t)] makes d(MₜSₜ) = 0.</p>
${eqBox('<span class="stock">Sₜ = S₀ exp[rt − ½Iₜ + J<sub>S</sub>(t)]</span>')}
`)}

${fold('Variance and the integrating factor e<sup>κt</sup>', `
<p>In the product rule, the time derivative supplies +κVₜ to cancel the linear drift. The transform is linear in V, so its second derivative in V vanishes.</p>
${math('d(e<sup>κt</sup>Vₜ) = e<sup>κt</sup>(dVₜ + κVₜ dt) = κθe<sup>κt</sup> dt + ξe<sup>κt</sup>√Vₜ '+dW('V'),
'e<sup>κt</sup>Vₜ − V₀ = θ(e<sup>κt</sup> − 1) + ξ '+int('t')+'e<sup>κu</sup>√V<sub>u</sub> '+dW('V','u'))}
<p>Multiply by e<sup>−κt</sup> to isolate Vₜ.</p>
${eqBox('<span class="variance">Vₜ = θ + (V₀ − θ)e<sup>−κt</sup> + <span class="nowrap">ξ '+int('t')+'e<sup>−κ(t−u)</sup>√V<sub>u</sub> '+dW('V','u')+'</span></span>')}
<p>This identity is exact. The stochastic integral still depends on √V<sub>u</sub>. Its mean is zero, giving 𝔼[Vₜ] = θ + (V₀ − θ)e<sup>−κt</sup>.</p>
`)}

${fold('Does volatility also mean revert?', `
<p>Variance has a linear drift κ(θ − Vₜ). Volatility σₜ = √Vₜ has a nonlinear drift. For Vₜ &gt; 0, apply Itô’s formula to the square root using (dVₜ)² = ξ²Vₜ dt.</p>
${math('dσₜ = dVₜ / (2σₜ) − (dVₜ)² / (8σₜ³)',
'= [κ(θ − σₜ²) / (2σₜ) − ξ² / (8σₜ)] dt + (ξ/2) '+dW('V'))}
<p>Volatility settles into a long-run distribution as variance does. Taking the square root gives two different averages, root mean square (RMS) volatility and mean volatility.</p>
${math('RMS volatility = √𝔼[σₜ²] = √𝔼[Vₜ] → √θ',
'Mean volatility = 𝔼[√Vₜ] ≤ √𝔼[Vₜ]')}
<p>The inequality is strict when variance is random at t. For example, if V₀ = θ = 0.04, RMS volatility stays at 20% for every t. Mean volatility falls below 20% whenever variance has positive dispersion.</p>`)}
`)}

${dispersion}

${group('Simulating S<sub>T</sub> given the variance path', `
<p>Two variance paths can end at the same V<sub>T</sub> but have different areas I<sub>T</sub> = ${int('T')}V<sub>u</sub> du. The log return also depends on the accumulated stock shock J<sub>S</sub>(T).</p>
${math('ln(S<sub>T</sub>/S₀) = rT − ½I<sub>T</sub> + J<sub>S</sub>(T)', 'J<sub>S</sub>(T) = '+int('T')+'√V<sub>u</sub> '+dW('S','u'))}
<p>To preserve shock correlation ρ, take independent Brownian motions W₁ and W₂ and let W₁ drive variance. Split the stock shock into a shared integral J<sub>V</sub> and an integral J₂ driven by W₂.</p>
${math('dW<sup>V</sup> = dW₁ &emsp; dW<sup>S</sup> = ρ dW₁ + q dW₂ &emsp; q = √(1 − ρ²)',
'J<sub>S</sub>(T) = ρJ<sub>V</sub> + qJ₂',
'J<sub>V</sub> = '+int('T')+'√V<sub>u</sub> dW<sub>1,u</sub> &emsp; J₂ = '+int('T')+'√V<sub>u</sub> dW<sub>2,u</sub>')}
<p>Integrate the <strong>original</strong> variance equation. For ξ &gt; 0, the endpoint and area determine the shared shock.</p>
${math('V<sub>T</sub> − V₀ = κθT − κI<sub>T</sub> + ξJ<sub>V</sub>', 'J<sub>V</sub> = (V<sub>T</sub> − V₀ − κθT + κI<sub>T</sub>) / ξ')}
<p>Given the path, the weights √V<sub>u</sub> are fixed and W₂ remains independent. The independent normal increments contribute variance V<sub>u</sub> du, totaling I<sub>T</sub>. Thus J₂ given (V<sub>T</sub>, I<sub>T</sub>) has law N(0, I<sub>T</sub>).</p>
${eqBox('S<sub>T</sub> = S₀ exp[<span class="variance">rT − ½I<sub>T</sub> + ρJ<sub>V</sub></span> + <span class="stock nowrap">q √I<sub>T</sub> G</span>]',
'<span class="legend"><span class="variance">Known from V<sub>T</sub> and I<sub>T</sub></span><span class="stock">One independent draw G ∼ N(0, 1)</span></span>')}
<p>At ξ = 0, variance is deterministic. Use ln(S<sub>T</sub>/S₀) = rT − ½I<sub>T</sub> + √I<sub>T</sub> G directly.</p>
<p>With continuous dividend yield δ, replace r by r − δ in the price formulas. The conditional draw is exact given the endpoint and area. The studio approximates entire paths one step at a time.</p>
`)}

${correlation}

${group('Simulation and time steps', `
<p><strong>QE-M.</strong> Andersen’s quadratic-exponential scheme with martingale correction matches the conditional mean and variance of the Cox–Ingersoll–Ross (CIR) variance process. The trapezoid rule estimates the area under variance in each interval. With initial price S₀, risk-free rate r and dividend yield δ, the correction preserves the target mean price S₀ exp[(r − δ)t]. At ξ = 0 the studio integrates deterministic variance exactly.</p>
<p><strong>Near zero.</strong> For V₀ &gt; 0 the Feller condition 2κθ ≥ ξ² keeps zero out of reach in continuous time. Otherwise variance can reach zero. A simulated zero can also result from the approximation.</p>
<p><strong>Scaling</strong> divides the horizon T into the selected number of steps. <strong>Time progression</strong> spreads that many steps over three years and adjusts the final partial step to end at T. Sweeps reuse draws. N is the number of simulations. All N enter the statistics.</p>`)}
`;

// Use an isolated sequence for the two examples. Never consume the active simulation's draws.
function scalingExample(stock){
  const draw=gbNormals(10);
  const shocks=Array.from({length:256},()=>draw());
  const paths=[1,2].map(T=>{
    const dt=T/256, values=[stock?100:0];
    let brownian=0;
    for(const z of shocks){
      brownian+=Math.sqrt(dt)*z;
      // The GBM example has 8% drift and 40% volatility, so log drift is zero.
      values.push(stock?100*Math.exp(.4*brownian):brownian);
    }
    return values;
  });
  const low=Math.min(...paths.flat()),high=Math.max(...paths.flat());
  const y=v=>8+84*(high-v)/(high-low);
  const rows=paths.map((values,i)=>{
    const T=i+1, year=T===1?'1 year':'2 years';
    const points=values.map((v,j)=>j*T+','+y(v).toFixed(2)).join(' ');
    return `<div class="stepSize"><strong>T = ${year}</strong><span>Δt = ${T}/256 year</span></div>
      <div class="stepPlot" style="--half:${25*T}%;--level:${y(values[128])}%">
        <svg viewBox="0 0 512 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 ${y(values[0])} H512" stroke="#3e4965" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"></path>
          <polyline points="${points}" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" vector-effect="non-scaling-stroke"></polyline>
        </svg>
      </div>`;
  }).join('');
  const value=v=>stock?v.toFixed(0):v.toFixed(2);
  const label=stock?'stock price path':'Brownian path';
  return `<h3>Scaling</h3>
<p>Keep the same 256 draws. Doubling the horizon <strong>T</strong> from 1 to 2 years doubles the step length <strong class="nowrap">Δt = T/256</strong>.</p>
<figure class="stepExample" aria-label="The same ${label} scaled to one and two years">
  ${rows}
  <div class="stepAxis" aria-hidden="true"><span>0</span><span>6 mo</span><span>1 yr</span><span>18 mo</span><span>2 yr</span></div>
</figure>
<p>Follow the <strong class="stepMarker">gold dot</strong> at step 128. It moves from <strong>6 months</strong> to <strong>1 year</strong>. The swings grow too. In this example, both paths start at ${paths[0][0]}, but the marked value rises from about ${value(paths[0][128])} to ${value(paths[1][128])}.</p>`;
}
const brownianScaling=scalingExample(false);
const stockScaling=scalingExample(true);
function samplingSection(chapter,notes=''){
  const stock=chapter==='gb';
  const endpoint=(stock?'W':'B')+'<sub>T</sub>';
  const application={
    g:'For the terminal position, substitute the endpoint into X<sub>T</sub> = μT + σB<sub>T</sub>.',
    r:'A path can hit the barrier and return. To count hits, the Studio also samples the maximum or minimum conditional on the endpoint.',
    gir:'Under the original measure ℙ, the endpoint B<sub>T</sub> also determines the terminal weight Z<sub>T</sub>.',
    gb:'Substitute W<sub>T</sub> into the stock price formula to get S<sub>T</sub>. This also gives the gross return X<sub>T</sub> = S<sub>T</sub>/S₀.'
  }[chapter];
  return group('Sampling and time steps',(stock?stockScaling:brownianScaling)+`
<h3>Time progression</h3>
<p>Make the same change from 1 to 2 years. Here Δt stays at 1/256 of a year. The first year stays in place and 256 new steps appear to its right. If T falls between grid points, the final step is shorter.</p>

<h3 id="sampling">Sampling and computational efficiency</h3>
<p>The Studio can draw up to <strong>1,000 full paths</strong>. At T = 1 year, both time modes use 256 steps per path. All 256 steps give us just <strong>one endpoint</strong>.</p>
<p>To estimate the distribution at T more precisely, we need more independent endpoints. How can we get them without computing and storing every step?</p>

<div class="samplingMethods">
  <div>
    <strong>Follow a full path</strong>
    <p>In Scaling, add 256 Brownian increments. Each ε<sub>j</sub> is an independent standard normal draw.</p>
    ${math(endpoint+' = √(T/256) (ε₁ + ⋯ + ε<sub>256</sub>)')}
  </div>
  <div>
    <strong>Sample just the endpoint</strong>
    <p>The sum is normal with mean 0 and variance T. One standard normal draw ε gives the same terminal distribution.</p>
    ${math(endpoint+' = √T ε')}
  </div>
</div>
<p>${application}</p>

<h3>What changes as we increase the sample size N?</h3>
<p>Suppose we generate up to 1,000 full paths. The last two columns add up to N. All N outcomes enter the estimates.</p>
<table aria-label="Paths drawn and endpoints used for three sample sizes">
  <thead><tr><th scope="col">N</th><th scope="col">Paths drawn</th><th scope="col">Individual endpoints</th><th scope="col">Grouped endpoints</th></tr></thead>
  <tbody>
    <tr><th scope="row">100</th><td>100</td><td>100</td><td>0</td></tr>
    <tr><th scope="row">10,000</th><td>1,000</td><td>10,000</td><td>0</td></tr>
    <tr><th scope="row">1,000,000</th><td>1,000</td><td>10,000</td><td>990,000</td></tr>
  </tbody>
</table>
<p>The Studio keeps the first 10,000 endpoints individually. At one million simulations, it samples the remaining 990,000 endpoints directly. In Scaling, that reduces the work for those extra endpoints from 253,440,000 normal draws to 990,000.</p>
<p><strong>What do we gain?</strong> The standard error of a sample mean scales as 1/√N. Going from 10,000 to 1,000,000 simulations cuts that error to <strong>one tenth</strong> with the same 1,000 full paths.</p>
${fold('How does binning save memory?', `
<p>For draws beyond 10,000, the Studio groups nearby standard normal values into bins of width <strong>1/16,384</strong>. It keeps each occupied bin’s count and mean. Each bin covers a much narrower range than a typical histogram bar.</p>
<p>For example, if 20 draws in a bin average 0.5, the bin represents 20 Brownian endpoints near 0.5√T. At T = 1 they sit near 0.5. At T = 2 they sit near 0.707.</p>
<p>The count preserves each group’s contribution to the sample size. Using the mean to represent nearby draws introduces a small approximation when applying a nonlinear function. These extra draws have no fixed path history.</p>
`, 'samplingBins')}
`+notes,'samplingGrid');
}
const genesis = `
${group('From increments to a distribution', `
<p>Let Xₜ be the position at time t in years, starting at X₀ = 0. The drift μ sets the average change per year. Volatility σ scales a standard Brownian motion Bₜ, which starts at zero.</p>
<p>Over a step of length Δt, draw an independent standard normal ε. The notation N(m, v) means a normal distribution with mean m and variance v.</p>
${math('ΔB = √(Δt) ε &emsp; ε ∼ N(0, 1)', 'ΔX = μ Δt + σ ΔB')}
<p>Adding the increments gives the position. Independent shocks add their variances, so the center moves linearly in t while the standard deviation grows with √t.</p>
${eqBox('Xₜ = μt + σBₜ &emsp; Bₜ ∼ N(0, t)', 'Xₜ ∼ N(μt, σ²t)')}
<p>At time t &gt; 0 and σ &gt; 0, the density at position x is</p>
${math('f(t, x) = exp[−(x − μt)² / (2σ²t)] / (σ√(2πt))')}
<p>At each time t, the density integrates to one. A larger σ increases the standard deviation σ√t and lowers the peak.</p>
`)}

${samplingSection('g')}
`;

const reflection = `
${group('The first hit and the reflection principle', `
<p>Let Bₜ be standard Brownian motion at time t, with B₀ = 0. Set a barrier at x. The first hitting time τₓ is the earliest time the path touches x. The symbol inf takes the greatest lower bound of the set of hit times.</p>
${math('τₓ = inf { t ≥ 0 ∣ Bₜ = x }')}
<p>Set τₓ = ∞ if the path never hits. For x = 0, the path starts on the barrier and τ₀ = 0.</p>
<p>To construct the reflected path B̃ₜ, keep the path up to the first hit and reverse each later increment. Brownian increments after the hit are symmetric, so the reflected path has the same law.</p>
${math('B̃ₜ = Bₜ &nbsp; for t ≤ τₓ', 'B̃ₜ = 2x − Bₜ &nbsp; for t &gt; τₓ')}
`)}

${group('Why the factor of two?', `
<p>Take a nonzero barrier x and a horizon T &gt; 0. Suppose standard Brownian motion B first hits x at time τₓ = s before T. The strong Markov property gives a fresh normal increment with mean zero and variance T − s.</p>
${math('B<sub>T</sub> ∣ τₓ = s &nbsp; ∼ N(x, T − s)')}
<p>Half the hits finish beyond x and half return. This symmetry holds at every hit time. Continuity guarantees that every path finishing beyond x hit it first. Thus the probability ℙ of a hit is twice the probability of finishing beyond the barrier.</p>
${math('x &gt; 0 &emsp; ℙ(max<sub>0 ≤ t ≤ T</sub> Bₜ ≥ x) = 2ℙ(B<sub>T</sub> ≥ x)','x &lt; 0 &emsp; ℙ(min<sub>0 ≤ t ≤ T</sub> Bₜ ≤ x) = 2ℙ(B<sub>T</sub> ≤ x)')}
<p>Since B<sub>T</sub>/√T is standard normal, both cases use the same cumulative distribution function Φ. The formula also gives probability one at x = 0.</p>
${eqBox('ℙ(τₓ ≤ T) = 2Φ(−|x|/√T)','= ℙ(B<sub>T</sub> ≤ −|x|) + ℙ(B<sub>T</sub> ≥ |x|)')}
<p>The opposite tail has the same probability as a hit followed by a return. Those returning paths can finish anywhere on their original side of x.</p>
`)}

${samplingSection('r', `
<p><strong>Between observations.</strong> Even if both endpoints of a step are below an upper barrier, the path could have crossed it. A Brownian bridge samples the maximum between the endpoints, or the minimum for a lower barrier.</p>`)}
`;

const girsanov = `
${group('Same paths, different probabilities', `
<p>Under the original probability measure ℙ, Bₜ is standard Brownian motion at time t. Choose a constant tilt θ. We want a new measure ℚ under which B gains drift θ. The information available up to time t is denoted by ℱₜ.</p>
<p>The likelihood ratio Zₜ tells us how much weight ℚ gives a path relative to ℙ up to time t.</p>
${math('Zₜ = (dℚ/dℙ)|<sub>ℱₜ</sub> = exp(θBₜ − ½θ²t)')}
<p>For a fixed horizon T and 0 ≤ t ≤ T, Z is a positive martingale with mean one. In the next equation, 𝔼<sub>ℙ</sub> denotes expectation under ℙ and ∣ means “given”.</p>
${math('Zₜ = 𝔼<sub>ℙ</sub>[Z<sub>T</sub> ∣ ℱₜ] &emsp; Z₀ = 1')}
<p>Girsanov’s theorem says that removing the new drift from B gives a standard Brownian motion under ℚ. Call it ${W('ℚ')}.</p>
${eqBox(W('ℚ')+' = Bₜ − θt &emsp; dBₜ = θ dt + '+dW('ℚ'))}
<p>Positive θ favors higher endpoints. Negative θ favors lower ones. At θ = 0 every path keeps its original weight.</p>
`)}

${group('Completing the square', `
<p>At time t &gt; 0, write f<sub>ℙ</sub>(t, x) and f<sub>ℚ</sub>(t, x) for the densities of the position Bₜ at x under the original and tilted measures. Multiply the original normal density by the likelihood ratio at x for tilt θ. Under ℙ the mean is zero and the variance is t.</p>
${math('f<sub>ℚ</sub>(t, x) = exp(θx − ½θ²t) f<sub>ℙ</sub>(t, x)',
'= exp[−x²/(2t) + θx − ½θ²t] / √(2πt)',
'= exp[−(x − θt)² / (2t)] / √(2πt)')}
<p>The mean moves from 0 to θt. Both variances equal t. For θ ≠ 0, the densities cross at x = θt/2, where their ratio equals one. At θ = 0 they coincide everywhere.</p>
`)}

${group('Two routes to the same law', `
<p>At the horizon T, let B<sub>T</sub> be the Brownian endpoint under the original measure ℙ. The tilt θ defines measure ℚ and terminal weight Z<sub>T</sub> = exp(θB<sub>T</sub> − ½θ²T). For any integrable function g of the endpoint, we can compute its expectation under ℚ in two ways.</p>
${eqBox('𝔼<sub>ℚ</sub>[g(B<sub>T</sub>)] = 𝔼<sub>ℙ</sub>[Z<sub>T</sub> g(B<sub>T</sub>)]','= 𝔼<sub>ℙ</sub>[g(B<sub>T</sub> + θT)]')}
<p><strong>Reweighted.</strong> Keep each endpoint and change its weight. <strong>Drifted.</strong> Shift each endpoint by θT and keep equal weights. For example, choosing g(x) = x gives mean θT by either route.</p>
<p>With N simulated paths, let Z<sub>T,i</sub> be the terminal weight for path i. Divide by the sum over all paths j to get its normalized weight w<sub>i</sub>. The effective sample size (ESS) measures how concentrated the weights are.</p>
${math('w<sub>i</sub> = Z<sub>T,i</sub> / ∑<sub>j</sub> Z<sub>T,j</sub> &emsp; ESS = 1 / ∑<sub>i</sub> w<sub>i</sub>²')}
<p>ESS equals N for equal weights and approaches one when a single path dominates. The two sample estimates can then differ substantially.</p>
`)}

${samplingSection('gir')}
`;

const gbm = `
${group('Geometric Brownian motion', `
<p>Let S₀ be today’s stock price and Sₜ its price after t years. The stock has constant return drift b and annualized volatility σ. Let Wₜ be standard Brownian motion under the chosen probability measure.</p>
${math('dSₜ = bSₜ dt + σSₜ dWₜ &emsp; S₀ &gt; 0')}
<p>Under the physical measure ℙ, b = μ is the expected return. Under the risk-neutral measure ℚ, b = r is the risk-free rate. The stock pays no dividends.</p>
<h3>Three ways to describe the same move</h3>
<p>The gross return Xₜ is the price ratio. Subtract one to get the simple return, or take the natural logarithm to get the log return Lₜ.</p>
${math('Xₜ = Sₜ/S₀ &emsp; Lₜ = ln Xₜ = ln(Sₜ/S₀)')}
<p>From 100 to 110, the gross return is 1.10, the simple return is 10% and the log return is ln(1.10) ≈ 0.0953.</p>
<h3>From the stock equation to the price</h3>
<p>Itô’s formula for the logarithm gives a drift correction because (dSₜ)² = σ²Sₜ² dt. Since S₀ is constant, dLₜ = d ln Sₜ.</p>
${math('dLₜ = dSₜ / Sₜ − ½(dSₜ)² / Sₜ²',
'= (b − ½σ²) dt + σ dWₜ')}
<p>Integrate from 0 to t with L₀ = 0. The Brownian level Wₜ has mean zero and variance t. Thus Lₜ is normal with the mean and variance shown below.</p>
${math('Lₜ = (b − ½σ²)t + σWₜ', 'Lₜ ∼ N((b − ½σ²)t, σ²t)')}
<p>Exponentiating the log return recovers the stock price.</p>
${eqBox('Sₜ = S₀ exp(Lₜ) = S₀ exp[(b − ½σ²)t + σWₜ]')}
`)}

${group('Gross return at the horizon', `
<p>At the selected horizon T in years, the gross return X<sub>T</sub> = S<sub>T</sub>/S₀ is the ending price divided by the starting price. Write σ for volatility and b for the return drift. Use b = μ under ℙ and b = r under ℚ.</p>
${math('𝔼[X<sub>T</sub>] = e<sup>bT</sup>', 'Var(X<sub>T</sub>) = e<sup>2bT</sup>(e<sup>σ²T</sup> − 1)', 'Median(X<sub>T</sub>) = e<sup>(b − σ²/2)T</sup>')}
<p>At fixed b and T, higher volatility leaves the mean unchanged and lowers the median. When σ² &gt; 2b, over half the population ends below its starting price.</p>
<div data-moments="gb"></div>
`)}

${group('From log returns to prices', `
<p>Let S₀ be today’s stock price and Sₜ the price after t years. The <strong>log return</strong> Lₜ is the natural logarithm of their price ratio.</p>
${math('Lₜ = ln(Sₜ/S₀) &emsp; Sₜ = S₀ exp(Lₜ)')}
<p>To connect the linear approximation to the exact price, define a family of values Yₜ indexed by α between zero and one. Dividing by α keeps the slope at Lₜ = 0 equal to S₀ for every setting.</p>
${eqBox('Yₜ = S₀ [1 + (exp(αLₜ) − 1)/α] &emsp; 0 &lt; α ≤ 1','Yₜ = S₀(1 + Lₜ) &emsp; α = 0')}
<p><strong>At α = 1</strong> we recover the exact stock price Sₜ. <strong>As α approaches zero</strong>, exp(αLₜ) ≈ 1 + αLₜ, giving the linearized price. This approximation can go negative. The stock price stays positive.</p>
<p>With annual return drift μ and volatility σ, the linearized price follows arithmetic Brownian motion with drift S₀(μ − σ²/2) and diffusion S₀σ. At any α the local change of scale is dYₜ/dLₜ = S₀ exp(αLₜ). Divide the log-return density by this factor to get the density of Yₜ.</p>
`, 'gbReturns')}

${group('European call price and sensitivities', `
<p>A European call pays max(S<sub>T</sub> − K, 0) at expiry T, where S<sub>T</sub> is the terminal stock price and K is the strike. At time t, write S = Sₜ for the current price and τ = T − t for the years remaining.</p>
<p>For a stock paying no dividends, let r be the risk-free rate and σ the annualized volatility. Under the risk-neutral measure ℚ, the call price C is the expected payoff given the information ℱₜ available at t, discounted back to t.</p>
${math('C = e<sup>−rτ</sup> 𝔼<sub>ℚ</sub>[max(S<sub>T</sub> − K, 0) ∣ ℱₜ]')}
<p>For τ &gt; 0, the Black–Scholes formula uses two standardized distances d₁ and d₂. Write Φ for the standard normal cumulative distribution function and φ for its density.</p>
${math('d₁ = [ln(S/K) + (r + ½σ²)τ] / (σ√τ)', 'd₂ = d₁ − σ√τ')}
${eqBox('C = S Φ(d₁) − K e<sup>−rτ</sup> Φ(d₂)')}
<h3>What the Greeks measure</h3>
<p>Delta measures the slope of the call price as spot changes. Gamma measures how quickly that slope changes.</p>
${math('Δ = ∂C/∂S = Φ(d₁)', 'Γ = ∂²C/∂S² = φ(d₁) / (Sσ√τ)')}
<p>Vega gives the sensitivity per percentage point of volatility. Theta gives the change per calendar day as time passes, with spot, volatility and rates fixed.</p>
${math('Vega = S φ(d₁) √τ / 100', 'Θ = [−½σ²S²Γ − rK e<sup>−rτ</sup> Φ(d₂)] / 365')}
<p>Gamma peaks near the strike close to expiry, making the curvature term in Theta most negative there. Deep in the money, Theta approaches −rK e<sup>−rτ</sup>/365. Far out of the money, both terms approach zero.</p>
`)}

${samplingSection('gb')}
`;
// A smooth test function with compact support [90,110]. All price
// derivatives vanish at the edges, including on the intervals out to 80/120.
function localTestFunction(){
  const points=Array.from({length:161},(_,i)=>{
    const x=(i-80)/40;
    const f=Math.abs(x)<1?Math.exp(1-1/(1-x*x)):0;
    return i+','+(92-84*f).toFixed(2);
  }).join(' ');
  return `<figure class="stepExample" aria-label="A smooth test function centered at 100, zero with zero slope from 80 to 90 and from 110 to 120">
    <div class="stepSize"><strong>Test function f(s)</strong><span>Stock price s</span></div>
    <div class="stepPlot" style="--half:50%;--level:8%">
      <svg viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points="${points}" fill="#8be6ff15" stroke="currentColor" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"></polyline>
      </svg>
    </div>
    <div class="stepAxis" aria-hidden="true"><span>80</span><span>90</span><span>100</span><span>110</span><span>120</span></div>
  </figure>`;
}
// The projection uses Heston's conditional expectation once, then treats the
// resulting coefficient as fixed in both forward equations.
const localVolatility = `
${group('One stock price, three volatility models', `
<p><strong>Can we remove Heston’s separate variance process and still reproduce the stock price distribution at every date?</strong> At six months, consider all the paths near a price of 100. Heston gives each path its own variance. Local volatility assigns a single variance to that time and price. The key is choosing which one.</p>
<p>Let t be elapsed time in years, Sₜ the stock price and S₀ its starting value. We work under the pricing measure ℚ with constant risk-free rate r and continuous dividend yield δ. Write b(t,s) = (r − δ)s for the drift at price s. Each W below is a standard Brownian motion under ℚ.</p>
<h3>Geometric Brownian motion (GBM)</h3>
${math('dSₜ = b(t,Sₜ) dt + Sₜ <span class="stock">σ</span> '+dW('G'))}
<p>A single volatility σ applies at every time and price.</p>
<h3>Heston</h3>
${math('dSₜ = b(t,Sₜ) dt + Sₜ <span class="stock">√Vₜ</span> '+dW('S'),
'<span class="variance">dVₜ = κ(θ − Vₜ) dt + ξ√Vₜ '+dW('V')+'</span>',
dW('S')+' '+dW('V')+' = ρ dt')}
<p>Instantaneous return variance Vₜ starts at V₀ and reverts toward θ at speed κ. The parameter ξ scales its random shock. The price and variance shocks have correlation ρ. Two paths can reach the same price with different values of Vₜ.</p>
<h3>Local volatility</h3>
${math('dSₜ = b(t,Sₜ) dt + Sₜ <span class="stock">σ<sub>loc</sub>(t,Sₜ)</span> '+dW('L'))}
<p>We specify a function σ<sub>loc</sub>(t,s) in advance. Its value along a path changes randomly because Sₜ moves. Once we know t and s, we know the volatility. Once the function is fixed, only the stock price needs to be simulated.</p>
<p class="aside">We use Sₜ for the stock in each model. Subscripts H, L and G on expectations and densities identify Heston, local volatility and GBM.</p>
`)}

${group('Which volatility belongs at a given time and price?', `
<p>Take all Heston paths at time t and condition on the current stock price Sₜ = s. <strong>Average their variances first, then take the square root.</strong></p>
${eqBox('σ<sub>loc</sub>²(t,s) = 𝔼<sub>H</sub>[Vₜ ∣ Sₜ = s]',
'σ<sub>loc</sub>(t,s) = √(𝔼<sub>H</sub>[Vₜ ∣ Sₜ = s])')}
<h3>Four paths near 100 after six months</h3>
<p>For a simple example, give four nearby observations equal weight.</p>
<table>
<thead><tr><th scope="col">Path</th><th scope="col">Volatility √Vₜ</th><th scope="col">Variance Vₜ</th></tr></thead>
<tbody>
<tr><th scope="row">1</th><td>10%</td><td>0.01</td></tr>
<tr><th scope="row">2</th><td>20%</td><td>0.04</td></tr>
<tr><th scope="row">3</th><td>30%</td><td>0.09</td></tr>
<tr><th scope="row">4</th><td>40%</td><td>0.16</td></tr>
<tr><th scope="row">Average</th><td>25%</td><td>0.075</td></tr>
</tbody></table>
${math('σ<sub>loc</sub>(0.5,100) ≈ √0.075 ≈ <span class="stock">27.39%</span>')}
<p>Using 25% would give a variance of 0.25² = 0.0625. That would understate the size of the squared stock moves at this price.</p>
<h3>Why variance?</h3>
<p>Over a short time dt, the conditional mean price change in both models is (r − δ)s dt. To measure dispersion to first order in dt, square each stock equation using (dW)² = dt and dt dW = (dt)² = 0. The squared drift drops out.</p>
${math('<span class="variance">Heston</span> &emsp; (dSₜ)² = Sₜ² Vₜ dt',
'<span class="stock">Local volatility</span> &emsp; (dSₜ)² = Sₜ² σ<sub>loc</sub>²(t,Sₜ) dt')}
<p>These are increments of quadratic variation. Fixing Sₜ = s leaves Vₜ random in Heston, so we average over the remaining variance uncertainty.</p>
${math('𝔼<sub>H</sub>[(dSₜ)² ∣ Sₜ = s] = s² 𝔼<sub>H</sub>[Vₜ ∣ Sₜ = s] dt',
'𝔼<sub>L</sub>[(dSₜ)² ∣ Sₜ = s] = s² σ<sub>loc</sub>²(t,s) dt')}
<p>Equate the two rates and divide by s² for s &gt; 0. This gives the local variance above. The match concerns the instantaneous drift and variance conditional on the price at each time t. Individual paths can still move differently.</p>
${fold('From the Heston joint density to the local variance', `
<p>Suppose price Sₜ and variance Vₜ under Heston have joint density q(t,s,v). Integrating over every possible variance gives the marginal stock density p<sub>H</sub>. Where this marginal is positive, divide the joint density by it to obtain the conditional variance density f(v ∣ Sₜ = s).</p>
${math('p<sub>H</sub>(t,s) = '+int('∞')+' q(t,s,v) dv',
'f(v ∣ Sₜ = s) = q(t,s,v) / p<sub>H</sub>(t,s)')}
<p>Weight each possible v by its conditional density and integrate.</p>
${math('σ<sub>loc</sub>²(t,s) = '+int('∞')+' v f(v ∣ Sₜ = s) dv',
'= ['+int('∞')+' v q(t,s,v) dv] / p<sub>H</sub>(t,s)')}
<p>Conditioning on an exact continuous price uses the density ratio. At t = 0, all paths start at S₀ with variance V₀, so σ<sub>loc</sub>²(0,S₀) = V₀ directly.</p>`)}
`, 'lvLocal')}

${group('Why the entire marginal distribution matches', `
<p><strong>The goal is to compare two distributions.</strong> For each t &gt; 0, let p<sub>H</sub>(t,s) and p<sub>L</sub>(t,s) be the densities of the stock price Sₜ under Heston and local volatility. A marginal describes one date. For example, integrating it from 90 to 110 gives the probability of being in that range at that date, whatever route the price took.</p>
<p>Matching the mean and variance of Sₜ at one date would leave its skew and tails undetermined. Here we match the <strong>instantaneous</strong> drift and variance at every time and price. For continuous Itô processes this lets us derive the same forward equation for both densities.</p>
<h3>Step 1 &emsp; Test the stock price with a smooth function</h3>
<p>Choose any smooth function f(s) that vanishes outside a finite interval strictly inside (0,∞). Think of a smooth bump that gives weight to prices around 100. Its expectation measures how much probability lies there. We can move the bump anywhere and make it as narrow as we like.</p>
<p>Write f′ and f″ for its first and second price derivatives. Itô’s formula gives</p>
${math('df(Sₜ) = f′(Sₜ) dSₜ + ½ f″(Sₜ) (dSₜ)²')}
<p>Under Heston, substitute the stock equation and (dSₜ)² = Sₜ²Vₜ dt.</p>
${math('df(Sₜ) = (r − δ)Sₜ f′(Sₜ) dt',
'&emsp; + ½ Sₜ² Vₜ f″(Sₜ) dt',
'&emsp; + Sₜ√Vₜ f′(Sₜ) '+dW('S'))}
<h3>Step 2 &emsp; Condition on the current stock price</h3>
<p>Under the usual square-integrability condition, the stochastic integral over the next interval has mean zero given all information up to t. Conditioning again on just Sₜ gives zero by the tower property. Given Sₜ = s, both Sₜ² and f″(Sₜ) are known. Only Vₜ still needs averaging in the second-order term.</p>
${math('𝔼<sub>H</sub>[Sₜ² Vₜ f″(Sₜ) ∣ Sₜ = s]',
'= s² f″(s) 𝔼<sub>H</sub>[Vₜ ∣ Sₜ = s]',
'= s² f″(s) σ<sub>loc</sub>²(t,s)')}
<p>Write b(t,s) = (r − δ)s for the drift and a(t,s) = s²σ<sub>loc</sub>²(t,s) for the conditional rate of quadratic variation. Both functions are now fixed by Heston. The expected infinitesimal change is</p>
${math('𝔼<sub>H</sub>[df(Sₜ) ∣ Sₜ = s]',
'= [b(t,s) f′(s) + ½ a(t,s) f″(s)] dt')}
<p>In local volatility, knowing Sₜ = s already fixes the variance at σ<sub>loc</sub>²(t,s). Apply Itô’s formula and again take the conditional expectation.</p>
${math('df(Sₜ) = [b(t,Sₜ) f′(Sₜ) + ½ a(t,Sₜ) f″(Sₜ)] dt',
'&emsp; + Sₜ σ<sub>loc</sub>(t,Sₜ) f′(Sₜ) '+dW('L'),
'𝔼<sub>L</sub>[df(Sₜ) ∣ Sₜ = s]',
'= [b(t,s) f′(s) + ½ a(t,s) f″(s)] dt')}
<p><strong>Why do we get the same expression twice?</strong> Both stocks have the same drift. We defined σ<sub>loc</sub>²(t,s) to be exactly the average 𝔼<sub>H</sub>[Vₜ ∣ Sₜ = s] that appears in Heston. For continuous diffusions, this fixes the coefficients of both f′ and f″. Jumps would add a term that depends on the distribution of jump sizes.</p>
${eqBox('𝔼<sub>H</sub>[df(Sₜ) ∣ Sₜ = s] = 𝔼<sub>L</sub>[df(Sₜ) ∣ Sₜ = s]')}
<p>From here, Steps 3 to 5 are identical for both models. They turn the expected change <strong>at a given price</strong> into an equation for <strong>how likely each price is</strong>. We still have to show that this equation determines a single distribution.</p>
<h3>Step 3 &emsp; Average over all current prices</h3>
<p>Take either model and write p(t,s) for its own stock density. Apply the tower property, divide by dt and write the result as a time derivative.</p>
${math('𝔼[df(Sₜ)] = 𝔼[𝔼[df(Sₜ) ∣ Sₜ]]',
'd𝔼[f(Sₜ)] / dt = 𝔼[b(t,Sₜ) f′(Sₜ)]',
'&emsp; + ½ 𝔼[a(t,Sₜ) f″(Sₜ)]')}
<p>Express each expectation as an integral over s. Assume we can differentiate under the integral. The function f does not depend on time, so the time derivative ∂<sub>t</sub> acts only on p. We suppress the arguments (t,s) of b, a and p below.</p>
${math('𝔼[f(Sₜ)] = '+int('∞')+' f(s) p(t,s) ds',
'd𝔼[f(Sₜ)] / dt = '+int('∞')+' f ∂<sub>t</sub>p ds')}
${eqBox(int('∞')+' f ∂<sub>t</sub>p ds = '+int('∞')+' f′ b p ds + ½ '+int('∞')+' f″ a p ds')}
<p>At this stage we have the same equation with two possibly different densities. We still need to show why the equation determines p.</p>
<h3>Step 4 &emsp; Move the derivatives from f to the density terms</h3>
<p>Set A = bp and B = ap. Write ∂<sub>s</sub> for one price derivative and ∂<sub>ss</sub> for two. For the first integral, use integration by parts once.</p>
${math(int('∞')+' f′ A ds = [f A]₀<sup>∞</sup> − '+int('∞')+' f ∂<sub>s</sub>A ds')}
<p>For the second integral, apply it once to f″, then again to f′.</p>
${math(int('∞')+' f″ B ds = [f′ B]₀<sup>∞</sup> − '+int('∞')+' f′ ∂<sub>s</sub>B ds',
int('∞')+' f′ ∂<sub>s</sub>B ds = [f ∂<sub>s</sub>B]₀<sup>∞</sup> − '+int('∞')+' f ∂<sub>ss</sub>B ds')}
<p>Substituting the second line into the first changes the sign twice.</p>
${math(int('∞')+' f″ B ds = [f′ B − f ∂<sub>s</sub>B]₀<sup>∞</sup>',
'&emsp; + '+int('∞')+' f ∂<sub>ss</sub>B ds')}
<p><strong>Why do the boundary terms vanish?</strong> We chose f with compact support inside (0,∞). Suppose the bump is zero everywhere outside 90 to 110.</p>
${localTestFunction()}
<p>We can integrate from 80 to 120 with exactly the same result. At both ends, f and f′ are identically zero in a neighborhood. Thus fA, f′B and f ∂<sub>s</sub>B all vanish there.</p>
<p>The same argument works around any such bump. It requires no assumption that the density itself vanishes at the endpoints. We will still need appropriate boundary behavior for uniqueness.</p>
<h3>Step 5 &emsp; Recover the Fokker–Planck equation</h3>
<p>Collect the three remaining integrals on the left. Each contains the same undifferentiated f.</p>
${math(int('∞')+' f [∂<sub>t</sub>p + ∂<sub>s</sub>A − ½ ∂<sub>ss</sub>B] ds = 0')}
<p>Suppose the expression in brackets were continuous and positive at some price. It would stay positive throughout a small interval. Choose a nonnegative bump supported there and positive inside. The integral would be positive, a contradiction. The same argument rules out a negative value.</p>
<p>Since the integral vanishes for <strong>every</strong> smooth test function of compact support, the bracket must vanish. Substituting A and B gives the forward equation for the stock density.</p>
${eqBox('∂<sub>t</sub>p = −∂<sub>s</sub>(bp) + ½ ∂<sub>ss</sub>(ap)')}
<p class="aside">This derivation uses smooth densities to show the derivatives explicitly. With less regularity the integral identity in Step 3 expresses the equation in weak form, with the derivatives on f.</p>
<h3>Step 6 &emsp; Compare the two solutions</h3>
<p>Put the coefficients back into each equation. Crucially, both use the same function σ<sub>loc</sub>²(t,s) = 𝔼<sub>H</sub>[Vₜ ∣ Sₜ = s].</p>
${math('<span class="variance">∂<sub>t</sub>p<sub>H</sub></span> = −∂<sub>s</sub>[(r − δ)s p<sub>H</sub>]',
'&emsp; + ½ ∂<sub>ss</sub>[s² σ<sub>loc</sub>²(t,s) p<sub>H</sub>]',
'<span class="stock">∂<sub>t</sub>p<sub>L</sub></span> = −∂<sub>s</sub>[(r − δ)s p<sub>L</sub>]',
'&emsp; + ½ ∂<sub>ss</sub>[s² σ<sub>loc</sub>²(t,s) p<sub>L</sub>]')}
<p>Both start from the same point mass at S₀, so 𝔼<sub>H</sub>[f(S₀)] = 𝔼<sub>L</sub>[f(S₀)] = f(S₀).</p>
<p><strong>What remains to prove? Uniqueness.</strong> We would need to verify that both models satisfy the same boundary conditions at zero and infinity and that, with these coefficients and initial law, the forward equation admits at most one nonnegative solution of total mass one. The compact support argument in Step 4 only removed boundary terms from the calculation.</p>
<p>We assume these conditions hold here. Since both densities solve the same problem, they must agree. We never need an explicit formula for either density.</p>
${eqBox('p<sub>H</sub>(t,s) = p<sub>L</sub>(t,s) &emsp; for each t &gt; 0')}
<p>This is the one-time distribution match behind <strong>Gyöngy’s mimicking theorem</strong>, also called Markovian projection. It says how likely each price is at each date. It leaves open how prices on different dates move together.</p>
`, 'lvProjection')}

${group('Why constant volatility generally misses the match', `
<p>GBM can use one number to match the expected <strong>area under the variance path</strong> up to a chosen horizon T. Let σ<sub>G</sub> be that constant volatility and I<sub>T</sub> the accumulated Heston variance.</p>
${math('I<sub>T</sub> = '+int('T')+' V<sub>u</sub> du',
'σ<sub>G</sub>² T = 𝔼<sub>H</sub>[I<sub>T</sub>] = '+int('T')+' 𝔼<sub>H</sub>[V<sub>u</sub>] du')}
<p>The tower property shows what gets averaged away. At each time u, first condition on the stock price, then average across prices.</p>
${math('𝔼<sub>H</sub>[V<sub>u</sub>] = 𝔼<sub>H</sub>[𝔼<sub>H</sub>[V<sub>u</sub> ∣ S<sub>u</sub>]]',
'= 𝔼<sub>H</sub>[σ<sub>loc</sub>²(u,S<sub>u</sub>)]')}
<p>Dividing the area by T then averages across time. Imagine a local volatility of 35% near a price of 80 and 15% near 120 on the same date. One constant cannot give both prices the correct instantaneous variance. The coefficient of the second derivative in the forward equation generally changes, so the stock distributions can differ.</p>
${fold('Derive the matched GBM volatility', `
<p>Let m(u) = 𝔼<sub>H</sub>[V<sub>u</sub>]. The variance shock has mean zero. Taking expectations in the variance equation gives</p>
${math('m′(u) = κ(θ − m(u)), &emsp; m(0) = V₀',
'd[e<sup>κu</sup>(m(u) − θ)] / du = e<sup>κu</sup>[m′(u) + κ(m(u) − θ)] = 0',
'e<sup>κu</sup>(m(u) − θ) = V₀ − θ',
'm(u) = θ + (V₀ − θ)e<sup>−κu</sup>')}
<p>Integrate the constant and exponential separately for κ &gt; 0.</p>
${math('𝔼<sub>H</sub>[I<sub>T</sub>] = θT + (V₀ − θ) '+int('T')+' e<sup>−κu</sup> du',
'= θT + (V₀ − θ)(1 − e<sup>−κT</sup>) / κ')}
${eqBox('σ<sub>G</sub>² = θ + (V₀ − θ)(1 − e<sup>−κT</sup>) / (κT)')}
<p>Take the positive square root to obtain volatility. For κ = 0 the expected variance stays at V₀. In general the matched constant depends on the chosen T.</p>`)}
${fold('When can all three models agree?', `
<p>Set ξ = 0. The variance then follows a deterministic curve Vₜ = θ + (V₀ − θ)e<sup>−κt</sup>. The log return at T is normal because the stock shock has a deterministic integrand.</p>
${math('ln(S<sub>T</sub>/S₀) = (r − δ)T − ½ I<sub>T</sub> + '+int('T')+' √V<sub>u</sub> '+dW('S','u'))}
<p>The integral has mean zero and variance I<sub>T</sub>. GBM with σ<sub>G</sub>² T = I<sub>T</sub> therefore matches the terminal distribution at this T. If V₀ = θ as well, the variance is constant, and a single GBM matches at every date.</p>`)}
`)}

${group('European call prices and the limits of the match', `
<h3>Which information are we conditioning on?</h3>
<p>Today is time 0. Fix S₀ and V₀ in Heston. Start local volatility at the same S₀ with the surface built from that Heston starting state. The effect of V₀ is already in the surface. All expectations below use this starting information.</p>
<p>For any integrable payoff g(S<sub>T</sub>) paid at maturity T, today’s price depends only on the marginal density p(T,s) and the discount factor.</p>
${math('e<sup>−rT</sup> 𝔼[g(S<sub>T</sub>)] = e<sup>−rT</sup> '+int('∞')+' g(s) p(T,s) ds')}
<p>Since the two densities agree at T, <strong>every such payoff has the same price today</strong>. For a European call with strike K, take g(s) = max(s − K, 0).</p>
${math('C(0,K,T) = e<sup>−rT</sup> 𝔼[max(S<sub>T</sub> − K, 0)]',
'= e<sup>−rT</sup> '+int('∞')+' max(s − K, 0) p(T,s) ds')}
<p>Prices at or below K contribute zero. Above K the payoff is s − K, so only the upper tail of the density contributes.</p>
${math('C(0,K,T) = e<sup>−rT</sup> '+int('∞','K')+' (s − K) p(T,s) ds')}
<p>With the exact projection, this integral agrees for every strike and maturity.</p>
${eqBox('C<sub>H</sub>(0,K,T) = C<sub>L</sub>(0,K,T)')}
<p>So today the two models give the same call price surface and, wherever it is uniquely defined, the same implied volatility surface.</p>
<h3>What changes at an intermediate date?</h3>
<p>Suppose we also learn that Sₜ = 90 at some time 0 &lt; t &lt; T. Even today, we can ask how the paths passing through 90 at t will finish. To value the payoff at t given just this price, we average over that subset and discount from T to t.</p>
${math('e<sup>−r(T−t)</sup> 𝔼[g(S<sub>T</sub>) ∣ Sₜ = 90]')}
<p>The original projection matches the distribution at t and the distribution at T separately. The conditional expectation above depends on the <strong>joint distribution of (Sₜ, S<sub>T</sub>)</strong>, which can differ. If we also observe Vₜ, Heston uses both Sₜ and Vₜ to price the option at t. The original local volatility model uses Sₜ and its fixed surface.</p>
${fold('How can two different prices at t give the same price today?', `
<p>Take two simple models A and B with zero rates and dividends. Start at 100. Half the paths reach 90 at t and half reach 110. At T both models give probabilities of 40%, 20% and 40% for 80, 100 and 120 respectively.</p>
<p>A call struck at 100 pays 20 only at 120. Both models therefore price it at 0.40 × 20 = 8 today. Now split the chance of finishing at 120 by the price at t.</p>
${math('Sₜ = 90 &emsp; A gives 10% × 20 = 2 &emsp; B gives 20% × 20 = 4',
'Sₜ = 110 &emsp; A gives 70% × 20 = 14 &emsp; B gives 60% × 20 = 12')}
<p>Weight the two states equally to recover today’s price in each model.</p>
${math('A &emsp; ½(2 + 14) = 8', 'B &emsp; ½(4 + 12) = 8')}
<p class="aside">These are illustrative probabilities for two dates. They show why matching both marginals leaves room for different conditional prices.</p>`, 'lvTwoDates')}
<h3>What if we start again at t?</h3>
<p>Make t the new valuation date. Observe Sₜ = s and Vₜ = v, then <strong>rebuild the projection</strong> from that state. For each future date u and price x the new local variance is</p>
${math('σ<sub>new</sub>²(u,x) = 𝔼<sub>H</sub>[V<sub>u</sub> ∣ S<sub>u</sub> = x, Sₜ = s, Vₜ = v]')}
<p>Under the same assumptions, the new projection matches Heston’s European prices again at t for every later expiry. The surface built at time 0 need not give that result.</p>
<h3>Finishing below 80 versus ever crossing 80</h3>
<p>Imagine a stock starting at 100. The two models give the same probability of <strong>finishing below 80</strong>. A path that drops to 75 and recovers to 105 still counts toward the probability of <strong>ever falling below 80</strong>. To calculate the latter we need to know how prices at different times fit together.</p>
<p>Barrier options, which depend on crossing a level, and Asian options, which depend on a path average, can therefore have different prices even today.</p>
`)}
`;

const chapters = {g:genesis, r:reflection, gir:girsanov, gb:gbm, he:heston, nu:numeraireTheory({group,fold,math,eqBox}), lv:localVolatility};

// Keep controls, visual encodings and rendering conventions with their own plots.
const surfaceGrid = fold('How are the slices spaced?', `
  <p>Analytical densities use a separate time grid. Scaling spreads the slices over the horizon. Time progression reveals fixed dates and adds a final slice at T. At time zero every path starts at the same point, so the first density slice is at a positive time.</p>`);
const bandsGuide = `<p>Turn on <strong>±1, ±2 or ±3 SD</strong> to mark μt ± kσ√t for k = 1, 2 or 3. Each band describes the spread at a single time. A path can leave it and finish inside it.</p>`;
const hitGuide = `<p>The Studio interpolates the first hit time for display. Rotating the paths leaves the original hit statistics intact.</p>`;
const histogramGuide = fold('How are the bars scaled?', `
  <p>For a bin of width Δx, divide the sum of its normalized weights by Δx to get the weighted density. With equal weights, divide the count by N Δx. Lighting and path selection leave both estimates unchanged.</p>`);
const limitsGuide = fold('Plot range and sample size', `
  <p>In <strong>Custom sweep</strong>, open <strong>Plot range</strong> to change the visible window. Relative limits use percentages of the automatic range for the full loop. Absolute limits use the units of the axis.</p>
  <p>Where available, <strong>Draw up to</strong> limits the paths you see. Cropping or drawing fewer paths leaves all N simulations in the sample estimates.</p>`);
// Shared GBM coordinate and height notation for the Transform and Density guides.
const shapeGuide = `<p>Let S₀ be the starting price and Sₜ the stock price after t years. The log return is Lₜ = ln(Sₜ/S₀). The floor shows time and the displayed value Yₜ. The Shape slider α moves Yₜ from the linear approximation S₀(1 + Lₜ) at α = 0 to the exact price Sₜ at α = 1.</p>
  <p>For a move from 100 to 144, Lₜ = ln(1.44) ≈ 0.3646. At α = 0, ½ and 1, the chart shows 136.46, 140 and 144 respectively.</p>`;
const heightGuide = fold('Density and height scales', `
  <p>At fixed time t, f<sub>Y</sub> is the density of the displayed value Yₜ. To obtain it, divide the normal density of the log return Lₜ by the local change of scale dYₜ/dLₜ = S₀ exp(αLₜ).</p>
  <p>The plotted height H uses a reference factor A. It combines the upper limits of the initial price S₀, volatility σ and horizon T during the sweep. For fixed inputs it uses their current values.</p>
  ${math('A = S<sub>0,max</sub> σ<sub>max</sub> √T<sub>max</sub>', 'H = 0.93 tanh(0.66 √(A f<sub>Y</sub>))')}
  <p>The square root lifts the tails. The hyperbolic tangent (tanh) compresses high peaks. Integrate f<sub>Y</sub> to recover probability.</p>`);

const viewNotes = {
  lv:{
    'Local volatility surface':`
      <p>Follow a fixed time t across stock prices s. Height and color show the annualized local volatility σ<sub>loc</sub>(t,s). The white starting point is √V₀ at S₀. <strong>Slice at T</strong> highlights the final edge. Turn on <strong>Matched GBM plane</strong> to see the constant volatility that matches expected accumulated variance through T.</p>
      <p>The surface widens as prices spread. Each cross-section covers approximately the 1st to 99th percentiles of Heston prices at that time. Change <strong>Stock price s</strong> to move the marker along the final edge. The readout shows <strong>Outside fan</strong> when the selected price lies beyond that region.</p>
      <p><strong>Try changing ρ.</strong> Negative correlation often puts higher volatility on the low-price side. Reverse the sign and watch the slope change. Then set ξ to zero. Each cross-section becomes flat across prices, even while its height can change over time.</p>
      ${fold('How does the Studio estimate the surface?', `
        <p>Simulate N Heston paths, where N is the selected number of simulations per model. Use the quadratic-exponential scheme and a martingale correction (QE-M). At each date record every pair (Sₜ,Vₜ). The paths will almost never hit a chosen price exactly, so we use nearby observations.</p>
        <p>Group the observations by log stock price. Around each target, fit a straight line to variance against log price, weighting nearby observations more heavily with a Gaussian kernel. The fitted value at the target estimates 𝔼<sub>H</sub>[Vₜ ∣ Sₜ = s]. In sparse regions widen the neighborhood and fall back to a weighted mean if the line is unreliable.</p>
        <p>To reduce sampling noise, blend the standardized deviations from mean variance across nearby dates at comparable log prices. Interpolate variance between grid points and take the square root to obtain volatility. The fit extends beyond the visible surface. Outside the fitted grid we hold the nearest estimate fixed. When ξ = 0 the variance curve is known exactly, so we skip the fit.</p>
        <p><strong>Plot range</strong> crops the display. All N paths still contribute to the fit and terminal comparisons.</p>`)}
      ${fold('How does the time grid change with the horizon?', `
        <p>Let n be the selected number of time steps. In Scaling, Δt = T/n. In Time progression, Δt = 3/n years and the simulation stops at T, shortening the last step if necessary. With n = 120 and T = 1 year, Scaling uses 120 steps and Time progression uses 40. Extending T in Time progression preserves the completed steps for a fixed seed and unchanged model parameters.</p>`)}`,
    'Marginal distributions':`
      <p>At a fixed horizon T, compare the densities of the stock price S<sub>T</sub>. The area under a density between two prices estimates the probability of finishing in that interval. <strong>Gap to GBM</strong> subtracts the GBM density at each price. Positive values mean more density there than under GBM.</p>
      <p>Click a price on the chart or move <strong>Price threshold s</strong>. The marker shows density at that price. The readout P(S<sub>T</sub> &gt; s) gives the probability of finishing above it under ℚ. For Heston and local volatility, count the fraction of simulated endpoints above s. For GBM use the exact lognormal probability.</p>
      <p><strong>Local vol − Heston</strong> compares the two probabilities in percentage points (pp). For example, 42% minus 40% gives +2 pp. The lower curves compare densities against GBM at each price.</p>
      ${fold('How do we test the projection with fresh paths?', `
        <p>After estimating the surface from N Heston paths, start N new paths at S₀. Each uses its own independent standard normal shocks. At the start of a step, read local variance v = σ<sub>loc</sub>²(t,Sₜ) from the fitted surface at the new path’s current price.</p>
        <p>Itô’s formula for ln S gives a drift correction of −v/2. Freeze v over the step and write ε for a fresh standard normal draw. This gives the log-Euler update</p>
        ${math('ln S<sub>t+Δt</sub> = ln Sₜ + (r − δ − ½v) Δt + √(v Δt) ε')}
        <p>Repeat until T and exponentiate to get S<sub>T</sub>. When ξ = 0 the variance is deterministic, so the exact integrated variance over each step replaces v Δt.</p>
        <p>The theorem uses the exact conditional variance in continuous time. Here the finite Heston sample, smoothing, time discretization and new random shocks can all create visible differences. Increase N to reduce sampling noise and use more time steps to check discretization. Discrepancies can be larger in sparse tails, especially at high ξ and near-perfect shock correlation.</p>`)}
      ${fold('How are the density curves smoothed?', `
        <p>Each simulated log price ln S<sub>T</sub> contributes a small Gaussian curve with standard deviation h. For N paths and matched GBM volatility σ<sub>G</sub>, the Studio uses the same width for all models.</p>
        ${math('h = 1.06 σ<sub>G</sub> √T N<sup>−1/5</sup>')}
        <p>Average these curves to estimate the log-price density g. Since d(ln s)/ds = 1/s, the corresponding stock density is g(ln s)/s.</p>
        <p>Apply the same smoothing to GBM by adding h² to the variance of its normal log price. This changes only the displayed density. The probability readouts and call prices use the original distributions, including prices outside the plot range.</p>`)}`,
    'Call pricing':`
      <p>Click a strike or move <strong>Strike K</strong>. The upper curves show today’s call prices for the same expiry T. The lower plot subtracts the model selected under <strong>Gap relative to</strong>. With Heston as the reference, zero means the two prices agree. In the Neon theme, the gold line shows GBM minus Heston and the pink line shows local volatility minus Heston. The percentage beside the gold gap divides that difference by the Heston price.</p>
      <p><strong>Try Widening gap.</strong> Only K moves, from 100 to 140 and back. The stock distributions stay fixed. Watch how both calls get cheaper while the difference between their prices grows over most of the sweep.</p>
      ${fold('Why can GBM look so close at one strike?', `
        <p>At K = 100, Heston finishes above the strike more often. When GBM does clear it, the average payoff is larger. Those two effects almost cancel. Under each model’s pricing measure ℚ, multiply the probability of exercise by the average payoff given exercise, then discount.</p>
        ${math('C(K) = e<sup>−rT</sup> ℚ(S<sub>T</sub> &gt; K) × 𝔼<sub>ℚ</sub>[S<sub>T</sub> − K ∣ S<sub>T</sub> &gt; K]')}
        <p>In this preset, S₀ = 100, T = 2.4 years, ρ = −0.72 and the matched GBM volatility is 21.13%. At K = 100 the two calculations are approximately</p>
        ${math('Heston &emsp; e<sup>−0.096</sup> × 59.58% × 28.71 ≈ 15.54',
        'GBM &emsp; e<sup>−0.096</sup> × 52.24% × 33.58 ≈ 15.94')}
        <p>Raise K and fewer outcomes contribute. With negative correlation here, higher stock prices tend to coincide with lower variance. Heston puts less weight on very large gains than matched GBM. At K = 140 that difference matters much more.</p>
        <div style="overflow-x:auto"><table aria-label="Call prices in the Widening gap preset">
        <thead><tr><th>Strike</th><th>Heston</th><th>GBM</th><th>Gap</th><th>Gap (%)</th></tr></thead>
        <tbody><tr><th>100</th><td>15.540</td><td>15.936</td><td>+0.396</td><td>+2.5%</td></tr>
        <tr><th>120</th><td>6.885</td><td>8.488</td><td>+1.602</td><td>+23.3%</td></tr>
        <tr><th>140</th><td>2.339</td><td>4.290</td><td>+1.951</td><td>+83.4%</td></tr></tbody></table></div>
        <p class="aside">These are fixed examples using Fourier integration for Heston and Black–Scholes for GBM. Gaps use unrounded prices. The exact local volatility projection gives the Heston column at every strike.</p>
        <p><strong>Why does the gold curve flatten?</strong> Increase the strike by a small amount ΔK. Almost every payoff above the strike falls by ΔK. Payoffs below it stay at zero. For each model the slope is therefore −e<sup>−rT</sup> ℚ(S<sub>T</sub> &gt; K). Write ℚ<sub>H</sub> and ℚ<sub>G</sub> for probabilities under Heston and GBM. Subtract the two slopes to see how the gap D changes.</p>
        ${math('D(K) = C<sub>G</sub>(K) − C<sub>H</sub>(K)',
        'D′(K) = e<sup>−rT</sup> [ℚ<sub>H</sub>(S<sub>T</sub> &gt; K) − ℚ<sub>G</sub>(S<sub>T</sub> &gt; K)]')}
        <p>The two tail probabilities cross near K = 136.6 in this example. The gap in price units peaks there and then shrinks as both calls approach zero. The percentage gap can still grow because the Heston price falls so quickly. Compare the probabilities at the same K in <strong>Marginal distributions</strong>.</p>`, 'lvGapExample')}
      ${fold('Why can the simulated local volatility gap look just as large?', `
        <p>The Studio estimates local variance from simulated Heston paths, then uses fresh shocks to simulate the fitted diffusion. It never fits a separate call price at each strike. Finite samples, smoothing and the time grid all introduce error. In Monte Carlo mode the Heston reference itself also varies with the sample.</p>
        <p>At K = 100 the underlying GBM gap is only 0.396. With the default 4,000 paths per model and 120 steps over three years, the simulated local volatility minus Heston gap had a standard deviation of about 0.44 across 120 runs with different seeds. One run can easily make the two gaps look comparable.</p>
        <p>Choose <strong>Fourier</strong> to remove Heston sampling noise. Change the seed and watch the local volatility estimate move while Heston and GBM stay fixed. A persistent GBM gap can reflect a different distribution even after simulation error becomes small.</p>`)}
      <p>The same level serves as <strong>Stock price s</strong> on the surface, <strong>Price threshold s</strong> in Marginal distributions and <strong>Strike K</strong> here. A finish at K + 20 contributes twice as much payoff as one at K + 10.</p>
      ${fold('What do the 95% MC bands measure?', `
        <p>For a given strike, write Y<sub>i</sub> = e<sup>−rT</sup> max(S<sub>T,i</sub> − K, 0) for the discounted payoff on path i. The estimate Ĉ is the average of the N payoffs. With independent paths and finite payoff variance, the variance of their average is Var(Y<sub>i</sub>)/N. Estimate it with the sample variance divided by N.</p>
        ${math('SE² = ∑<sub>i=1</sub><sup>N</sup> (Y<sub>i</sub> − Ĉ)² / [N(N − 1)]',
        'Approximate 95% interval at K = Ĉ ± 1.96 SE')}
        <p>Enable <strong>95% MC bands</strong> to compare each curve with its own sampling noise. With GBM or Fourier Heston as the reference, subtract the same price from both ends in the lower plot. This leaves the width unchanged. When Heston itself is a Monte Carlo reference, only the upper plot shows bands because the two estimates share data. When no simulated price clears a strike, we omit that band. Estimates based on only a few positive payoffs can be unreliable.</p>
        <p>The local volatility interval treats the fitted surface as fixed. It excludes error from estimating that surface and from discretizing time. The Heston sample also helped fit the surface, so these two bands alone cannot establish a statistically significant difference between models.</p>`)}
      ${fold('How are the three prices calculated?', `
        <p>For <strong>Monte Carlo</strong> (MC), use each model’s own N terminal prices. Local volatility always uses this method. Denote outcome i by S<sub>T,i</sub>. Average all N payoffs, including every zero, and discount the average to today.</p>
        ${math('Ĉ(0,K,T) = e<sup>−rT</sup> [∑<sub>i=1</sub><sup>N</sup> max(S<sub>T,i</sub> − K, 0)] / N')}
        <p>For <strong>Fourier</strong>, Heston gives a formula for the characteristic function of the log stock return. This function describes the distribution in terms of frequencies. The Studio integrates it numerically to price each call directly. The price is independent of the simulation count, time grid and seed. With ξ = 0 it uses the deterministic variance formula. If the integral cannot be evaluated reliably, the legend reports <strong>MC fallback</strong>.</p>
        <p>For GBM, use the Black–Scholes formula with the matched volatility σ<sub>G</sub>. Let Φ denote the standard normal cumulative distribution function.</p>
        ${math('d₁ = [ln(S₀/K) + (r − δ + ½σ<sub>G</sub>²)T] / (σ<sub>G</sub>√T)',
        'd₂ = d₁ − σ<sub>G</sub>√T',
        'C<sub>G</sub> = S₀ e<sup>−δT</sup> Φ(d₁) − K e<sup>−rT</sup> Φ(d₂)')}
        <p>Changing K reuses the terminal prices. The exact projection gives identical European call prices even when the numerical estimates differ. The gap to GBM can persist as N increases.</p>`)}`
  },
  nu:{
    'Measure change':`
      <p>Start at Xₜ = 100 with zero drift under ℚ<sup>N</sup>. The default correlation of 0.80 and exposures of 0.55 and 0.25 raise the drift by 0.80 × 25 × (0.55 − 0.25) = 6 per year. After one year the exact means are 100 and 106.</p>
      <p><strong>Follow a pair.</strong> Both paths use the same Brownian increments. Only the drift changes. The dashed line is the original expected level and the solid line is the new one. Their gap grows at the drift difference per year.</p>
      <p><strong>Time progression.</strong> Keep the other controls fixed and increase the horizon τ from one year to two. The first 256 steps stay in place and another 256 appear. Rewind to one year to recover the same paths and weights. Between grid points, the last shock scales with the square root of the fraction of the step completed.</p>
      <p><strong>Scaling.</strong> The same 256 shocks span the entire horizon. Doubling τ doubles each time step and multiplies each Brownian increment by √2. Both modes give the same paths at one year.</p>
      <p><strong>Read across to T.</strong> The curves show the two exact normal densities, each with standard deviation σ<sub>X</sub>√τ. A bar adds the weights L of the original outcomes in its bin, divided by the simulation count and bin width. The bars should trace the new density. With zero diffusion the terminal level is certain.</p>
      <p>The baseline is the original sample mean. The toolbar shows the exposure difference λ, drift change Δμ and mean change ΔE. Compare the next two estimates with the exact mean under ℚ<sup>M</sup>. The weighted estimate averages L X<sub>T</sub> directly. Sample covariance uses the sample mean weight, which can differ from one. The reported standard errors measure sampling noise in each estimate.</p>
      <p class="aside">Draw up to changes the number of path pairs on screen. All simulations contribute to the estimates, including outcomes outside the Plot range. The horizontal axis shows elapsed time from t. The gold marker moves with the horizon τ on a fixed three-year axis. Custom sweeps use the maximum horizon in the loop unless you set a different Plot range. The density always refers to T = t + τ.</p>`,
    Covariance:`
      <p>The floor spans the shock correlation ρ and the volatility σ<sub>M</sub> of the new numeraire. Each height gives the adjustment when moving from ℚ<sup>N</sup> to ℚ<sup>M</sup>. The bright point marks your settings. The white line holds ρ fixed. The other highlighted line holds σ<sub>M</sub> fixed. The curved contours connect equal heights.</p>
      <p>Choose <strong>Drift per year</strong> to see ρσ<sub>X</sub>(σ<sub>M</sub> − σ<sub>N</sub>). Choose <strong>Mean at T</strong> to multiply that height by the time horizon τ. Doubling τ doubles the change in the terminal mean while leaving the drift adjustment unchanged.</p>
      <p>The surface crosses the zero plane where ρ = 0 or the two numeraires have equal exposures. Crossing either line reverses the sign. Move the volatility of N to slide one crossing across the surface.</p>
      <p class="aside">The surface and statistics use exact values. Plot range crops the two horizontal axes. A selected point outside the crop still contributes its values to the statistics.</p>`
  },
  g: {
    'Sculpture': `<p>Time t and position Xₜ span the floor. Follow one path to the bright edge at the horizon T, then rotate the surface to see where the endpoint sits within the distribution. Overlapping paths add light.</p>
      <p>Slice color tracks time. Height is proportional to density, so doubling the density doubles the height. Sweep drift μ to move the ridge or volatility σ to widen the slices.</p>`,
    'Paths': `<p>Time runs to the right and position runs vertically. At the horizon T, compare the horizontal bars with the white normal curve. Both use the same density scale.</p>
      <p>For N simulations, divide the number of endpoints in a bin by N and by the bin width Δx.</p>
      ${math('Bin density = count / (N Δx)')}
      <p>Automatic bounds allow four standard deviations on either side of the mean. A tighter range can hide endpoints while leaving the denominator unchanged.</p>`,
    'Density': `<p>Each slice shows the analytical density over position at one time. Color tracks time and the bright edge marks the horizon T. Height uses the same linear scale across slices.</p>
      <p>Raise volatility σ. Each complete slice spreads and its peak falls while its area stays one. Changing the number of simulations N affects the sample statistics only.</p>`
  },
  r: {
    'Ensemble': `<p>Dots mark the first time each Brownian path reaches the barrier x. The legend separates paths that miss, finish beyond the barrier, or hit and return. Rotate the returning segments through 180° to compare the two groups of hits. Statistics describe the original endpoints.</p>
      <p>At horizon T, the inset divides the Brownian endpoint B<sub>T</sub> by its standard deviation √T. This gives a standard normal curve. The cutoffs ±|x|/√T move as you change the barrier or horizon. The two shaded tails add up to the hit probability.</p>`,
    'Single path': `<p>Follow the path to its first hit of the barrier x, then rotate only the remaining segment. At 180° its distance from the barrier stays the same and its side reverses. For x = −1, an endpoint at −0.6 moves to −1.4.</p>
      <p><strong>Next path</strong> finds another path in the same sample that hits the barrier and returns. <strong>Resample</strong> generates a new sample. During a Time progression sweep, the Studio looks ahead to the end of the loop’s time range to choose an example and follows it from the start. The hit rate uses the full sample.</p>`
  },
  gir: {
    'Illuminated paths': `<p>The likelihood ratio Zₜ, labeled Z(t) in the lighting controls, is the weight at time t. The terminal weight Z<sub>T</sub> is its value at the horizon T.</p>
      <p><strong>Original measure ℙ</strong> counts every path equally. <strong>Terminal</strong> colors a whole path using Z<sub>T</sub>. <strong>Dynamic</strong> colors each segment using Zₜ at its end. Both weighted modes use the same normalized terminal weights for the endpoint bars.</p>
      ${fold('Reading the gradient', `
      <p>Let Z be the weight used for lighting. The hyperbolic tangent (tanh) maps the log weight onto a bounded color scale.</p>
      ${math('Color position = ½[1 + tanh(0.42 ln Z)]')}
      <p>Z = 1 sits at the midpoint. Weights ¼ and 4 fall equally far on either side. Overlapping strokes add light. Only color uses this transformation. Terminal lighting can recolor earlier segments as the horizon moves.</p>`)}
      ${fold('Which paths light up?', `
      <p><strong>Hybrid sampling</strong> draws a random share, then fills the remaining places without replacement from the selected upper percentile. For 150 paths at 70% random, that gives 105 random and 45 ranked draws. If the pool runs short, the next highest ranks enter.</p>
      <p><strong>Individual weight</strong> favors high endpoints for a positive tilt θ and low endpoints for a negative tilt. At θ = 0 the weights tie. <strong>Weighted bar height</strong> ranks paths by their endpoint bar, including all ties at the cutoff. The 100th percentile starts with the tallest bar.</p>
      <p><strong>Weighted sampling</strong> draws with replacement in proportion to the terminal weight Z<sub>T</sub>. A path may appear more than once. To keep the same paths in Time progression, use 100% random. These choices affect the drawing only.</p>
      <p>If a grouped endpoint is selected for display, a Brownian bridge draws a path conditional on that endpoint. In Time progression this illustrated path can change as T moves.</p>
      <p>The <strong>Tilt + T + random share</strong> preset ranks by weighted bar height. At 1× a 36-second loop cycles the tilt three times, the horizon once and the random share twice.</p>`)}`,
    'Density surfaces': `<p>Pick a time t and a position x on the floor. <strong>Overlay</strong> shows two heights at that point, the original density f<sub>ℙ</sub>(t, x) and the tilted density f<sub>ℚ</sub>(t, x).</p>
      <p><strong>Density difference</strong> shows how much density the tilt adds or removes at x. The surface rises above the floor where ℚ gains density and dips below it where ℚ loses density.</p>
      ${math('D = f<sub>ℚ</sub> − f<sub>ℙ</sub>')}
      <p>At a fixed t, the signed area over an interval gives the change in probability of landing in that interval. Across the whole line the gains and losses cancel. In <strong>Crossing densities</strong>, watch the two sides flatten at θ = 0 and swap as θ changes sign.</p>
      <p><strong>Likelihood ratio</strong> asks how many times as much density ℚ assigns to the same position. The ratio Z can be enormous in the tails even when both densities are tiny.</p>
      ${math('Z = f<sub>ℚ</sub> / f<sub>ℙ</sub> &emsp; H = ln(1 + Z)')}
      <p>The plot uses height H. The natural log compresses large ratios, and adding one keeps the surface above the floor as Z approaches zero. Where the densities agree, Z = 1 and H = ln 2 ≈ 0.693. Probability calculations use Z.</p>
      ${fold('One point on all three surfaces', `
      <p>Suppose the two heights in Overlay are 0.10 under ℙ and 0.20 under ℚ.</p>
      ${math('D = 0.20 − 0.10 = +0.10','Z = 0.20 / 0.10 = 2','H = ln(1 + 2) = ln 3 ≈ 1.10')}
      <p>In a narrow interval of width 0.01 around x, the probability rises from about 0.1% to 0.2%. That is a gain of 0.1 percentage points and a doubling of probability. To recover the ratio from the plotted function, use Z = exp(H) − 1.</p>`)}`,
    'Two routes': `<p>In Paired paths, start with the same Brownian position Bₜ at time t. The reweighted route keeps the position and changes the weight. The drifted route adds θt, where θ is the tilt. At the horizon T, the shift is θT.</p>
      <p>At θ = 0 the samples coincide path by path. Increase |θ| and watch the effective sample size of the reweighted estimate fall.</p>
      <p>Separate densities share a scale and a dashed target curve. In Terminal density overlay, compare the bars with the stepped outline. The common scale fits both histograms and the target density.</p>`
  },
  gb: {
    'Transform': shapeGuide + `<p>Use Layers to isolate paths or density. At α = 0 the linearized value may be negative even though the stock stays positive. Statistics follow Yₜ.</p>
      <p>In Scaling, W<sub>T</sub> is the Brownian level at horizon T. The palette position is 0.5 + 0.23 W<sub>T</sub>/√T, clipped to [0, 1]. Time progression colors each segment by its displayed value.</p>` + heightGuide,
    'Density': shapeGuide + `<p>Sweep α and watch the ridge trace the most likely value as the right tail stretches. Colors track time and the bright edge marks the horizon T. The surface compresses high peaks.</p>` + heightGuide,
    'Wealth': `<p>Each path tracks the price Sₜ of one share at time t. Raise volatility σ at fixed expected return μ and horizon T to separate the mean from the median. The top shares divide the wealth of the highest endpoints by total terminal wealth. Fractional ranks are interpolated.</p>
      <p>On the log axis, equal bin heights span wider dollar intervals at higher prices. Bar length is proportional to count within the frame. The largest visible count sets the scale.</p>
      ${fold('Reading brightness', `<p>In Scaling, divide terminal wealth S<sub>T</sub> by three times its expected value. In Time progression, divide current wealth Sₜ by three times the initial price S₀. Call this ratio a and cap it at one. The palette position is 0.16 + 0.84√a.</p>`)}`,
    'Terminal payoff': `<p>Follow each stock price S<sub>T</sub> at expiry T to its call payoff max(S<sub>T</sub> − K, 0), where K is the strike. At K = 100, a finish at 120 pays 20 and a finish at 90 pays zero. The plot shows undiscounted payoffs. The two option prices below it are values today.</p>
      <p>Stock and positive payoff bars share the largest visible count in the frame. The zero marker has fixed size. Read its percentage for the probability of finishing at or below K. Sweep the number of simulations N to compare the discounted sample average with Black–Scholes.</p>
      ${fold('Reading color', `<p>Scaling colors the whole path by its terminal payoff. Time progression uses the intrinsic value max(Sₜ − K, 0) at each time t. Zero is gray. For a positive value, divide by 75% of the initial price S₀ and cap the result a at one. The palette position is 0.16 + 0.84√a.</p>`)}`,
    'Greeks': `<p>The floor shows stock price S and years remaining τ. At time t before expiry T, τ = T − t. The bright curve marks τ = T and the white point gives the selected metric at today’s price S₀ when it lies in range. Follow the Gamma ridge toward the 0.02-year edge to see it narrow around the strike K. The surface stops before expiry.</p>
      <p>The surface uses analytical Black–Scholes values on a grid of remaining maturities spaced more closely near expiry. The two simulation time modes do not apply. Vega is per percentage point of volatility and Theta per calendar day. The readouts give the uncompressed values.</p>
      ${fold('Height and the Theta valley', `<p>Let g be the selected metric, such as Gamma. The positive reference scale U stays fixed through a sweep. The plotted height H keeps the sign of g.</p>
      ${math('H = 0.81 sign(g) √(|g| / U)')}
      <p>Quadrupling the magnitude of g doubles the height. Negative values stay below zero.</p>
      <p>Near the strike, the Gamma term deepens the Theta valley. Deep in the money, daily call Theta approaches −rK exp(−rτ)/365, where r is the risk-free rate. Lower r through zero to see that tail turn positive.</p>`)}`
  }
};

const styleText="#lesson .concepts {\n  --ink:#e9ecff; --dim:#c0cbe1; --quiet:#a9b8d5; --sky:#8be6ff; --iris:#ccbcff; --rule:#2a354e;\n  color:var(--ink); font:400 1rem/1.58 system-ui,sans-serif; letter-spacing:normal;\n  max-width:1050px; margin:auto; padding:2px clamp(14px,3.5vw,42px) 22px; text-align:left;\n}\n#lesson .concepts :is(h2,h3,p,details,div){min-width:0}\n#lesson .concepts h2{font:normal clamp(1.48rem,2.4vw,1.95rem)/1.23 Georgia,serif; letter-spacing:-.02em; color:#f2f4ff; margin:1.15em 0 .38em}\n#lesson .concepts [data-core]>h2:first-child{margin-top:.55em}\n#lesson .concepts h3{font:600 1.05rem/1.42 system-ui,sans-serif; color:var(--ink); margin:1.18em 0 .32em}\n#lesson .concepts p{color:var(--dim);margin:.4em 0 .72em;line-height:1.58}\n#lesson .concepts strong{color:#edf3ff;font:600 1em/1.5 system-ui,sans-serif}\n#lesson .concepts :is(sup,sub){line-height:0;font-size:.72em;letter-spacing:normal}\n#lesson .concepts sub{vertical-align:sub}\n#lesson .concepts sup{vertical-align:super}\n#lesson .concepts .stock{color:var(--sky)}\n#lesson .concepts :is(.variance,.mix){color:var(--iris)}\n#lesson .concepts .eq{\n  font:400 clamp(1.08rem,1.8vw,1.29rem)/1.7 Georgia,'Times New Roman',serif;\n  color:#e2ddff; margin:12px 0; padding:2px 0 2px 15px; border-left:2px solid #8e76df;\n  overflow-wrap:anywhere; font-variant-numeric:lining-nums; text-wrap:pretty\n}\n#lesson .concepts .eq>div+div{margin-top:3px}\n#lesson .concepts .outcome{border:1px solid #354564; border-radius:8px; margin:12px 0; padding:9px 17px; background:#121b30}\n#lesson .concepts .outcome .eq{margin:0; padding:0; border:0;color:#f0f5ff}\n#lesson .concepts .integral,#lesson .concepts .driver{display:inline-flex;align-items:center;vertical-align:middle;white-space:nowrap;line-height:1;padding-right:.12em;margin-bottom:.11em}\n#lesson .concepts .integral{font-size:1.4em; margin-left:.06em}\n#lesson .concepts :is(.integral,.driver)>span{display:inline-flex;flex-direction:column;align-items:center;margin-left:.03em}\n#lesson .concepts :is(.integral,.driver) :is(sup,sub){display:block;line-height:1.08;font-size:.64em}\n#lesson .concepts .integral :is(sup,sub){font-size:.5em}\n#lesson .concepts .integral sup{margin-left:.4em}\n#lesson .concepts .integral sub{margin-right:.18em}\n#lesson .concepts .nowrap{white-space:nowrap}\n#lesson .concepts .aside{font-size:.94rem;color:var(--quiet)}\n#lesson .concepts .legend{display:flex;gap:3px 24px;flex-wrap:wrap;font:400 .93rem/1.55 system-ui,sans-serif}\n#lesson .concepts details{padding:0;margin:.4em 0 0;border:0;border-top:1px solid var(--rule);border-radius:0;background:transparent}\n#lesson .concepts details>summary{display:flex;justify-content:space-between;gap:16px;align-items:center;min-height:44px;padding:.6em 0;list-style:none;color:#c1d6fc;font:550 1rem/1.45 system-ui,sans-serif;cursor:pointer}\n#lesson .concepts details>summary::marker{content:''}\n#lesson .concepts details>summary:after{content:'＋';float:none;color:var(--sky);font-weight:400}\n#lesson .concepts details[open]>summary:after{content:'−'}\n#lesson .concepts summary:focus-visible{outline:2px solid var(--sky);outline-offset:2px}\n#lesson .concepts .plot-reading{border-top:1px solid var(--rule);margin-top:10px;padding-top:16px}\n#lesson .concepts .plot-reading h3{margin-top:0;color:var(--sky)}\n#lesson .concepts .metrics{display:grid;grid-template-columns:repeat(var(--columns,4),minmax(0,1fr));background:#101829;border-block:1px solid var(--rule);padding:.75rem 0;row-gap:1em}\n#lesson .concepts .metrics>div{display:flex;flex-direction:column;padding:0 12px;border-left:1px solid #303b54}\n#lesson .concepts .metrics>div:first-child{border:0}\n#lesson .concepts .metrics span{color:var(--dim);font-size:.88rem}\n#lesson .concepts .metrics b{font:normal 1.4rem/1.6 Georgia,serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}\n@media(max-width:680px){\n #lesson .concepts .eq{padding-left:10px}\n #lesson .concepts .outcome{padding:8px 11px}\n #lesson .concepts .metrics{grid-template-columns:repeat(2,minmax(0,1fr))}\n #lesson .concepts .metrics>div:nth-child(odd){border-left:0}\n}\n@media(max-width:380px){#lesson .concepts .nowrap{white-space:normal}}\n";
// Mount after studio.js. The host continues to own its plots, output values and form state.
const lesson = document.getElementById('lesson');
const modes = document.getElementById('modes');
const nav = document.querySelector('header nav');
if (!lesson || !modes || !nav || lesson.querySelector('[data-studio-concepts]')) return;
const style=document.createElement('style');
style.textContent=styleText+`
#lesson[data-concepts-ready] > .reading{display:none!important}
#heShockWidths,#heConditionalBand{scroll-margin-top:calc(var(--index-height) + var(--row-height) + .5rem)}
#heShockWidths .bandTable{container-type:inline-size;overflow-x:auto;max-width:42rem;margin:1rem 0}
#heShockWidths table{width:100%;min-width:18rem;table-layout:fixed;border-collapse:collapse;font-variant-numeric:tabular-nums}
#heShockWidths :is(th,td){padding:.42rem .55rem;text-align:center;border-bottom:1px solid var(--rule);white-space:nowrap}
#heShockWidths th{font-weight:550;color:var(--dim)}
#heShockWidths thead{background:#101829}
#heShockWidths thead th[rowspan]{width:12%}
#heShockWidths .compactLabel{display:none}
#heShockWidths thead tr:first-child th:nth-child(2){color:var(--sky)}
#heShockWidths thead tr:first-child th:nth-child(3){color:#ff9bc1}
#heShockWidths tbody td{background:linear-gradient(to right,#55d6ff30 var(--width),transparent var(--width)) center / calc(100% - .55rem) 72% no-repeat}
#heShockWidths tbody td:nth-child(n+4){background-image:linear-gradient(to right,#ff7eb430 var(--width),transparent var(--width))}
#heShockWidths :is(thead tr:first-child th:nth-child(3),thead tr+tr th:nth-child(3),tbody td:nth-child(4)){border-left:1px solid var(--rule)}
#heShockWidths tbody tr:last-child>*{border-top:2px solid var(--rule)}
@container (max-width:32rem){
 #heShockWidths :is(th,td){padding:.45rem .16rem;font-size:.875rem}
 #heShockWidths thead th[rowspan]{width:2.7rem}
}
@container (max-width:24rem){
 #heShockWidths .fullLabel{display:none}
 #heShockWidths .compactLabel{display:inline}
}
#heForwardMean{scroll-margin-top:calc(var(--index-height) + var(--row-height) + .5rem)}
#heConditionalMean .pathMean{position:relative;display:inline-block;margin-bottom:1.35em;color:var(--sky)}
#heConditionalMean .pathMean svg,#heConditionalMean .pathMean>span{position:absolute;left:0;width:100%;top:100%;height:.45em}
#heConditionalMean .pathMean>span{top:calc(100% + .55em);height:auto;text-align:center;font-size:.85em;line-height:1.15}
#heCorrelation{container-type:inline-size}
#heCorrelation .rhoClouds{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:1.1rem 0 .55rem}
#heCorrelation figure{margin:0;background:#0a1121;border-block:1px solid var(--rule)}
#heCorrelation figcaption{text-align:center;font:normal 1.14rem/1.5 Georgia,serif;color:#f1f3ff;padding:.28em 0}
#heCorrelation canvas{height:auto;max-width:24rem;margin:auto}
#lesson :is(#heCorrelation,#heConditionalMean) .highV{color:#ff9bc1}
#lesson :is(#heCorrelation,#heConditionalMean) .lowV{color:var(--sky)}
@container (max-width:48rem){
 #heCorrelation .rhoClouds{grid-template-columns:1fr}
}
#lesson .concepts{--index-height:3.5rem;--row-height:3.05rem;padding-bottom:.6rem;scroll-margin-top:1rem}
#lesson .conceptIndex{
  position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;
  gap:.6rem;min-height:var(--index-height);background:#0c101c;border-bottom:1px solid var(--rule)
}
#lesson .conceptIndex h2{margin:0;font:600 1rem/1.2 system-ui,sans-serif;color:var(--iris);letter-spacing:normal}
#lesson .conceptIndex>div{display:flex;gap:.4rem}
#lesson .conceptIndex button{padding:.4rem .7rem;font:500 .875rem/1.3 system-ui,sans-serif;border-radius:6px;background:#141c2d;color:#d8e2f5;border:1px solid #33405a}
#lesson .conceptIndex button:hover{border-color:#9584ce;background:#1c2239}
#lesson .concepts .conceptGroup{margin:0;border-top:0;border-bottom:1px solid var(--rule);scroll-margin-top:var(--index-height)}
#lesson .concepts .conceptGroup>summary{
  padding:.6rem .55rem;min-height:var(--row-height);margin:0;border:0;gap:.5rem;
  background:#0c101c;color:#eef1ff
}
#lesson .conceptGroup>summary :is(h2,h3){margin:0;font:550 1.05rem/1.45 system-ui,sans-serif;letter-spacing:normal;color:inherit}
#lesson .concepts [data-plot-group]>summary{color:var(--sky)}
#lesson .concepts .plot-reading h3{display:flex;flex-wrap:wrap;align-items:center;gap:.2rem .85rem}
#lesson .concepts [data-plot-count]{font-size:.89rem;font-weight:450;color:var(--dim)}
#lesson .concepts [data-plot-guide]{margin-top:0}
#lesson .concepts [data-plot-guide]>summary{gap:.8rem;padding:.78rem .6rem .78rem .7rem}
#lesson .concepts [data-plot-guide]>summary:hover{background:#131c30}
#lesson .concepts .plotTitle{display:flex;flex:1;align-items:baseline;gap:.16rem 1.1rem;min-width:0;flex-wrap:wrap}
#lesson .concepts [data-plot-name]{flex:0 1 13.2rem}
#lesson .concepts .plotTopic{flex:1 1 18rem;font-size:.925rem;font-weight:400;color:var(--dim)}
#lesson .concepts .currentPlot{display:none;color:var(--sky);font-size:.875rem;font-weight:500}
#lesson .concepts [data-current-plot]>summary{background:#101e31;box-shadow:inset 3px 0 var(--sky);color:var(--sky)}
#lesson .concepts [data-current-plot] .currentPlot{display:block}
#lesson .concepts [data-plot-guide]>[data-plot-content]{padding-top:.45rem;padding-bottom:1rem;margin:.25rem 0 .45rem .65rem}
#lesson .concepts [data-he-intro]>p:first-child{margin-top:0}
@media(max-width:600px){
 #lesson .concepts [data-plot-guide]>summary{gap:.45rem;flex-wrap:wrap;padding:.8rem .35rem .8rem .6rem}
 #lesson .concepts .plotTitle{flex-basis:75%;display:block}
 #lesson .concepts .plotTopic{display:block;margin-top:.2rem}
 #lesson .concepts [data-current-plot] .currentPlot{order:-1;flex-basis:100%}
 #lesson .concepts [data-plot-guide]>[data-plot-content]{margin-left:0;padding-inline:.25rem;border:0}
}
#lesson .concepts .conceptGroup[open]>summary{position:sticky;top:var(--index-height);z-index:2;background:#171e33;color:#d4c8ff;box-shadow:inset 3px 0 #b59eff}
#lesson .concepts .conceptGroup>summary:hover{background:#151c2f}
#lesson .concepts .conceptGroup>summary:after{font-size:1.15rem;color:#c4b6ff}
#lesson .conceptBody{padding:.6rem .75rem 1rem}
#lesson .conceptBody>h3:first-child{margin-top:.2rem}
#lesson .conceptBody>details:first-child{border-top:0;margin-top:0}
#lesson .conceptBody details{scroll-margin-top:calc(var(--index-height) + var(--row-height) + .5rem)}
#lesson .conceptBody details>div{padding:0 .3rem .3rem clamp(.45rem,1.4vw,1.25rem);border-left:1px solid #36435e}
#lesson .conceptBody details>div>h3:first-child{margin-top:.25rem}
#lesson .conceptBody details[open]>summary{color:var(--sky)}
#lesson .concepts summary:focus-visible{outline-offset:-2px}
@media(max-width:600px){
  #lesson .concepts{--row-height:4.55rem}
  #lesson .conceptBody{padding:.45rem .1rem .9rem}
  #lesson .concepts .conceptGroup>summary{padding:.6rem .4rem;min-height:3rem}
  #lesson .conceptGroup>summary :is(h2,h3){font-size:1rem}
  #lesson .conceptIndex button{padding:.48rem .4rem}
}
@media(max-width:410px){
  #lesson .concepts{--index-height:5rem}
  #lesson .conceptIndex{flex-wrap:wrap;justify-content:center;align-content:center;gap:.4rem}
  #lesson .conceptIndex h2{width:100%;text-align:center}
}
@media(max-height:480px){
  #lesson .conceptIndex{position:static}
  #lesson .concepts .conceptGroup[open]>summary{top:0}
}
#sampling,#nuTerminalMean{scroll-margin-top:calc(var(--index-height) + var(--row-height) + 1rem)}
#samplingGrid{container-type:inline-size}
#samplingGrid .samplingMethods{display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin:1rem 0;padding:.8rem 0;background:#0b1222;border-block:1px solid var(--rule)}
#samplingGrid .samplingMethods>div{display:flex;flex-direction:column;padding:0 1rem}
#samplingGrid .samplingMethods>div+div{border-left:1px solid var(--rule)}
#samplingGrid .samplingMethods strong{color:var(--sky)}
#samplingGrid .samplingMethods .eq{margin:auto 0 0}
#samplingGrid table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums;margin:1rem 0}
#samplingGrid :is(td,th){padding:.46rem .7rem;text-align:right;border-bottom:1px solid var(--rule)}
#samplingGrid th{font-weight:550}
#samplingGrid th:first-child{text-align:left}
#samplingGrid thead{color:var(--dim);background:#101829}
#samplingGrid tbody td:first-of-type{color:var(--sky)}
#samplingGrid tbody tr:last-child{background:#101829}
#samplingGrid #samplingBins{margin-bottom:.8rem;border-bottom:1px solid var(--rule)}
@container (max-width:43rem){
 #samplingGrid .samplingMethods{grid-template-columns:1fr;gap:.75rem}
 #samplingGrid .samplingMethods>div+div{border-left:0;border-top:1px solid var(--rule);padding-top:.75rem}
 #samplingGrid :is(td,th){padding:.46rem .28rem}
}
@container (max-width:27rem){
 #samplingGrid .samplingMethods>div{padding-inline:.5rem}
 #samplingGrid :is(td,th){padding:.42rem .12rem;font-size:clamp(.78rem,3.9cqi,.9rem);line-height:1.35}
 #samplingGrid thead th{overflow-wrap:anywhere}
}
#lesson .stepExample{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:0 1.25rem;margin:1rem 0;padding:.5rem 1.3rem .55rem 1rem;border-block:1px solid var(--rule);background:#0b1222}
#lesson .stepSize{display:flex;flex-direction:column;justify-content:center;gap:.15rem;color:var(--dim);font-size:.93rem}
#lesson .stepSize strong{color:var(--sky);font-size:1rem}
#lesson .stepPlot{position:relative;height:6rem;color:var(--sky);border-inline:1px solid var(--rule);background:linear-gradient(to right,transparent calc(100% - 1px),var(--rule) 0) 0 0/25% 100%}
#lesson .stepPlot svg{display:block;width:100%;height:100%}
#lesson .stepPlot:after{content:"";position:absolute;top:var(--level);left:var(--half);transform:translate(-50%,-50%);width:.56rem;height:.56rem;border-radius:50%;background:#ffcc7e;box-shadow:0 0 0 2px #101425,0 0 9px #ffbb5566}
#lesson .stepAxis{grid-column:2;display:flex;justify-content:space-between;margin-top:.2rem;color:var(--dim);font-size:.875rem}
#lesson .stepAxis span{width:0;white-space:nowrap;display:flex;justify-content:center}
#lesson .concepts .stepMarker{color:#ffcc7e}
@media(max-width:580px){
 #lesson .stepExample{grid-template-columns:minmax(0,1fr);padding:0 1rem .6rem}
 #lesson .stepSize{flex-direction:row;align-items:baseline;justify-content:space-between;flex-wrap:wrap;padding:.55rem 0 .25rem}
 #lesson .stepPlot{height:5rem}
 #lesson .stepAxis{grid-column:1}
}
:is(#heDispersion,#heCorrelation,#heConditionalMean,#lvLocal,#lvGapExample) table{width:100%;max-width:42rem;border-collapse:collapse;font-variant-numeric:tabular-nums;margin:1rem 0}
:is(#heDispersion,#heCorrelation,#heConditionalMean,#lvLocal,#lvGapExample) :is(th,td){border-bottom:1px solid var(--rule);padding:.44rem .65rem;text-align:right}
:is(#heDispersion,#heCorrelation,#heConditionalMean,#lvLocal,#lvGapExample) th{font-weight:550}
:is(#heDispersion,#heCorrelation,#heConditionalMean,#lvLocal,#lvGapExample) th:first-child{text-align:left;color:var(--dim)}
:is(#heDispersion,#heCorrelation,#heConditionalMean,#lvLocal,#lvGapExample) thead,:is(#heDispersion,#lvLocal,#lvGapExample) tbody tr:last-child{background:#101829}
:is(#heDispersion,#lvLocal,#lvGapExample) tbody tr:last-child{color:var(--sky);font-weight:600}
:is(#heDispersion,#heCorrelation) .metrics b{font-size:clamp(1.05rem,3.7vw,1.4rem)}
@media(max-width:520px){
 :is(#heDispersion,#heCorrelation,#heConditionalMean,#lvLocal,#lvGapExample) table{font-size:.875rem}
 :is(#heDispersion,#heCorrelation,#heConditionalMean,#lvLocal,#lvGapExample) :is(th,td){padding:.5rem .18rem}
 :is(#heDispersion,#heCorrelation) .metrics>div{padding:0 7px}
}`;
document.head.append(style);
const panel=document.createElement('div');
panel.className='concepts';
panel.dataset.studioConcepts='';
panel.innerHTML=`
  <div class="conceptIndex">
    <h2>Chapter index</h2>
    <div><button type="button" data-expand>Expand all</button><button type="button" data-collapse>Collapse all</button></div>
  </div>
  <div data-core></div>
  <details class="conceptGroup" data-plot-group>
    <summary class="plot-reading"><h3>Reading the plots <span data-plot-count></span></h3></summary>
    <div class="conceptBody" data-plot-list></div>
  </details>`;
const plotGroup=panel.querySelector('[data-plot-group]');
const index=panel.querySelector('.conceptIndex');
function setTopics(open){
  panel.querySelectorAll('details').forEach(topic=>{topic.open=open});
  if(!open)panel.scrollIntoView({block:'nearest'});
}
index.querySelector('[data-expand]').onclick=()=>setTopics(true);
index.querySelector('[data-collapse]').onclick=()=>setTopics(false);
const core=panel.querySelector('[data-core]');
const plotList=plotGroup.querySelector('[data-plot-list]');
const guides=new Map();
let currentChapter='',currentView='';
const values={
  he:[['hVolAtZero','Initial volatility'],['hDiffAtZero','Initial variance diffusion'],['hMeanV','Expected variance at T'],['hMeanS','Expected price at T']],
  gb:[['gbMoment0','Mean'],['gbMoment1','Variance'],['gbMoment2','Median']]
};
function syncValues(){
  let entries=values[currentChapter];
  if(!entries || !lesson.open) return;
  const host=core.querySelector('[data-moments]');
  if(!host) return;
  // The Variance view exposes integrated variance in place of the stock price.
  // Read the host's output labels so the volatility toggle also changes units.
  const area=currentChapter==='he'&&document.getElementById('hArea');
  if(area) entries=[...entries.slice(0,3),['hArea','Expected area']];
  const outputs=entries.map(([id])=>document.getElementById(id));
  const texts=outputs.map(el=>el?.textContent.trim());
  if(!texts.every(Boolean)){host.hidden=true;return;}
  host.hidden=false;
  if(!host.childElementCount){
    const strip=document.createElement('div');
    strip.className='metrics';
    strip.style.setProperty('--columns',entries.length);
    strip.innerHTML=entries.map(([,title])=>'<div><span>'+title+'</span><b></b></div>').join('');
    host.append(strip);
    const caption=document.createElement('p');
    caption.className='aside';
    host.append(caption);
  }
  if(currentChapter==='he'){
    host.querySelectorAll('span').forEach((span,i)=>{
      const title=outputs[i].previousElementSibling?.textContent.trim()||entries[i][1];
      if(span.textContent!==title)span.textContent=title;
    });
  }
  const line = area?'Expected area is the mean area under the variance path from time zero to the horizon T.':
    currentChapter==='he'?'Expected price uses the selected dividend yield δ.':
    'Gross return at '+(document.getElementById('gbHorizon')?.textContent||'T')+' with '+(['Greeks','Terminal payoff'].includes(currentView)?'b = r':'b = μ')+'.';
  const caption=host.querySelector('p');
  if(caption.textContent!==line) caption.textContent=line;
  host.querySelectorAll('b').forEach((b,i)=>{if(b.textContent!==texts[i])b.textContent=texts[i]});
}
// Both Heston tabs start from the same paired Monte Carlo observations.
const heJointMethod=fold('How do we estimate the joint density?', `
  <p><strong>Keep the pairs.</strong> The QE-M simulation advances price and variance together. At horizon T, each of the N paths contributes its own pair (S<sub>T</sub>, V<sub>T</sub>). Pairing a price with a different path’s variance would lose their dependence.</p>
  <p><strong>From counts to density.</strong> Imagine a rectangle of width Δs in price and Δv in variance. In the default sample of 1,500 paths, 50 pairs land between 90 and 100 in price and between 0.02 and 0.04 in variance.</p>
  ${math('Probability ≈ 50 / 1,500 ≈ 3.33%', 'Average density ≈ 50 / (1,500 × 10 × 0.02) ≈ 0.167')}
  <p><strong>Smooth the counts.</strong> Each pair shares its weight among the four nearest corners of a grid cell. The Studio smooths these weights in both directions with a Gaussian kernel, reflecting near zero to reduce boundary effects. Dividing by N and the cell area gives the estimated joint density f(s, v) at price s and variance v.</p>
  <p>Joint density uses a 51 × 51 grid for the surface and 55 × 55 for the cloud contours. The Conditional distributions tab uses the same sample and smoothing method on a finer 81 × 81 grid. More paths reduce sampling noise. Smoothing can soften narrow peaks, especially near zero variance.</p>
`, 'heJointMethod');
const heConditionalMethod=fold('How does a joint density become a conditional density?', `
  <p><strong>Price given variance.</strong> Fix V<sub>T</sub> = v. Follow the joint density f(s, v) across prices s. The area under this slice is the marginal density f<sub>V</sub>(v). Divide by that area to get a conditional price density with area one.</p>
  ${math('f<sub>V</sub>(v) = '+int('∞')+' f(s, v) ds', 'f<sub>S∣V</sub>(s ∣ v) = f(s, v) / f<sub>V</sub>(v)')}
  <p><strong>Variance given price.</strong> Fix S<sub>T</sub> = s instead. The slice now runs across variances v, so its area is the marginal price density f<sub>S</sub>(s).</p>
  ${math('f<sub>S</sub>(s) = '+int('∞')+' f(s, v) dv', 'f<sub>V∣S</sub>(v ∣ s) = f(s, v) / f<sub>S</sub>(s)')}
  <p>The Studio estimates each area by adding trapezoids across the full calculation grid. Between grid lines, it interpolates the joint density first. It uses the density itself before any height transformation. A finite grid can miss distant tails.</p>
  <p>The conditional surface uses 49 evenly spaced levels between the 1st and 99th percentiles. The Studio omits slices where the marginal density falls below 0.5% of its peak because dividing by a tiny number amplifies noise. If a slice is unavailable, try a level closer to the median or increase N.</p>
  <p>At ξ = 0 all paths share one terminal variance. At that level the conditional price law is the marginal price law. In the other direction, variance is a point mass at every possible price.</p>
  <p><strong>Why simulate?</strong> Given the variance path, the stock formula uses both V<sub>T</sub> and integrated variance I<sub>T</sub>. Two paths can end at the same V<sub>T</sub> after accumulating different amounts of variance. The price slice combines those possibilities.</p>
`, 'heConditionalMethod');
const heBandMethod=fold('One percentile or a whole group?', `
  <p><strong>One level.</strong> P90 selects the 90th percentile. The Studio sorts the simulated values and interpolates between neighboring ranks. If P90 of V<sub>T</sub> is 0.08, read the price density at V<sub>T</sub> = 0.08. As inputs change, that percentile may move to another variance level.</p>
  <p>Choose <strong>2D slice</strong>. Open <strong>Probability in a price range</strong> and set the limits to 90 and 100. Try <strong>Fixed value</strong> at V<sub>T</sub> = 0.03 with the default sample. The chance of finishing between 90 and 100 is the area under the conditional price curve between those prices.</p>
  ${math('ℚ(90 &lt; S<sub>T</sub> &lt; 100 ∣ V<sub>T</sub> = 0.03) ≈ 13.61%')}
  <p><strong>A group.</strong> The top 10% pools the paths with the highest values and smooths their outcomes into one density. Conditioning on a variance interval gives more weight to the price slices at more common variance levels.</p>
  <p>Now choose <strong>Interval</strong> for the variance and enter 0.02 to 0.04. In the same sample, 350 paths finish with variance between 0.02 and 0.04. Of those, 50 also finish with prices between 90 and 100. Counting them directly gives</p>
  ${math('ℚ(90 &lt; S<sub>T</sub> &lt; 100 ∣ 0.02 &lt; V<sub>T</sub> &lt; 0.04)', '= (50 / 1,500) / (350 / 1,500) ≈ 14.29%')}
  <p>The first estimate uses a smoothed slice at one variance level. The second uses raw counts over an interval. For the same interval, the area under the fitted curve is 13.52%. Smoothing moves some mass across the limits. The panel shows both estimates. The same calculations work with price and variance exchanged.</p>
`, 'heBandMethod');
const heConditionalMean=fold('How does correlation change the conditional mean price?', `
  <h3>Knowing only the terminal variance</h3>
  <p>In <strong>Price given variance</strong>, each point on the gold line answers one question. If variance finishes at v, what is the expected terminal price 𝔼[S<sub>T</sub> ∣ V<sub>T</sub> = v]?</p>
  <p><strong>How the Studio estimates it.</strong> Simulate paired outcomes (S<sub>T</sub>, V<sub>T</sub>) and smooth them into a joint density. Take a slice at v, divide by its area and average prices using the resulting conditional density.</p>
  <p>Compare <strong class="lowV">P10 variance, vary ρ</strong> and <strong class="highV">P90 variance, vary ρ</strong>. Each percentile selects one variance level.</p>
  <table id="conditionalPriceExample" aria-label="Estimated conditional mean price at two terminal variance percentiles">
    <thead><tr><th scope="col">Shock ρ</th><th scope="col" class="lowV">Mean S<sub>T</sub><br>V<sub>T</sub> at P10</th><th scope="col" class="highV">Mean S<sub>T</sub><br>V<sub>T</sub> at P90</th></tr></thead>
    <tbody>
      <tr><th scope="row">−0.95</th><td>125.90</td><td>72.73</td></tr>
      <tr><th scope="row">0</th><td>101.29</td><td>100.80</td></tr>
      <tr><th scope="row">+0.95</th><td>79.53</td><td>133.83</td></tr>
    </tbody>
  </table>
  <p class="aside">Fixed example using 1,500 paths, seed 637 and 120 steps in Scaling mode. T = 0.75 years, S₀ = 100, V₀ = θ = 0.09, κ = 1.4, ξ = 0.32, r = 4% and δ = 1%. The same variance paths give P10 ≈ 0.0314 and P90 ≈ 0.1639 throughout.</p>
  <p><strong>Read across a row.</strong> With negative ρ, an upward variance shock tends to coincide with a downward price shock. At ρ = −0.95, the high-variance slice has the lower mean price. With positive ρ the shocks tend to move together, and the ordering reverses here.</p>
  <p><strong>Read down a column.</strong> As ρ rises in these sweeps, the mean price <strong class="lowV">falls at P10</strong> and <strong class="highV">rises at P90</strong>. The same change in correlation has opposite effects at the two ends of the gold line.</p>
  <h3>Knowing the entire variance path</h3>
  <p><strong>Same endpoint, different paths.</strong> Two paths can end at the same V<sub>T</sub> and produce different S<sub>T</sub>. One may spend months at high variance while the other rises only near the end. Their accumulated variances I<sub>T</sub> can differ.</p>
  <p><strong>Same path, different prices.</strong> Let 𝒱<sub>T</sub> denote everything we know from the full variance path. For ξ &gt; 0, this fixes both its area I<sub>T</sub> and the shared shock J<sub>V</sub> driven by W₁.</p>
  ${math('I<sub>T</sub> = '+int('T')+' V<sub>u</sub> du',
  'J<sub>V</sub> = '+int('T')+' √V<sub>u</sub> dW<sub>1,u</sub> = (V<sub>T</sub> − V₀ − κθT + κI<sub>T</sub>) / ξ')}
  <p>Recall the terminal price equation. Write F = S₀ exp[(r − δ)T] and q = √(1 − ρ²). Even with this entire path fixed, S<sub>T</sub> still varies with the independent standard normal draw G when |ρ| &lt; 1 and I<sub>T</sub> &gt; 0.</p>
  ${math('S<sub>T</sub> = F exp(−½I<sub>T</sub> + ρJ<sub>V</sub>) <span class="stock">exp(q √I<sub>T</sub> G)</span>')}
  <p>We can average the last factor analytically over G.</p>
  ${math('𝔼[exp(q √I<sub>T</sub> G) ∣ 𝒱<sub>T</sub>] = exp(½q²I<sub>T</sub>)')}
  <p>The normal expectation adds ½q²I<sub>T</sub> to the exponent. Since q² = 1 − ρ², the two area terms combine to give −½ρ²I<sub>T</sub>. Call the mean for this path M(ρ).</p>
  ${eqBox('M(ρ) = 𝔼[S<sub>T</sub> ∣ 𝒱<sub>T</sub>]',
  '= F exp(ρJ<sub>V</sub> − ½ρ²I<sub>T</sub>)')}
  <p>Hold the path fixed and differentiate the log of its mean price.</p>
  ${math('ln M(ρ) = ln F + ρJ<sub>V</sub> − ½ρ²I<sub>T</sub>',
  'd ln M(ρ) / dρ = J<sub>V</sub> − ρI<sub>T</sub>')}
  <p>A small increase in ρ raises this path’s mean price when <strong>J<sub>V</sub> &gt; ρI<sub>T</sub></strong> and lowers it when J<sub>V</sub> &lt; ρI<sub>T</sub>. Knowing V<sub>T</sub> alone generally leaves the sign undetermined.</p>
  <h3 id="heForwardMean">Why is the unconditional mean independent of ρ?</h3>
  <p>Under the risk-neutral measure ℚ, the discounted value of a stock investment with dividends reinvested is a martingale. At yield δ, one share grows to exp(δT) shares by T. Discount their value at the risk-free rate r.</p>
  ${math('𝔼[exp(−rT) exp(δT) S<sub>T</sub>] = S₀',
  'exp[−(r − δ)T] 𝔼[S<sub>T</sub>] = S₀')}
  ${eqBox('𝔼[S<sub>T</sub>] = S₀ exp[(r − δ)T] = F')}
  <p>For every ρ in the table, the unconditional mean is 100 exp[(0.04 − 0.01) × 0.75] ≈ <strong>102.28</strong>.</p>

  <h3>What does the gold line average?</h3>
  <p><strong>Analytical approach.</strong> We already know the expected price M(ρ) for one fixed variance path. To find the mean at V<sub>T</sub> = v, average these M(ρ) values over the paths that end at v, weighted by how likely they are given that endpoint.</p>
  <p>Knowing the entire path 𝒱<sub>T</sub> also tells us its endpoint V<sub>T</sub>. The <strong>tower property</strong> lets us first average price for each path, then average those means conditional on the endpoint.</p>
  ${math('𝔼[S<sub>T</sub> ∣ V<sub>T</sub>] = <span class="nowrap">𝔼[<span class="pathMean">𝔼[S<sub>T</sub> ∣ 𝒱<sub>T</sub>]<svg aria-hidden="true" viewBox="0 0 100 10" preserveAspectRatio="none"><path d="M1 0 Q1 5 9 5 H42 Q50 5 50 10 Q50 5 58 5 H91 Q99 5 99 0" fill="none" stroke="currentColor" stroke-width="1.5"></path></svg><span>M(ρ)</span></span> ∣ V<sub>T</sub>]</span>')}
  ${eqBox('𝔼[S<sub>T</sub> ∣ V<sub>T</sub>] = 𝔼[M(ρ) ∣ V<sub>T</sub>]')}
  <p>Substitute the formula for J<sub>V</sub> into the path mean and set V<sub>T</sub> = v.</p>
  ${math('M(ρ) = F exp[ρJ<sub>V</sub> − ½ρ²I<sub>T</sub>]',
  '= F exp[(ρ/ξ)(v − V₀ − κθT) + (ρκ/ξ − ½ρ²) I<sub>T</sub>]')}
  <p>Only the area I<sub>T</sub> is still random in this expression. We have averaged out the independent stock shock. The remaining average uses the distribution of I<sub>T</sub> given V<sub>T</sub> = v. The next subsection shows how to evaluate it using two variance densities.</p>
  ${math('𝔼[S<sub>T</sub> ∣ V<sub>T</sub> = v] = F exp[(ρ/ξ)(v − V₀ − κθT)]',
  '× 𝔼[exp((ρκ/ξ − ½ρ²) I<sub>T</sub>) ∣ V<sub>T</sub> = v]')}
  <p><strong>Why does the gold line flatten at ρ = 0?</strong> Every variance path gives M(0) = F. Averaging at any endpoint therefore gives the same 102.28. The P10 and P90 estimates differ slightly because of sampling and smoothing.</p>
`, 'heConditionalMean');
const heExactPrice=fold('Can we calculate the gold line without simulation?', `
  <p>Yes. For the <strong>price given variance</strong> curve, we can evaluate the remaining average 𝔼[M(ρ) ∣ V<sub>T</sub> = v] using two terminal variance densities. Assume ξ &gt; 0. Let F = S₀ exp[(r − δ)T] and let M(ρ) denote the expected terminal price given the full variance path.</p>
  <h3>Give more weight to paths with a higher expected price</h3>
  <p>Weight each variance path by L = M(ρ) / F. The weight is positive and has mean one because the unconditional expected price is F. Write p(v) for the original density of V<sub>T</sub> and p<sup>∗</sup>(v) for its density after reweighting.</p>
  <p>At a given endpoint, the density is multiplied by the average weight of paths ending there. For v &gt; 0 with p(v) &gt; 0,</p>
  ${math('p<sup>∗</sup>(v) = p(v) 𝔼[L ∣ V<sub>T</sub> = v]',
  '= p(v) 𝔼[M(ρ) ∣ V<sub>T</sub> = v] / F')}
  ${eqBox('𝔼[S<sub>T</sub> ∣ V<sub>T</sub> = v] = F p<sup>∗</sup>(v) / p(v)')}
  <h3>Which two densities do we need?</h3>
  <p>The weight is a stochastic exponential in the variance driver W₁. By Girsanov’s theorem, W<sup>∗</sup> below is Brownian under the new weights.</p>
  ${math('L = exp[ρ '+int('T')+' √V<sub>u</sub> dW<sub>1,u</sub> − ½ρ² '+int('T')+' V<sub>u</sub> du]',
  'dW<sup>∗</sup> = dW₁ − ρ√Vₜ dt')}
  <p>Substitute dW₁ = dW<sup>∗</sup> + ρ√Vₜ dt into the variance dynamics.</p>
  ${math('dVₜ = (κθ − κVₜ) dt + ξ√Vₜ dW₁',
  '= [κθ − (κ − ρξ)Vₜ] dt + ξ√Vₜ dW<sup>∗</sup>')}
  <p>Both densities follow the square-root process with drift κθ − bVₜ. Use b = κ for p and b = κ − ρξ for p<sup>∗</sup>. Keep the constant term κθ fixed. At ρ = 0 the densities coincide, so the ratio is one at every level.</p>
  ${fold('How to evaluate each variance density', `
    <p>For drift κθ − bVₜ, the ratio V<sub>T</sub> / c follows a noncentral chi-squared distribution with ν degrees of freedom and noncentrality λ. Start from variance V₀ and horizon T.</p>
    ${math('c = ξ² [1 − exp(−bT)] / (4b) &emsp; (b ≠ 0)',
    'c = ξ²T / 4 &emsp; (b = 0)',
    'ν = 4κθ / ξ² &emsp; λ = V₀ exp(−bT) / c')}
    <p>If h is the density of this noncentral chi-squared variable, the density of V<sub>T</sub> at v is h(v / c) / c. Evaluate it once with b = κ and again with b = κ − ρξ. The degrees of freedom stay fixed.</p>`)}
  <h3>Checking the P90 example</h3>
  <p>In the <strong>P90 variance, vary ρ</strong> example, take v = 0.1639 and ρ = −0.95. The two drift coefficients are 1.4 and 1.704. The terminal densities at this level are approximately 2.18226 and 1.51821.</p>
  ${math('𝔼[S<sub>T</sub> ∣ V<sub>T</sub> = 0.1639] ≈ 102.2755 × 1.51821 / 2.18226 ≈ 71.15')}
  <p>The Studio’s <strong>72.73</strong> is a simulation estimate at the sample P90. The finite sample, time steps, smoothing and rounding of the variance level can all affect the comparison.</p>
  <p class="aside">At ξ = 0 the variance path is deterministic. The mean price at its only possible endpoint is F.</p>
`, 'heExactPrice');
// The names follow the tab bar. A short description makes it possible to
// find a topic without switching the plot or changing its controls.
// A fixed example avoids rerunning 14 Monte Carlo samples while the user
// sweeps. The pricing tests reproduce every entry with the displayed inputs.
function callBandExample(){
  const widths=[
    [.82,1.16,.52,3.16,2.06],
    [.60,1.28,.66,2.75,1.86],
    [.42,1.41,.79,2.46,1.69],
    [.20,1.61,.99,2.11,1.45],
    [.10,1.71,1.09,1.97,1.33],
    [.01,1.82,1.19,1.85,1.22],
    [0,1.80,0,1.80,0]
  ];
  const max=Math.max(...widths.flat());
  const cells=values=>values.map(x=>`<td style="--width:${100*x/max}%">${x.toFixed(2)}</td>`).join('');
  const heading='<th scope="col" aria-label="Conditional"><span class="fullLabel">Conditional</span><abbr class="compactLabel" title="Conditional">Cond.</abbr></th>';
  return `<div class="bandTable"><table aria-label="Full widths of 95% call pricing bands at two shock correlations">
    <thead>
      <tr><th rowspan="2" scope="col">ξ</th><th colspan="2" scope="colgroup">ρ = −0.72</th><th colspan="2" scope="colgroup">ρ = +0.72</th></tr>
      <tr><th scope="col">Terminal</th>${heading}<th scope="col">Terminal</th>${heading}</tr>
    </thead>
    <tbody>${widths.map(([xi,...values])=>`<tr><th scope="row">${xi.toFixed(2)}</th>${cells(values)}</tr>`).join('')}</tbody>
  </table></div>`;
}
const heShockWidths=fold('Why can a smaller variance shock scale ξ widen the pricing bands?',`
  <p>A smaller ξ makes variance paths less spread out. The width of a pricing band depends on how much <strong>each path’s contribution to the call price</strong> varies.</p>
  ${math('Full width of the 95% band ≈ 3.92 × s / √N')}
  <p>For terminal MC, s is the sample standard deviation of the discounted payoffs Y. For conditional MC, it is the sample standard deviation of the conditional call values C.</p>
  <p><strong>Read down each column as ξ falls.</strong> From ξ = 0.82 to 0.01, both bands widen at negative correlation and narrow at positive correlation. The numbers are full widths in price units at S₀ = K = 100.</p>
  ${callBandExample()}
  <p class="aside">Fixed example using 1,500 paths, seed 637 and 120 steps over T = 1.4 years. V₀ = 0.0625, θ = 0.04, κ = 2, r = 4% and δ = 1%. Other strikes and parameters can give different patterns.</p>
  <h3>Why the right tail matters</h3>
  <p>With K = 100, a stock finishing at 60 or 95 gives the same zero payoff. A stock finishing at 105 or 140 pays 5 or 40. <strong>Large upside moves can spread out call payoffs even when fewer calls pay out.</strong></p>
  <p><strong>Negative correlation.</strong> A positive stock shock tends to come with a drop in variance. A larger ξ makes that drop stronger, leaving less volatility for further moves. Negative stock shocks tend to raise variance, but further losses below the strike all give zero payoff.</p>
  <p>At ρ = −0.72, lowering ξ from 0.82 to 0.10 weakened this effect. The number of positive payoffs fell from <strong>973 to 810</strong>, yet the average of the 15 largest discounted payoffs rose from <strong>50.69 to 80.43</strong>. The terminal band widened from 1.16 to 1.71.</p>
  <p><strong>Positive correlation.</strong> A positive stock shock tends to raise variance. A larger ξ can now amplify the right tail. Lowering ξ over the same range narrowed the terminal band from 3.16 to 1.97.</p>
  <h3 id="heConditionalBand">Why does the conditional band move too?</h3>
  <p>For ξ &gt; 0, the variance path gives us the <strong>accumulated variance</strong> I<sub>T</sub> and the <strong>signed cumulative shock</strong> J<sub>V</sub> from the Brownian motion driving variance.</p>
  ${math('I<sub>T</sub> = '+int('T')+'V<sub>u</sub> du',
    'J<sub>V</sub> = '+int('T')+'√V<sub>u</sub> '+dW('V','u')+' = [V<sub>T</sub> − V₀ − κ(θT − I<sub>T</sub>)] / ξ')}
  <p>Given correlation ρ and the forward price F = S₀ exp[(r − δ)T], these two numbers determine the conditional mean price M and the remaining log-price variance w.</p>
  ${eqBox('M = F exp(ρJ<sub>V</sub> − ½ρ²I<sub>T</sub>)',
    'w = (1 − ρ²) I<sub>T</sub>',
    'S<sub>T</sub> = M exp(−w/2 + √w G)')}
  <p>Conditional MC averages the discounted payoff over the remaining independent shock G ∼ N(0, 1). <strong>At fixed N, more dispersion in these call values across paths means a wider band.</strong></p>
  <p>A higher M raises the call value. At fixed M, a higher w also raises it because the call captures the upside while the payoff stays floored at zero.</p>
  <p>Compare two paths ending at the same V<sub>T</sub>. For |ρ| &lt; 1, the path with higher I<sub>T</sub> has higher J<sub>V</sub> and w. With <strong>negative ρ</strong>, M falls, so the effects offset. With <strong>positive ρ</strong>, M can rise too, so the effects can reinforce each other.</p>
  ${fold('Two paths with the same terminal variance',`
    <p>Take S₀ = K = 100, T = 1, r = δ = 0, V₀ = θ = V<sub>T</sub> = 0.04, κ = 2 and ξ = 0.4. The paths have I<sub>T</sub> of 0.03 and 0.05, so J<sub>V</sub> is −0.05 and +0.05 respectively.</p>
    <p><strong>ρ = −0.4.</strong> Starting at 7.31, changing only M lowers the call to 5.14. Updating w raises it back to 6.93. The two path values differ by <strong>0.38</strong>.</p>
    <p><strong>ρ = +0.4.</strong> Changing M raises the call from 5.21 to 7.22. Updating w raises it further to 9.06. The difference is <strong>3.85</strong>.</p>`)}
  <h3>What changes at exactly ξ = 0?</h3>
  <p>Even at ξ = 0.01, we can recover J<sub>V</sub> by dividing the unexpected change in variance by ξ. When ρ ≠ 0, this shock still affects M, so the conditional band can remain wide.</p>
  <p>At <strong>ξ = 0</strong>, every variance path is identical and reveals no stock shock. Conditional MC averages over both stock drivers, so every path gives the same call value and the band has zero width. Terminal MC still draws a random stock price. The underlying call price stays continuous even though the conditional band collapses.</p>
`,'heShockWidths');
const heCallGuide=`
  <h3>One variance path, two ways to price the call</h3>
  <p>Both methods average over <strong>all N simulated variance paths</strong> under the risk-neutral measure. What changes is how we calculate each path’s contribution.</p>
  <p><strong>Terminal Monte Carlo (MC)</strong> draws one terminal stock price S<sub>T</sub> per variance path. If S<sub>T</sub> ≤ K, the payoff is zero and the path still counts in the average.</p>
  <p><strong>Conditional MC</strong> uses a formula to average the discounted payoff over all possible terminal stock prices for each variance path.</p>
  <p>For each path, let 𝒱<sub>T</sub> denote the full variance history and I<sub>T</sub> the area under it. The endpoint V<sub>T</sub> alone does not tell us that area. Write M for the expected terminal price given this path and w for the variance of the remaining log-price shock.</p>
  ${math('M = 𝔼[S<sub>T</sub> ∣ 𝒱<sub>T</sub>]', 'w = (1 − ρ²) I<sub>T</sub> &nbsp; for ξ &gt; 0')}
  ${fold('How do we get M and w from the variance path?',`
    <p>For ξ &gt; 0, integrating the variance equation recovers the cumulative variance-driven stock shock J<sub>V</sub>. The unconditional forward price F uses the risk-free rate r and dividend yield δ.</p>
    ${math('I<sub>T</sub> = ∫₀<sup>T</sup> V<sub>u</sub> du',
     'J<sub>V</sub> = (V<sub>T</sub> − V₀ − κθT + κI<sub>T</sub>) / ξ',
     'F = S₀ exp[(r − δ)T]')}
    <p>The stock shock along the variance driver contributes ρJ<sub>V</sub>. The independent driver contributes a normal shock of variance w. Averaging its exponential adds w/2 to the log of the path mean.</p>
    ${math('M = F exp(ρJ<sub>V</sub> − I<sub>T</sub>/2 + w/2)')}
    ${eqBox('M = F exp(ρJ<sub>V</sub> − ½ρ²I<sub>T</sub>)')}
    <p>At ξ = 0 the variance is deterministic. Observing it reveals neither stock shock, so M = F and w = I<sub>T</sub> for every ρ.</p>
    <p class="aside">These equations describe continuous time. The Studio uses the same variance time steps and martingale correction (QE-M) as the path plots. It adds the corrected log forward returns and accumulates w using the average variance at each step’s two ends. At ξ = 0 the area is known exactly. The pricing tab needs no intermediate stock prices.</p>`)}
  <h3>1. Terminal MC</h3>
  <p>Draw one independent standard normal G per variance path. Compute the terminal price directly and let Y be the discounted payoff.</p>
  ${math('S<sub>T</sub> = M exp(−w/2 + √w G)')}
  ${eqBox('Y = exp(−rT) max(S<sub>T</sub> − K, 0)')}
  ${math('Estimated call price = (Y₁ + ⋯ + Y<sub>N</sub>) / N')}
  <p>For example, take K = 100 and r = 0. Three terminal prices of 90, 100 and 115 give payoffs of 0, 0 and 15. The estimated call price is <strong>(0 + 0 + 15) / 3 = 5</strong>.</p>
  <p>Drawing G once at expiry gives the same conditional distribution as adding the independent shocks step by step. Individual prices can differ from those on the path plots.</p>
  <h3>2. Conditional MC</h3>
  <p>Keep the same M and w. The terminal price is conditionally lognormal, so we can integrate over G. Write Φ for the standard normal cumulative distribution function. Each path contributes its own discounted conditional call value C.</p>
  ${math('d₁ = [ln(M / K) + w/2] / √w', 'd₂ = d₁ − √w')}
  ${eqBox('C = 𝔼[Y ∣ 𝒱<sub>T</sub>]', '= exp(−rT) [M Φ(d₁) − K Φ(d₂)]')}
  ${math('Estimated call price = (C₁ + ⋯ + C<sub>N</sub>) / N')}
  <p>Even a path with M below K can contribute a positive amount because the stock may still finish above K. When w = 0 the price is known given the path, so C = exp(−rT) max(M − K, 0).</p>
  ${fold('One path with M = K = 100',`
    <p>Take r = 0 and w = 0.04. If the terminal draw happens to be G = 0, the stock finishes at 100 exp(−0.02) ≈ 98.02. This draw contributes <strong>0</strong> to terminal MC.</p>
    <p>Conditional MC uses all possible draws for the same path. Here d₁ = 0.1 and d₂ = −0.1.</p>
    ${eqBox('C = 100 [Φ(0.1) − Φ(−0.1)] ≈ 7.97')}
    <p>Redraw G repeatedly on this path and the average discounted payoff approaches <strong>7.97</strong>. The formula gets that average directly.</p>`)}
  <h3>Why can the second band be narrower?</h3>
  <p>The tower property gives the same target price, 𝔼[C] = 𝔼[Y]. The law of total variance separates the variation between variance histories from the variation left within each history.</p>
  ${eqBox('Var(Y) = Var(C) + 𝔼[Var(Y ∣ 𝒱<sub>T</sub>)]')}
  <p>Conditional MC removes the second term. Both methods do the same variance simulation and their standard errors scale as 1/√N when the variance is finite. The gain comes from less noise per path. In a particular sample the estimated widths can still reverse.</p>
  <p>Play <strong>Compare pricing bands</strong>. At ρ = 0 the stock Brownian motion is independent of the variance driver. Every path has the same M = F, but the area I<sub>T</sub> still varies, so the conditional band has some width. At ρ = ±1 with ξ &gt; 0, w vanishes. Both methods then give the same payoff on every path and the bands coincide.</p>
  ${fold('How are the two 95% bands calculated?',`
   <p>At each strike use the N discounted observations for that method, Y or C. Let P̂ be their average and s their sample standard deviation, including zero payoffs.</p>
   ${math('Standard error = s / √N', '95% price interval ≈ P̂ ± 1.96 s / √N',
    '95% gap interval ≈ (P̂ − C<sub>GBM</sub>) ± 1.96 s / √N')}
   <p>Subtracting a known GBM price shifts the interval without changing its width. The table shows price intervals at K. The lower plot shows the equivalent gap intervals. A band spanning zero means the observed difference from GBM is consistent with sampling noise at that strike.</p>
   <p>Each interval is approximate and applies to one strike at a time. It excludes time-step error. Few positive payoffs can make the estimate unreliable. The Studio omits a band when there are fewer than two paths or no positive observations for that method. Increase N to check sampling noise, then increase the time steps to check discretization.</p>`)}
  ${heShockWidths}
  <h3>Which constant volatility makes a fair comparison?</h3>
  <p><strong>Match variance</strong> uses the same expected accumulated variance over the life of the option. Let I<sub>T</sub> be the area under Vₜ. Integrating the expected variance gives</p>
  ${math('𝔼[I<sub>T</sub>] = θT + (V₀ − θ)(1 − exp(−κT)) / κ')}
  ${eqBox('σ = √(𝔼[I<sub>T</sub>] / T)')}
  <p>With <strong>Set σ</strong> you choose a fixed annual volatility instead. Both models share spot, strike, expiry, rate and dividend yield. The GBM price uses the dividend-adjusted Black–Scholes formula.</p>
  ${fold('GBM call formula',`
   <p>Write Φ for the standard normal cumulative distribution function.</p>
   ${math('d₁ = [ln(S₀ / K) + (r − δ + ½σ²)T] / (σ√T)', 'd₂ = d₁ − σ√T')}
   ${eqBox('C<sub>GBM</sub> = S₀ exp(−δT) Φ(d₁) − K exp(−rT) Φ(d₂)')}`)}
  <h3>What makes the curves separate?</h3>
  <p>Changing ρ or ξ can reshape the tails of the stock distribution while keeping expected accumulated variance fixed. A call pays only above K, so matching average variance can still leave different call prices. Try <strong>Reverse the skew</strong> to see which strikes are most sensitive.</p>
  <p>At ξ = 0, conditional MC agrees with matched GBM and its band collapses to a line. Terminal MC still samples a random stock price.</p>`;
const guideTopics={
  lv:{
    'Local volatility surface':'Variance at a given time and stock price',
    'Marginal distributions':'A fresh simulation and the odds of finishing above a price',
    'Call pricing':'Why the gap widens across strikes and how to read the bands'
  },
  nu:{'Measure change':'Paired paths, terminal densities and three estimates',Covariance:'From a drift change to a difference in means'},
  g:{
    Sculpture:'Brownian paths and the Gaussian surface',
    Paths:'Individual paths and the endpoint histogram',
    Density:'How drift and volatility shape the ridge'
  },
  r:{
    Ensemble:'Barrier hits, returns and tail probabilities',
    'Single path':'Following a path through its first hit'
  },
  gir:{
    'Illuminated paths':'Likelihood weights, lighting and sampling',
    'Density surfaces':'Density differences and likelihood ratios',
    'Two routes':'Reweighting paths and shifting the drift'
  },
  gb:{
    Transform:'From log returns to prices',
    Density:'The density peak and the right tail',
    Wealth:'Mean, median and concentration',
    'Terminal payoff':'Call payoffs and the discounted estimate',
    Greeks:'Sensitivity to spot and time to expiry'
  },
  he:{
    Variance:'Mean reversion, dispersion and the CIR density',
    'Paired paths':'Price and variance along the same path',
    Sculpture:'Time, price and variance in three dimensions',
    'Joint density':'Terminal pairs, contours and marginal densities',
    'Conditional distributions':'Price given variance and variance given price',
    'Call pricing':'Terminal and conditional Monte Carlo, 95% bands and GBM'
  }
};
function plotReading(chap,view){
  if(chap==='he'){
    const i=hViews.indexOf(view);
    const methods=heJointMethod+heConditionalMethod+heBandMethod;
    // Each plot owns its disclosures, even where the estimation steps apply to both.
    const extra=i===5?heCallGuide:i===4?heConditionalMean+heExactPrice+methods:
      i===3?methods.replaceAll('id="he','id="joint-he'):'';
    return '<div data-he-intro></div>'+extra+'<div data-he-range></div>';
  }
  let note=viewNotes[chap][view];
  if(chap==='nu'||chap==='lv')return note;
  if(chap==='g'){
    note+=bandsGuide;
    if(view!=='Paths')note+=surfaceGrid;
  }else if(chap==='r'){
    note+=hitGuide;
  }else if(chap==='gir'){
    note+=view==='Density surfaces'?surfaceGrid:histogramGuide;
  }else if(chap==='gb'){
    const pricing=view==='Terminal payoff'||view==='Greeks';
    note+=pricing?'<p>Pricing uses the risk-neutral measure ℚ with drift b = r.</p>':
      '<p>Stock returns use the physical measure ℙ with drift b = μ.</p>';
    if(view==='Transform'||view==='Density')note+=surfaceGrid;
  }
  return note+limitsGuide;
}

function mountGuides(chap){
  const names=chap==='he'?hViews:Object.keys(viewNotes[chap]);
  plotGroup.querySelector('[data-plot-count]').textContent=names.length+' guides';
  plotList.innerHTML=names.map(name=>`
    <details data-plot-guide>
      <summary>
        <span class="plotTitle"><span data-plot-name>${name}</span>
          <span class="plotTopic">${guideTopics[chap][name]}</span>
        </span>
        <span class="currentPlot">Current plot</span>
      </summary>
      <div data-plot-content>${typeset(plotReading(chap,name))}</div>
    </details>`).join('');
  guides.clear();
  plotList.querySelectorAll('[data-plot-guide]').forEach((row,i)=>{
    const body=row.querySelector('[data-plot-content]');
    guides.set(names[i],{row,body,intro:body.querySelector('[data-he-intro]'),range:body.querySelector('[data-he-range]')});
  });
}

// Only these short Heston notes depend on the selected representations.
// Preserve the equations, tables and open topics throughout control changes.
function syncHestonGuides(){
  hViews.forEach((name,i)=>{
    const entry=guides.get(name);
    const intro='<p>'+hViewGuide(i)+'</p>'+hDensityGuide(i);
    if(intro!==entry.introText){
      entry.intro.innerHTML=typeset(intro);
      entry.introText=intro;
    }
    const range=hRangeGuide(i);
    if(range!==entry.rangeText){
      const open=entry.range.querySelector('details')?.open;
      entry.range.innerHTML=typeset(range);
      if(open)entry.range.querySelector('details').open=true;
      entry.rangeText=range;
    }
  });
}
function syncConcepts(){
  const chap=nav.querySelector('button[aria-pressed="true"]')?.id;
  const view=modes.querySelector('button[aria-pressed="true"]')?.textContent.trim();
  if(!guideTopics[chap]?.[view]){panel.remove();lesson.removeAttribute('data-concepts-ready');return}
  if(currentChapter!==chap){
    currentChapter=chap;
    currentView='';
    core.innerHTML=typeset(chapters[chap]);
    plotGroup.open=false;
    mountGuides(chap);
    if(chap==='he')bindRhoExample(core.querySelector('#heCloudExample'));
  }
  if(chap==='he')syncHestonGuides();
  if(currentView!==view){
    const previous=guides.get(currentView);
    previous?.row.removeAttribute('data-current-plot');
    previous?.body.removeAttribute('data-reading');
    currentView=view;
    const active=guides.get(view);
    active.row.setAttribute('data-current-plot','');
    active.body.setAttribute('data-reading','');
  }
  if(!panel.isConnected)lesson.append(panel);
  lesson.setAttribute('data-concepts-ready','');
  syncValues();
}
const modeListener=new MutationObserver(syncConcepts);
for(const el of [nav,modes])modeListener.observe(el,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-pressed']});
const originalOutputs=new MutationObserver(changes=>{
  // Replacing hNotes signals a change of chart type or units. Slider ticks
  // change only the numeric outputs and leave every disclosure in place.
  if(changes.some(change=>change.target.id==='hNotes'))syncConcepts();
  else syncValues();
});
function observeValues(){
  originalOutputs.disconnect();
  if(!lesson.open)return;
  for(const el of lesson.querySelectorAll(':scope > .reading')){
    originalOutputs.observe(el,{subtree:true,childList:true,characterData:true});
  }
  syncConcepts();
}
lesson.addEventListener('toggle',observeValues);
syncConcepts();observeValues();

// The index starts compact. A shared topic link opens just its relevant branch.
const topic=typeof gbQuery!=='undefined'&&gbQuery.get('panel');
const linkedGroup=(topic==='scaling'||topic==='sampling')?core.querySelector('#samplingGrid'):
  topic==='returns'?core.querySelector('#gbReturns'):
  topic==='projection'?core.querySelector('#lvProjection'):
  topic==='drivers'?core.querySelector('#nuDrivers'):
  topic==='terminal-mean'?core.querySelector('#nuCovariance'):null;
if(linkedGroup){
  lesson.open=linkedGroup.open=true;
  const target=topic==='sampling'?linkedGroup.querySelector('#sampling'):
    topic==='terminal-mean'?linkedGroup.querySelector('#nuTerminalMean'):linkedGroup;
  requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));
}else if(topic==='widening-gap'&&currentChapter==='lv'){
  const entry=guides.get('Call pricing');
  const example=entry.body.querySelector('#lvGapExample');
  lesson.open=plotGroup.open=entry.row.open=example.open=true;
  requestAnimationFrame(()=>example.scrollIntoView({block:'start'}));
}else if(['call-bands','conditional-band'].includes(topic)&&currentChapter==='he'&&guides.has('Call pricing')){
  const entry=guides.get('Call pricing');
  const widths=entry.body.querySelector('#heShockWidths');
  lesson.open=plotGroup.open=entry.row.open=widths.open=true;
  const target=topic==='conditional-band'?widths.querySelector('#heConditionalBand'):widths;
  requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));
}else if(['plots','conditional-mean','gold-line','analytical-mean'].includes(topic)){
  lesson.open=plotGroup.open=true;
  const conditional=topic!=='plots'&&guides.get('Conditional distributions');
  const entry=conditional||guides.get(currentView);
  if(entry)entry.row.open=true;
  const example=conditional&&conditional.body.querySelector(topic==='analytical-mean'?'#heExactPrice':'#heConditionalMean');
  if(example)example.open=true;
  const target=example&&topic==='gold-line'&&example.querySelector('#heForwardMean');
  requestAnimationFrame(()=>(target||example||plotGroup).scrollIntoView({block:'start'}));
}else if(topic==='index'){
  lesson.open=true;
  requestAnimationFrame(()=>lesson.scrollIntoView({block:'start'}));
}else if(currentChapter==='he' && ['dispersion','correlation','marginals','ridge'].includes(topic)){
  const section=core.querySelector(topic==='dispersion'?'#heDispersion':'#heCorrelation');
  const child=section.querySelector({dispersion:'#heSpeedExample',correlation:'#heCloudExample',marginals:'#heMarginals',ridge:'#heRidge'}[topic]);
  lesson.open=section.open=child.open=true;
  const target=topic==='marginals'||topic==='ridge'?child:section;
  requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));
}

})();
