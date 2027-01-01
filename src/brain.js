// Two independent regressors per individual. Dense tanh layer, linear outputs.
// No shared weights, framework, online service, or engine-specific serialization.
export const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v))
export function random(w){
  let a=w.seed=(Math.imul(w.seed,1664525)+1013904223)>>>0
  return a/4294967296
}
export const FEATURE_COUNT=27
function net(w,width,count){
  const row=(n,k)=>[...Array(n)].map(()=>k*(random(w)*2-1))
  return {a:Array.from({length:width},()=>row(FEATURE_COUNT,.19)), b:Array.from({length:count},()=>row(width,.09)), bias:row(count,0)}
}
export function brain(w,width){
  return {q:net(w,width,1),world:net(w,width,6),updates:0,dreams:0,loss:0,buffer:[],lastDream:null}
}
function product(xs,ys){let v=0;for(let i=0;i<xs.length;i++)v+=xs[i]*ys[i];return v}
function pass(net,x){
  const h=net.a.map(a=>Math.tanh(product(a,x)))
  return {h,out:net.b.map((b,i)=>net.bias[i]+product(b,h))}
}
function fit(n,x,y,lr){
  const {h,out}=pass(n,x)
  const err=out.map((v,j)=>clamp(y[j]-v,-1.5,1.5))
  for(let i=0;i<h.length;i++){
    let g=0
    for(let j=0;j<out.length;j++)g+=err[j]*n.b[j][i]
    g*=lr*(1-h[i]*h[i])
    for(let k=0;k<x.length;k++) n.a[i][k]=clamp(n.a[i][k]+g*x[k],-3,3)
  }
  for(let j=0;j<out.length;j++){
    n.bias[j]=clamp(n.bias[j]+lr*err[j],-3,3)
    for(let i=0;i<h.length;i++)n.b[j][i]=clamp(n.b[j][i]+lr*err[j]*h[i],-3,3)
  }
  return err[0]
}
export function prediction(a,x){
  const q=pass(a.nn.q,x).out[0]
  // Predict reward, changes in hunger, fatigue and contact need, successful movement, contact.
  const model=pass(a.nn.world,x).out
  const utility=model[0]-.18*(model[1]+model[2]+model[3])+.04*model[4]
  return {q,model,value:clamp(q,-2,2)+a.mind.plan*clamp(utility,-1,1)}
}
export function train(a,sample,scale=1){
  const {x,y,after}=sample
  const {rate,gamma}=a.mind
  let best=-Infinity
  if(gamma>0)for(const v of after)best=Math.max(best,pass(a.nn.q,v).out[0])
  const target=y[0]+(Number.isFinite(best)?gamma*clamp(best,-1,1.6):0)
  const lr=rate*scale
  fit(a.nn.q,x,[target],lr)
  let err=fit(a.nn.world,x,y,lr)
  a.nn.loss=.96*a.nn.loss+.04*Math.abs(err)
}
export function update(w,a,e,asleep){
  if(!a.mind.learn)return
  const nn=a.nn
  train(a,e)
  nn.updates++
  nn.buffer.push(e)
  while(nn.buffer.length>a.mind.memory)nn.buffer.shift()
  if(!asleep||!a.mind.dream)return
  // Sleep replays a real transition; the alternative is an estimate, not a newly observed reward.
  let v=nn.buffer.map(s=>.15+Math.abs(s.y[0]))
  let u=random(w)*v.reduce((x,y)=>x+y,0)
  const m=nn.buffer[v.findIndex(b=>(u-=b)<=0)]||e
  train(a,m,.55)
  nn.dreams++
  const others=m.alternatives.filter(c=>c.k!==m.action)
  const alt=others[Math.floor(random(w)*others.length)]
  nn.lastDream={tick:w.tick,source:m.tick,k:m.action,r:m.y[0],peer:m.peer,
    alternative:alt?{k:alt.k,r:prediction(a,alt.x).model[0]}:null}
}
