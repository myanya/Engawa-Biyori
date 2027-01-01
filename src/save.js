import {FEATURE_COUNT} from './brain.js'
import {W,H,types,create,pairKeys,leadIn,sense} from './sim.js'

// Parse into an independent world. The caller only commits after validation.
const valid=ok=>{if(!ok)throw Error('invalid save')}
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const integer=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max
const numeric=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max
const list=(x,n,max=n)=>Array.isArray(x)&&x.length>=n&&x.length<=max
const vector=(x,n)=>list(x,n)&&x.every(Number.isFinite)
const locationOK=o=>integer(o.x,0,W-1)&&integer(o.y,0,H-1)
const actorID=i=>integer(i,0,3)
const actionID=k=>integer(k,0,7)
const pairOf=p=>p.cat+'-'+p.man
const initiators=p=>list(p.by,1,2)&&new Set(p.by).size===p.by.length&&p.by.every(i=>i===p.cat||i===p.man)
const directions=['猫から','人から','同時に']

function checkActor(a,tick){
  const {nn,mind,body,traits,last}=a
  const width=nn.q.a.length
  valid([8,12,24,40].includes(width))
  for(const [net,n] of [[nn.q,1],[nn.world,6]]){
    valid(list(net.a,width)&&net.a.every(v=>vector(v,FEATURE_COUNT)))
    valid(list(net.b,n)&&net.b.every(v=>vector(v,width))&&vector(net.bias,n))
  }
  valid(integer(nn.updates,0,tick)&&integer(nn.dreams,0,nn.updates)&&Number.isFinite(nn.loss))
  valid(integer(mind.memory,4,64)&&integer(mind.vision,2,9)&&numeric(mind.rate,.001,.06)&&
    numeric(mind.gamma,0,.98)&&numeric(mind.plan,0,1.5)&&numeric(mind.temp,.04,.8))
  valid([mind.learn,mind.dream,body.adapt].every(v=>typeof v==='boolean'))
  valid([a.h,a.f,a.s,body.base,body.stress,traits.conflict].every(v=>numeric(v,0,1))&&
    numeric(traits.care,0,2)&&numeric(traits.desire,0,2)&&vector(body.habit,4))
  valid(integer(a.asleep,0,4)&&integer(a.contacts)&&integer(a.init)&&typeof a.label==='string')
  valid(record(a.memory)&&Object.values(a.memory).every(m=>locationOK(m)&&integer(m.t,0,tick)&&
    (m.id!=null?actorID(m.id):Object.prototype.hasOwnProperty.call(types,m.type))))
  if(last!==null)valid((last.peer===null||actorID(last.peer))&&vector(last.predicted,6)&&vector(last.previous,3)&&
    [last.reward,last.joy,last.conflict,last.food,last.rest,last.cost,last.tendency].every(Number.isFinite))
  valid(list(nn.buffer,0,mind.memory))
  for(const s of nn.buffer){
    valid(integer(s.tick,1,tick)&&actionID(s.action)&&(s.peer===null||actorID(s.peer))&&vector(s.x,FEATURE_COUNT)&&vector(s.y,6))
    valid(list(s.after,1,8)&&s.after.every(x=>vector(x,FEATURE_COUNT)))
    valid(list(s.alternatives,1,8)&&s.alternatives.every(c=>actionID(c.k)&&vector(c.x,FEATURE_COUNT)))
  }
  const d=nn.lastDream
  if(d!==null)valid(integer(d.tick,1,tick)&&integer(d.source,1,d.tick)&&actionID(d.k)&&Number.isFinite(d.r)&&
    (d.peer===null||actorID(d.peer))&&(d.alternative===null||actionID(d.alternative.k)&&Number.isFinite(d.alternative.r)))
}

function checkSenses(f){
  valid(list(f.senses,f.actors.length))
  for(const [id,o] of f.senses.entries()){
    valid(integer(o.vision,2,9)&&typeof o.manual==='boolean'&&list(o.reports,0))
    valid(list(o.memory,0,3)&&o.memory.every(m=>actorID(m.id)&&m.id!==id&&locationOK(m)&&integer(m.t,0,f.tick-1)))
    const a=f.actors[id]
    // Verify sight against the recorded board and radius, never the current settings.
    const actors=f.actors.slice()
    actors[id]={...a,mind:{vision:o.vision}}
    const obs=a.act===7?{seen:[],heard:[],smell:[]}:sense({actors,items:f.items},actors[id])
    valid(list(o.seen,obs.seen.length)&&obs.seen.every((b,i)=>b.id===o.seen[i]))
    valid(list(o.heard,obs.heard.length)&&obs.heard.every((h,i)=>h.x===o.heard[i].x&&h.y===o.heard[i].y))
    valid(list(o.smell,obs.smell.length)&&obs.smell.every((item,i)=>item===f.items[o.smell[i]]))
  }
}
function checkFrame(f,roster,keys,tick){
  valid(f.tick===tick&&tick>=0&&list(f.actors,roster.length))
  valid(f.actors.every((a,i)=>a.id===i&&a.cat===roster[i].cat&&a.name===roster[i].name&&
    locationOK(a)&&actionID(a.act)&&[1,-1].includes(a.face)))
  valid(list(f.items,0,W*H)&&f.items.every(o=>locationOK(o)&&Object.prototype.hasOwnProperty.call(types,o.type)))
  for(const group of [f.actors,f.items])valid(new Set(group.map(o=>o.x+W*o.y)).size===group.length)
  valid(list(f.pairs,0,keys.length)&&new Set(f.pairs.map(pairOf)).size===f.pairs.length)
  for(const p of f.pairs){
    valid(integer(p.cat,0,1)&&integer(p.man,2,3))
    const a=f.actors[p.cat],b=f.actors[p.man]
    valid(Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1)
    if(f.senses)valid(initiators(p))
  }
  if(f.senses!==undefined)checkSenses(f)
}

// v1 logged a "first" for each direction. Only the earliest of a complete
// set of those notes identifies the pair's first encounter unambiguously.
function migrateFirst(w,key){
  const [cat,man]=key.split('-').map(Number)
  const entries=w.events.filter(e=>e.type==='touch'&&e.ids.join('-')===key&&e.text.startsWith('初めて、'))
  const known=directions.filter(d=>w.counts[d+key]).length
  const e=entries.length===known?entries[entries.length-1]:null
  const by=e?(e.text.includes('同時に')?[cat,man]:[e.text.startsWith('初めて、'+w.actors[cat].name)?cat:man]):[]
  return {cat,man,by,t:e?.t??null,frames:[],legacy:true}
}
function checkScene(p,w,roster,keys){
  valid(integer(p.t,1,w.tick)&&list(p.frames,2,leadIn+1))
  if(p.ref!==undefined)valid(integer(p.ref.n,1,w.serial)&&integer(p.ref.branch,0,w.branch)&&p.frames[p.frames.length-1].senses)
  p.frames.forEach((f,i)=>checkFrame(f,roster,keys,p.t+1-p.frames.length+i))
  valid(p.frames[p.frames.length-1].pairs.some(o=>pairOf(o)===pairOf(p)))
}
function directionOf(p){
  valid(initiators(p))
  return directions[p.by.length===2?2:p.by[0]===p.cat?0:1]
}
function checkMoments(w,roster,keys){
  // The first approach is already in firsts. Up to two more directions and
  // one bodily change per participant can be recorded for each pair.
  valid(list(w.moments,0,keys.length*4))
  const seen=new Set(),turns=new Set()
  function claim(id){valid(!seen.has(id));seen.add(id)}
  for(const [key,p] of Object.entries(w.firsts)){
    if(p.t!==null)claim(directionOf(p)+key)
  }
  for(const p of w.moments){
    const key=pairOf(p),first=w.firsts[key]
    valid(integer(p.cat,0,1)&&integer(p.man,2,3)&&first&&integer(p.t,first.t??1,w.tick))
    checkScene(p,w,roster,keys)
    if(p.kind==='touch'){
      const q=directionOf(p)+key
      valid(w.counts[q]>0&&p.t!==first.t)
      claim(q)
      const when=key+'@'+p.t
      valid(!turns.has(when));turns.add(when)
    }else{
      valid(p.kind==='body'&&(p.subject===p.cat||p.subject===p.man))
      claim('body'+p.subject+'-'+key)
    }
  }
}
function checkAlbum(w,roster,keys){
  const legacy=w.format==='engawa-1'
  if(legacy){w.firsts={};w.trail=[]}
  if(legacy||w.format==='engawa-2')w.moments=[]
  valid(record(w.firsts)&&Object.keys(w.firsts).every(k=>keys.includes(k)))
  valid(list(w.trail,0,leadIn))
  w.trail.forEach((f,i)=>checkFrame(f,roster,keys,w.tick-w.trail.length+i))
  valid(record(w.counts)&&Object.keys(w.counts).every(q=>keys.some(k=>directions.some(d=>q===d+k))))
  let total=0
  for(const key of keys){
    const counts=directions.map(d=>w.counts[d+key]??0)
    valid(counts.every(n=>integer(n,0,w.tick)))
    const count=counts.reduce((sum,n)=>sum+n,0)
    total+=count
    if(legacy&&count)w.firsts[key]=migrateFirst(w,key)
    if(!count){valid(!Object.prototype.hasOwnProperty.call(w.firsts,key));continue}
    const p=w.firsts[key]
    valid(record(p)&&p.kind===undefined&&pairOf(p)===key&&actorID(p.cat)&&actorID(p.man))
    if(p.legacy===true){
      valid(list(p.frames,0))
      if(p.t===null){valid(list(p.by,0));continue}
    }else checkScene(p,w,roster,keys)
    valid(integer(p.t,1,w.tick)&&w.counts[directionOf(p)+key]>0)
  }
  valid(w.catch===total)
  checkMoments(w,roster,keys)
  w.format='engawa-4'
}
function checkEvent(e,w,roster,keys){
  valid(integer(e.n,1,w.serial)&&integer(e.t,0,w.tick)&&typeof e.text==='string'&&
    ['start','touch','sleep','food','edit','hide','body'].includes(e.type)&&list(e.ids,0,4)&&e.ids.every(actorID))
  if(e.branch===undefined&&e.frame===undefined)return // Old diary text without observations.
  valid(integer(e.branch,0,w.branch)&&e.frame?.senses)
  if(e.spot!==undefined)valid(locationOK(e.spot))
  if(e.noise!==undefined)valid(e.type==='edit'&&e.noise===true)
  if(['touch','body'].includes(e.type)){
    valid(e.ids.length===2&&roster[e.ids[0]].cat!==roster[e.ids[1]].cat)
    if(e.type==='touch')valid(roster[e.ids[0]].cat)
    valid(e.frame.pairs.some(p=>e.ids.includes(p.cat)&&e.ids.includes(p.man)))
  }
  if(['sleep','food','hide'].includes(e.type))valid(e.ids.length===1)
  checkFrame(e.frame,roster,keys,e.t)
}
export function loadWorld(text){
  const w=JSON.parse(text,(k,v)=>{
    valid(!['__proto__','prototype','constructor'].includes(k)&&!/[&"'< >]/.test(k))
    if(typeof v==='string')valid(!/[&"'<>]/.test(v))
    if(typeof v==='number')valid(Number.isFinite(v))
    return v
  })
  valid(['engawa-1','engawa-2','engawa-3','engawa-4'].includes(w.format)&&integer(w.tick)&&integer(w.seed,0,4294967295))
  const roster=create().actors,keys=pairKeys(roster)
  checkFrame(w,roster,keys,w.tick)
  w.actors.forEach(a=>checkActor(a,w.tick))
  valid(integer(w.serial,1)&&list(w.events,1,120))
  if(w.format!=='engawa-4'){w.branch=0;w.naps=[]}
  valid(integer(w.branch)&&list(w.naps,0,2))
  w.events.forEach((e,i)=>{valid(e.n===w.serial-i);checkEvent(e,w,roster,keys)})
  for(const e of w.naps){
    checkEvent(e,w,roster,keys)
    valid(e.type==='sleep'&&integer(e.ids[0],0,1)&&e.frame?.senses&&e.frame.actors[e.ids[0]].act===7)
    valid(e.frame.senses.some((o,i)=>!roster[i].cat&&!o.seen.includes(e.ids[0])))
  }
  valid(new Set(w.naps.map(e=>e.ids[0])).size===w.naps.length)
  checkAlbum(w,roster,keys)
  valid(w.pairs.every(p=>p.key===pairOf(p)&&w.firsts[p.key]&&initiators(p)))
  return w
}
