// Extra draws use the exact endpoint and conditional one-sided bridge laws.
const prefixSize=10000, resolution=16384
let extra=null,requestNumber=0
let stream=null,prefix=null
function sampleStream(nextSeed){
 const cells=16*resolution,counts=new Uint32Array(cells),sums=new Float64Array(cells)
 const upper=new Uint32Array(cells/2),lower=new Uint32Array(cells/2)
 const hist=new Uint32Array(60)
 let state=(nextSeed^0x832af93d)>>>0
 function random(){
  state=(state+0x6D2B79F5)>>>0
  let t=Math.imul(state^(state>>>15),1|state)
  t^=t+Math.imul(t^(t>>>7),61|t)
  return (((t^(t>>>14))>>>0)+.5)/4294967296
 }
 let sum=0,squares=0,done=prefixSize
 function add(b){
  const spread=Math.sqrt(b*b-2*Math.log(random()))
  const index=Math.floor((b+8)*resolution)
  counts[index]++;sums[index]+=b
  upper[Math.floor((spread+b)*resolution/2)]++
  lower[Math.floor((spread-b)*resolution/2)]++
  sum+=b;squares+=b*b
  const k=Math.floor((b+4)*7.5)
  if(k>=0&&k<60)hist[k]++
  done++
 }
 let spare=null
 function extend(size){
  if(done<size&&spare!==null){add(spare);spare=null}
  while(done<size){
   const radius=Math.sqrt(-2*Math.log(random())),angle=2*Math.PI*random()
   add(radius*Math.cos(angle))
   spare=radius*Math.sin(angle)
   if(done<size){add(spare);spare=null}
  }
 }
 const freq=new Uint32Array(prefixSize+cells)
 freq.fill(1,0,prefixSize)
 const tails=[upper,lower,counts].map(a=>new Uint32Array(a.length))
 function commit(){
  loadPrefix(prefixSize,nextSeed)
  const baseMean=zMean*prefixSize,baseSquares=(zVar+zMean*zMean)*prefixSize
  N=done;zMean=(sum+baseMean)/N;zVar=(squares+baseSquares)/N-zMean*zMean
  for(let i=0;i<cells;i++)if(counts[i]){
   freq[ends.length]=counts[i]
   ends.push(sums[i]/counts[i])
  }
  // Preserve the raw bucket counts for the next incremental extension.
  for(const [j,arr] of [upper,lower,counts].entries()){
   let total=0
   for(let i=arr.length-1;i>=0;i--)tails[j][i]=total+=arr[i]
  }
  extra={freq,upper:tails[0],lower:tails[1],counts:tails[2],hist:hist.slice()}
 }
 return {seed:nextSeed,get size(){return done},extend,commit}
}
function loadPrefix(size,nextSeed){
 if(prefix?.seed!==nextSeed){
  seed=nextSeed;N=prefixSize;simulate()
  prefix={seed,ends:ends.slice(),paths:paths.slice(),maxima:maxima.slice(),minima:minima.slice()}
 }
 seed=nextSeed;N=size;extra=null
 const drawn=Math.min(1000,size)
 paths.length=drawn;ends.length=maxima.length=minima.length=size
 let sum=0,ss=0
 for(let i=0;i<size;i++){
  if(i<drawn)paths[i]=prefix.paths[i]
  const b=ends[i]=prefix.ends[i]
  maxima[i]=prefix.maxima[i];minima[i]=prefix.minima[i]
  sum+=b;ss+=b*b
 }
 zMean=sum/N;zVar=ss/N-zMean*zMean
 lockedPath=null;layer=sweepCache=null
}
function requestSample(size,nextSeed){
 const request=++requestNumber
 $('count').value=size
 $('building').hidden=true
 if(size<=prefixSize){loadPrefix(size,nextSeed);draw();return}
 // Keep pending work separate from the visible sample.
 const batch=sampleStream(nextSeed)
 function chunk(){
  if(request!==requestNumber)return
  const deadline=performance.now()+9
  do{batch.extend(Math.min(size,batch.size+32768))}while(batch.size<size&&performance.now()<deadline)
  if(batch.size<size){
   put($('building'),'Preparing '+size.toLocaleString('en-US')+' · '+Math.floor(100*batch.size/size)+'%')
   setTimeout(chunk,0);return
  }
  stream=batch;stream.commit()
  lockedPath=null;layer=sweepCache=null
  $('building').hidden=true
  draw()
 }
 $('building').hidden=false
 put($('building'),'Preparing '+size.toLocaleString('en-US')+'…')
 setTimeout(chunk,0)
}
function extraTails(z,negative){
 const k=Math.round(z*resolution),mid=8*resolution
 const hit=(negative?extra.lower:extra.upper)[k]||0
 const beyond=negative?N-prefixSize-extra.counts[mid-k]:(extra.counts[mid+k]||0)
 return [hit,beyond]
}

let counting=false
const countHint='100 → 10M · Log scale · Same draws, fixed parameters.'
function sweepCount(){
 if(counting){stop();draw();return}
 stop()
 requestNumber++
 $('building').hidden=true
 theta=0
 // Sweep only the sample size. The active view belongs to the user.
 const max=Number($('count').max)
 let start=N>=max?100:N
 if(start<=prefixSize)loadPrefix(start,seed)
 if(stream?.seed!==seed||stream.size!==Math.max(prefixSize,start))stream=sampleStream(seed)
 const run=++generation
 counting=true
 let previous=performance.now(),position=Math.log10(start);
 $(ref?'countPlay':'play').textContent='Ⅱ　Pause'
 function tick(now){
  if(run!==generation)return
  position=Math.min(7,position+Math.max(0,Math.min(80,now-previous))*speed()/3200)
  previous=now
  const size=Math.round(10**position)
  if(size<=prefixSize)loadPrefix(size,seed)
  else{
   const until=performance.now()+8
   do{stream.extend(Math.min(size,stream.size+32768))}while(stream.size<size&&performance.now()<until)
   stream.commit()
  }
  $('count').value=N
  for(const b of $('sizes').children)b.setAttribute('aria-pressed',String(+b.dataset.size===N))
  if(N>=max)stop()
  else timer=requestAnimationFrame(tick)
  draw()
 }
 timer=requestAnimationFrame(tick)
}
