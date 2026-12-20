// Browser inference with fixed-camera features. No packages or external requests.
const width=320, height=180, pixels=width*height
const canvas=document.createElement('canvas')
canvas.width=width;canvas.height=height
const ctx=canvas.getContext('2d',{willReadFrequently:true})
async function decode(url){
 const im=new Image()
 im.src=url
 await im.decode()
 ctx.drawImage(im,0,0)
 return ctx.getImageData(0,0,width,height)
}
function luma(frame){
 const y=new Float32Array(pixels), a=frame.data
 for(let i=0;i<pixels;i++){
  let j=i*4
  y[i]=Math.round(.299*a[j]+.587*a[j+1]+.114*a[j+2])
 }
 return y
}
function compensate(raw){
 if(!raw||Math.min(...raw)<.02)return {input:raw,applied:false}
 const x=calibration.centers,y=raw.map(Math.log)
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length
 const mx=mean(x),my=mean(y)
 const slope=mean(x.map((v,i)=>(v-mx)*(y[i]-my)))/mean(x.map(v=>(v-mx)**2))
 const offset=my-slope*mx,gain=Math.exp(offset)
 const err=Math.max(...x.map((v,i)=>Math.abs(y[i]-offset-slope*v)))
 const applied=gain>=.45&&gain<=.85&&slope<-.05&&slope>=-4&&err<.12
 return {input:applied?raw.map(v=>v/gain):raw,applied,gain}
}
function predict(features){
 const dot=(v,w,b)=>w.reduce((s,row,i)=>[...s,row.reduce((a,t,k)=>a+t*v[k],b[i])],[])
 const m=calibration.model, x=features.map((t,i)=>(t-m.mean[i])/m.std[i])
 const h=dot(x,m.w1,m.b1).map(Math.tanh)
 const out=dot(h,m.w2,m.b2)
 return m.classes[out.indexOf(Math.max(...out))]
}
const median=arr=>{
 arr.sort((a,b)=>a-b)
 return (arr[Math.floor(arr.length/2)]+arr[Math.floor((arr.length-1)/2)])/2
}
const round=x=>Math.round(x*1000)/1000
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
function clippedRegion(original,frame){
 const a=luma(original),b=luma(frame)
 let severe=0, total=0
 for(let y=0;y<height;y+=30)for(let x=0;x<width;x+=40){
  let change=0
  for(let j=y;j<y+30;j++)for(let k=x;k<x+40;k++){
   const i=j*width+k
   change+=Number(b[i]<5||b[i]>250)-Number(a[i]<5||a[i]>250)
  }
  if(change>.88*1200)severe++
  total+=Math.max(0,change)
 }
 return severe>=3||total>.14*pixels
}
function measure(frame){
 const y=luma(frame)
 let sum=0,sum2=0
 for(const t of y){sum+=t;sum2+=t*t}
 const mean=sum/pixels
 if(Math.sqrt(Math.max(0,sum2/pixels-mean*mean))<3||mean<12||mean>249)
    return {reason:'uniform or obscured lens'}
 const ratios=calibration.groups.map(band=>median(band.map(([i,dy,dx])=>{
   const gy=i<pixels-width?y[i+width]-y[i]:0
   const gx=(i+1)%width?y[i+1]-y[i]:0
   return (gy*dy+gx*dx)/(dy*dy+dx*dx)
 }))).map(x=>Math.min(1.3,Math.max(x,0)))
 if(ratios[0]<.18)return {reason:'near features missing or misaligned'}
 if(Math.max(...ratios)-Math.min(...ratios)<.1&&Math.max(...ratios)<.73)
    return {reason:'uniform loss of contrast'}
 if(Math.max(ratios[1],ratios[2])>ratios[0]+.19)return {reason:'inconsistent depth evidence'}
 return {ratios,reason:'usable'}
}
function synthesize(original,z,density){
 const a=original.data,frame=ctx.createImageData(width,height)
 for(let i=0;i<pixels;i++){
  const t=Math.exp(-3.2*density*z[i])
  for(let k=4*i;k<4*i+3;k++)frame.data[k]=Math.floor(a[k]*t+226*(1-t))
  frame.data[4*i+3]=255
 }
 return frame
}
const setup=(async()=>{
 const original=await decode(calibration.reference)
 const map=await decode(calibration.depth)
 const z=Float64Array.from(luma(map),v=>v/255)
 const blur=await decode(calibration.blur)
 const blocked=ctx.createImageData(width,height)
 for(let i=3;i<blocked.data.length;i+=4)blocked.data[i]=255
 return {original,z,blur,blocked}
})()
let preview=null
async function post(path,data){
 if(path==='approve'){
  if(!preview||data.incident!==preview.key||Date.now()>=preview.expires||![15,30].includes(data.delay_minutes))
    throw Error('Refresh the camera before review')
  const d=data.delay_minutes
  preview=null
  return {message:'Pickup delayed by '+d+' minutes.',hindi:'स्कूल बस '+d+' मिनट देर से आएगी।'}
 }
 const {original,z,blur,blocked}=await setup
 const frame=data.scenario==='blocked'?blocked:data.scenario==='blur'?blur:
      synthesize(original,z,['fog','partial','glare','dim'].includes(data.scenario)?data.density:0)
 if(['partial','glare','dim'].includes(data.scenario)){
  for(let i=0;i<pixels;i++){
   const factor=data.scenario==='dim'?.65:data.scenario==='glare'?1.3:(i%width<=106?0:1)
   for(let c=i*4;c<i*4+3;c++)frame.data[c]=Math.floor(frame.data[c]*factor)
  }
 }
 ctx.putImageData(frame,0,0)
 const age=data.scenario==='stale'?120:0
 const evidence=age>90?{reason:'stale frame'}:clippedRegion(original,frame)?{reason:'new black or saturated regions'}:measure(frame)
 const retention=(evidence.ratios||[]).map(round)
 const lighting=compensate(evidence.ratios)
 let status=evidence.ratios?predict(lighting.input):'UNKNOWN', reason=evidence.reason
 const trace=[{tool:'check_camera',result:{reason,age_seconds:age}}]
 let affected=[]
 if(status==='AMBER'||status==='RED'){
  const adjusted=lighting.input.map(round)
  const center=adjusted.reduce((a,b)=>a+b,0)/3
  const uniform=dist(adjusted,[center,center,center])
  const residuals=calibration.templates.map(t=>dist(adjusted,t))
  const error=Math.min(...residuals), fit=residuals.indexOf(error)/10
  trace.push({tool:'test_haze',result:{lighting,depth_error:round(error),uniform_error:round(uniform)}})
  if(error+.04>=uniform||error>=.22){status='UNKNOWN';reason='Ambiguous depth pattern'}
  else{
   const rows=calibration.routes.filter(row=>row.segments.includes('S1'))
   affected=rows.map(r=>r.id)
   trace.push({tool:'trace_routes',result:{buses:affected,stop_visits:rows.reduce((s,r)=>s+r.stops.length,0)}})
   const alt=measure(synthesize(original,z,fit/2))
   trace.push({tool:'check_alternative',result:{simulated_status:alt.ratios?predict(alt.ratios):'UNKNOWN'}})
  }
 }
 const action=status==='UNKNOWN'?'VERIFY_CAMERA':affected.length?'REQUEST_REVIEW':'MONITOR'
 preview=affected.length?{key:String(n),expires:Date.now()+300000}:null
 return {status,reason,action,affected,trace,retention,planner:'Browser inference · local policy',
    incident:String(n),reference:calibration.reference,depth:calibration.depth,image:canvas.toDataURL()}
}
