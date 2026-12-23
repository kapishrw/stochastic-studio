// Ranges and rates are stored separately for each visualization.
const sweepPlans=new Map()
let flight=null,flightRunning=false,planId=''
const sweepNames={yaw:'Orbit °',T:'Horizon T',mu:'Drift μ',s:'Volatility σ',x:'Barrier x',angle:'Rotation °',tilt:'Tilt θ',mix:'Random %',cutoff:'Percentile',count:'Simulated N',limit:'Drawn paths'}
function sweepKeys(){
 if(gbm)return [...gbKeys(),...(gb3d()?['yaw']:[]),...(gbSim()?['limit','count']:[])]
 const keys=gir?['tilt','T']:ref?['x','T','angle']:['T','mu','s']
 if(gir&&!mode&&$('selection').value==='hybrid'&&($('criterion').value==='bars'||$('weight').value!=='equal'))keys.push('mix','cutoff')
 if((gir&&mode===1)||(!ref&&!gir&&mode!==1))keys.push('yaw')
 if(!$('limitLabel').hidden&&!(ref&&mode))keys.push('limit')
 if(!(gir&&mode===1)&&!(!ref&&!gir&&mode===2))keys.push('count')
 return keys
}
function bounds(k){
 return ({yaw:[-180,180],mix:[0,100],cutoff:[0,100],count:[1,10000000],limit:[1,1000],angle:[0,180]})[k]||spec[k].slice(1,3)
}
function sweepValue(k){
 if(k==='yaw')return yaw*180/Math.PI
 if(k==='mix')return 100-Number($('mix').value)
 if(k==='cutoff')return cutoffUnits()/1000
 return k==='count'?N:k==='limit'?limit:k==='angle'?theta:v[k]
}
function customRange(k){
 const r=flight?.rows[k]
 return r?[r.lo,r.hi]:[v[k],v[k]]
}
function renderComposer(){
 const keys=sweepKeys()
 planId=viewKey()
 if(!sweepPlans.has(planId))sweepPlans.set(planId,newPlan())
 const plan=sweepPlans.get(planId)
 fillTracks(keys,plan)
 sweepMenu()
}
function fillTracks(keys,plan){
 $('duration').value=plan.secs
 $('tracks').innerHTML=keys.map((k,i)=>{
  const [min,max]=bounds(k),label=sweepNames[k],integer=['count','limit','angle','mix'].includes(k)
  const [lo,hi]=({T:gir&&!mode?[2.5,3]:[min,max],mix:[15,95],cutoff:[90,99.99],count:[100,1000000],limit:[25,500]})[k]||[min,max]
  const r=plan[k]??={lo,hi,on:false,cycles:gir&&!mode?(k==='tilt'?3:k==='mix'?2:1):1}
  const field=(key,title)=>'<input aria-label="'+label+' '+title+'" type=number required data-field="'+key+'" min="'+min+'" max="'+max+'" step="'+(integer?1:.001)+'" value="'+Number(r[key])+'">'
  return '<div class=track data-key="'+k+'"><label><input type=checkbox data-field=on '+(r.on?'checked':'')+'>'+label+'</label><span class=trackValue></span>'+field('lo','minimum')+field('hi','maximum')+(k==='count'?'<span>Log</span>':'<input type=number aria-label="'+label+' cycles" data-field=cycles min=1 max=12 step=1 required value="'+Number(r.cycles)+'">')+'</div>'
 }).join('')
 trackReadouts=[...$('tracks').children].map(r=>[r.dataset.key,r.querySelector('.trackValue')])
 updateTrackValues()
 $('composerHint').textContent='Axes fit the full loop before playback. Unchecked inputs stay fixed.'
}
let trackReadouts=[]
function updateTrackValues(){
 for(const [k,out] of trackReadouts){
  const z=sweepValue(k)
  const text=k==='count'?z.toLocaleString('en-US'):axisNumber(z)
  put(out,text+(['yaw','angle'].includes(k)?'°':['mix','cutoff'].includes(k)?'%':''))
 }
}
function editPlan(e){
 const el=e.target,k=el.closest('.track')?.dataset.key,plan=sweepPlans.get(planId)
 if(k)plan[k][el.dataset.field]=el.type==='checkbox'?el.checked:el.value
 else if(el.id==='duration')plan.secs=el.value
 markDraft()
 if(flight){stop();syncAction();queueDraw()}
 put($('composerHint'),'Press Play to apply your ranges.')
}
function clearFlight(){
 flight=null;flightRunning=false
 put($('composerHint'),'Axes fit the full loop before playback. Unchecked inputs stay fixed.')
 put($('customPlay'),'▶ Play custom sweep')
 if($('mix'))$('mix').step=1
}
function readSweepRows(){
  const rows={},duration=$('duration')
  if(!duration.reportValidity())return
  for(const row of $('tracks').children){
   const [on,low,high,cycles]=row.querySelectorAll('input')
   if(!on.checked)continue
   if(!low.reportValidity()||!high.reportValidity()||(cycles&&!cycles.reportValidity()))return
   const k=row.dataset.key,lo=+low.value,hi=+high.value
   if(lo>=hi){put($('composerHint'),sweepNames[k]+' needs a maximum above its minimum.');high.focus();return}
   const ratio=Math.min(1,Math.max(0,(sweepValue(k)-lo)/(hi-lo)))
   rows[k]={lo,hi,cycles:cycles?+cycles.value:1,phase:Math.acos(2*ratio-1)}
  }
  if(!Object.keys(rows).length){put($('composerHint'),'Select at least one variable.');return}
  return rows
}
function prepareFlight(rows){
  const duration=$('duration')
  flight={rows,period:+duration.value*1000,time:0}
  if(gbm)gbFrozen=null
  flight.fit=planFrame(flight)
  if(gbm?gb3d():gir?mode===1:!ref&&mode!==1){
   zoom=1;panX=panY=0
  }
  labelLayout=null
  const span=flight.fit.horizon
  const hint=gbm?(mode===4?'0.02–':'0–')+axisNumber(span)+(span===1?' year':' years'):'T up to '+axisNumber(span)
  put($('composerHint'),'Fitted to the full loop · '+hint)
  lockedPath=null;layer=sweepCache=null
  if(rows.count){requestNumber++;$('building').hidden=true}
  if(rows.mix)$('mix').step=1
  if(rows.count)stream=null
}
function toggleFlight(){
 if(flightRunning){
  flightRunning=false;cancelAnimationFrame(timer);timer=null
  put($('customPlay'),'▶ Resume custom sweep');draw();syncAction();return
 }
 if(!flight){
  const rows=readSweepRows()
  if(!rows)return
  stop()
  prepareFlight(rows)
 }
 const f=flight,run=++generation
 flightRunning=true
 put($('customPlay'),'Ⅱ Pause custom sweep');syncAction()
 let previous=performance.now()
 function tick(now){
  if(!flightRunning||generation!==run)return
  const dt=Math.min(100,Math.max(0,now-previous))*speed()
  previous=now
  const progress=f.time/f.period
  if(f.rows.count){
   const {lo,hi}=f.rows.count
   const size=Math.round(lo*Math.pow(hi/lo,progress))
   if(size<=prefixSize)loadPrefix(size,seed)
   else{
    if(!stream||stream.seed!==seed||stream.size>size)stream=sampleStream(seed)
    const until=performance.now()+8
    do{stream.extend(Math.min(size,stream.size+32768))}while(stream.size<size&&performance.now()<until)
    if(stream.size<size){timer=requestAnimationFrame(tick);return}
    stream.commit()
   }
   $('count').value=N
   for(const b of $('sizes').children)b.setAttribute('aria-pressed',String(+b.dataset.size===N))
  }
  const sign=Math.sign(v.x)
  for(const [k,r] of Object.entries(f.rows)){
   if(k==='count')continue
   const z=sweepPosition(r,progress)
   if(k==='mix')$('mix').value=100-Math.round(z)
   else if(k==='cutoff'){
    f.percentile=Math.round(z*1000)
    const tail=100-z,dec=Math.min(3,Math.floor(Math.log10(100/Math.max(.001,tail))))
    $('cutoff').value=tail<.0005?361:Math.round(90*dec+100-tail*10**dec)
   }
   else if(k==='yaw')yaw=z*Math.PI/180+(f.orbitOffset||0)
   else if(k==='angle')theta=z
   else if(k==='limit')$('limit').value=limit=Math.round(z)
   else $(k).value=v[k]=z
  }
  if(ref&&sign!==Math.sign(v.x))barrierText()
  if(f.rows.mix||f.rows.cutoff)syncMix()
  timer=requestAnimationFrame(tick)
  draw()
  f.time=progress>=1?0:Math.min(f.period,f.time+dt)
 }
 tick(previous)
}
function flightLabel(){
 const names={yaw:'Orbit',mix:'Random',count:'N',cutoff:'P',angle:'Rotation',limit:'Draw',...gbLabels,tilt:'θ',T:'T',x:'x',mu:'μ',s:'σ'}
 const widths={count:10,limit:5,cutoff:6,mix:3,yaw:7,angle:6}
 return Object.keys(flight.rows).map(k=>{
  const value=sweepValue(k)
  const text=['count','limit','mix'].includes(k)?value.toLocaleString('en-US'):k==='cutoff'?String(value):fmt(value)
  const [lo,hi]=bounds(k)
  const width=widths[k]||Math.max(fmt(lo).length,fmt(hi).length)
  return names[k]+' '+text.padStart(width,' ')+(k==='mix'?'%':'')
 }).join(' · ')
}
function initComposer(){
 $('tracks').oninput=$('duration').oninput=editPlan
 $('sweepChoice').onchange=chooseSweep
 $('reloadSweep').onclick=chooseSweep
 $('saveSweep').onclick=saveSweep
 $('removeSweep').onclick=deleteSweep
 $('sweepName').onkeydown=e=>{if(e.key==='Enter')saveSweep()}
 $('customPlay').onclick=toggleFlight
 $('composer').ontoggle=()=>{
  pausedTime=false
  if(flight&&!$('composer').open){stop();queueDraw()}
  if($('composer').open&&(timer||anim||barrierAnim)&&!flight){stop();queueDraw()}
  if($('composer').open)updateTrackValues()
  syncAction()
 }
}

// Tracks are [minimum, maximum, cycles, starting value]. Each view's theme is its initial default.
const looks={
 b0:['Northern lights','Aurora',32,{T:[1.6,3,1,2.95],mu:[-.94,.94,2,-.6],s:[.48,1.28,3,.72],yaw:[-28,48,1,35]},240],
 b1:['Solar flare','Solar',23,{T:[2.25,3,1,2.6],mu:[-1,1,2,-.9],s:[.3,1.55,3,.45],limit:[55,330,1,300]},300],
 b2:['Silver tide','Silver',30,{T:[1.8,3,1,2.9],mu:[-.9,.9,2,.6],s:[.45,1.45,2,.46],yaw:[-52,52,1,28]}],
 r0:['Crossfire','Pulse',28,{x:[-2.25,2.25,2,1.85],T:[2,3,1,2.9],angle:[0,180,3,0]},135],
 r1:['Mirror arc','Dusk',15,{angle:[0,180,1,0]},1],
 g0:['Migration of probability','Ice',36,{tilt:[-3,3,3,2.2],T:[2.5,3,1,2.817],mix:[15,95,2,55]},150],
 g1:['Twin currents','Neon',32,{tilt:[-2.6,2.6,2,-2.1],T:[2.1,3,1,2.85],yaw:[-39,50,1,26]}],
 g2:['Parallel worlds','Tide',26,{tilt:[-2.1,2.1,2,1.5],T:[1.25,2.7,1,2.35]},170]
}
function newPlan(secs=looks[planId][2],tracks=looks[planId][3]){
 const plan={secs}
 for(const [k,[lo,hi,cycles]] of Object.entries(tracks))plan[k]={on:true,lo,hi,cycles}
 return plan
}
// Every studio preset has a deterministic first frame. Install the view
// defaults first, then the specified starting values for its moving inputs.
function setupPreset(tracks,original){
 const [,theme,,,drawn]=looks[planId]
 $('speed').value=$('quickSpeed').value='1'
 $('limit').value=limit=drawn||150
 theta=0
 gbProgress=true
 if(gbm){
  gbPreset()
  $('pick').value='years'
 }else{
  resetCamera()
  const keys=gir?['tilt','T']:ref?['T','x']:['T','mu','s']
  for(const key of keys)$(key).value=v[key]=defaults[key]
  $('pick').value=keys[0]
 }
 if(gir){
  if(!mode){
   $('selection').value='hybrid';$('criterion').value='bars'
   $('weight').value='dynamic';$('cutoff').value=original?333:330
  }
  if(mode===1)$('surface').value=original?'both':'diff'
  if(mode===2)$('route').value=original?'split':'separate'
  syncGView()
 }
 if(ref&&mode){
  $('T').value=v.T=original?2.8:1.8
  $('x').value=v.x=original?.65:-.55
 }
 for(const [k,[lo,hi,,start]] of Object.entries(tracks)){
  const z=start??(lo+hi)/2
  if(k==='yaw')yaw=z*Math.PI/180
  else if(k==='angle')theta=z
  else if(k==='mix')$('mix').value=100-z
  else if(k==='limit')$('limit').value=limit=z
  else $(k).value=v[k]=z
 }
 gbTimeControls()
 if(gbm)gbLesson()
 else studioLesson()
 if(ref)barrierText()
 if(gir)syncMix()
 const camera=gbm?gb3d():gir?mode===1:!ref&&mode!==1
 canvas.style.cursor=camera?'grab':'default'
 applyTheme(themes.find(t=>t[0]===theme)||themes[0])
 requestNumber++;stream=null;$('building').hidden=true
 loadPrefix(10000,637);$('count').value=N
 for(const b of $('sizes').children)b.setAttribute('aria-pressed',String(+b.dataset.size===N))
}
