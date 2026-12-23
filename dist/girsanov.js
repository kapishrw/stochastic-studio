function chapterGuide(){
 const set=(title,body,walk)=>{
  $('conceptTitle').textContent=title
  $('intuition').textContent=body
  $('walk').innerHTML=walk
 }
 if(!gir&&!ref){
  set('How random steps become a distribution','Start every path at zero. During an interval of length Δt, drift adds μΔt and the random shock has standard deviation σ√Δt. Independent shocks accumulate, so the center moves linearly while the width grows as the square root of time.',`
  <div class=eq>ΔX = μΔt + σ√Δt ε,　 ε ∼ N(0, 1)<br>f(t,x) = exp[−(x − μt)²/(2σ²t)] / (σ√(2πt)),　 t &gt; 0</div>
  <h3>Reading the three views</h3>
  <p><strong>Paths.</strong> Each line follows one realization. At the right edge, the bars estimate the terminal density using every simulated endpoint. The white curve gives the exact density.</p>
  <p><strong>Density surfaces.</strong> Each cross-section is a bell curve whose area equals one. Increasing volatility spreads that area over a wider range and lowers its peak.</p>
  <p><strong>Sculpture.</strong> The trajectories lie on the time–position plane. The surface rises above them in proportion to probability density. Drag to view it end-on, then sweep drift to see the center shift.</p>`)
  return
 }
 if(ref){
  $('formula').innerHTML='τ<sub>x</sub> = inf {t ≥ 0 ∣ B(t) = x}'
  $('note').textContent='A hit by time T means τₓ ≤ T. If the path never reaches x, we set τₓ = ∞. At x = 0 we start on the barrier, so τ₀ = 0 and the hit probability is 1.'
  set('First hitting time','Let B be standard Brownian motion starting at B(0) = 0. The first hitting time τₓ records when the path first touches x.',`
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
   <p>Negating the increments after the first hit preserves their law. The plot keeps the original sample for its statistics. The two shaded tails of the N(0, T) curve show how the probabilities add up.</p>
   <div class="eq"><span>P(τ<sub>x</sub> ≤ T)</span> <span>= <em class="leftTail">P(B(T) ≤ −|x|)</em></span> <span>+ <em class="rightTail">P(B(T) ≥ |x|)</em></span></div>
   <p>The opposite tail has the same probability as the paths that hit and return. Their actual endpoints can land anywhere on the starting side of x.</p>
  </div>`)
  return
 }
 set('Same paths, different probabilities','Under ℙ the coordinate process B is standard Brownian motion. A positive θ gives more weight to paths with high endpoints. Under the resulting measure ℚ the same coordinate process has drift θ. The path itself can stay in place while its probability changes.',`
 <h3>Why the exponential shifts the mean</h3>
 <p>At time t, the likelihood ratio depends only on the endpoint x. Multiplying the original density by this ratio completes a square in the exponent.</p>
 <div class=eq>f<sub>ℙ</sub>(t,x) = exp[−x²/(2t)] / √(2πt)<br>
 f<sub>ℚ</sub>(t,x) = exp[θx − θ²t/2] f<sub>ℙ</sub>(t,x)<br>
 = exp[−(x − θt)²/(2t)] / √(2πt)</div>
 <p>Both densities have variance t. For θ ≠ 0 they agree where the exponent of the likelihood ratio is zero, at x = θt/2. For θ = 0 they coincide everywhere.</p>
 <h3>Illuminated paths</h3>
 <p><strong>Original · ℙ</strong> gives every path weight one. The bars count endpoints equally and the pale curve shows N(0, T). Sweeping θ leaves this reference distribution unchanged.</p>
 <p><strong>Terminal</strong> colors the whole path using its final weight Z(T). <strong>Dynamic</strong> colors each short segment using Z(t) at its end. A path can be bright halfway through and dim by the finish. At time t the current weight is the conditional expectation of its final weight.</p>
 <div class=eq>Z(t) = 𝔼<sub>ℙ</sub>[Z(T) ∣ ℱ<sub>t</sub>]　 ·　 Z(0) = 1</div>
 <p>At T the two modes agree on every path, even for a single draw. Both use the same normalized Z(T) weights for the endpoint bars and the same exact ℚ curve N(θT, T). More paths help the bars approximate the curve. Read the gradient from low to high. Its center marks Z = 1, where the two measures give equal weight. Single-color themes balance brightness around 1 on a compressed log scale. For an isolated stroke, weights ¼ and 4 give approximately equal changes in lightness on opposite sides of 1. Two-color themes use one hue below 1 and another above 1, meeting at neutral gray. A minimum brightness keeps faint single-color paths visible. Overlapping strokes add light. These display choices do not affect the weights used in the histogram.</p>
 <p>In <strong>Time progression</strong>, keep θ fixed and set the random share to 100% to follow the same paths. New segments light up as T advances. Terminal lighting can recolor earlier segments because Z(T) changes. With hybrid or weighted sampling, the selected paths can change too, as the weights and bar heights are recalculated at each T.</p>
 <h3>Which paths are drawn?</h3>
 <p><strong>Hybrid sampling.</strong> Choose how to rank paths, then set the random share and the minimum percentile. Each eligible path has the same chance of being drawn. We exclude paths already drawn and sample without replacement.</p>
 <p><strong>Individual weight.</strong> With 10,000 simulations and 150 displayed paths, the default split keeps 105 random paths. The 90th percentile leaves the top 1,000 by weight. After removing overlaps with the random draw, we pick 45 from that pool. If too few remain, we include the next highest weights until we have 45. At 100% this recovers the highest-weight selection. At 0% the whole display is random.</p>
 <p><strong>Why the tail flips at zero.</strong> Positive θ favors high endpoints and negative θ favors low ones. Crossing zero reverses the ranking even though each weight changes smoothly. When all weights tie, the display uses a random sample.</p>
 <div class=eq>log Zᵢ(T) − log Zⱼ(T) = θ [Bᵢ(T) − Bⱼ(T)]</div>
 <p><strong>Weighted bar height.</strong> Each path gets the height of its endpoint bar. P99 selects the top 1% of paths by that score, including everyone tied at the cutoff. A single tall bar can contain more than 1% of the paths. Small marks beside the bars show the eligible region. If needed, we add the next tallest bars. P100 starts with the tallest bar. Original lighting ranks the ℙ bars instead.</p>
 <p><strong>Tilt + T + random share.</strong> Choose this preset under Custom sweep. It uses Hybrid sampling with weighted bar height. In 36 seconds at 1×, tilt oscillates three times, the horizon once between 2.5 and 3.0 and the random share twice. The percentile stays fixed. Pause to adjust it.</p>
 <p><strong>Weighted sampling</strong> draws in proportion to Z(T). A path can appear multiple times in the same place. Dynamic lighting still uses Z(t) along each selected path. With equal weights, individual weight and weighted sampling show the original random sample.</p>
 <p>Only the drawing changes. Bars and statistics use the full simulation. Time progression reuses the same random numbers as weights change to keep the weighted sample visually stable. You may see different selected paths in the two time modes even when their terminal statistics agree.</p>
 <h3>Density surfaces</h3>
 <p>Time and position lie on the floor. Height gives the selected function. Compare the ℙ and ℚ surfaces, then follow their highlighted intersection. <strong>Difference</strong> shows gains above zero and losses below it. The signed area of every slice is zero. <strong>Likelihood ratio</strong> uses height ln(1 + Z) to keep extreme weights visible. The highlighted line still marks Z = 1.</p>
 <h3>Two routes to the same law</h3>
 <div class=eq>𝔼<sub>ℚ</sub>[g(B(T))] = 𝔼<sub>ℙ</sub>[Z(T)g(B(T))]<br>= 𝔼<sub>ℙ</sub>[g(B(T) + θT)]</div>
 <p><strong>Reweighted paths</strong> keep B fixed and use Z(T) to assign weights. <strong>Drifted paths</strong> add θt to the same draws and give each path equal weight. In <strong>Separate densities</strong>, the same terminal value lines up vertically across both panels. The bars use identical scales and the dashed curve shows the analytical N(θT, T) density in each panel. In <strong>Terminal density overlay</strong>, compare the reweighted bars with the stepped outline of the drifted histogram. At θ = 0 they agree path by path. At large |θ| the weighted estimate may be dominated by a few endpoints.</p>
 <div class=eq>wᵢ = Zᵢ(T) / ∑ⱼ Zⱼ(T)　 ·　 ESS = 1 / ∑ᵢ wᵢ²</div>
 <p>Effective sample size (ESS) measures weight concentration. Try increasing |θ| at fixed T, then resample to see why the weighted estimate becomes less stable.</p>`)
 $('formula').innerHTML='Z(t) = dℚ/dℙ on ℱ<sub>t</sub> = exp[θB(t) − θ²t/2]<br>W<sup>ℚ</sup>(t) = B(t) − θt<br>dB(t) = θ dt + dW<sup>ℚ</sup>(t)'
 $('note').textContent='For constant θ and finite T, Z is a positive martingale with expectation one. Girsanov’s theorem makes W under ℚ a standard Brownian motion. This fixes the sign convention throughout the chapter.'
 $('method').textContent='The normalized terminal weights, means and histograms use the entire sample. The drifted and reweighted estimates share random draws. The density surfaces are analytical and begin at a positive time to avoid the point mass at zero. Histogram heights share a scale that adjusts to the tallest peak. Display brightness never enters a probability calculation.'
}
function syncGView(){
 $('mix').step=flight?1:5
 syncMix()
 $('pathType').hidden=mode!==0
 $('surfaceType').hidden=mode!==1
 $('routeType').hidden=mode!==2
 $('camera').hidden=$('guide').hidden=mode!==1
 $('limitLabel').hidden=mode===1||mode===2&&$('route').value!=='split'
 canvas.style.cursor=mode===1?(panning?'move':'grab'):'default'
}
function measureSample(values,T,d,freq){
 const root=Math.sqrt(T),shift=d*T,weights=new Float64Array(values.length)
 let total=0,ss=0,mean=0,raw=0,count=0
 for(let i=0;i<values.length;i++){
  const b=values[i]*root,z=Math.exp(d*b-d*shift/2)
  const m=freq?freq[i]:1
  weights[i]=m*z;total+=m*z;ss+=m*z*z;mean+=m*z*b;raw+=m*b;count+=m
 }
 return {weights,total,weighted:mean/total,direct:raw/count+shift,ess:total*total/ss}
}
function drawG(c,w,h){
 const T=v.T,d=v.tilt,root=Math.sqrt(T),shift=d*T,k=$('pick').value
 const fit=flight?.fit
 const Tm=fit?.horizon??(flight?customRange('T')[1]:gbProgress||k==='T'?spec.T[2]:T)
 const dm=fit?.maxTilt??(flight?Math.max(...customRange('tilt').map(Math.abs)):k==='tilt'?3:Math.abs(d))
 const lighting=$('weight').value,equal=mode===0&&lighting==='equal'
 const R=fit?.R??3.6*Math.sqrt(Tm)+(gbProgress&&equal?0:dm*Tm)
 const shown=Math.min(N,limit)
 const law=equal?'ℙ':'ℚ',center=equal?0:shift
 put($('sample'),($('limitLabel').hidden?'':shown+' drawn · ')+N.toLocaleString('en-US')+' simulated')
 put($('live'),flight?flightLabel():k==='count'?'N = '+N.toLocaleString('en-US'):'θ = '+axisNumber(d))
 put($('step'),flight?'Custom ranges active':k==='count'?(mode===1?'N changes the sample. Exact density surfaces stay fixed.':countHint):spec[k][1]+' to '+spec[k][2]+' · Fixed position scale and random draws.')
 if(mode===1){
  stats(['Mean under ℙ','0.00',seriesA],['Mean under ℚ',fmt(shift),seriesB],['Std. dev. under both',fmt(root)],['Intersection at T',d===0?'All x':fmt(shift/2),accent])
  return drawSurfaces(c,w,h,T,d,Tm,dm,R)
 }
 const history=gbProgress?gbHistory(T):null,values=history?.z||ends
 const a=measureSample(values,T,equal?0:d,extra?.freq)
 if(mode===0)stats([equal?'Sample mean · ℙ':'Weighted mean · ℚ',fmt(a.weighted),"#9ab4d9"],['Exact mean · '+law,fmt(center)],['Exact std. dev.',fmt(root)],['Effective paths',a.ess.toLocaleString('en-US',{maximumFractionDigits:1})])
 else stats(['Reweighted mean',fmt(a.weighted),seriesB],['Drifted mean',fmt(a.direct),seriesA],['Target mean',fmt(shift),accent],['Effective paths',a.ess.toLocaleString('en-US',{maximumFractionDigits:1})])
 const bins=84,left=new Float64Array(bins),right=new Float64Array(bins),bw=2*R/bins
 const byBar=mode===0&&$('selection').value==='hybrid'&&$('criterion').value==='bars'
 const chart=byBar?{heights:left,bin:new Int16Array(values.length)}:null
 for(let i=0;i<values.length;i++){
  const b=values[i]*root,j=Math.floor((b+R)/bw),l=Math.floor((b+shift+R)/bw)
  if(chart)chart.bin[i]=j>=0&&j<bins?j:-1
  if(j>=0&&j<bins)left[j]+=a.weights[i]/a.total/bw
  if(l>=0&&l<bins)right[l]+=(extra?extra.freq[i]:1)/N/bw
 }
 const target=x=>pdf((x-center)/root)/root
 const peak=Math.max(...left,mode===2?Math.max(...right):0,pdf(0)/Math.sqrt(flight?customRange('T')[0]:gbProgress||k==='T'?spec.T[1]:T))*1.06
 if(mode===2&&$('route').value!=='split'){
  return routeDensities(c,w,h,R,peak,left,right,target,$('route').value==='hist')
 }
 const visible=mode===0?selectedPaths($('selection').value,shown,equal?0:d,a,chart,history):girRandomPaths(history,shown)
 const last=history?Math.ceil(n*T):n,dt=history?1/n:T/n,amplitude=history?1:root
 const stacked=mode===2&&w<760&&h>=270
 function panel(ox,oy,W,H,direct){
  c.save();c.translate(ox,oy);c.beginPath();c.rect(0,0,W,H);c.clip()
  const px=(W*(mode===2?.66:.75)-40)/Tm,X=t=>40+t*T*px,Y=y=>H*.5+4-y*(H-78)/(2*R)
  if(mode===2){
   const title=direct?'Drifted paths':'Reweighted paths'
   const formula=direct?'D(t) = B(t) + θt':'B(t) with Z(T)'
   c.save()
   c.font='600 12px system-ui'
   label(c,40,18,title,blend(direct?seriesA:seriesB,'#ffffff',.26))
   if(W>=285){
    c.font='11px monospace';c.textAlign='right'
    label(c,W-10,18,formula)
   }
   c.restore()
  }
  if(mode===0){
   const kind=$('selection').value,flat=equal||d===0,top=hybridCount(shown)
   const side=d>0?'upper':'lower'
   const desc=byBar?(chart.selected?(shown-top)+' random + '+top+' peak · P'+cutoffUnits()/1000:'Random sample'):flat?'Random · equal weights':kind==='weighted'?'Weighted by Z(T)':top===0||!cutoffUnits()?'Random sample'
    :(shown-top)+' random + '+top+' '+side+' tail · P'+cutoffUnits()/1000
   const counts=shown+(kind==='weighted'&&!flat?' draws':' drawn')+' · '+N.toLocaleString('en-US')+' simulated'
   c.save()
   c.font='11px monospace'
   c.textAlign='right'
   c.fillStyle='#d1d9ed'
   c.fillText(desc,W-12,14,W-60)
   c.fillStyle='#a8b3d0'
   c.fillText(counts,W-12,29,W-60)
   c.restore()
  }
  for(let j=-2;j<=2;j++){
   const y=j*R/3
   line(c,[[40,Y(y)],[W-12,Y(y)]],j?'#20273d':'#4b5875')
  }
  for(let j=0;j<=4;j++)line(c,[[X(j*Tm/(4*T)),36],[X(j*Tm/(4*T)),H-29]],'#252e46')
  const uniform=direct||mode===0&&lighting==='equal',dynamic=mode===0&&lighting==='dynamic'
  const step=dynamic?(shown>350?16:8):last
  const alpha=Math.min(1,Math.sqrt(130/shown))
  const mono=singleHue&&!direct?monoOpacities(shown):null
  c.globalCompositeOperation='lighter'
  for(let i=0;i<shown;i++){
   const {p,end:tip}=visible[i]
   for(let j=0;j<last;j+=step){
    const end=Math.min(last,j+step),time=end===last?T:end*dt
    const value=history&&end===last?tip:amplitude*p[end]
    const L=uniform?0:d*(value-.5*d*time)
    const tone=Math.round(40+40*Math.tanh(L*.42))
    c.strokeStyle=direct?seriesA:lightPalette[tone]
    c.globalAlpha=mono?mono[tone]:alpha*(.035+.72/(1+Math.exp(1.1-L)))
    c.lineWidth=mono?.85:tone>65?1.55:.85
    c.beginPath()
    for(let l=j;l<=end;l++){
     const t=l===last?T:l*dt,b=history&&l===last?tip:amplitude*p[l]
     c.lineTo(40+t*px,Y(direct?b+d*t:b))
    }
    c.stroke()
   }
  }
  c.globalCompositeOperation='source-over';c.globalAlpha=1
  const scale=W*(mode===2?.30:.21)/peak,arr=direct?right:left
  let ink
  if(mode===0){
   ink=c.createLinearGradient(X(1),0,X(1)+W*.21,0)
   for(const [t,color] of endpointInk)ink.addColorStop(t,color)
  }
  c.fillStyle=mode===0?ink:(direct?seriesA:seriesB)+'bc'
  const binHeight=Y(0)-Y(bw),gap=mode===0?binHeight*(binHeight>=6?.40:.32):binHeight*.19
  for(let i=0;i<bins;i++)c.fillRect(X(1),Y(-R+(i+1)*bw)+gap/2,scale*arr[i],binHeight-gap)
  if(chart?.selected){
   c.fillStyle=seriesB
   for(const i of chart.selected)c.fillRect(X(1)-3,Y(-R+(i+1)*bw)+gap/2,2,binHeight-gap)
  }
  line(c,Array.from({length:260},(_,i)=>{const x=R*(i/129.5-1);return [X(1)+scale*target(x),Y(x)]}),mode===0?endpointCurve:accent,mode===0?1.1:1.75)
  pathAxes(c,W,H,X,Y,R,T,direct?'D':'B')
  c.restore()
 }
 if(mode===0){
  panel(0,0,w,h,false)
  const key='illumination-'+lighting
  if(lastLegend!==key){
   lastLegend=key
   const scale=equal?'<span>All path weights = 1</span>':'<span class="lightScale">Path weight '+(lighting==='dynamic'?'Z(t)':'Z(T)')+'<span class="ramp"><span>0.25</span><span>1</span><span>4</span></span></span>'
   $('key').innerHTML=scale+'<span class="endKey"><span class="bars">'+(equal?'Original':'Weighted')+' endpoints · '+law+'</span><span class="exact">Exact '+law+'</span></span>'
  }
 }else{
  const W=stacked?w:w/2,H=stacked?h/2:h
  panel(0,0,W,H,false);panel(stacked?0:W,stacked?H:0,W,H,true)
  line(c,stacked?[[0,H],[w,H]]:[[W,0],[W,h]],'#454661')
  legend([seriesB,'Reweighted paths'],[seriesA,'Drifted paths'],[accent,'Exact ℚ'])
 }
}
function drawSurfaces(c,w,h,T,d,Tm,dm,R){
 const kind=$('surface').value,ratio=kind==='ratio',diff=kind==='diff',both=kind==='both'
 const A=Math.cos(yaw),B=Math.sin(yaw),C=Math.cos(pitch),S=Math.sin(pitch)
 const fit=flight?.fit
 const width=fit?sweepFootprint(1.32,.82):1.32*Math.abs(A)+.82*Math.abs(B)
 const depth=fit?sweepFootprint(.82,1.32):1.32*Math.abs(B)+.82*Math.abs(A)
 const up=diff?.68:.88,down=diff?.68:0
 const roomX=(w-(fit&&w<500?64:92))/(2*width)
 const roomY=(h-(fit&&h<250?42:64))/(2*depth*Math.abs(S)+(up+down)*Math.abs(C))
 const sx=zoom*Math.min(roomX,roomY*(fit?1.62:1)),sy=zoom*Math.min(roomY,roomX*(fit?1.2:1))
 const X=w*(.5+panX),Y=h*(.5+panY)+sy*C*(up-down)/2
 const proj=(t,x,z=0)=>{
  const u=(t/Tm-.5)*2.64,v=-x/R*.82
  return [X+sx*(A*u-B*v),Y+sy*(S*(B*u+A*v)-C*z)]
 }
 const soft=y=>Math.log1p(Math.exp(y))
 // Fixed dates and one height scale keep completed slices in place.
 const sliceRate=24,first=gbProgress?1/sliceRate:(flight?customRange('T')[0]:$('pick').value==='T'?.1:T)/32
 const factor=ratio?up/soft(dm*R):diff?up/(.242*Math.max(dm,.1)):up*Math.sqrt(first)/pdf(0)
 const goldLine=[],steps=gbProgress?Math.ceil(T*sliceRate-1e-10)-1:60,cols=96,mask=curveMask(w,h)
 for(let j=0;j<=10;j++){
  const x=R*(j/5-1),t=Tm*j/10
  line(c,[proj(0,x),proj(Tm,x)],j===5?'#657197':'#27304a')
  line(c,[proj(t,-R),proj(t,R)],'#27304a')
 }
 const types=both?['p','q']:[kind]
 for(const type of types){
  const q=type==='q',base=q?seriesB:seriesA
  const rails=[]
  for(let j=0;j<=steps;j++){
   const index=S*B<0?steps-j:j
   const t=gbProgress?(index===steps?T:(index+1)/sliceRate):T*(1+31*index/steps)/32,s=Math.sqrt(t),m=d*t
   const cross=m/2
   if(type===types[0])goldLine.push(proj(t,cross,factor*(ratio?Math.LN2:diff?0:pdf(cross/s)/s)))
   for(const side of diff?[-1,1]:[0]){
    const color=ratio?seriesB:diff?(side*d>0?seriesB:seriesA):base
    const pts=[]
    for(let i=0;i<=cols;i++){
     const r=i/cols,z=(r-.5)*7.2
     const x=ratio?R*(2*r-1):diff?cross+side*r*(Math.abs(cross)+3.6*s):(q?m:0)+s*z
     const f=ratio?soft(d*(x-cross)):diff?(pdf((x-m)/s)-pdf(x/s))/s:pdf(z)/s
     const point=proj(t,x,f*factor)
     pts.push(point)
     if(i%8===0)(rails[i+(side+1)*100]??=[]).push(point)
    }
    mask.add(pts)
    c.globalAlpha=j===0||j===steps?.98:.48
    line(c,pts,color,j===0||j===steps?1.8:.85)
    if(!ratio){
     c.globalAlpha=.047
     c.fillStyle=color;c.fill()
    }
   }
  }
  c.globalAlpha=.32
  for(const [index,rail] of rails.entries())if(rail){
   const gain=index<100?d<0:d>0
   line(c,rail,ratio?accent:diff?(gain?seriesB:seriesA):base,.8)
  }
  c.globalAlpha=1
 }
 floorLabels(c,w,h,{at:x=>proj(0,x),lo:-R,hi:R,symbol:'B',T,end:proj(T,-R),mask})
 if(!both&&!diff&&!ratio)return legend([kind==='p'?seriesA:seriesB,kind==='p'?'ℙ density':'ℚ density'])
 if(d!==0){
  c.shadowBlur=9;c.shadowColor=accent;line(c,goldLine,accent,2);c.shadowBlur=0
  for(const point of [goldLine[0],goldLine.at(-1)])dot(c,point,accent,3)
 }
 const mark=[accent,d===0?'ℙ = ℚ everywhere':'Z = 1  ·  x = θt/2']
 if(ratio)legend([seriesB,'ln(1 + Z)'],mark)
 else if(diff)legend([seriesB,'Density gained'],[seriesA,'Density lost'],mark)
 else legend([seriesA,'ℙ density'],[seriesB,'ℚ density'],mark)
}

// Both rows use identical bin edges, position scale and density scale.
function routeDensities(c,w,h,R,peak,left,right,target,overlay){
 const bins=left.length,x0=w<420?38:49,x1=w-24,dx=(x1-x0)/bins
 const rows=overlay?1:2,step=(h-34)/rows
 const X=x=>x0+(x1-x0)*(.5+x/(2*R))
 const ticks=w<510?4:8
 c.save()
 c.font='11px monospace'
 for(let row=0;row<rows;row++){
  const top=row*step+(overlay?10:h<190?22:32),bottom=(row+1)*step-5
  const Y=y=>bottom-(bottom-top)*y/peak
  const col=row?seriesA:seriesB
  c.textAlign='left'
  c.font='600 13px system-ui'
  if(!overlay)label(c,x0,top-9,row?'Drifted paths':'Reweighted paths',blend(col,'#ffffff',.26))
  c.font='11px monospace'
  c.textAlign='right'
  if(!overlay&&w>350)label(c,x1,top-9,row?'B(T) + θT':'B(T) with Z(T)')
  for(let j=0;j<=2;j++){
   const y=peak*j/2
   if(j!==1)label(c,x0-7,Y(y)+4,tickNumber(y))
   line(c,[[x0,Y(y)],[x1,Y(y)]],j?'#242c42':'#49526c')
  }
  c.textAlign='center'
  for(let j=0;j<=ticks;j++){
   const x=R*(2*j/ticks-1)
   line(c,[[X(x),top],[X(x),bottom]],j===ticks/2?'#36405b':'#1d263d')
   if(row===rows-1&&(j===0||j===ticks))label(c,X(x),bottom+15,tickNumber(x))
  }
  const arr=row?right:left
  const fill=c.createLinearGradient(0,top,0,bottom)
  fill.addColorStop(0,col+'e0')
  fill.addColorStop(1,col+'45')
  const gap=Math.min(2,dx*.18)
  for(let i=0;i<bins;i++){
   if(!arr[i])continue
   const x=x0+i*dx+gap/2,y=Y(arr[i])
   c.fillStyle=fill
   c.fillRect(x,y,dx-gap,bottom-y)
   c.fillStyle=col
   c.fillRect(x,y,dx-gap,Math.min(2,bottom-y))
  }
  if(overlay){
   const outline=[]
   for(let i=0;i<bins;i++){
    const y=Y(right[i])
    outline.push([x0+i*dx,y],[x0+(i+1)*dx,y])
   }
   line(c,outline,'#050915',4)
   line(c,outline,seriesA,2.4)
   for(let i=0;i<bins;i++)if(Y(right[i])<bottom-2)dot(c,[x0+(i+.5)*dx,Y(right[i])],seriesA,Math.min(2.7,dx*.28))
  }
  const curve=Array.from({length:501},(_,i)=>{
   const x=R*(i/250-1)
   return [X(x),Y(target(x))]
  })
  c.setLineDash([6,4])
  line(c,curve,'#050915aa',3.5)
  line(c,curve,'#f5f7ff',1.6)
  c.setLineDash([])
 }
 label(c,(x0+x1)/2,h-3,'Terminal position at '+horizonLabel(v.T))
 c.restore()
 const key='route-density-'+overlay
 if(lastLegend!==key){
  lastLegend=key
  $('key').innerHTML='<span class="routeBar" style="--ink:'+seriesB+'">Reweighted paths</span><span class="'+(overlay?'routeStep':'routeBar')+'" style="--ink:'+seriesA+'">Drifted paths</span><span class="routeExact">Exact ℚ density</span>'
 }
}
