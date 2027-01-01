import {FEATURE_COUNT,CLASSIC_FEATURES} from './brain.js'
import {W,H,types,create,pairKeys,leadIn,sense,compareTurns,savedScenes,levelAt,traceLife} from './sim.js'

// Parse into an independent world. The caller only commits after validation.
const valid=ok=>{if(!ok)throw Error('invalid save')}
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const integer=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max
const numeric=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max
const list=(x,n,max=n)=>Array.isArray(x)&&x.length>=n&&x.length<=max
const vector=(x,n)=>list(x,n)&&x.every(Number.isFinite)
const locationOK=o=>integer(o.x,0,W-1)&&integer(o.y,0,H-1)
const actorID=i=>integer(i,0,3)
function validAction(a,k){
  return integer(k,0,7)||a.crouch!==undefined&&(a.cat?k===12:integer(k,8,11))
}
const pairOf=p=>p.cat+'-'+p.man
const initiators=p=>list(p.by,1,2)&&new Set(p.by).size===p.by.length&&p.by.every(i=>i===p.cat||i===p.man)
const directions=['猫から','人から','同時に']

function checkActor(a,tick){
  const {nn,mind,body,traits,last}=a
  const width=nn.q.a.length,modern=a.crouch!==undefined
  const inputs=modern?FEATURE_COUNT:CLASSIC_FEATURES,limit=modern?13:8
  const actionID=k=>validAction(a,k)
  if(modern&&a.cat)valid(numeric(body.zones.back,0,.2)&&numeric(body.zones.cheek,0,.2))
  else valid(body.zones===undefined)
  valid([8,12,24,40].includes(width))
  for(const [net,n] of [[nn.q,1],[nn.world,6]]){
    valid(list(net.a,width)&&net.a.every(v=>vector(v,inputs)))
    valid(list(net.b,n)&&net.b.every(v=>vector(v,width))&&vector(net.bias,n))
  }
  valid(integer(nn.updates,0,tick)&&integer(nn.dreams,0,tick)&&Number.isFinite(nn.loss))
  valid(integer(mind.memory,4,64)&&integer(mind.vision,2,9)&&numeric(mind.rate,.001,.06)&&
    numeric(mind.gamma,0,.98)&&numeric(mind.plan,0,1.5)&&numeric(mind.temp,.04,.8))
  valid(mind.online===undefined||typeof mind.online==='boolean')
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
    valid(integer(s.tick,1,tick)&&actionID(s.action)&&(s.peer===null||actorID(s.peer))&&vector(s.x,inputs)&&vector(s.y,6))
    valid(list(s.after,1,limit)&&s.after.every(x=>vector(x,inputs)))
    valid(list(s.alternatives,1,limit)&&s.alternatives.every(c=>actionID(c.k)&&vector(c.x,inputs)))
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
    if(o.odor!==undefined){
      valid(a.act!==7&&integer(o.odor.x,-1,1)&&integer(o.odor.y,-1,1)&&integer(o.odor.power,1,3)&&Object.keys(o.odor).length===3)
    }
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
    locationOK(a)&&validAction(a,a.act)&&[1,-1].includes(a.face)))
  valid(list(f.items,0,W*H)&&f.items.every(o=>locationOK(o)&&Object.prototype.hasOwnProperty.call(types,o.type)))
  const modern=roster[0].crouch!==undefined
  if(!modern)valid(!f.items.some(o=>['step','fence'].includes(o.type)))
  for(const a of f.actors){
    if(!modern){valid(a.crouch===undefined&&a.hand===undefined&&a.gesture===undefined&&a.flinch===undefined);continue}
    valid(typeof a.crouch==='boolean'&&typeof a.flinch==='boolean')
    if(a.cat)valid(!a.crouch&&a.hand===null&&a.gesture===null)
    else{
      valid(!a.flinch&&!levelAt(f,a))
      if(a.hand!==null){
        valid(integer(a.hand,0,1))
        const peer=f.actors[a.hand]
        valid(Math.abs(a.x-peer.x)+Math.abs(a.y-peer.y)===1&&levelAt(f,peer)<2)
      }
      if(a.gesture!==null)valid(integer(a.gesture.peer,0,1)&&['touch','reach','miss','avoid','withdraw'].includes(a.gesture.result))
    }
  }
  for(const group of [f.actors,f.items])valid(new Set(group.map(o=>o.x+W*o.y)).size===group.length)
  valid(list(f.pairs,0,keys.length)&&new Set(f.pairs.map(pairOf)).size===f.pairs.length)
  for(const p of f.pairs){
    valid(integer(p.cat,0,1)&&integer(p.man,2,3))
    const a=f.actors[p.cat],b=f.actors[p.man]
    valid(Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1)
    if(modern){
      valid(levelAt(f,a)<2&&list(p.parts,1,2)&&p.parts.every(z=>z==='back'||z==='cheek'))
      valid(new Set(p.parts).size===p.parts.length)
    }else valid(p.parts===undefined)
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
  valid(w.pairs.every(p=>p.key===pairOf(p)&&w.firsts[p.key]&&initiators(p)))
  w.format='engawa-7'
}
function checkEvent(e,w,roster,keys){
  valid(integer(e.n,1,w.serial)&&integer(e.t,0,w.tick)&&typeof e.text==='string'&&
    ['start','touch','sleep','food','edit','hide','body','gesture','height'].includes(e.type)&&list(e.ids,0,4)&&e.ids.every(actorID))
  if(e.branch===undefined&&e.frame===undefined)return // Old diary text without observations.
  valid(integer(e.branch,0,w.branch)&&e.frame?.senses)
  if(e.spot!==undefined)valid(locationOK(e.spot))
  if(e.noise!==undefined)valid(e.type==='edit'&&e.noise===true)
  if(['touch','body'].includes(e.type)){
    valid(e.ids.length===2&&roster[e.ids[0]].cat!==roster[e.ids[1]].cat)
    if(e.type==='touch')valid(roster[e.ids[0]].cat)
    valid(e.frame.pairs.some(p=>e.ids.includes(p.cat)&&e.ids.includes(p.man)))
  }
  if(e.type==='gesture')valid(e.ids.length===2&&integer(e.ids[0],2,3)&&integer(e.ids[1],0,1)&&
    e.frame.actors[e.ids[0]].gesture?.peer===e.ids[1])
  if(['sleep','food','hide','height'].includes(e.type))valid(e.ids.length===1)
  checkFrame(e.frame,roster,keys,e.t)
}
function checkState(w,roster,keys){
  valid(integer(w.tick)&&integer(w.seed,0,4294967295))
  valid(list(w.traces,0,w.rules===4?traceLife*4:0)&&w.traces.every(r=>
    locationOK(r)&&typeof r.cat==='boolean'&&integer(r.age,0,traceLife-1)))
  checkFrame(w,roster,keys,w.tick)
  w.actors.forEach(a=>checkActor(a,w.tick))
  valid(integer(w.serial,1)&&list(w.events,1,120))
  valid(integer(w.branch))
  w.events.forEach((e,i)=>{valid(e.n===w.serial-i);checkEvent(e,w,roster,keys)})
}
function checkPoints(points,t,roster,keys){
  points.forEach((p,i)=>{
    valid(integer(p.total,0,4*(t+i))&&vector(p.joy,roster.length)&&p.frame.senses)
    checkFrame(p.frame,roster,keys,t+i)
    if(i)valid(p.total>=points[i-1].total)
  })
}
function checkOrigins(w,roster,keys){
  valid(list(w.misses,0,w.rules===4?2:0)&&new Set(w.misses.map(p=>p.man)).size===w.misses.length)
  for(const m of w.misses){
    const e=m.event
    checkEvent(e,w,roster,keys)
    valid(m.kind==='miss'&&e.type==='gesture'&&m.t===e.t&&m.man===e.ids[0]&&m.cat===e.ids[1])
    valid(['miss','avoid'].includes(e.frame.actors[m.man].gesture.result)&&list(m.frames,2,leadIn+1))
    m.frames.forEach((f,i)=>checkFrame(f,roster,keys,m.t+1-m.frames.length+i))
    valid(JSON.stringify(m.frames[m.frames.length-1])===JSON.stringify(e.frame))
  }
  const clips=[...savedScenes(w),...w.misses]
  valid(list(w.origins,0,clips.length+w.naps.length))
  let last=-1
  for(const o of w.origins){
    const b=o.base,t=b.tick+1
    valid(integer(b.tick,last+1,w.tick-1)&&integer(b.branch,0,w.branch)&&b.serial<w.serial)
    last=b.tick
    valid(!['origins','experiment','firsts','moments','naps','format','rng','rules','misses'].some(k=>k in b))
    const firsts=Object.fromEntries(Object.entries(w.firsts).filter(([,p])=>p.t==null||p.t<t))
    const past={...b,rules:w.rules,format:w.format,firsts,moments:w.moments.filter(p=>p.t<t)}
    checkState(past,roster,keys)
    checkAlbum(past,roster,keys)
    valid(list(o.after,Math.min(compareTurns,w.tick-b.tick)))
    checkPoints(o.after,t,roster,keys)
    const clip=clips.find(p=>p.t===t&&(p.ref||p.event)?.branch===b.branch)
    const nap=w.naps.find(e=>e.t===t&&e.branch===b.branch)
    const frame=clip?clip.frames[clip.frames.length-1]:nap?.frame
    valid(frame&&JSON.stringify(o.after[0].frame)===JSON.stringify(frame))
  }
}
function checkExperiment(w,roster,keys){
  const x=w.experiment
  valid(integer(x.start,0,w.tick)&&integer(x.parent,0,w.branch-1)&&actorID(x.focus)&&typeof x.label==='string')
  valid(list(x.reference,2,compareTurns+1)&&list(x.trial,Math.min(w.tick-x.start,compareTurns)+1))
  checkPoints(x.reference,x.start,roster,keys)
  checkPoints(x.trial,x.start,roster,keys)
  valid(list(x.changes,0,20)&&x.changes.every(c=>integer(c.t,x.start,Math.min(x.start+compareTurns,w.tick))&&
    typeof c.text==='string'&&(c.spot===undefined||locationOK(c.spot))))
}
export const saveLimit=32*1024*1024
// A save now contains many dense numeric arrays. Validate their values in
// place, avoiding the per-index work of a JSON reviver on every NN weight.
function checkJSON(v){
  if(typeof v==='string')valid(!/[&"'<>]/.test(v))
  else if(typeof v==='number')valid(Number.isFinite(v))
  else if(Array.isArray(v)){
    for(const entry of v)checkJSON(entry)
  }else if(record(v)){
    for(const k of Object.keys(v)){
      valid(!['__proto__','prototype','constructor'].includes(k)&&!/[&"'< >]/.test(k))
      checkJSON(v[k])
    }
  }
}
export function loadWorld(text){
  const w=JSON.parse(text)
  checkJSON(w)
  valid(typeof w.format==='string'&&/^engawa-[1-7]$/.test(w.format))
  const version=Number(w.format.slice(7))
  if(version<4){w.branch=0;w.naps=[]}
  if(version<5){w.origins=[];delete w.experiment}
  if(version<6)w.rng='legacy'
  if(version<7){
    w.rules=3;w.traces=[];w.misses=[]
    for(const o of w.origins)o.base.traces=[]
  }
  valid(w.rules===3||w.rules===4&&w.rng==='split')
  const roster=create(447,'split',w.rules).actors,keys=pairKeys(roster)
  valid(w.rng==='split'||w.rng==='legacy')
  checkState(w,roster,keys)
  valid(list(w.naps,0,2))
  for(const e of w.naps){
    checkEvent(e,w,roster,keys)
    valid(e.type==='sleep'&&integer(e.ids[0],0,1)&&e.frame?.senses&&e.frame.actors[e.ids[0]].act===7)
    valid(e.frame.senses.some((o,i)=>!roster[i].cat&&!o.seen.includes(e.ids[0])))
  }
  valid(new Set(w.naps.map(e=>e.ids[0])).size===w.naps.length)
  checkAlbum(w,roster,keys)
  checkOrigins(w,roster,keys)
  if(w.experiment!==undefined)checkExperiment(w,roster,keys)
  return w
}
