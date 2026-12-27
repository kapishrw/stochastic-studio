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
let pausedSweep=false
function stop(){
 pausedSweep=false
 if(flight)clearFlight()
 $('cutoff').disabled=false
 counting=false;generation++
 cancelAnimationFrame(barrierAnim);barrierAnim=null
 cancelAnimationFrame(timer);timer=null
 cancelAnimationFrame(anim);anim=null
 cancelAnimationFrame(pending);pending=0
 $('play').textContent='▶ Play uniform sweep'
 $('turn').textContent='▶　Reflect paths'
}
let gir=false,gPick="tilt",gLast=0
let pending=0,initialized=false,selectedSweep='T',lastModes=[0,0]
function queueDraw(){
 if(pending)return
 pending=requestAnimationFrame(()=>{pending=0;draw()})
}
let pathStats=false,otherStats=true
function chooseView(index){
 if(globalThis.localVol)return lvView(index)
 if(numeraire)return nuView(index)
 if(heston)return hView(index)
 if(gbm)return gbView(index)
 if(flight)stop()
 $('showStats').checked=gir&&index===0?pathStats:otherStats
 if(mode!==index)lockedPath=null
 mode=index
 gbTimeControls()
 restoreTheme()
 syncDisplay();if(gir)gLast=index;else lastModes[+ref]=index
 syncViewChoice()
 if(gir){syncGView();renderComposer();queueDraw();return}
 $('camera').hidden=$('guide').hidden=ref||mode===1
 $('limitLabel').hidden=ref?mode===1:mode===2
 renderComposer()
 canvas.style.cursor=ref||mode===1?'default':panning?'move':'grab'
 queueDraw()
}
function selectChapter(r){
 if(initialized&&(globalThis.localVol?6:numeraire?5:heston?4:gbm?3:gir?2:ref)===r)return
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
const chapters=[false,true,2,3,4,5,6],chapterButtons=[...document.querySelectorAll('header nav button')]
chapterButtons.forEach((button,index)=>{
 button.dataset.short=button.textContent.split('　').pop()
 $('chap').add(new Option(button.textContent.replace('　','  '),index))
 respond(button,()=>selectChapter(chapters[index]))
})
$('chap').onchange=()=>selectChapter(chapters[$('chap').selectedIndex])
$('viewChoice').onchange=()=>chooseView($('viewChoice').selectedIndex)
function setViewNames(names){
 $('viewChoice').replaceChildren(...names.map((name,i)=>new Option(name,i)))
 for(const [i,b] of [...$('modes').children].entries()){
  b.hidden=i>=names.length;b.textContent=names[i]||''
 }
}
function syncViewChoice(){
 $('reflectionChoice').hidden=!(ref&&mode)
 $('viewChoice').selectedIndex=mode
 for(const [i,b] of [...$('modes').children].entries()){
  b.classList.toggle('on',i===mode)
  b.setAttribute('aria-pressed',String(i===mode))
 }
}
document.addEventListener('keydown',e=>{
 if(!scene.classList.contains('big')||e.repeat||e.metaKey||e.altKey||e.ctrlKey||e.target.matches('input,select,textarea'))return
 if(['1','2','3','4','5','6','7'].includes(e.key)){e.preventDefault();selectChapter(chapters[+e.key-1])}
})
function setup(r){
 heldSlider=null;labelLayout=null
 initialized=true
 stop()
 if(globalThis.localVol)lvLeave()
 else if(numeraire)nuLeave()
 else if(heston)hLeave()
 else if(gir)gPick=$('pick').value
 else if(!gbm&&!ref&&$('pick').value)selectedSweep=$('pick').value
 if(gbm)gbLeave()
 $('chap').selectedIndex=chapters.indexOf(r)
 chapterButtons.forEach((b,i)=>{
  b.classList.toggle('on',chapters[i]===r)
  b.setAttribute('aria-pressed',String(chapters[i]===r))
 })
 globalThis.localVol=r===6;scene.classList.toggle('localVol',globalThis.localVol)
 numeraire=r===5;scene.classList.toggle('numeraire',numeraire)
 heston=r===4;scene.classList.toggle('heston',heston)
 gbm=r===3;gir=r===2;r=r===true
 scene.classList.toggle('gbm',gbm||heston||numeraire||globalThis.localVol)
 $('gbTools').hidden=$('gbScenes').hidden=!gbm
 $('hTools').hidden=$('hGrid').hidden=$('hFeller').hidden=!heston
 $('hPlay').hidden=!heston
 $('lesson').open=false
 $('hNotes').hidden=!heston
 $('conceptTitle').closest('.reading').hidden=heston
 $('extras').hidden=!gir
 $('nuTools').hidden=$('nuSummary').hidden=!numeraire
 for(const el of $('layers').querySelectorAll('label'))el.hidden=gir&&!el.contains($('showStats'))
 stop();lockedPath=null;ref=r;mode=0;theta=0
 $('num').textContent=r?'02':'01';$('title').textContent=r?'Reflection principle':'Genesis'
 $('desc').textContent=r?'Rotate the returning paths about the barrier from their first hit. Watch where their endpoints land.':'Follow the paths from a single point and see how their probability density spreads over time.'
 $('barTools').hidden=!r;$('mirror').hidden=!r
 if(gir){$('num').textContent='03';$('title').textContent='Girsanov';$('desc').textContent='Watch probability shift across the same paths, then compare reweighted paths with drifted paths.'}
 if(globalThis.localVol)return lvEnter()
 if(numeraire)return nuEnter()
 if(heston)return hEnter()
 if(gbm)return gbEnter()
 let keys=gir?['tilt','T']:r?['T','x']:['T','mu','s']
 $('params').innerHTML=keys.map(k=>{let [name,min,max,step]=spec[k];return '<label for="'+k+'">'+name+'<output id="o'+k+'"></output></label><input type=range id="'+k+'" min="'+min+'" max="'+max+'" step="'+(k==='x'?0.01:0.001)+'" value="'+v[k]+'">'}).join('')
 for(let k of keys)$(k).oninput=()=>{stop();if(!(ref&&gbProgress&&k==='T')){lockedPath=null;theta=0}v[k]=+$(k).value;if(k==='x')barrierText();queueDraw()}
 $('pick').innerHTML=keys.map(k=>'<option value="'+k+'">'+spec[k][0]+'</option>').join('')
 $('pick').add(new Option('Simulation paths N','count'))
 $('pick').value=gir?gPick:r?'T':selectedSweep
 setViewNames(gir?['Illuminated paths','Density surfaces','Two routes']:r?['Ensemble','Single path']:['Sculpture','Paths','Density'])
 chooseView(gir?gLast:lastModes[+r])
 put($('hint'),gir?'Brownian motion under ℙ and ℚ':r?'Standard Brownian motion':'Drag to rotate in 3D')
 if(r)barrierText()
 else{
  $('formula').textContent='X(t) = μt + σB(t)　　 X(t) ∼ N(μt, σ²t)'
  $('note').textContent='The theoretical mean is μt. Each band spans μt ± kσ√t at time t. The bands show pointwise dispersion, not the probability of staying inside the band over the whole path.'
 }
 studioLesson()
 queueDraw()
}
function studioLesson(){
 chapterGuide()
 if(ref)$('method').textContent='B starts at zero with zero drift and unit volatility. A Brownian bridge samples the extremum on the chosen side between grid points. The first hit time is interpolated for display. Only the portion after a hit rotates for paths that return. The bands describe the original process. '
 else if(!gir)$('method').textContent='The histogram uses every endpoint. The surface is analytical and begins at a positive time to avoid the point mass at zero. The same scale is used throughout a sweep. '
 const grid=gbProgress?'The first 10,000 draws use a fixed Brownian grid of 256 steps per year. The last partial increment is scaled by the square root of the elapsed fraction. This preserves the variance at T. Independent increments hold on the grid. ':'Each path uses 256 Brownian increments over the selected horizon. '
 $('method').textContent+=' '+grid+'Up to 1,000 paths are drawn. Larger samples add grouped Gaussian endpoints above 10,000, scaled by √T at each horizon.'
 if(ref)$('method').textContent+=' Additional extrema use the corresponding one-sided bridge law.'
 if(gir&&gbProgress)$('method').textContent+=' If a grouped endpoint is selected for display, its path is a conditional bridge to the current endpoint and may change as T moves.'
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
 if(globalThis.localVol)lvState.stats=display.stats
 else if(numeraire)nuState.stats=display.stats
 else if(heston)hState.stats=display.stats
 else if(gir&&mode===0)pathStats=display.stats
 else otherStats=display.stats
 $('stats').hidden=!display.stats
 $('tailbox').hidden=!ref||!display.stats
 queueDraw()
}
$('layers').onchange=e=>{
 syncDisplay()
 // A user may toggle Statistics with the checkbox at the bottom of the viewport.
 if(e.target===$('showStats')&&display.stats)requestAnimationFrame(()=>{
  if(display.stats)$('readouts').scrollIntoView({block:'nearest',inline:'nearest'})
 })
}
$('zero').onclick=()=>{$('x').value=0;$('x').oninput()}
$('nextPath').onclick=nextReflectionPath
function barrierText(){
 const neg=v.x<0
 put($('direction'),v.x===0?'Hit at t = 0':neg?'Lower barrier':'Upper barrier')
 // Both cases stay visible. Only the tail colors follow the plot.
 $('walk').style.setProperty('--left-tail',neg?seriesB:seriesA)
 $('walk').style.setProperty('--right-tail',neg?seriesA:seriesB)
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
// A tick is a coordinate; only the initial point and active horizon carry values.
const axisNumber=x=>String(Number(x.toFixed(3)))
const tickNumber=x=>Math.abs(x)>=100?String(Math.round(x)):Math.abs(x)<.1&&x!==0?String(Number(x.toPrecision(2))):String(Number(x.toFixed(2)))
const horizonLabel=(t,years=false)=>{
 const value=axisNumber(t)
 return 'T = '+value+(years?(value==='1'?' year':' years'):'')
}

// Range inputs are recreated on chapter changes. Track the gesture outside
// their input handlers, which stop playback on each change.
let heldSlider=null
function holdSlider(e){
 if(e.target.matches('input[type=range]'))heldSlider=e.target
}
function releaseSlider(){
 if(!heldSlider)return
 heldSlider=null
 queueDraw()
}
document.addEventListener('pointerdown',holdSlider,true)
document.addEventListener('keydown',e=>{
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End','PageUp','PageDown'].includes(e.key))holdSlider(e)
},true)
for(const event of ['pointerup','pointercancel','keyup','blur'])window.addEventListener(event,releaseSlider)
document.addEventListener('focusout',e=>{if(e.target===heldSlider)releaseSlider()})
function movingInput(key){
 if(heldSlider?.id===key)return true
 if(flightRunning)return flight.rows[key]?.lo<flight.rows[key]?.hi
 if(key==='x')return barrierAnim!=null
 const sweep=$('pick').value
 return timer!=null&&!counting&&sweep===key
}
// Cache only screen coordinates, never values, for the current projection.
// On a pause or release the normal collision solver gets the last frame.
let labelLayout
function chartLayout(w,h){
 const key=[viewKey(),w,h,yaw,pitch,zoom,panX,panY].join('|')
 const hold=!!heldSlider||flightRunning||timer!=null||barrierAnim!=null||anim!=null
 if(!hold||!labelLayout||labelLayout.key!==key||labelLayout.flight!==flight){
  labelLayout={key,flight,points:new Map()}
 }
 return labelLayout.points
}
function horizonReadout(c,right,y,T,years,color=accent){
 c.save()
 c.textAlign='left'
 const width=c.measureText(years?'T = 0.000 years':'T = 0.000').width
 label(c,Math.max(4,right-width),y,horizonLabel(T,years),color)
 c.restore()
}
// Sample the projected curves into a small mask so annotations can avoid bright peaks.
function curveMask(w,h){
 const cols=Math.ceil(w/6),cells=new Uint8Array(cols*Math.ceil(h/6))
 return {
  add(pts){
   for(let i=0;i<pts.length;i+=2){
    const [x,y]=pts[i]
    if(x>=0&&x<w&&y>=0&&y<h)cells[Math.floor(y/6)*cols+Math.floor(x/6)]=1
   }
  },
  touches(x,y,r){
   for(let j=Math.max(0,Math.floor((y-9)/6));j<=(y+9)/6;j++){
    for(let i=Math.max(0,Math.floor((x-r)/6));i<cols&&i<=(x+r)/6;i++)if(cells[j*cols+i])return true
   }
   return false
  }
 }
}
function axisLetter(c,x,y,symbol,w,color='#e1ebff'){
 c.save()
 c.textAlign='center';c.textBaseline='middle'
 c.font=w<500?'italic 600 14px serif':'italic 600 17px serif'
 c.shadowColor='#06080f';c.shadowBlur=3
 label(c,x,y,symbol,color)
 c.restore()
}
function floorLabels(c,w,h,{at,lo,hi,symbol,T,end,timeEdge=end,initial=0,years=false,valuation,mask,tMin,tMax,greekMotion=false,height}){
 const crop=tMin!==undefined&&tMax!==undefined
 const showT=!crop||T>=tMin&&T<=tMax
 const showStart=(!greekMotion||movingInput('spot'))&&(!crop||initial>=lo&&initial<=hi&&(!!valuation||tMin===0))
 const asTime=t=>plotNumber(t)+(years?(t===1?' year':' years'):'')
 const stateTick=crop?plotNumber:tickNumber
 const ink='#9fe5ff',time='#ffda94',zero=at(lo),cap=at(hi),spots=[]
 const orbit=!greekMotion&&flightRunning&&(flight.rows.yaw?.lo<flight.rows.yaw?.hi||flight.rows.pitch?.lo<flight.rows.pitch?.hi)
 const points=orbit?null:chartLayout(w,h)
 const movingT=movingInput(years?'years':'T')
 c.save()
 c.font=(w<500?'10':'12')+'px monospace'
 c.textAlign='center'
 if(greekMotion){
  c.shadowColor='#06080f';c.shadowBlur=3
  if(movingT||!showT){
   const r=c.measureText('T = 0.000 years').width/2
   spots.push([w-12-r,h-13,r+2])
  }
 }
 const inView=([x,y])=>x>=0&&x<=w&&y>=0&&y<=h
 const unit=([x,y])=>{const n=Math.hypot(x,y)||1;return [x/n,y/n]}
 const [vx,vy]=unit([cap[0]-zero[0],cap[1]-zero[1]])
 const [tx,ty]=unit([timeEdge[0]-zero[0],timeEdge[1]-zero[1]])
 // Treat the vertical shaft as an obstacle as well as its caption. This
 // matters most looking along time, when an endpoint sits directly above it.
 let shaft
 const touchesHeight=(x,y,r)=>shaft&&Math.abs(x-shaft.x)<r+4&&y>shaft.top-8&&y<shaft.bottom+8
 const side=vx*ty-vy*tx>=0?1:-1
 const outward=[side*vy,-side*vx],below=[-side*ty,side*tx]
 // The two outward normals define the exterior of the projected grid. Allow
 // for the whole text box, including when labels must shift at a screen edge.
 const upper=[-below[0],-below[1]],near=[-outward[0],-outward[1]]
 function mark(id,pt,text,dir,color=ink,gap=7){
  if(!inView(pt))return
  const r=c.measureText(text).width/2+2
  const extent=([a,b])=>r*Math.abs(a)+7*Math.abs(b)
  // The low spot tick and far maturity share a corner. Keep the maturity
  // on its own side as the camera turns, avoiding a jump between slots.
  const corner=greekMotion&&vx*tx<0&&(id==='firstTime'||id==='horizon'&&T===tMax)
  const anchorX=pt[0]+(corner?Math.sign(tx)*(r+7):0)
  const distance=extent(dir)+gap
  const outside=(x,y,p,n)=>(x-p[0])*n[0]+(y-p[1])*n[1]>=extent(n)+2
  let pick=points.get(id)
  const locked=!!pick
  search:for(let move=0;!locked&&move<=130;move+=9){
   for(const shift of [0,13,-13,26,-26,42,-42,60,-60]){
    const x=Math.max(r+2,Math.min(w-r-2,anchorX+dir[0]*(distance+move)-dir[1]*shift))
    const y=Math.max(10,Math.min(h-10,pt[1]+dir[1]*(distance+move)+dir[0]*shift))
    if(!outside(x,y,zero,outward)&&!outside(x,y,zero,below)&&!outside(x,y,cap,upper)
     &&!(valuation&&outside(x,y,timeEdge,near)))continue
    if(touchesHeight(x,y,r)||spots.some(([a,b,k])=>Math.abs(a-x)<r+k&&Math.abs(b-y)<16))continue
    const score=Math.hypot(x-anchorX,y-pt[1])+Math.abs(shift)*.35+(mask?.touches(x,y,r)?90:0)
    if(!pick||score<pick.score)pick={x,y,score}
    if(score<=distance+move+1)break search
   }
  }
  if(!pick){
   if(text.includes('₀='))mark(id,pt,symbol+'₀',dir,color)
   return
  }
  points.set(id,pick)
  const {x,y}=pick
  spots.push([x,y,r])
  const dist=Math.hypot(x-pt[0],y-pt[1])
  if(dist>distance+7&&dist<Math.max(74,Math.hypot(w,h)*.18)){
   const k=Math.min((r+1)/Math.abs(x-pt[0]),9/Math.abs(y-pt[1]))
   line(c,[pt,[x+k*(pt[0]-x),y+k*(pt[1]-y)]],color+'99',.8)
  }
  if(id==='maturity'||id==='spotAxis'){axisLetter(c,x,y,text,w,color);return}
  // A longer number during a drag must still fit its reserved margin.
  const room=2*Math.min(x-2,w-x-2)
  if(locked&&room<r*2){c.fillStyle=color;c.fillText(text,x,y+4,Math.max(1,room))}
  else label(c,x,y+4,text,color)
 }
 function tick(id,pt,text){
  line(c,[pt,[pt[0]+outward[0]*4,pt[1]+outward[1]*4]],ink,1)
  mark(id,pt,text,outward)
 }
 line(c,[cap,zero],ink+'cc',1.25)
 line(c,[zero,timeEdge],time+'cc',1.25)
 // On the outer edge show the direction of the plotted height. A direction
 // marker avoids suggesting a common numerical scale for transformed surfaces.
 if(height){
  const {name,rise,density}=height
  const color=density?'#8ef0c7':'#d5bdff'
  const far=[cap[0]+timeEdge[0]-zero[0],cap[1]+timeEdge[1]-zero[1]]
  const [x,y]=[zero,cap,timeEdge,far].sort((a,b)=>a[0]-b[0])[0]
  const sign=Math.sign(rise),room=sign<0?y-(orbit&&x<160?26:0):h-y
  const length=Math.min(Math.abs(rise),room-26)
  const r=c.measureText(name).width/2+2
  if(inView([x,y])&&length>32){
   const tip=y+sign*length,tx=Math.max(r+4,Math.min(w-r-4,x)),ty=tip+sign*13
   shaft={x,top:Math.min(tip,y),bottom:Math.max(tip,y)}
   line(c,[[x,y],[x,tip]],color+'b8',1.2)
   line(c,[[x-3,tip-sign*6],[x,tip],[x+3,tip-sign*6]],color,1.25)
   label(c,tx,ty+4,name,color)
   spots.push([tx,ty,r])
  }
 }
 const start=showStart&&at(initial)
 if(showStart&&valuation){
  // A tick on the S scale is a reference, not another observed spot.
  line(c,[start,[start[0]+outward[0]*5,start[1]+outward[1]*5]],ink,1.2)
  if(showT){dot(c,valuation,'#090e1b',3.6);dot(c,valuation,'#e4ecff',2.1)}
 }else if(showStart){
  dot(c,start,'#0b1220',5);dot(c,start,'#fff',3.2)
 }
 if(showT)dot(c,end,time,3)
 // A rotating grid has no stationary tick locations. Keep the two colored
 // anchors and read their values in the margins until the orbit pauses.
 if(orbit){
  c.textAlign='left'
  if(crop){
   label(c,12,17,symbol+' ∈ ['+stateTick(lo)+', '+stateTick(hi)+']',ink)
   label(c,12,h-9,'t ∈ ['+plotNumber(tMin)+', '+plotNumber(tMax)+']'+(years?' years':''),time)
  }else label(c,12,17,symbol+'₀ = '+axisNumber(initial),ink)
  if(!crop||w>355)horizonReadout(c,w-12,h-9,T,years,time)
  c.restore()
  return
 }
 if(showStart&&valuation&&movingInput('spot')){
  c.save();c.textAlign='left'
  label(c,12,17,symbol+'₀ = '+axisNumber(initial),ink)
  c.restore()
 }else if(showStart)mark('origin',start,symbol+'₀='+axisNumber(initial),outward,ink,10)
 if(movingT||!showT)horizonReadout(c,w-12,h-9,T,years,time)
 else mark('horizon',end,horizonLabel(T,years),below,time,10)
 if(!crop||!showStart||hi!==initial)tick('upper',cap,stateTick(hi))
 if(crop?!showStart||lo!==initial:(lo<0&&initial===0)||lo>0)tick('lower',zero,stateTick(lo))
 if(initial>0&&lo<=0&&(!crop||lo<0&&hi>0))tick('zero',at(0),'0')
 if(crop){
  const first=valuation?tMax:tMin,last=valuation?tMin:tMax
  if(movingT||T!==first)mark('firstTime',zero,asTime(first),below,time)
  if(movingT||T!==last)mark('lastTime',timeEdge,asTime(last),below,time)
 }else if(valuation&&(movingT||T>.02))mark('nearExpiry',timeEdge,'0.02 years',near,time)
 const middle=edge=>[(zero[0]+edge[0])/2,(zero[1]+edge[1])/2]
 if(greekMotion||Math.hypot(timeEdge[0]-zero[0],timeEdge[1]-zero[1])>65){
  mark('maturity',middle(timeEdge),valuation?'τ':'t',below,time,12)
 }
 if(greekMotion){
  mark('spotAxis',middle(cap),symbol,outward,ink,12)
  c.restore()
  return
 }
 const prior=points.get('letter')
 if(prior)axisLetter(c,prior.x,prior.y,symbol,w,ink)
 else {
  // Follow a point high on the projected value axis. If the surface
  // rises past that edge, slide the letter just clear of its silhouette.
  const length=Math.hypot(cap[0]-zero[0],cap[1]-zero[1])
  const gap=Math.min(26,Math.max(17,length/8))
  const sx=zero[0]+vx*length*.73+outward[0]*gap
  const sy=zero[1]+vy*length*.73+outward[1]*gap
  let best=null
  for(const shift of [0,-10,10,-20,20,-30,30,-40,40,-50,50,-60,60]){
   const u=.73*length+shift
   if(u<0||u>length)continue
   for(let move=0;move<=Math.min(84,Math.max(h<235?55:0,.4*length));move+=4){
    const x=sx+vx*shift+Math.sign(outward[0])*move
    const y=sy+vy*shift
    if(x<9||x>w-9||y<11||y>h-11)continue
    if(touchesHeight(x,y,9)||spots.some(([a,b,r])=>Math.abs(a-x)<r+25&&Math.abs(b-y)<22))continue
    const score=Math.hypot(x-sx,y-sy)+Math.abs(shift)*.25+(mask?.touches(x,y,10)?150:0)
    if(!best||score<best.score)best={x,y,score}
    if(score<150)break
   }
  }
  if(!best||best.score>=150){
   // On a short, foreshortened edge, move out from the axis itself.
   for(let gap=26;gap<=66;gap+=4){
    const x=zero[0]+vx*length*.74+outward[0]*gap
    const y=zero[1]+vy*length*.74+outward[1]*gap
    if(x<10||x>w-10||y<10||y>h-10||mask?.touches(x,y,10))continue
    if(touchesHeight(x,y,9)||spots.some(([a,b,r])=>Math.abs(a-x)<r+15&&Math.abs(b-y)<18))continue
    best={x,y};break
   }
  }
  if(best){points.set('letter',best);axisLetter(c,best.x,best.y,symbol,w,ink)}
  else mark('fallback',cap,symbol,upper,ink,24)
 }
 c.restore()
}
function timeTick(c,w,h,x,y,T,years=false,axisEnd=w-9){
 const text=horizonLabel(T,years),half=c.measureText(text).width/2+4
 c.save()
 line(c,[[x,y],[x,y+5]],accent,1.3)
 const baseline=Math.min(h-4,y+18)
 if(movingInput(years?'years':'T')){
  dot(c,[x,y],accent,3)
  horizonReadout(c,axisEnd,baseline,T,years)
 }else{
  c.textAlign='center'
  label(c,Math.min(w-half,Math.max(half,x)),baseline,text,accent)
 }
 c.restore()
}
function pathAxes(c,W,H,X,Y,R,T,symbol,range){
 if(range){
  const {lo,hi,tMin,tMax}=range
  const x=X(tMin/T),right=X(tMax/T),top=Y(hi),base=Y(lo),zero=Y(0)
  c.save()
  c.font=(W<500?'10':'11')+'px monospace'
  c.textAlign='right'
  line(c,[[x,top],[x,base],[right,base]],'#8198bb90',.8)
  c.fillStyle='#b4c2de'
  for(const y of [lo,hi])c.fillText(plotNumber(y),x-5,Y(y)+4,Math.max(1,x-8))
  if(zero>top+14&&zero<base-14)label(c,x-5,zero+4,tMin===0?symbol+'₀=0':'0','#d9e3f7')
  if(tMin===0&&lo<=0&&hi>=0)dot(c,[x,zero],'#fff',2.8)
  axisLetter(c,x-12,Math.max(10,top-15),symbol,W)
  const moving=movingInput('T'),visible=T>=tMin&&T<=tMax
  c.textAlign='center'
  for(const t of [tMin,tMax]){
   if(visible&&!moving&&Math.abs(X(1)-X(t/T))<50)continue
   label(c,X(t/T),Math.min(H-4,base+18),plotNumber(t))
  }
  if(visible){
   if(moving)dot(c,[X(1),base],accent,3)
   else timeTick(c,W,H,X(1),base,T)
  }
  if(moving||!visible)horizonReadout(c,ref?W-92:W-7,gir?H-4:14,T,false)
  c.restore()
  return
 }
 const x=X(0),y=Y(0),base=Y(-R)
 c.save()
 c.font=(W<500?'10':'11')+'px monospace'
 c.textAlign='right'
 line(c,[[x,Y(R)],[x,base],[X(1),base]],'#8198bb90',.8)
 c.fillStyle='#b4c2de'
 for(const a of [-R,R])c.fillText(tickNumber(a),x-5,Y(a)+4,x-8)
 label(c,x-5,y+4,symbol+'₀=0','#d9e3f7')
 axisLetter(c,x-12,Math.max(10,Y(R)-15),symbol,W)
 dot(c,[x,y],'#fff',2.8)
 timeTick(c,W,H,X(1),base,T)
 c.restore()
}
let lastLegend=''
function legend(...items){
 if(!globalThis.localVol&&!heston&&!numeraire&&!gir&&!gbm&&display.mean)items.push([ref?'#e5e9ff':accent,ref?'Mean 0':'Mean μt'])
 for(const [k,color] of [...bands].reverse())if(!globalThis.localVol&&!heston&&!numeraire&&!gir&&!gbm&&$('band'+k).checked)items.push([color,'±'+k+' SD'])
 const key=items.join();if(lastLegend===key)return;lastLegend=key;$('key').innerHTML=items.map(([color,name])=>'<span><i style="--c:'+color+'"></i>'+name+'</span>').join('')}
let currentStats
function stats(...items){
 const signature=items.map(row=>row[0]+row[2]).join();if(currentStats===signature){
  const nodes=$('stats').querySelectorAll('b')
  items.forEach((item,i)=>{if(nodes[i].textContent!==item[1])nodes[i].textContent=item[1]})
  return
 }
 currentStats=signature;$('stats').innerHTML=items.map(([name,val,color])=>'<div><span class=muted>'+name+'</span><b style="color:'+(color||'white')+'">'+val+'</b></div>').join('')}
function put(el,str){if(el.textContent!==str)el.textContent=str}
// A title describes the quantity on the plot. Sweep values belong in the toolbar.
function plotHeading(){
 if(globalThis.localVol)return lvTitle()
 if(numeraire)return nuTitle()
 if(heston)return hTitle()
 if(gbm){
  if(mode<2)return !mode&&gbLayer===1?'Stock paths':'Density'
  if(mode===2)return 'Wealth distribution'
  if(mode===3)return 'European call payoff'
  return gbGreek===2?'Vega per volatility point':gbGreek===3?'Theta per day':gbMetrics[gbGreek]
 }
 if(gir){
  if(mode===0)return {equal:'Original paths under ℙ',terminal:'Terminal weights Z(T)',dynamic:'Dynamic weights Z(t)'}[$('weight').value]
  if(mode===1)return {both:'Density under ℙ and ℚ',p:'Density under ℙ',q:'Density under ℚ',ratio:'Likelihood ratio shown as ln(1 + Z)',diff:'Density difference (ℚ − ℙ)'}[$('surface').value]
  return $('route').value==='split'?'Paths and terminal density':'Terminal density'
 }
 if(ref)return mode?'Single path reflection':'Barrier crossings'
 return ['Paths and density','Paths and terminal density','Density'][mode]
}
function draw(){
 if(pending){cancelAnimationFrame(pending);pending=0}
 let {T,mu,s,x}=v,sd=s*Math.sqrt(T),m=mu*T
 if($('composer').open)updateTrackValues()
 if(!globalThis.localVol&&!heston&&!numeraire)for(let k in v)if($('o'+k))put($('o'+k),fmt(v[k]))

 put($('playTitle'),$('pick').value==='count'?'Convergence sweep':'Parameter')
 put($('plotTitle'),plotHeading())
 if(globalThis.localVol)return lvDraw(...context('plot'))
 if(numeraire)return nuDraw(...context('plot'))
 if(heston){
  hCoordinateKey()
  return hDraw(...context('plot'))
 }
 if(gbm)return gbDraw(...context('plot'))
 if(gir)return drawG(...context("plot"))
 let shown=Math.min(N,limit)
 put($('sample'),(ref&&mode?'Choosing from '+Math.min(N,1000).toLocaleString('en-US')+' paths':!ref&&mode===2?'Analytical surface':shown+' paths drawn')+', statistics from '+N.toLocaleString('en-US')+' paths')
 put($('live'),flight?flightLabel():counting||!ref&&$('pick').value==='count'?'N = '+N.toLocaleString('en-US'):ref||$('pick').value==='T'?'':spec[$('pick').value][0].split(' ').pop()+' = '+fmt(v[$('pick').value]))
 let [c,w,h]=context('plot')
 let k=$('pick').value,sp=spec[k]
 if(ref){
  put($('step'),flight?'Custom ranges active':k==='count'?countHint:k==='x'?'−2.5 to +2.5 with fixed paths and horizon':sp[1]+' to '+sp[2]+' with fixed barrier')
  return reflect(c,w,h)
 }
 put($('step'),flight?'Custom ranges active':k==='count'?(mode===2?'N changes the sample. The exact density stays fixed.':countHint):sp[1]+' to '+sp[2]+' with fixed axes and draws')
 const summary=gbProgress?progressSummary(T):null
 const mean=m+sd*(summary?.mean??zMean)
 stats(['Sample mean',fmt(mean),seriesB],['Theoretical mean',fmt(m)],['Sample SD',fmt(sd*Math.sqrt(summary?.variance??zVar)),seriesA],['Theoretical SD',fmt(sd)])
 put($('hint'),mode===1?'Terminal distribution':'Drag to rotate in 3D')
 if(mode===1)return flat(c,w,h)
 legend(...(mode?[]:[[seriesA,'Simulated paths']]),[seriesB,'Gaussian density'])
 const {maxT,R,minSD,lo,hi,top,bottom,a,b,cp,sp:sn,zscale}=frame()
 const padX=Math.max(46,w*.045),padY=Math.min(h*.115,Math.max(38,h*.05))
 const dx=(w-2*padX)*zoom/(hi-lo),dy=(h-2*padY-20)*zoom/(bottom-top)
 const cx=w*(.5+panX)-(lo+hi)*dx/2,cy=h*(.5+panY)-10-(top+bottom)*dy/2
 const fraction=T/maxT,range=brownianWindow(R,maxT)
 const {lo:low,hi:high,tMin,tMax}=range||{lo:-R,hi:R,tMin:0,tMax:maxT}
 const center=(low+high)/2,radius=(high-low)/2
 function project(t,y,z=0){
  const X=(t-.5)*1.36,Y=-(y-center)/radius*.76
  return [cx+dx*(a*X-b*Y),cy+dy*(sn*(b*X+a*Y)-cp*z)]
 }
 function P(t,y,z=0){return project(range?(t*T-tMin)/(tMax-tMin):t*fraction,y,z)}
 // Only floor objects can be clipped in screen space. A density crest can
 // project beyond the back edge while its coordinates remain in the window.
 function clipFloor(){
  c.save();c.beginPath()
  for(const pt of [project(0,low),project(1,low),project(1,high),project(0,high)])c.lineTo(...pt)
  c.clip()
 }
 for(let j=-4;j<=4;j++)line(c,[project(0,center+j*radius/4),project(1,center+j*radius/4)],'#28335188')
 for(let j=0;j<=8;j++)line(c,[project(j/8,low),project(j/8,high)],'#28335188')
 if(!mode){
 if(range)clipFloor()
 c.globalAlpha=Math.min(1,170/shown);c.globalCompositeOperation='lighter'
 const [x0,y0]=P(0,0),[x1,y1]=P(1,m),[xb,yb]=P(0,sd)
 strokePaths(c,shown,x0,y0,x1-x0,y1-y0,xb-x0,yb-y0,true)
 c.globalAlpha=1;c.globalCompositeOperation='source-over'
 if(range)c.restore()
 }
 const mask=curveMask(w,h)
 function point(t,q){return P(t,m*t+sd*Math.sqrt(t)*q,zscale*pdf(q)/(sd*Math.sqrt(t)))}
 // Restrict the Gaussian parameter q, preserving the original density
 // values even when its mode is outside the visible region.
 function slice(t){
  const pts=[]
  const q0=range?Math.max(-4,(low-m*t)/(sd*Math.sqrt(t))):-4
  const q1=range?Math.min(4,(high-m*t)/(sd*Math.sqrt(t))):4
  if(q1<=q0)return pts
  for(let l=0;l<=160;l++)pts.push(point(t,range?q0+(q1-q0)*l/160:(l-80)/20))
  return pts
 }
 // Keep the existing time slices and sample the exact edges of the crop.
 const start=Math.max(tMin/T,gbProgress?1/(24*T):1/32),finish=Math.min(1,tMax/T)
 function dates(count,rate){
  const times=[]
  if(start>finish)return times
  times.push(start)
  const steps=gbProgress?Math.ceil(T*rate-1e-10):count
  for(let j=1;j<steps;j++){
   const t=gbProgress?j/(rate*T):1/32+31/32*j/count
   if(t>start&&t<finish)times.push(t)
  }
  if(finish>start)times.push(finish)
  return times
 }
 for(const t of dates(64,24)){
  const pts=slice(t)
  if(!pts.length)continue
  mask.add(pts)
  const j=gbProgress?Math.ceil(24*T*t-1e-10)-1:Math.round((32*t-1)*64/31)
  const color=surfacePalette[gbProgress?Math.round(64*t*fraction):j]
  if(range){
   const q0=Math.max(-4,(low-m*t)/(sd*Math.sqrt(t))),q1=Math.min(4,(high-m*t)/(sd*Math.sqrt(t)))
   line(c,[P(t,m*t+sd*Math.sqrt(t)*q0),...pts,P(t,m*t+sd*Math.sqrt(t)*q1)],'transparent',0.8,color+(mode?'13':'0a'))
  }
  line(c,pts,color+(j%4?'69':'f0'),j%4?.8:1.45,range?null:color+(mode?'13':'0a'))
 }
 const longitudinal=dates(110,48)
 for(let l=-12;l<=12;l++){
  let pts=[]
  const stroke=()=>{if(pts.length>1)line(c,pts,l?seriesB+'40':'#f6eaffbb',.8);pts=[]}
  for(const t of longitudinal){
   const y=m*t+sd*Math.sqrt(t)*l/4
   if(range&&(y<low||y>high))stroke()
   else pts.push(point(t,l/4))
  }
  stroke()
 }
 if(tMin<=T&&T<=tMax){
  c.shadowColor=seriesB;c.shadowBlur=timer?0:10;line(c,slice(1),seriesB,2);c.shadowBlur=0
 }
 if(range)clipFloor()
 overlays(c,P,m,sd)
 if(range)c.restore()
 floorLabels(c,w,h,{at:y=>project(0,y),lo:low,hi:high,symbol:'X',T,end:P(1,low),mask,
  height:{name:'Density',density:true,rise:-dy*cp*.52},timeEdge:project(1,low),
  ...(range?{tMin,tMax}:{})})
}
let layer=null,sweepCache=null
function brownianWindow(R,horizon){
 if(!plotCustom('state')&&!plotCustom('time'))return null
 const [lo,hi]=plotBounds('state',-R,R),[tMin,tMax]=plotBounds('time',0,horizon)
 return {lo,hi,tMin,tMax}
}
function flat(c,w,h){
 const axes=ref?null:frame(),fit=flight?.fit
 const {T,mu,s,x}=v,sd=Math.sqrt(T)*(ref?1:s),m=ref?0:mu*T
 const horizon=ref?(fit?.horizon??(flight?customRange('T')[1]:gbProgress?spec.T[2]:T)):axes.maxT
 const root=Math.sqrt(horizon),autoR=ref?(fit?.R??Math.max(3.6*root,2.5+.45*root)):axes.R
 const range=brownianWindow(autoR,horizon)
 const {lo,hi,tMin,tMax}=range||{lo:-autoR,hi:autoR,tMin:0,tMax:horizon}
 const R=(hi-lo)/2,ratio=T/(tMax-tMin),left=39,rightEdge=ref?Math.min(w*.86,w-70):w*.69
 const X=t=>left+(rightEdge-left)*(t-tMin/T)*ratio,Y=y=>h/2-(y-(hi+lo)/2)*(h-52)/(2*R)
 for(let j=-2;j<=2;j++){
  const y=(hi+lo)/2+j*R/3
  line(c,[[left,Y(y)],[w-16,Y(y)]],y?'#232c42':'#44516d')
 }
 if(range&&lo<0&&hi>0&&lo!==-hi)line(c,[[left,Y(0)],[w-16,Y(0)]],'#44516d')
 for(let j=0;j<=4;j++){
  const u=X(tMin/T+j/4/ratio)
  line(c,[[u,18],[u,h-25]],'#202940')
 }
 pathAxes(c,w,h,X,Y,R,T,ref?'B':'X',range)
 if(ref){
  const barrier='x = '+axisNumber(x),right=w-7
  const changing=movingInput('x')||movingInput('T')||range&&(x<lo||x>hi)
  c.save()
  c.font=(w<500?'10':'11')+'px monospace'
  if(!range||x>=lo&&x<=hi){
   c.setLineDash([5,4]);line(c,[[left,Y(x)],[changing?right:right-c.measureText(barrier).width-6,Y(x)]],accent,1.4)
  }
  c.textAlign=changing?'left':'right';label(c,changing?right-c.measureText('x = −0.000').width:right,changing?14:Y(x)+4,barrier,accent)
  c.restore()
 }
 // Clip only the drawing. Keep the full history when finding first passages,
 // including hits which occurred before the left edge of the visible interval.
 if(range){
  const right=ref&&T>tMax?rightEdge:w
  c.save();c.beginPath();c.rect(left,Y(hi),right-left,Y(lo)-Y(hi));c.clip()
 }
 try{
  flatContent(c,w,h,axes,X,Y,R,T,m,sd,x,ratio,horizon,range)
 }finally{
  if(range)c.restore()
 }
}
function flatContent(c,w,h,axes,X,Y,R,T,m,sd,x,ratio,horizon,range){
 if(!ref){
 legend([seriesA,'Paths'],[seriesB,'Endpoint histogram'],['#faf4ff','Normal density'])
 // The histogram represents the terminal law and travels with T.
 if(!range||T>=range.tMin&&T<=range.tMax){
 let bins=new Array(60).fill(0)
 if(extra)bins=Array.from(extra.hist)
 const draws=gbProgress?gbHistory(T).z:ends
 for(let l=0;l<Math.min(draws.length,prefixSize);l++){
  const i=Math.floor((draws[l]+4)*7.5)
  if(i>=0&&i<60)bins[i]++
 }
 const histScale=w*.265*axes.minSD/sd/Math.max(pdf(0),Math.max(...bins)*7.5/N)
 for(let j=0;j<60;j++){c.fillStyle=seriesB+'63';c.fillRect(X(1),Y(m+sd*((j+1)/7.5-4)),histScale*bins[j]*7.5/N,Y(0)-Y(sd/7.5))}
 let curve=[];for(let j=-100;j<=100;j++)curve.push([X(1)+histScale*pdf(j/25),Y(m+sd*j/25)])
 line(c,curve,'#faf4ff',2)
 }
 if(range){c.beginPath();c.rect(39,0,w*.69-39,h);c.clip()}
 strokePaths(c,Math.min(limit,N),X(0),Y(0),X(1)-X(0),Y(m)-Y(0),0,Y(sd)-Y(0),false)
 overlays(c,(t,y)=>[X(t),Y(y)],m,sd)
 return
 }
 const side=x<0?-1:1
 legend(...(x===0&&!movingInput('x')?[]:[[grey,'No hit']]),[seriesB,x<0?'Finish below':'Finish above'],[seriesA,x<0?'Hit, finish above':'Hit, finish below'],[accent,'First hit'])
 if(gbProgress)return paintReflectionHistory(c,w,h,X,Y,R,horizon)
 const focus=mode?reflectionFocus(null,T):-1
 const visiblePaths=mode?(focus<0?[]:[paths[focus]]):paths
 // During the sweep, reuse path geometry and update only its classification and first hit.
 if(theta===0||mode&&focus>=0&&!reflectionChoice.returns.includes(focus)){
  const key=[w,h,ratio,R,T,seed,N,limit,range?.lo,range?.tMin].join('|')
  if(sweepCache?.key!==key)sweepCache={key,shapes:new Map()}
  let found=false,count=0
  const dots=[]
  for(const path of visiblePaths){
   if(!mode&&count>=limit)break
   const {p,h:peaks,l:troughs}=path
   const extreme=side===1?peaks:troughs
   const j=extreme.findIndex(z=>side*(sd*z-x)>=0)
   const violet=j>=0&&side*(sd*p[n]-x)<0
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
 const key=[w,h,c.canvas.width,c.canvas.height,ratio,R,T,x,seed,N,limit,mode,focus,range?.lo,range?.tMin].join('|')
 if(layer?.key!==key){
  const image=document.createElement('canvas')
  image.width=c.canvas.width;image.height=c.canvas.height
  const ink=image.getContext('2d')
  ink.setTransform(c.getTransform())
  const moving=[],hits=[]
  let count=0
  for(const {p,h:peaks,l:troughs} of visiblePaths){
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
 if(gbProgress){
  const history=reflectionHistory(T,x)
  hit=history.hit===null?null:hit+history.hit;above+=history.above
 }else for(let i=0;i<maxima.length;i++){hit+=(x<0?-minima[i]:maxima[i])>=z;above+=(x<0?-ends[i]:ends[i])>=z}
 $('angle').value=theta;$('deg').textContent=Math.round(theta)+'°'
 stats(['Simulated hit rate',hit===null?'Sampling…':pct(hit/N),accent],[x<0?'Finish below':'Finish above',pct(above/N),seriesB],[x<0?'Hit, finish above':'Hit, finish below',hit===null?'Sampling…':pct((hit-above)/N),seriesA],['Exact hit probability',pct(2*q)])
 flat(c,w,h)
 if(!display.stats)return
 let [d,W,H]=context('tail'),R=flight?.fit?.tail??Math.max(3.4,2.5/Math.sqrt(gbProgress?spec.T[1]:T)+.5),X=b=>W*(.5+.47*b/R),Y=b=>H-30-260*pdf(b),curve=[]
 for(let i=-150;i<=150;i++){let b=i*R/150;curve.push([X(b),Y(b)])}
 line(d,curve,'#ccd8fa',1.6)
 for(let k of [-1,1]){
 let tint=k===(x<0?-1:1)?seriesB:seriesA,pts=[[X(k*z),H-30]]
 for(let j=0;j<=80;j++){let b=k*(z+j*(R-z)/80);pts.push([X(b),Y(b)])}
 line(d,pts,tint,1.5,tint+'88')
 const cutoff=k<0?'−|x|/√T':'+|x|/√T',tw=d.measureText(cutoff).width
 if(z===0){if(k===1)label(d,X(0)-4,H-10,'0')}
 else{
  const boundary=X(k*z),start=k<0?boundary-tw-3:boundary+3
  const tx=k<0?Math.max(1,Math.min(W/2-tw-3,start)):Math.min(W-tw-1,Math.max(W/2+3,start))
  line(d,[[boundary,H-30],[boundary,H-25],[Math.max(tx,Math.min(tx+tw,boundary)),H-21]],tint,.8)
  label(d,tx,H-9,cutoff,tint)
 }
 label(d,k<0?3:W-55,17,pct(q),tint)
 }
 put($('tails'),'P(|U| ≥ '+axisNumber(z)+') = '+pct(2*q)+' for U = B(T)/√T')
}
$('play').onclick=()=>{
 if(gbm)gbFrozen=null
 if(flight)stop()
 if(timer){stop();pausedSweep=true;draw();return}
 if($('pick').value==='count')return globalThis.localVol?lvCount():numeraire?nuCount():heston?hSweepCount():sweepCount()
 if(ref&&$('pick').value==='x')return sweepBarrier()
 if(anim)stop()
 pausedSweep=false
 const k=$('pick').value,[,min,max]=spec[k]
 if(v[k]>=max)dir=-1
 if(v[k]<=min)dir=1
 const run=++generation
 let last=performance.now()
 $('play').textContent='Ⅱ Pause'
 function tick(now){
  if(run!==generation)return
  const dt=Math.max(0,Math.min(now-last,80));last=now
  let value=v[k]+dir*(max-min)*dt*Number($('speed').value)/8500
  if(value>max){value=2*max-value;dir=-1}
  if(value<min){value=2*min-value;dir=1}
  v[k]=value;$(k).value=value;draw()
  timer=requestAnimationFrame(tick)
 }
 timer=requestAnimationFrame(tick)
}
$('pick').onchange=()=>{gbFrozen=null;stop();if(gir)syncGView();draw()}
function sweepBarrier(){
 if(barrierAnim!==null){stop();draw();return}
 stop();theta=0
 const run=generation,[,min,max]=spec.x
 if(v.x>=max)barrierDir=-1
 if(v.x<=min)barrierDir=1
 if(mode&&!lockedPath){
  const sd=Math.sqrt(v.T),side=v.x<0?-1:1
  lockedPath=paths.find(p=>side*sd*p.p[n]<Math.abs(v.x)&&(side>0?p.h:p.l).some(y=>side*sd*y>=Math.abs(v.x)))||paths[0]
 }
 $('play').textContent='Ⅱ Pause'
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
  if(u===1)anim=null
  draw()
  if(u<1)anim=requestAnimationFrame(tick)
  else $('turn').textContent=to?'↶　Undo reflection':'▶　Reflect paths'
 }
 anim=requestAnimationFrame(tick)
}
function setSample(size,nextSeed=globalThis.localVol?lvState.seed:numeraire?nuState.seed:heston?hState.seed:seed){
 if(globalThis.localVol){stop();lvSample(size,nextSeed);draw();return}
 if(numeraire){stop();nuSample(size,nextSeed);draw();return}
 if(heston){stop();hSample(size,nextSeed);draw();return}
 stop();theta=0
 for(const button of $('sizes').children)button.setAttribute('aria-pressed',String(+button.dataset.size===size))
 requestSample(size,nextSeed)
}
$('count').onfocus=()=>{if(counting||flight){stop();draw()}}
for(const button of $('sizes').children){
 button.setAttribute('aria-pressed',String(+button.dataset.size===N))
 button.onclick=()=>setSample(+button.dataset.size)
}
$('seed').onclick=()=>setSample(+$('count').value||N,(globalThis.localVol?lvState.seed:numeraire?nuState.seed:heston?hState.seed:seed)+1)
$('count').onchange=()=>{
 let input=$('count')
 if(input.valueAsNumber>Number(input.max))input.value=input.max
 if(!input.checkValidity()){input.reportValidity();input.value=globalThis.localVol?lvState.n:numeraire?nuState.n:heston?hState.N:N;return}
 if(+input.value===(globalThis.localVol?lvState.n:numeraire?nuState.n:heston?hState.N:N)&&$('building').hidden)return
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
$('reset').onclick=()=>{if(globalThis.localVol)return lvReset();if(numeraire)return nuReset();if(heston)return hReset();if(gbm)return gbReset();sweepPlans.clear();sweepChoices.clear();draftPlans.clear();sweepEdits.clear();$('quickSpeed').value=$('speed').value='1';lastModes=[0,0];$('pick').value=selectedSweep='T';limit=150;$('limit').value=limit;N=10000;$('count').value=N;Object.assign(v,defaults);setSample(10000,637);resetCamera();if(gir){gLast=0;$('pick').value='tilt';$('weight').value='dynamic';$('selection').value='hybrid';$('criterion').value='weight';$('mix').value=30;$('cutoff').value=90;$('surface').value='both';$('route').value='separate'}setup(gbm?3:gir?2:ref)}

// Cache the camera envelope by frozen inputs only. The swept value never enters this key.
let cached,zoom=1,panX=0,panY=0,panning=false
function frame(){
 const k=$('pick').value
 const range=id=>flight?customRange(id):id===k||gbProgress&&id==='T'?spec[id].slice(1,3):[v[id],v[id]]
 const [t0,t1]=range('T'),[s0,s1]=range('s'),[mu0,mu1]=range('mu')
 const fit=flight?.fit,maxT=fit?.horizon??t1
 const minSD=fit?.minSD??s0*Math.sqrt(t0),maxSD=s1*Math.sqrt(maxT)
 const drift=Math.max(Math.abs(mu0),Math.abs(mu1))
 const R=fit?.R??drift*maxT+4*maxSD
 const a=Math.cos(yaw),b=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
 const minSlice=gbProgress?s0/Math.sqrt(24):minSD/Math.sqrt(32)
 const zscale=gbProgress?.39*s0:.40*minSD
 if(fit){
  // The full orbit shares one projected frame. Only the rotation is live.
  const orbit=flight.rows.yaw
  const crop=plotCustom('state')||plotCustom('time')
  const key=[orbit?flight.orbitOffset||0:yaw,flight.rows.pitch?flight.elevationOffset||0:pitch,crop].join(',')
  if(fit.genesis?.key!==key){
   const hi=sweepFootprint(.68,.76),depth=elevationExtent(sweepFootprint(.76,.68),0)
   let top=-depth,bottom=depth
   // The tallest density slices occur near time zero. Bound their footprint
   // in time bands instead of reserving their full height at every corner.
   for(let j=0;j<64;j++){
    const start=maxT*j/64,end=maxT*(j+1)/64
    const x=1.36*Math.max(Math.abs(j/64-.5),Math.abs((j+1)/64-.5))
    const y=crop ? .76 : .76*Math.min(1,(drift*end+4*s1*Math.sqrt(end))/R)
    const sigma=Math.max(minSlice,s0*Math.sqrt(start))
    const span=sweepFootprint(y,x),height=zscale*pdf(0)/sigma
    top=Math.min(top,-elevationExtent(span,height))
    bottom=Math.max(bottom,elevationExtent(span,0,height))
   }
   fit.genesis={key,lo:-hi,hi,top,bottom}
  }
  return {...fit.genesis,maxT,minSD,R,a,b,sp,cp,zscale}
 }
 const key=[gbProgress,k,t0,maxT,s0,s1,mu0,mu1,yaw,pitch].join(',')
 if(cached?.key===key)return cached
 let lo=Infinity,hi=-Infinity,top=Infinity,bottom=-Infinity
 function include(t,y,z){
  const X=(t-.5)*1.36,Y=-y/R*.76,u=a*X-b*Y,d=sp*(b*X+a*Y)-cp*z
  lo=Math.min(lo,u);hi=Math.max(hi,u);top=Math.min(top,d);bottom=Math.max(bottom,d)
 }
 for(let j=0;j<=256;j++){
  const t=j/256,wide=4*maxSD*Math.sqrt(t)
  for(const mu of [mu0,mu1]){
   const m=mu*t*maxT
   include(t,m-wide,0);include(t,m+wide,0)
   const sigma=Math.max(minSlice,s0*Math.sqrt(t*maxT))
   include(t,m,zscale*pdf(0)/sigma)
  }
 }
 for(const t of [0,1])for(const y of [-R,R])include(t,y,0)
 return cached={key,maxT,minSD,R,lo,hi,top,bottom,a,b,sp,cp,zscale}
}
function strokePaths(c,count,x0,y0,tx,ty,bx,by,glow){
 if(gbProgress)return revealGenesis(c,count,x0,y0,tx,ty,bx,by,glow)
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
function resetCamera(){if(flight)flight.orbitOffset=flight.elevationOffset=0;yaw=pitch=.48;zoom=1;panX=panY=0;panning=false;$('pan').className='';canvas.style.cursor='grab'}
$('home').onclick=()=>{
 if(globalThis.localVol)lvCamera();else if(numeraire)nuCamera();else if(heston)hCamera();else if(gbm)gbCamera();else resetCamera()
 // A reset removes manual offsets while preserving the active sweep phase.
 if(flight){
  if(flight.rows.yaw)yaw=sweepPosition(flight.rows.yaw,flight.position||0)*Math.PI/180
  if(flight.rows.pitch)pitch=sweepPosition(flight.rows.pitch,flight.position||0)*Math.PI/180
 }
 draw()
}
$('pan').onclick=()=>{panning=!panning;$('pan').className=panning?'on':'';canvas.style.cursor=panning?'move':'grab'}
function scaleBy(f,x=0,y=0){
 const next=Math.min(12,Math.max(.15,zoom*f))
 panX=x+(panX-x)*next/zoom;panY=y+(panY-y)*next/zoom;zoom=next;queueDraw()
}
$('plus').onclick=()=>scaleBy(1.25)
$('minus').onclick=()=>scaleBy(.8)
function moveCamera(dx,dy,pan){
 if(pan){
  panX+=dx/canvas.clientWidth;panY+=dy/canvas.clientHeight
 }else{
  // GBM uses the opposite yaw convention. Follow the near face even upside down.
  const turn=dx*.008*(gbm?1:-1)*(Math.cos(pitch)<0?-1:1)
  yaw+=turn;pitch+=dy*.008
  if(flight?.rows.yaw)flight.orbitOffset=(flight.orbitOffset||0)+turn
  if(flight?.rows.pitch)flight.elevationOffset=(flight.elevationOffset||0)+dy*.008
 }
 if(!timer||gbm)queueDraw()
}
canvas.addEventListener('wheel',e=>{
 if(globalThis.localVol?mode:numeraire?!mode:heston?!h3d():gbm?!gb3d():gir?mode!==1:ref||mode===1)return
 e.preventDefault()
 if(!e.ctrlKey&&e.deltaX&&(panning||e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))){
  const unit=e.deltaMode===1?16:e.deltaMode===2?canvas.clientWidth:1
  return moveCamera(-e.deltaX*unit,0,panning||e.shiftKey)
 }
 scaleBy(Math.exp(-e.deltaY*(e.ctrlKey?.009:.0015)),e.offsetX/canvas.clientWidth-.5,e.offsetY/canvas.clientHeight-.5)
},{passive:false})
canvas.onpointerdown=e=>{
 if(globalThis.localVol?mode:numeraire?!mode:heston?!h3d():gbm?!gb3d():gir?mode!==1:ref||mode===1)return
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
 moveCamera(dx,dy,panning||e.shiftKey||e.buttons===4)
}
canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
function fold(on){
 scene.classList.toggle('fold',on)
 $('toggle').textContent=on?'Show controls':'Hide controls'
 $('action').hidden=$('quickSpeed').hidden=!on
 syncAction()
}
function activeAction(){
 if(flight)return 'customPlay'
 if(timer||pausedSweep||($('uniform').open&&!anim&&!barrierAnim))return 'play'
 if($('composer').open&&!anim&&!barrierAnim)return 'customPlay'
 return ref?'turn':'play'
}
function syncAction(){
 if(heston)hSyncPlay()
 $('quickX').hidden=!ref||!scene.classList.contains('fold')
 put($('quickX'),barrierAnim===null?'▶ Sweep barrier':'Ⅱ Pause barrier')
 put($('action'),$(activeAction()).textContent)
}
const shortScreen=matchMedia('(max-height:740px) and (max-width:1024px)')
function placeReadouts(){
 const full=scene.classList.contains('big'),side=scene.querySelector('aside')
 if(full&&shortScreen.matches)side.prepend($('readouts'))
 else $('key').after($('readouts'))
}
shortScreen.addEventListener('change',placeReadouts)
function expand(on){
 scene.classList.toggle('big',on)
 placeReadouts()
 $('full').setAttribute('aria-expanded',String(on))
 $('fullName').textContent=on?'Exit full screen':'⛶ Full screen'
 $('full').title=$('fullName').textContent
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
$('quickX').onclick=()=>{
 $('pick').value='x'
 sweepBarrier()
}
for(const id of ['play','turn','customPlay'])new MutationObserver(syncAction).observe($(id),{childList:true})
$('showMean').checked=true;syncDisplay();defaults.tilt=v.tilt=1;spec.tilt=['Measure tilt θ',-3,3,.01]
$('mix').oninput=$('cutoff').oninput=()=>{if(flight)stop();syncMix();queueDraw()}
for(const id of ['surface','weight','route','selection','criterion'])$(id).onchange=()=>{if(gir){if(flight)stop();syncGView();gbTimeControls();if(sweepChoices.has(viewKey())&&!sweepEdits.has(viewKey()))markDraft();renderComposer();queueDraw()}}
gbInit();hInit();nuInit();lvInit();initComposer();initThemes();if(location.hash!=='#heston')loadPrefix(N,seed);setup(({'#local-vol':6,'#local-volatility':6,'#localvol':6,'#lv':6,'#numeraire':5,'#heston':4,'#gbm':3,'#reflection':true,'#girsanov':2})[location.hash]??false);new ResizeObserver(queueDraw).observe(canvas)
// A preset link shows its first frame, without starting the clock or writing storage.
if(!globalThis.localVol&&!numeraire&&!heston&&!gbm&&gbQuery.has('view')){
 const views=gir?['illuminated','surfaces','routes']:ref?['ensemble','single']:['sculpture','paths','density']
 const target=views.indexOf(gbQuery.get('view'))
 if(target>=0&&target!==mode)chooseView(target)
}
if(gbQuery.has('sweep')){
 const name=gbQuery.get('sweep')
 const id=heston&&mode===2&&name==='orbit'?'studio':ref&&mode===1&&name==='mirror-arc'?'upper-mirror':name
 const preset=studioPresets().find(p=>p.id===id||p.slug===id)
 if(preset){
  $('composer').open=true
  $('sweepChoice').value=preset.id
  chooseSweep()
 }
}
if(gbQuery.get('panel')==='sweeps'){
 requestAnimationFrame(()=>$('sweeps').scrollIntoView({block:'start'}))
}
// Apply the linked representation after a preset has restored its default view.
if(heston&&mode===3&&gbQuery.get('plot')==='cloud'){
 $('hKind').value='cloud'
 $('hKind').onchange()
}
// A direct link to the range editor never starts playback or changes a saved sweep.
if(gbQuery.get('panel')==='range'){
 $('composer').open=true
 $('plotRange').open=true
 requestAnimationFrame(()=>$('composer').scrollIntoView({block:'start'}))
}
