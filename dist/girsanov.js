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
  set('Why the hitting probability doubles','Let B start at zero and τₓ be its first visit to x. For an upper barrier, paths finishing above x must have crossed. Another group crosses and finishes below. Reflecting after the first hit pairs these groups without changing their probabilities. A lower barrier reverses the inequalities.',`
  <h3>The pathwise argument</h3>
  <div class=eq>τₓ = inf {t ≥ 0 ∣ B(t) = x}<br>B̃(t) = B(t) for t ≤ τₓ<br>B̃(t) = 2x − B(t) for t &gt; τₓ</div>
  <p>By the strong Markov property, increments after τₓ are independent of the past and symmetric. Negating them preserves their law. The reflected endpoint lands equally far on the opposite side of x.</p>
  <h3>What to watch</h3>
  <p>Dots mark the first hit. The legend separates paths that finish beyond the barrier from those that cross and return. Choose <strong>Single path</strong> and rotate through 180° to see the pairing. During a barrier sweep the trajectories stay fixed while their classifications change. The displayed probabilities always use the original sample.</p>`)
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
 <h3>Which paths are drawn?</h3>
 <p><strong>Hybrid sampling.</strong> Choose how to rank paths, then set the random share and the minimum percentile. Each eligible path has the same chance of being drawn. We exclude paths already drawn and sample without replacement.</p>
 <p><strong>Individual weight.</strong> With 10,000 simulations and 150 displayed paths, the default split keeps 105 random paths. The 90th percentile leaves the top 1,000 by weight. After removing overlaps with the random draw, we pick 45 from that pool. If too few remain, we include the next highest weights until we have 45. At 100% this recovers the highest-weight selection. At 0% the whole display is random.</p>
 <p><strong>Why the tail flips at zero.</strong> Positive θ favors high endpoints and negative θ favors low ones. Crossing zero reverses the ranking even though each weight changes smoothly. When all weights tie, the display uses a random sample.</p>
 <div class=eq>log Zᵢ(T) − log Zⱼ(T) = θ [Bᵢ(T) − Bⱼ(T)]</div>
 <p><strong>Weighted bar height.</strong> Each path gets the height of its endpoint bar. P99 selects the top 1% of paths by that score, including everyone tied at the cutoff. A single tall bar can contain more than 1% of the paths. Small marks beside the bars show the eligible region. If needed, we add the next tallest bars. P100 starts with the tallest bar. Original lighting ranks the ℙ bars instead.</p>
 <p><strong>Tilt + T + random share.</strong> With Hybrid and weighted bar height, select the combined sweep. In 36 seconds at 1×, tilt oscillates three times, the horizon once between 2.5 and 3.0 and the random share twice. The percentile stays fixed. Pause to adjust it.</p>
 <p><strong>Weighted sampling</strong> draws in proportion to Z(T). A path can appear multiple times in the same place. Dynamic lighting still uses Z(t) along each selected path. With equal weights, individual weight and weighted sampling show the original random sample.</p>
 <p>Only the drawing changes. Bars and statistics use the full simulation. For endpoints outside the stored trajectories we draw a reproducible Brownian bridge conditional on the endpoint, using the group mean for grouped draws.</p>
 <h3>Density surfaces</h3>
 <p>Time and position lie on the floor. Height gives the selected function. Compare the ℙ and ℚ surfaces, then follow their highlighted intersection. <strong>Difference</strong> shows gains above zero and losses below it. The signed area of every slice is zero. <strong>Likelihood ratio</strong> uses height ln(1 + Z) to keep extreme weights visible. The highlighted line still marks Z = 1.</p>
 <h3>Two routes to the same law</h3>
 <div class=eq>𝔼<sub>ℚ</sub>[g(B(T))] = 𝔼<sub>ℙ</sub>[Z(T)g(B(T))]<br>= 𝔼<sub>ℙ</sub>[g(B(T) + θT)]</div>
 <p><strong>Reweighted paths</strong> keep B fixed and use Z(T) to assign weights. <strong>Drifted paths</strong> add θt to the same draws and give each path equal weight. In <strong>Separate densities</strong>, the same terminal value lines up vertically across both panels. The bars use identical scales and the dashed curve shows the analytical N(θT, T) density in each panel. In <strong>Terminal density overlay</strong>, compare the reweighted bars with the stepped outline of the drifted histogram. At θ = 0 they agree path by path. At large |θ| the weighted estimate may be dominated by a few endpoints.</p>
 <div class=eq>wᵢ = Zᵢ(T) / ∑ⱼ Zⱼ(T)　 ·　 ESS = 1 / ∑ᵢ wᵢ²</div>
 <p>Effective sample size (ESS) measures weight concentration. Try increasing |θ| at fixed T, then resample to see why the weighted estimate becomes less stable.</p>`)
 $('formula').innerHTML='Z(t) = dℚ/dℙ on ℱ<sub>t</sub> = exp[θB(t) − θ²t/2]<br>W<sup>ℚ</sup>(t) = B(t) − θt<br>dB(t) = θ dt + dW<sup>ℚ</sup>(t)'
 $('note').textContent='For constant θ and finite T, Z is a positive martingale with expectation one. Girsanov’s theorem makes W under ℚ a standard Brownian motion. This fixes the sign convention throughout the chapter.'
 $('method').textContent='The drawn trajectories use a common seeded grid with 256 increments. Only the chosen subset is drawn. The normalized terminal weights, means and histograms use the entire sample. The drifted and reweighted estimates share random draws. The density surfaces are analytical and begin at a positive time to avoid the point mass at zero. Histogram heights share a scale that adjusts to the tallest peak. Display brightness never enters a probability calculation.'
}
// One 36-second cycle. Derive the initial phases from the current controls
// and preserve phase on pause so resuming never reverses the motion.
let motionState
function playMotion(){
 const controls=()=>[v.tilt,v.T,+$('mix').value].join('/')
 if(!motionState||motionState.last!==controls()){
  const phase=(value,low,high)=>Math.acos(Math.max(-1,Math.min(1,2*(value-low)/(high-low)-1)))
  const lo=2.5,lowMix=Math.min(5,+$('mix').value),highMix=Math.max(85,+$('mix').value)
  motionState={angle:0,lo,lowMix,highMix,d:phase(v.tilt,-3,3),t:phase(v.T,lo,3),m:-phase(+$('mix').value,lowMix,highMix)}
 }
 const state=motionState,run=++generation
 let previous=performance.now()
 $('mix').step=1
 $('cutoff').disabled=true
 $('play').textContent='Ⅱ　Pause'
 function frame(now){
  if(run!==generation)return
  state.angle=(state.angle+Math.min(100,Math.max(0,now-previous))*speed()*Math.PI/18000)%(2*Math.PI)
  previous=now
  const a=state.angle
  v.tilt=3*Math.cos(3*a+state.d)
  v.T=state.lo+(3-state.lo)*(.5+.5*Math.cos(a+state.t))
  $('tilt').value=v.tilt
  $('T').value=v.T
  $('mix').value=Math.round(state.lowMix+(state.highMix-state.lowMix)*(.5+.5*Math.cos(2*a+state.m)))
  state.last=controls()
  syncMix()
  draw()
  timer=requestAnimationFrame(frame)
 }
 timer=requestAnimationFrame(frame)
}
function syncGView(){
 const pick=$('pick'),option=pick.querySelector('option[value=motion]')
 const available=mode===0&&$('selection').value==='hybrid'&&$('criterion').value==='bars'&&$('weight').value!=='equal'
 $('mix').step=pick.value==='motion'?1:5
 if(available&&!option)pick.add(new Option('Tilt + T + random share','motion'))
 if(!available&&option){
  if(pick.value==='motion'){stop();pick.value='tilt'}
  option.remove()
 }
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
 const motion=!flight&&k==='motion',Tm=flight?customRange('T')[1]:motion||k==='T'?spec.T[2]:T,dm=flight?Math.max(...customRange('tilt').map(Math.abs)):motion||k==='tilt'?3:Math.abs(d),R=motion?11.5:3.6*Math.sqrt(Tm)+dm*Tm
 const lighting=$('weight').value,equal=mode===0&&lighting==='equal'
 const shown=Math.min(N,limit)
 const law=equal?'ℙ':'ℚ',center=equal?0:shift
 put($('sample'),($('limitLabel').hidden?'':shown+' drawn · ')+N.toLocaleString('en-US')+' simulated')
 put($('live'),flight?flightLabel():k==='count'?'N = '+N.toLocaleString('en-US'):'θ '+fmt(d)+'  ·  T '+fmt(T))
 put($('step'),flight?'Custom ranges active':motion?'36 s loop at 1× · Fixed P'+cutoffUnits()/1000+' · Tilt ×3, T 2.5–3.0 ×1, random share ×2':k==='count'?(mode===1?'N changes the sample. Exact density surfaces stay fixed.':countHint):spec[k][1]+' to '+spec[k][2]+' · Fixed position scale and random draws.')
 if(mode===1){
  stats(['Mean under ℙ','0.00',seriesA],['Mean under ℚ',fmt(shift),seriesB],['Std. dev. under both',fmt(root)],['Intersection at T',d===0?'All x':fmt(shift/2),accent])
  return drawSurfaces(c,w,h,T,d,Tm,dm,R)
 }
 const a=measureSample(ends,T,equal?0:d,extra?.freq)
 if(mode===0)stats([equal?'Sample mean · ℙ':'Weighted mean · ℚ',fmt(a.weighted),"#9ab4d9"],['Exact mean · '+law,fmt(center)],['Exact std. dev.',fmt(root)],['Effective paths',a.ess.toLocaleString('en-US',{maximumFractionDigits:1})])
 else stats(['Reweighted mean',fmt(a.weighted),seriesB],['Drifted mean',fmt(a.direct),seriesA],['Target mean',fmt(shift),accent],['Effective paths',a.ess.toLocaleString('en-US',{maximumFractionDigits:1})])
 const bins=84,left=new Float64Array(bins),right=new Float64Array(bins),bw=2*R/bins
 const byBar=mode===0&&$('selection').value==='hybrid'&&$('criterion').value==='bars'
 const chart=byBar?{heights:left,bin:new Int16Array(ends.length)}:null
 for(let i=0;i<ends.length;i++){
  const b=ends[i]*root,j=Math.floor((b+R)/bw),l=Math.floor((b+shift+R)/bw)
  if(chart)chart.bin[i]=j>=0&&j<bins?j:-1
  if(j>=0&&j<bins)left[j]+=a.weights[i]/a.total/bw
  if(l>=0&&l<bins)right[l]+=(extra?extra.freq[i]:1)/N/bw
 }
 const visible=mode===0?selectedPaths($('selection').value,shown,equal?0:d,a,chart):paths
 const target=x=>pdf((x-center)/root)/root
 const peak=Math.max(...left,mode===2?Math.max(...right):0,pdf(0)/Math.sqrt(flight?customRange('T')[0]:k==='T'?.1:T))*1.06
 if(mode===2&&$('route').value!=='split'){
  return routeDensities(c,w,h,R,peak,left,right,target,$('route').value==='hist')
 }
 const stacked=w<760&&mode===2
 function panel(ox,oy,W,H,direct){
  c.save();c.translate(ox,oy);c.beginPath();c.rect(0,0,W,H);c.clip()
  const X=t=>32+t*(W*(mode===2?.66:.75)-32)*T/Tm,Y=y=>H*.5+4-y*(H-86)/(2*R)
  const title=direct?'02   DRIFTED PATHS  ·  B(t) + θt':mode===2?'01   REWEIGHTED PATHS  ·  B(t)':lighting==='equal'?'ORIGINAL   /   ℙ':lighting==='terminal'?'TERMINAL   /   Z(T)':'DYNAMIC   /   Z(t)'
  const compact=mode===0&&W<410
  label(c,compact?6:16,23,compact?(equal?'ℙ':lighting==='terminal'?'Z(T)':'Z(t)'):title,direct?seriesA:seriesB)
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
   c.fillText(desc,W-12,14,compact?W-55:W-160)
   c.fillStyle='#a8b3d0'
   c.fillText(counts,W-12,29,compact?W-55:W-160)
   c.restore()
  }
  for(let j=-2;j<=2;j++){
   const y=j*R/3
   line(c,[[32,Y(y)],[W-12,Y(y)]],j?'#20273d':'#4b5875')
   label(c,1,Y(y)-3,y.toFixed(1))
  }
  for(let j=0;j<=4;j++)line(c,[[X(j*Tm/(4*T)),36],[X(j*Tm/(4*T)),H-29]],'#252e46')
  const uniform=direct||mode===0&&lighting==='equal',dynamic=mode===0&&lighting==='dynamic'
  const step=dynamic?(shown>350?16:8):n
  const alpha=Math.min(1,Math.sqrt(130/shown))
  const mono=singleHue&&!direct?monoOpacities(shown):null
  c.globalCompositeOperation='lighter'
  for(let i=0;i<shown;i++){
   const p=visible[i].p
   for(let j=0;j<n;j+=step){
    const end=j+step,L=uniform?0:d*(root*p[end]-.5*shift*end/n)
    const tone=Math.round(40+40*Math.tanh(L*.42))
    c.strokeStyle=direct?seriesA:lightPalette[tone]
    c.globalAlpha=mono?mono[tone]:alpha*(.035+.72/(1+Math.exp(1.1-L)))
    c.lineWidth=mono?.85:tone>65?1.55:.85
    c.beginPath()
    for(let l=j;l<=end;l++){
     const t=l/n,b=root*p[l]+(direct?shift*t:0)
     c.lineTo(X(t),Y(b))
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
  label(c,X(1)-25,H-10,'T '+fmt(T));dot(c,[X(0),Y(0)],'#fff',3)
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
 const width=1.32*Math.abs(A)+.82*Math.abs(B),depth=1.32*Math.abs(B)+.82*Math.abs(A)
 const up=diff?.68:.88,down=diff?.68:0
 const scale=zoom*Math.min((w-66)/(2*width),(h-64)/(2*depth*Math.abs(S)+(up+down)*Math.abs(C)))
 const X=w*(.5+panX),Y=h*(.5+panY)+scale*C*(up-down)/2
 const proj=(t,x,z=0)=>{
  const u=(t/Tm-.5)*2.64,v=x/R*.82
  return [X+scale*(A*u-B*v),Y+scale*(S*(B*u+A*v)-C*z)]
 }
 const soft=y=>Math.log1p(Math.exp(y))
 const factor=ratio?up/soft(dm*R):diff?up/(.242*Math.max(dm,.1)):up*Math.sqrt((flight?customRange('T')[0]:$('pick').value==='T'?.1:T)/32)/pdf(0)
 const goldLine=[],steps=60,cols=96
 for(let j=0;j<=10;j++){
  const x=R*(j/5-1),t=Tm*j/10
  line(c,[proj(0,x),proj(Tm,x)],j===5?'#657197':'#27304a')
  line(c,[proj(t,-R),proj(t,R)],'#27304a')
 }
 for(const [t,x,name] of [[Tm,0,'t '+fmt(Tm)],[0,R,'+x'],[0,-R,'−x']]){
  const p=proj(t,x);label(c,p[0]-10,p[1]+15,name)
 }
 const types=both?['p','q']:[kind]
 for(const type of types){
  const q=type==='q',base=q?seriesB:seriesA
  const rails=[]
  for(let j=0;j<=steps;j++){
   const t=T*(1+31*(S*B<0?steps-j:j)/steps)/32,s=Math.sqrt(t),m=d*t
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
 const rows=overlay?1:2,step=(h-32)/rows
 const X=x=>x0+(x1-x0)*(.5+x/(2*R))
 const ticks=w<510?4:8
 c.save()
 c.font='11px monospace'
 for(let row=0;row<rows;row++){
  const top=row*step+32,bottom=(row+1)*step-5
  const Y=y=>bottom-(bottom-top)*y/peak
  const col=row?seriesA:seriesB
  c.textAlign='left'
  c.font='bold 12px monospace'
  label(c,x0,top-11,overlay?'TERMINAL DENSITY':row?'02  DRIFTED PATHS':'01  REWEIGHTED PATHS',overlay?'#e9edff':blend(col,'#ffffff',.26))
  c.font='11px monospace'
  c.textAlign='right'
  if(w>450)label(c,x1,top-11,overlay?'COMMON SCALE':row?'Equal weights  ·  B(T) + θT':'Weights Z(T)  ·  B(T)')
  for(let j=0;j<=2;j++){
   const y=peak*j/2
   label(c,x0-7,Y(y)+4,fmt(y))
   line(c,[[x0,Y(y)],[x1,Y(y)]],j?'#242c42':'#49526c')
  }
  c.textAlign='center'
  for(let j=0;j<=ticks;j++){
   const x=R*(2*j/ticks-1)
   line(c,[[X(x),top],[X(x),bottom]],j===ticks/2?'#36405b':'#1d263d')
   if(row===rows-1)label(c,X(x),bottom+15,fmt(x))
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
 label(c,(x0+x1)/2,h-3,'Terminal position')
 c.restore()
 const key='route-density-'+overlay
 if(lastLegend!==key){
  lastLegend=key
  $('key').innerHTML='<span class="routeBar" style="--ink:'+seriesB+'">Reweighted paths</span><span class="'+(overlay?'routeStep':'routeBar')+'" style="--ink:'+seriesA+'">Drifted paths</span><span class="routeExact">Exact ℚ density</span>'
 }
}
