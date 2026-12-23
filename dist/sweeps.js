// Additional studio sweeps inherit the view’s initial settings.
const alternatives={
 b0:['Drift fan',24,{T:[.7,2,1,2],mu:[-.85,.85,2,.75]}],
 b1:['Breathing paths',20,{T:[.35,1.5,1,1.4],s:[.35,1.2,2,.7]}],
 b2:['Density waves',26,{T:[.5,2.2,1,2.2],s:[.25,1.4,2,.28]}],
 r0:['Moving barrier',22,{x:[-1.2,1.2,2,1],T:[.6,1.6,1,1.6]}],
 r1:['Slow reflection',26,{angle:[0,180,1,0]}],
 g0:['Tilt + T + random share',36,{tilt:[-3,3,3,2.35],T:[2.5,3,1,2.85],mix:[15,95,2,70]}],
 g1:['Crossing densities',24,{tilt:[-1.8,1.8,2,-1.6],T:[.8,2,1,2]}],
 g2:['Changing drift',22,{tilt:[-1.5,1.5,2,-1.35],T:[.35,1.8,1,1.8]}],
 m0:['First year',18,{years:[.02,1,1,1]}],
 m1:['Opening bell',24,{years:[.06,1.5,1,1.45],vol:[.16,.55,2,.2]}],
 m2:['Compounding',24,{years:[.15,2.25,1,2.2]}],
 m3:['A year to expiry',18,{years:[.02,1,1,1]}],
 m4:['Closing in on expiry',20,{years:[.02,1,1,1],vol:[.16,.45,2,.23]}]
}
const sweepChoices=new Map(),draftPlans=new Map()
function resetSweepPlan(key){
 sweepChoices.delete(key);draftPlans.delete(key);sweepPlans.delete(key)
}
function savedSweeps(){
 try{
  const items=JSON.parse(localStorage.getItem('studio.sweeps.v1.'+planId)||'[]')
  return Array.isArray(items)?items.filter(x=>x?.plan&&typeof x.name==='string'):[]
 }catch{return []}
}
function writeSweeps(items){
 try{localStorage.setItem('studio.sweeps.v1.'+planId,JSON.stringify(items));return true}
 catch{put($('saveNote'),'Device storage unavailable. Your settings remain in this tab.');return false}
}
function sweepMenu(){
 const select=$('sweepChoice'),items=savedSweeps()
 select.replaceChildren(new Option('My ranges','draft'))
 const group=(label,entries)=>{
  const list=document.createElement('optgroup');list.label=label
  for(const [name,id] of entries)list.append(new Option(name,id))
  select.append(list)
 }
 group('Studio',[[looks[planId][0],'studio'],[alternatives[planId][0],'alternate']])
 if(items.length)group('Saved on this device',items.map(x=>[x.name,x.id]))
 select.value=sweepChoices.get(planId)||'draft'
 if(!select.value)select.value='draft'
 $('sweepName').value=''
 put($('saveNote'),'Save ranges, cycles and duration on this device.')
 updateLookInfo()
}
function updateLookInfo(){
 const id=$('sweepChoice').value
 const saved=id.startsWith('saved-')
 $('reloadSweep').hidden=id==='draft'
 $('removeSweep').hidden=!saved
 put($('removeSweep'),'Delete sweep')
 put($('sweepBadge'),id==='draft'?'Presets & ranges':$('sweepChoice').selectedOptions[0]?.textContent||'')
 const title=planId==='g0'&&id==='studio'?'Dynamic lighting · P99.963':planId==='g2'&&id==='studio'?'Paired paths':$('themeName').textContent
 put($('lookInfo'),title+' · '+$('duration').value+' s at 1×')
}
function markDraft(){
 sweepChoices.delete(planId);draftPlans.delete(planId)
 $('sweepChoice').value='draft'
 updateLookInfo()
}
function chooseSweep(){
 const id=$('sweepChoice').value
 if(!sweepChoices.has(planId))draftPlans.set(planId,sweepPlans.get(planId))
 stop()
 let plan
 if(id==='draft'){
  plan=draftPlans.get(planId)||newPlan();draftPlans.delete(planId);sweepChoices.delete(planId)
 }else{
  if(id==='studio'||id==='alternate'){
   const [,,secs,tracks]=looks[planId],alt=alternatives[planId]
   plan=id==='studio'?newPlan(secs,tracks):newPlan(alt[1],alt[2])
   setupPreset(id==='studio'?tracks:alt[2],id==='studio')
  }else{
   const item=savedSweeps().find(x=>x.id===id)
   if(!item){sweepMenu();return}
   plan=item.plan
  }
  sweepChoices.set(planId,id)
 }
 // A saved random-share sweep needs the sampling controls to be available.
 if(gir&&!mode&&(plan.mix?.on||plan.cutoff?.on)&&!sweepKeys().includes('mix')){
  $('selection').value='hybrid';$('criterion').value='bars';syncGView()
 }
 if(planId==='g2'&&plan.limit?.on){$('route').value='split';syncGView()}
 if(gbm)gbFrozen=null
 sweepPlans.set(planId,plan)
 renderComposer()
 if(id==='studio'||id==='alternate'){
  const rows=readSweepRows()
  if(rows)prepareFlight(rows)
 }
 syncAction();draw()
}
function saveSweep(){
 const name=$('sweepName').value.trim()
 if(!name){put($('saveNote'),'Enter a name for this sweep.');$('sweepName').focus();return}
 if(!readSweepRows())return
 const items=savedSweeps()
 if(items.some(x=>x.name.toLowerCase()===name.toLowerCase())){
  put($('saveNote'),'Choose a different name to keep both sweeps.');return
 }
 const id='saved-'+Date.now()
 const plan=structuredClone(sweepPlans.get(planId))
 for(const k in plan)if(k!=='secs'&&!sweepKeys().includes(k))delete plan[k]
 items.unshift({id,name,plan})
 if(!writeSweeps(items))return
 if(!sweepChoices.has(planId))draftPlans.set(planId,sweepPlans.get(planId))
 sweepPlans.set(planId,plan);sweepChoices.set(planId,id)
 sweepMenu();put($('saveNote'),'Saved on this device.')
}
function deleteSweep(){
 const btn=$('removeSweep'),id=$('sweepChoice').value
 if(!id.startsWith('saved-'))return
 if(btn.textContent!=='Confirm deletion'){put(btn,'Confirm deletion');return}
 if(!writeSweeps(savedSweeps().filter(x=>x.id!==id)))return
 markDraft();sweepMenu();put($('saveNote'),'Removed from saved sweeps. The ranges are still editable.')
}
