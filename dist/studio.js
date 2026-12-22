const $=id=>document.getElementById(id),n=256,paths=[],ends=[],maxima=[],minima=[],grey='#8b98bb'
let limit=150,N=10000,seed=637,ref=false,mode=0,yaw=.48,pitch=.48,timer,dir=1,anim,theta=0
const defaults={T:1,mu:0,s:1,x:1},v={...defaults},spec={T:['Horizon T',.1,3,.05],mu:['Drift μ',-1,1,.05],s:['Volatility σ',.25,2,.05],x:['Barrier x',-2.5,2.5,.01]}
let zMean=0,zVar=0
function simulate(){
 lockedPath=null;sweepCache=null;layer=null
 paths.length=ends.length=maxima.length=minima.length=0
 let a=seed
 function u(){a=(Math.imul(a,1664525)+1013904223)>>>0;return (a+.5)/4294967296}
 for(let i=0;i<N;i++){
 let b=0,m=0,low=0,p=i<1000?new Float64Array(n+1):null,h=p?new Float64Array(n+1):null,l=p?new Float64Array(n+1):null
 for(let j=1;j<=n;j++){
 let d=Math.sqrt(-2*Math.log(u())/n)*Math.cos(2*Math.PI*u()),peak=b+(d+Math.sqrt(d*d-2*Math.log(u())/n))/2
 // Common uniform for the two one-sided bridge laws. No joint two-barrier estimate.
 const trough=2*b+d-peak
 b+=d;m=Math.max(m,peak);low=Math.min(low,trough);if(p){p[j]=b;h[j]=peak;l[j]=trough}
 }
 ends[i]=b;maxima[i]=m;minima[i]=low;if(p)paths[i]={p,h,l}
 }
 zMean=ends.reduce((a,b)=>a+b,0)/N;zVar=ends.reduce((a,b)=>a+(b-zMean)**2,0)/N
}
const fmt=x=>x.toFixed(2),pct=x=>fmt(100*x)+'%',pdf=z=>Math.exp(-z*z/2)/Math.sqrt(2*Math.PI)
function Q(z){let t=1/(1+.2316419*z);return pdf(z)*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))))}
let generation=0,barrierAnim=null,barrierDir=1,lockedPath=null
const speed=()=>Number($('speed').value)
for(const id of ['speed','quickSpeed']){
 const select=$(id)
 for(const x of [.1,.25,.5,.75,1,1.25,1.5,2,3,4,6,8])select.add(new Option(x+'×',x))
 select.value='1'
 select.onchange=()=>{$(id==='speed'?'quickSpeed':'speed').value=select.value}
}
function stop(){if(flight)clearFlight();$('cutoff').disabled=false;counting=false;$('countPlay').textContent='▶ Sweep paths';generation++;cancelAnimationFrame(barrierAnim);barrierAnim=null;$('sweepX').textContent='▶ Sweep barrier';cancelAnimationFrame(timer);timer=null;cancelAnimationFrame(anim);anim=null;cancelAnimationFrame(pending);pending=0;$('play').textContent='▶　Play sweep';$('turn').textContent='▶　Reflect paths'}
let gir=false,gPick="tilt",gLast=0
let pending=0,initialized=false,selectedSweep='T',lastModes=[0,0]
function queueDraw(){
 if(pending)return
 pending=requestAnimationFrame(()=>{pending=0;draw()})
}
let pathStats=false,otherStats=true
function chooseView(index){
 if(flight)stop()
 $('showStats').checked=gir&&index===0?pathStats:otherStats
 if(mode!==index)lockedPath=null
 mode=index
 restoreTheme()
 syncDisplay();if(gir)gLast=index;else lastModes[+ref]=index
 for(const [i,b] of Array.from($('modes').children).entries()){
  b.classList.toggle('on',i===index)
  b.setAttribute('aria-pressed',String(i===index))
 }
 if(gir){syncGView();renderComposer();queueDraw();return}
 $('camera').hidden=$('guide').hidden=ref||mode===1
 $('limitLabel').hidden=ref?mode===1:mode===2
 renderComposer()
 canvas.style.cursor=ref||mode===1?'default':panning?'move':'grab'
 queueDraw()
}
function selectChapter(r){
 if(initialized&&(gir?2:ref)===r)return
 pointers.clear()
 setup(r)
 scene.querySelector('aside').scrollTop=0
 syncAction()
}
function respond(b,fn){
 // Immediate mouse selection, with standard click activation for touch and keyboard.
 b.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button===0)fn()
 })
 b.addEventListener('click',fn)
}
for(const [i,b] of Array.from($('modes').children).entries())respond(b,()=>{if(i!==mode&&!b.hidden)chooseView(i)})
for(const id of ['g','gen','r','refl','gir','girFull']){
 const button=$(id),target=id.startsWith('gir')?2:id==='r'||id==='refl'
 button.addEventListener('click',()=>selectChapter(target))
 button.addEventListener('pointerdown',e=>{
  if(e.isPrimary&&e.button===0&&e.pointerType==='mouse')selectChapter(target)
 })
}
document.addEventListener('keydown',e=>{
 if(!scene.classList.contains('big')||e.repeat||e.metaKey||e.altKey||e.ctrlKey||e.target.matches('input,select,textarea'))return
 if(['1','2','3'].includes(e.key)){e.preventDefault();selectChapter(e.key==='3'?2:e.key==='2')}
})
function setup(r){
 initialized=true
 if(gir)gPick=$('pick').value==='motion'?'tilt':$('pick').value
 else if(!ref&&$('pick').value)selectedSweep=$('pick').value
 gir=r===2;r=r===true
 $('lesson').open=false
 $('extras').hidden=!gir
 for(const id of ['gir','girFull']){$(id).className=gir?'on':'';$(id).setAttribute('aria-pressed',String(gir))}
 for(const el of $('layers').querySelectorAll('label'))el.hidden=gir&&!el.contains($('showStats'))
 stop();lockedPath=null;ref=r;$('playTitle').textContent=r?'Playback speed':'Uniform sweep';$('gen').className=r||gir?'':'on';$('refl').className=r?'on':'';mode=0;theta=0
 $('g').className=r||gir?'':'on';$('r').className=r?'on':''
 $('num').textContent=r?'02':'01';$('title').textContent=r?'Reflection principle':'Genesis'
 $('desc').textContent=r?'Rotate the returning paths about the barrier from their first hit. Watch where their endpoints land.':'Follow the paths from a single point and see how their probability density spreads over time.'
 $('barTools').hidden=!r;$('animate').hidden=r;$('mirror').hidden=!r
 if(gir){$('num').textContent='03';$('title').textContent='Girsanov';$('desc').textContent='Watch probability shift across the same paths, then compare reweighted paths with drifted paths.'}
 let keys=gir?['tilt','T']:r?['T','x']:['T','mu','s']
 $('params').innerHTML=keys.map(k=>{let [name,min,max,step]=spec[k];return '<label for="'+k+'">'+name+'<output id="o'+k+'"></output></label><input type=range id="'+k+'" min="'+min+'" max="'+max+'" step="'+(k==='x'?0.01:0.001)+'" value="'+v[k]+'">'}).join('')
 for(let k of keys)$(k).oninput=()=>{stop();lockedPath=null;theta=0;v[k]=+$(k).value;if(k==='x')barrierText();queueDraw()}
 $('pick').innerHTML=keys.map(k=>'<option value="'+k+'">'+spec[k][0]+'</option>').join('')
 if(!r){
  $('pick').add(new Option('Simulation paths · N','count'))
  $('pick').value=gir?gPick:selectedSweep
 }
 const names=gir?['Illuminated paths','Density surfaces','Two routes']:r?['Ensemble','Single path']:['Sculpture','Paths','Density']
 for(const [i,b] of Array.from($('modes').children).entries()){
  b.hidden=i>=names.length;b.textContent=names[i]||''
 }
 for(const id of ['g','gen','r','refl'])$(id).setAttribute('aria-pressed',String($(id).classList.contains('on')))
 chooseView(gir?gLast:lastModes[+r])
 put($('hint'),gir?'Brownian motion · ℙ → ℚ':r?'Standard Brownian motion':'Drag to rotate in 3D')
 if(r)barrierText()
 else{
  $('formula').textContent='X(t) = μt + σB(t)　 ·　 X(t) ∼ N(μt, σ²t)'
  $('note').textContent='The theoretical mean is μt. Each band spans μt ± kσ√t at time t. The bands show pointwise dispersion, not the probability of staying inside the band over the whole path.'
 }
 $('method').textContent=r?'B starts at zero with zero drift and unit volatility. Counts use all original paths, including crossings between grid points. For each interval we sample the conditional Brownian bridge maximum or minimum exactly for the chosen side. Its time is not simulated, so the drawing approximates the first hit by interpolation, inserting a midpoint extremum for a hidden crossing. Only the post-hit part of returning paths rotates. The normal curve shows theoretical probabilities. Bands describe the original process before reflection, with mean zero and standard deviation √t.':'The same standardized paths are scaled by √T on a grid of 256 increments. Sweeping T uses Brownian scaling, so the same normalized path spans each horizon. Resample changes the seed. For clarity the drawing uses a subset of paths. The surface is analytical, starting at T/32 to avoid the point mass at zero. The axes stay fixed throughout each sweep. Their scales depend on the remaining parameters and the full range of the selected input. Compare numerical spreads using the standard deviation below the plot. The histogram uses all endpoints.'
 chapterGuide()
 $('method').textContent+=' Up to 10,000 paths use the full grid. Larger samples add exact Gaussian endpoints and sample the upper and lower one-sided extrema using the Brownian bridge law. For fast sweeps, additional endpoints and extrema are grouped at 1/16,384 of a standard deviation. We use each endpoint group’s mean and count for weighting. Up to 1,000 paths can be drawn at once. The path-count sweep increases N from your current sample size to 10 million, preserving earlier draws. At the maximum, press play again to restart from 100.'
 queueDraw()
}
const bands=[[3,'#f699d9'],[2,'#83b4ff'],[1,'#65ffd0']]
const display={mean:true,stats:true}
function overlays(c,project,m,sd){
 c.save()
 for(const [k,color] of bands){
  if(!$('band'+k).checked)continue
  const plus=[],minus=[]
  for(let j=0;j<=100;j++){
   const t=(j/100)**2,d=k*sd*j/100
   plus.push(project(t,m*t+d));minus.push(project(t,m*t-d))
  }
  line(c,plus.concat([...minus].reverse()),'transparent',1,color+'0c')
  c.setLineDash([6,4]);line(c,plus,color,1.45);line(c,minus,color,1.45);c.setLineDash([])
 }
 if(display.mean)line(c,[project(0,0),project(1,m)],ref?'#e5e9ff':accent,1.8)
 c.restore()
}
function syncDisplay(){
 display.mean=$('showMean').checked
 display.stats=$('showStats').checked
 if(gir&&mode===0)pathStats=display.stats
 else otherStats=display.stats
 $('stats').hidden=!display.stats
 $('tailbox').hidden=!display.stats
 queueDraw()
}
$('layers').onchange=syncDisplay
$('zero').onclick=()=>{$('x').value=0;$('x').oninput()}
function barrierText(){
 const neg=v.x<0,op=neg?'≤':'≥',extreme=neg?'min':'max'
 put($('direction'),v.x===0?'Hit at t = 0':neg?'Lower barrier':'Upper barrier')
 $('formula').innerHTML=v.x===0?'B(0) = 0　 ·　 τ₀ = 0　 ·　 P(τ₀ ≤ T) = 1':
  '<span>P('+extreme+'<sub>0 ≤ t ≤ T</sub> B(t) '+op+' x)</span> <span>= P(τ<sub>x</sub> ≤ T)</span> <span>= 2P(B(T) '+op+' x)</span><br><span>= 2Φ(−|x| / √T)</span> <span>= <em style="color:'+(neg?seriesB:seriesA)+'">P(N(0,T) ≤ −|x|)</em> + <em style="color:'+(neg?seriesA:seriesB)+'">P(N(0,T) ≥ |x|)</em></span>'
 $('note').textContent=v.x===0?'All paths hit zero at the start. Reflection about zero pairs positive and negative endpoints.':
 'Every path ending '+(neg?'below':'above')+' x has reached it. Symmetry of Brownian increments after the first hit pairs these paths with equally likely paths that hit and finish '+(neg?'above':'below')+' x. The opposite Gaussian tail has the same probability as the group that crosses and returns. It illustrates symmetry and does not plot the original endpoints of that group.'
}
function context(id){
 let el=$(id),w=el.clientWidth,h=el.clientHeight,d=Math.min(2,devicePixelRatio)
 if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){el.width=Math.round(w*d);el.height=Math.round(h*d)}
 let c=el.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);c.font='12px monospace'
 return [c,w,h]
}
function line(c,pts,color,width=1,fill){
 c.beginPath();for(let p of pts)c.lineTo(...p);if(fill){c.fillStyle=fill;c.fill()}c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function dot(c,p,color,r){c.fillStyle=color;c.beginPath();c.arc(...p,r,0,Math.PI*2);c.fill()}
function label(c,x,y,s,color='#a8b3d0'){c.fillStyle=color;c.fillText(s,x,y)}
let lastLegend=''
function legend(...items){
 if(!gir&&display.mean)items.push([ref?'#e5e9ff':accent,ref?'Mean 0':'Mean μt'])
 for(const [k,color] of [...bands].reverse())if(!gir&&$('band'+k).checked)items.push([color,'±'+k+' SD'])
 const key=items.join();if(lastLegend===key)return;lastLegend=key;$('key').innerHTML=items.map(([color,name])=>'<span><i style="--c:'+color+'"></i>'+name+'</span>').join('')}
let currentStats
function stats(...items){
 const signature=items.map(row=>row[0]).join();if(currentStats===signature){
  const nodes=$('stats').querySelectorAll('b')
  items.forEach((item,i)=>{if(nodes[i].textContent!==item[1])nodes[i].textContent=item[1]})
  return
 }
 currentStats=signature;$('stats').innerHTML=items.map(([name,val,color])=>'<div><span class=muted>'+name+'</span><b style="color:'+(color||'white')+'">'+val+'</b></div>').join('')}
function put(el,str){if(el.textContent!==str)el.textContent=str}
function draw(){
 if(pending){cancelAnimationFrame(pending);pending=0}
 let {T,mu,s,x}=v,sd=s*Math.sqrt(T),m=mu*T
 for(let k in v)if($('o'+k))put($('o'+k),fmt(v[k]))

 if(!ref)put($('playTitle'),flight?'Custom sweep':$('pick').value==='motion'?'Combined sweep':$('pick').value==='count'?'Convergence sweep':'Uniform sweep')
 if(gir)return drawG(...context("plot"))
 let shown=Math.min(N,limit)
 put($('sample'),(ref&&mode&&lockedPath?'One fixed path':ref&&mode?'Single path search within '+Math.min(N,1000)+' paths':!ref&&mode===2?'Analytical surface':shown+' paths drawn')+' · All '+N.toLocaleString('en-US')+' used for statistics')
 put($('live'),flight?flightLabel():counting||!ref&&$('pick').value==='count'?'N = '+N.toLocaleString('en-US'):ref?'x = '+fmt(x):spec[$('pick').value][0].split(' ').pop()+' = '+fmt(v[$('pick').value]))
 let [c,w,h]=context('plot')
 if(ref)return reflect(c,w,h)
 let k=$('pick').value,sp=spec[k]
 put($('step'),flight?'Custom ranges active':k==='count'?(mode===2?'N changes the sample. The exact density stays fixed.':countHint):sp[1]+' to '+sp[2]+' · Fixed axes and random draws.')
 const mean=m+sd*zMean
 stats(['Mean · simulated',fmt(mean),seriesB],['Mean · theory',fmt(m)],['Std. dev. · simulated',fmt(sd*Math.sqrt(zVar)),seriesA],['Std. dev. · theory',fmt(sd)])
 put($('hint'),mode===1?'Terminal distribution':'Drag to rotate in 3D')
 if(mode===1)return flat(c,w,h)
 legend(...(mode?[]:[[seriesA,'Simulated paths']]),[seriesB,'Gaussian density'])
 const {maxT,R,minSD,lo,hi,top,bottom,a,b,cp,sp:sn,zscale}=frame()
 const padX=Math.max(18,w*.035),padY=Math.max(14,h*.04)
 const dx=(w-2*padX)*zoom/(hi-lo),dy=(h-2*padY-20)*zoom/(bottom-top)
 const cx=w*(.5+panX)-(lo+hi)*dx/2,cy=h*(.5+panY)-10-(top+bottom)*dy/2
 const fraction=T/maxT
 function project(t,y,z=0){
  const X=(t-.5)*1.36,Y=y/R*.76
  return [cx+dx*(a*X-b*Y),cy+dy*(sn*(b*X+a*Y)-cp*z)]
 }
 function P(t,y,z=0){return project(t*fraction,y,z)}
 for(let j=-4;j<=4;j++)line(c,[project(0,j*R/4),project(1,j*R/4)],'#28335188')
 for(let j=0;j<=8;j++)line(c,[project(j/8,-R),project(j/8,R)],'#28335188')
 if(!mode){
 c.globalAlpha=Math.min(1,170/shown);c.globalCompositeOperation='lighter'
 const [x0,y0]=P(0,0),[x1,y1]=P(1,m),[xb,yb]=P(0,sd)
 strokePaths(c,shown,x0,y0,x1-x0,y1-y0,xb-x0,yb-y0,true)
 c.globalAlpha=1;c.globalCompositeOperation='source-over'
 }
 function point(t,q){return P(t,m*t+sd*Math.sqrt(t)*q,zscale*pdf(q)/(sd*Math.sqrt(t)))}
 for(let j=0;j<=64;j++){
 let t=1/32+31/32*j/64,pts=[]
 for(let l=-80;l<=80;l++)pts.push(point(t,l/20))
 const color=surfacePalette[j]
 line(c,pts,color+(j%4?'69':'f0'),j%4?.8:1.45,color+(mode?'13':'0a'))
 }
 for(let l=-12;l<=12;l++){let pts=[];for(let j=0;j<=110;j++)pts.push(point(1/32+31/32*j/110,l/4));line(c,pts,l?seriesB+'40':'#f6eaffbb',.8)}
 let pts=[];for(let j=-80;j<=80;j++)pts.push(point(1,j/20))
 c.shadowColor=seriesB;c.shadowBlur=timer?0:10;line(c,pts,seriesB,2);c.shadowBlur=0
 overlays(c,P,m,sd);dot(c,P(0,0),accent,3)
 for(let j of [0,1]){let [x,y]=P(j,0);label(c,Math.max(3,Math.min(w-70,x-12)),y+24,j?'T = '+fmt(T):'t = 0')}
}
let layer=null,sweepCache=null
function flat(c,w,h){
 const axes=ref?null:frame(),ratio=ref?(flight?v.T/customRange('T')[1]:1):v.T/axes.maxT
 const {T,mu,s,x}=v,sd=Math.sqrt(T)*(ref?1:s),m=ref?0:mu*T,R=ref?(flight?Math.max(3.6*Math.sqrt(customRange('T')[1]),2.5+.45*Math.sqrt(customRange('T')[1])):Math.max(3.6*sd,2.5+0.45*sd)):axes.R,X=t=>39+(w*(ref?.86:.69)-39)*t*ratio,Y=y=>h/2-y*(h-52)/(2*R)
 for(let j=-2;j<=2;j++){let y=j*R/3;line(c,[[39,Y(y)],[w-16,Y(y)]],j?'#232c42':'#44516d');label(c,0,Y(y)+4,fmt(y))}
 for(let j=0;j<=4;j++){line(c,[[X(j/4/ratio),18],[X(j/4/ratio),h-25]],'#202940');label(c,X(j/4/ratio)-12,h-5,fmt(T*j/4/ratio))}
 if(!ref){
 legend([seriesA,'Paths'],[seriesB,'Endpoint histogram'],['#faf4ff','Normal density'])
 let bins=new Array(60).fill(0)
 if(extra)bins=Array.from(extra.hist)
 for(let z of extra?ends.slice(0,prefixSize):ends){let i=Math.floor((z+4)*7.5);if(i>=0&&i<60)bins[i]++}
 const histScale=w*.265*axes.minSD/sd/Math.max(pdf(0),Math.max(...bins)*7.5/N)
 for(let j=0;j<60;j++){c.fillStyle=seriesB+'63';c.fillRect(X(1),Y(m+sd*((j+1)/7.5-4)),histScale*bins[j]*7.5/N,Y(0)-Y(sd/7.5))}
 let curve=[];for(let j=-100;j<=100;j++)curve.push([X(1)+histScale*pdf(j/25),Y(m+sd*j/25)])
 line(c,curve,'#faf4ff',2)
 strokePaths(c,Math.min(limit,N),X(0),Y(0),X(1)-X(0),Y(m)-Y(0),0,Y(sd)-Y(0),false)
 overlays(c,(t,y)=>[X(t),Y(y)],m,sd)
 return
 }
 const side=x<0?-1:1
 legend(...(x===0?[]:[[grey,'No hit']]),[seriesB,x<0?'Finish below':'Finish above'],[seriesA,x<0?'Hit, finish above':'Hit, finish below'],[accent,'First hit'])
 c.setLineDash([5,4]);line(c,[[36,Y(x)],[w-4,Y(x)]],accent,1.4);c.setLineDash([]);label(c,40,Y(x)-8,'x = '+fmt(x),accent)
 // During the sweep, reuse path geometry and update only its classification and first hit.
 if(theta===0){
  const key=[w,h,ratio,T,seed,N,limit].join('|')
  if(sweepCache?.key!==key)sweepCache={key,shapes:new Map()}
  let found=false,count=0
  const dots=[]
  for(const path of paths){
   if(!mode&&count>=limit)break
   if(mode&&lockedPath&&lockedPath!==path)continue
   const {p,h:peaks,l:troughs}=path
   const extreme=side===1?peaks:troughs
   const j=extreme.findIndex(z=>side*(sd*z-x)>=0)
   const violet=j>=0&&side*(sd*p[n]-x)<0
   if(mode&&!lockedPath&&!violet)continue
   if(mode&&barrierAnim!==null)lockedPath=path
   found=true;count++
   let shape=sweepCache.shapes.get(path)
   if(!shape){
    shape=new Path2D();shape.moveTo(X(0),Y(0))
    for(let k=1;k<=n;k++)shape.lineTo(X(k/n),Y(sd*p[k]))
    sweepCache.shapes.set(path,shape)
   }
   c.lineWidth=mode?2:1
   c.strokeStyle=(violet?seriesA:j>=0?seriesB:grey)+(mode?'ff':j>=0?'a0':'32')
   c.stroke(shape)
   if(j===0)dots.push([X(0),Y(0)])
   if(j>0){
    const prev=sd*p[j-1],y=sd*p[j],hidden=side*(y-x)<0,peak=hidden?sd*extreme[j]:y
    dots.push([X((j-1+(hidden?.5:1)*(x-prev)/(peak-prev))/n),Y(x)])
    if(hidden)line(c,[[X((j-1)/n),Y(prev)],[X((j-.5)/n),Y(peak)],[X(j/n),Y(y)]],c.strokeStyle,c.lineWidth)
   }
   if(violet)dot(c,[X(1),Y(sd*p[n])],seriesA,mode?4:2)
   if(mode)break
  }
  overlays(c,(t,y)=>[X(t),Y(y)],0,sd)
  for(const hit of dots)dot(c,hit,accent,mode?4:1.7)
  if(!found)label(c,38,h-34,'No returning path in this sample',seriesA)
  return
 }
 // Bake stationary paths once. Only the returning suffixes move.
 const key=[w,h,c.canvas.width,c.canvas.height,ratio,T,x,seed,N,limit,mode].join('|')
 if(layer?.key!==key){
  const image=document.createElement('canvas')
  image.width=c.canvas.width;image.height=c.canvas.height
  const ink=image.getContext('2d')
  ink.setTransform(c.getTransform())
  const moving=[],hits=[]
  let count=0
  for(const {p,h:peaks,l:troughs} of paths){
   if(!mode&&count>=limit)break
   const extreme=side===1?peaks:troughs
   const j=extreme.findIndex(z=>side*(sd*z-x)>=0),violet=j>=0&&side*(sd*p[n]-x)<0
   if(mode&&!violet)continue
   count++
   const prefix=[],suffix=[],original=[]
   let hit
   for(let k=0;k<=n;k++){
    const y=sd*p[k],t=k/n
    if(k===0&&j===0){hit=[X(0),Y(0)];hits.push(hit);prefix.push(hit)}
    else if(k===j){
     const prev=sd*p[k-1],hidden=side*(y-x)<0,peak=hidden?sd*extreme[k]:y
     hit=[X((k-1+(hidden?.5:1)*(x-prev)/(peak-prev))/n),Y(x)]
     hits.push(hit);prefix.push(hit)
     if(hidden)(violet?suffix:prefix).push([X((k-.5)/n),violet?peak-x:Y(peak)])
    }
    if(violet&&hit){suffix.push([X(t),y-x]);original.push([X(t),Y(y)])}
    else prefix.push([X(t),Y(y)])
   }
   const color=(violet?seriesA:j>=0?seriesB:grey)+(mode?'ff':j>=0?'a0':'32')
   line(ink,prefix,color,mode?2:1)
   if(violet)moving.push({hit,suffix,original,color})
   if(mode)break
  }
  layer={key,image,moving,hits}
 }
 c.drawImage(layer.image,0,0,w,h)
 const A=theta*Math.PI/180,dx=Math.sin(A)*w*.095/R,dy=Math.sin(A)*h*.07/R-Math.cos(A)*(h-52)/(2*R)
 for(const {hit,suffix,original,color} of layer.moving){
  if(mode&&theta)line(c,[hit,...original],seriesA+'52',1.5)
  const pts=[hit,...suffix.map(([u,delta])=>[u+delta*dx,Y(x)+delta*dy])]
  line(c,pts,color,mode?2:1)
  dot(c,pts.at(-1),seriesA,mode?4:2)
 }
 overlays(c,(t,y)=>[X(t),Y(y)],0,sd)
 for(const hit of layer.hits)dot(c,hit,accent,mode?4:1.7)
 if(!layer.moving.length)label(c,38,h-34,'No returning path in this sample',seriesA)
}
function reflect(c,w,h){
 let {T,x}=v,z=Math.abs(x)/Math.sqrt(T),q=x===0?.5:Q(z),hit=0,above=0
 if(extra)[hit,above]=extraTails(z,x<0)
 for(let i=0;i<maxima.length;i++){hit+=(x<0?-minima[i]:maxima[i])>=z;above+=(x<0?-ends[i]:ends[i])>=z}
 $('angle').value=theta;$('deg').textContent=Math.round(theta)+'°'
 stats(['Hit · simulated',pct(hit/N),accent],[x<0?'Finish below':'Finish above',pct(above/N),seriesB],[x<0?'Hit, finish above':'Hit, finish below',pct((hit-above)/N),seriesA],['Hit · exact',pct(2*q)])
 flat(c,w,h)
 if(!display.stats)return
 let [d,W,H]=context('tail'),R=Math.max(3.4,2.5/Math.sqrt(T)+.5),X=b=>W*(.5+.47*b/R),Y=b=>H-30-260*pdf(b),curve=[]
 for(let i=-150;i<=150;i++){let b=i*R/150;curve.push([X(b),Y(b)])}
 line(d,curve,'#ccd8fa',1.6)
 for(let k of [-1,1]){
 let tint=k===(x<0?-1:1)?seriesB:seriesA,pts=[[X(k*z),H-30]]
 for(let j=0;j<=80;j++){let b=k*(z+j*(R-z)/80);pts.push([X(b),Y(b)])}
 line(d,pts,tint,1.5,tint+'88')
 if(z===0){if(k===1)label(d,X(0)-4,H-10,'0')}
 else label(d,Math.max(0,Math.min(W-31,X(k*z)+(k<0?-30:1))),H-10,k<0?'−|x|':'+|x|',tint)
 label(d,k<0?3:W-55,17,pct(q),tint)
 }
 put($('tails'),'N(0, T)   ·   Both tails together '+pct(2*q))
}
$('countPlay').onclick=sweepCount
$('play').onclick=()=>{
 if(flight)stop()
 if($('pick').value==='count')return sweepCount()
 if(timer){stop();draw();return}
 if(gir&&$('pick').value==='motion')return playMotion()
 const k=$('pick').value,[,min,max]=spec[k]
 if(v[k]>=max)dir=-1
 if(v[k]<=min)dir=1
 const run=++generation
 let last=performance.now()
 $('play').textContent='Ⅱ　Pause'
 function tick(now){
  if(run!==generation||ref)return
  const dt=Math.max(0,Math.min(now-last,80));last=now
  let value=v[k]+dir*(max-min)*dt*Number($('speed').value)/8500
  if(value>max){value=2*max-value;dir=-1}
  if(value<min){value=2*min-value;dir=1}
  v[k]=value;$(k).value=value;draw()
  timer=requestAnimationFrame(tick)
 }
 timer=requestAnimationFrame(tick)
}
$('pick').onchange=()=>{stop();if(gir)syncGView();draw()}
$('sweepX').onclick=()=>{
 if(barrierAnim!==null){stop();draw();return}
 stop();theta=0
 const run=generation,[,min,max]=spec.x
 if(v.x>=max)barrierDir=-1
 if(v.x<=min)barrierDir=1
 if(mode&&!lockedPath){
  const sd=Math.sqrt(v.T),side=v.x<0?-1:1
  lockedPath=paths.find(p=>side*sd*p.p[n]<Math.abs(v.x)&&(side>0?p.h:p.l).some(y=>side*sd*y>=Math.abs(v.x)))||paths[0]
 }
 $('sweepX').textContent='Ⅱ Pause barrier'
 let last=performance.now(),pos=v.x
 function tick(now){
  if(run!==generation||!ref)return
  const dt=Math.min(80,Math.max(0,now-last));last=now
  const prev=pos
  pos+=barrierDir*(max-min)*dt*speed()/8500
  let value=pos
  if(pos>=max){pos=2*max-pos;barrierDir=-1;value=max}
  else if(pos<=min){pos=2*min-pos;barrierDir=1;value=min}
  else if(pos*prev<0)value=0
  value=Math.round(value*100)/100
  if(value!==v.x){
   const sign=Math.sign(v.x)
   v.x=value;$('x').value=value
   if(sign!==Math.sign(value))barrierText()
   draw()
  }
  barrierAnim=requestAnimationFrame(tick)
 }
 barrierAnim=requestAnimationFrame(tick)
 draw()
}
$('angle').oninput=()=>{stop();lockedPath=null;theta=+$('angle').value;draw()}
$('turn').onclick=()=>{
 stop();lockedPath=null
 const run=generation,from=theta,to=theta===180?0:180
 let elapsed=0,last=performance.now()
 function tick(t){
  if(run!==generation||!ref)return
  elapsed+=Math.max(0,Math.min(80,t-last))*speed();last=t
  const u=Math.min(1,elapsed/2600)
  theta=from+(to-from)*(.5-.5*Math.cos(u*Math.PI))
  draw()
  if(u<1)anim=requestAnimationFrame(tick)
  else $('turn').textContent=to?'↶　Undo reflection':'▶　Reflect paths'
 }
 anim=requestAnimationFrame(tick)
}
function setSample(size,nextSeed=seed){
 stop();theta=0
 for(const button of $('sizes').children)button.setAttribute('aria-pressed',String(+button.dataset.size===size))
 requestSample(size,nextSeed)
}
$('count').onfocus=()=>{if(counting||flight){stop();draw()}}
for(const button of $('sizes').children){
 button.setAttribute('aria-pressed',String(+button.dataset.size===N))
 button.onclick=()=>setSample(+button.dataset.size)
}
$('seed').onclick=()=>setSample(+$('count').value||N,seed+1)
$('count').onchange=()=>{
 let input=$('count')
 if(input.valueAsNumber>Number(input.max))input.value=input.max
 if(!input.checkValidity()){input.reportValidity();input.value=N;return}
 if(+input.value===N&&$('building').hidden)return
 setSample(+input.value)
}
$('count').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
$('limit').onchange=()=>{
 if(flight)stop()
 let input=$('limit')
 if(input.valueAsNumber>Number(input.max))input.value=input.max
 if(!input.checkValidity()){input.reportValidity();input.value=limit;return}
 limit=+input.value;draw()
}
$('limit').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
$('reset').onclick=()=>{sweepPlans.clear();$('quickSpeed').value=$('speed').value='1';lastModes=[0,0];$('pick').value=selectedSweep='T';limit=150;$('limit').value=limit;N=10000;$('count').value=N;Object.assign(v,defaults);setSample(10000,637);resetCamera();if(gir){gLast=0;$('pick').value='tilt';$('weight').value='dynamic';$('selection').value='hybrid';$('criterion').value='weight';$('mix').value=30;$('cutoff').value=90;$('surface').value='both';$('route').value='separate'}setup(gir?2:ref)}

// Cache the camera envelope by frozen inputs only. The swept value never enters this key.
let cached,zoom=1,panX=0,panY=0,panning=false
function frame(){
 const k=$('pick').value
 const range=id=>flight?customRange(id):id===k?spec[id].slice(1,3):[v[id],v[id]]
 const [t0,maxT]=range('T'),[s0,s1]=range('s'),[mu0,mu1]=range('mu')
 const key=[k,t0,maxT,s0,s1,mu0,mu1,yaw,pitch].join(',')
 if(cached?.key===key)return cached
 const minSD=s0*Math.sqrt(t0),maxSD=s1*Math.sqrt(maxT)
 const R=Math.max(Math.abs(mu0),Math.abs(mu1))*maxT+4*maxSD
 const a=Math.cos(yaw),b=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
 const zscale=.40*minSD
 let lo=Infinity,hi=-Infinity,top=Infinity,bottom=-Infinity
 function include(t,y,z){
  const X=(t-.5)*1.36,Y=y/R*.76,u=a*X-b*Y,d=sp*(b*X+a*Y)-cp*z
  lo=Math.min(lo,u);hi=Math.max(hi,u);top=Math.min(top,d);bottom=Math.max(bottom,d)
 }
 for(let j=0;j<=256;j++){
  const t=j/256,wide=4*maxSD*Math.sqrt(t)
  for(const mu of [mu0,mu1]){
   const m=mu*t*maxT
   include(t,m-wide,0);include(t,m+wide,0)
   const sigma=Math.max(minSD/Math.sqrt(32),s0*Math.sqrt(t*maxT))
   include(t,m,zscale*pdf(0)/sigma)
  }
 }
 include(1,0,0)
 return cached={key,maxT,minSD,R,lo,hi,top,bottom,a,b,sp,cp,zscale}
}
function strokePaths(c,count,x0,y0,tx,ty,bx,by,glow){
 const stride=timer&&count>450?4:timer&&count>200?2:1
 for(let i=0;i<count;i++){
  const p=paths[i].p
  c.beginPath();c.moveTo(x0,y0)
  for(let j=stride;j<=n;j+=stride)c.lineTo(x0+tx*j/n+bx*p[j],y0+ty*j/n+by*p[j])
  c.strokeStyle=count<30?seriesA:glow?(i%3?seriesA+'35':seriesB+'3d'):(i%4?seriesA+'47':seriesB+'66')
  c.lineWidth=.85;c.stroke()
  if(glow)dot(c,[x0+tx+bx*p[n],y0+ty+by*p[n]],seriesA,1.25)
 }
}
const canvas=$('plot'),scene=canvas.closest('section'),pointers=new Map()
function resetCamera(){yaw=pitch=.48;zoom=1;panX=panY=0;panning=false;$('pan').className='';canvas.style.cursor='grab'}
$('home').onclick=()=>{resetCamera();draw()}
$('pan').onclick=()=>{panning=!panning;$('pan').className=panning?'on':'';canvas.style.cursor=panning?'move':'grab'}
function scaleBy(f,x=0,y=0){
 const next=Math.min(12,Math.max(.15,zoom*f))
 panX=x+(panX-x)*next/zoom;panY=y+(panY-y)*next/zoom;zoom=next;queueDraw()
}
$('plus').onclick=()=>scaleBy(1.25)
$('minus').onclick=()=>scaleBy(.8)
canvas.addEventListener('wheel',e=>{
 if(gir?mode!==1:ref||mode===1)return
 e.preventDefault()
 scaleBy(Math.exp(-e.deltaY*(e.ctrlKey?.009:.0015)),e.offsetX/canvas.clientWidth-.5,e.offsetY/canvas.clientHeight-.5)
},{passive:false})
canvas.onpointerdown=e=>{
 if(gir?mode!==1:ref||mode===1)return
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])
}
canvas.onpointermove=e=>{
 const old=pointers.get(e.pointerId);if(!old)return
 const dx=e.clientX-old[0],dy=e.clientY-old[1]
 pointers.set(e.pointerId,[e.clientX,e.clientY])
 if(pointers.size===2){
  const [x,y]=[...pointers].find(([id])=>id!==e.pointerId)[1]
  panX+=dx/2/canvas.clientWidth;panY+=dy/2/canvas.clientHeight
  return scaleBy(Math.hypot(e.clientX-x,e.clientY-y)/Math.max(1,Math.hypot(old[0]-x,old[1]-y)))
 }
 if(panning||e.shiftKey||e.buttons===4){panX+=dx/canvas.clientWidth;panY+=dy/canvas.clientHeight}
 else{yaw+=dx*.008;pitch+=dy*.008}
 if(!timer)queueDraw()
}
canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
function fold(on){
 scene.classList.toggle('fold',on)
 $('toggle').textContent=on?'Show controls':'Hide controls'
 $('action').hidden=$('quickSpeed').hidden=!on
 syncAction()
}
function activeAction(){return flight||($('composer').open&&!timer&&!anim&&!barrierAnim)?'customPlay':ref?(counting?'countPlay':'turn'):'play'}
function syncAction(){$('quickX').hidden=!ref||!scene.classList.contains('fold');$('quickX').textContent=$('sweepX').textContent;$('action').textContent=$(activeAction()).textContent}
function expand(on){
 scene.classList.toggle('big',on)
 if(on)$('layers').before($('stats'))
 else scene.after($('stats'))
 $('full').setAttribute('aria-expanded',String(on))
 $('full').textContent=on?'Exit full screen':'⛶ Full screen'
 $('toggle').hidden=$('chap').hidden=!on
 if(!on)fold(false)
 queueDraw()
}
$('toggle').onclick=()=>fold(!scene.classList.contains('fold'))

function exitScene(){
 expand(false)
 if(document.fullscreenElement===scene)document.exitFullscreen().catch(()=>expand(false))
}
$('full').onclick=()=>{
 if(scene.classList.contains('big')||document.fullscreenElement===scene)return exitScene()
 expand(true)
 if(document.fullscreenEnabled&&scene.requestFullscreen)scene.requestFullscreen().catch(()=>{ /* viewport fallback remains active */ })
}
document.onfullscreenchange=()=>{
 if(document.fullscreenElement===scene&&!scene.classList.contains('big'))return exitScene()
 expand(document.fullscreenElement===scene)
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&scene.classList.contains('big'))exitScene()
})
$('action').onclick=()=>$(activeAction()).onclick()
$('quickX').onclick=()=>$('sweepX').click()
for(const id of ['play','turn','sweepX','countPlay','customPlay'])new MutationObserver(syncAction).observe($(id),{childList:true})
$('gen').title='Genesis (1)';$('refl').title='Reflection (2)'
$('showMean').checked=true;syncDisplay();defaults.tilt=v.tilt=1;spec.tilt=['Measure tilt θ',-3,3,.01]
$('mix').oninput=$('cutoff').oninput=()=>{if(flight||$('pick').value==='motion')stop();syncMix();queueDraw()}
for(const id of ['surface','weight','route','selection','criterion'])$(id).onchange=()=>{if(gir){if(flight)stop();syncGView();renderComposer();queueDraw()}}
initComposer();initThemes();loadPrefix(N,seed);setup(false);new ResizeObserver(queueDraw).observe(canvas)
