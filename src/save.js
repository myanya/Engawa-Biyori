import {teamTown,teamOf,teamTitles,inviteLife,teamLimit,deliveredTo} from './teams.js'
import {newsTown,newsTitles,newsKey,addressee,replyWindow,meetingTime,tipTTL} from './news.js'
import {validRoute} from './social.js'
import {catTown,felineKinds,isCatStory} from './feline.js'
import {editable,validateProfile,profileOf,looksLike,rosterLimit,shortName} from './residents.js'
import {multi,span,area,isDoor,gap} from './district.js'
import {purse} from './town.js'
import {socialValid,validTip} from './social.js'
import {routineValid} from './routines.js'
import {stages,hobbyCost,dailyCost} from './town.js'
import {dayOK} from './daybook.js'
import {outOfHouse,keeper,bedCost,initialCash,bedNames,dayTurns} from './life.js'
import {FEATURE_COUNT} from './brain.js'
import {W,H,types,actions,gardenFormat,create,pairKeys,leadIn,sense,compareTurns,savedScenes,levelAt,traceLife} from './sim.js'

// Parse into an independent world. The caller only commits after validation.
const valid=ok=>{if(!ok)throw Error('invalid save')}
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const integer=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max
const numeric=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max
const list=(x,n,max=n)=>Array.isArray(x)&&x.length>=n&&x.length<=max
const vector=(x,n)=>list(x,n)&&x.every(Number.isFinite)
export const saveLimit=64*1024*1024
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
export class UnsupportedGarden extends Error {}
export function loadWorld(text){
  const w=JSON.parse(text)
  if(!record(w)||!Object.entries(gardenFormat).every(([key,value])=>w[key]===value))
    throw new UnsupportedGarden('この版の庭とは保存形式が異なります。現在の庭はそのままです。')
  checkJSON(w)
  validateWorld(w)
  return w
}

// Each save is checked against the roster and geometry of its own stage.
// Bind the limits once for all frames, protected origins and experiment branches.
function validateWorld(world){
  const initial=create(447,world.home.tier),roster=world.actors
  valid(list(roster,initial.actors.length,editable(world)?rosterLimit:initial.actors.length))
  valid(roster.every((a,i)=>a.id===i&&typeof a.cat==='boolean'&&
    (!initial.actors[i]||a.cat===initial.actors[i].cat&&a.joined===0)&&integer(a.joined,i?roster[i-1].joined:0,world.tick)))
  const keys=pairKeys(roster)
  const n=roster.length,width=span(initial)
  const cats=roster.filter(a=>a.cat),humans=roster.filter(a=>!a.cat)
  const isCat=i=>actorID(i)&&roster[i].cat
  const isHuman=i=>actorID(i)&&!roster[i].cat
  const locationOK=o=>integer(o.x,0,width-1)&&integer(o.y,0,H-1)
  const actorID=i=>integer(i,0,n-1)
  function validAction(a,k){
    if(newsTown(world)&&!a.cat&&integer(k,37,teamTown(world)?86:70)){
      const to=addressee(k)
      return to==null||to!==a.id&&isHuman(to)
    }
    return catTown(world)&&a.cat&&integer(k,31,36)||editable(world)&&!a.cat&&k===30||multi(world)&&integer(k,27,29)||k===26||!a.cat&&integer(k,23,25)||integer(k,0,7)||!a.cat&&integer(k,13,19)||(a.cat?k===12||integer(k,20,22):integer(k,8,11))
  }
  const pairOf=p=>p.cat+'-'+p.man
  const initiators=p=>list(p.by,1,2)&&new Set(p.by).size===p.by.length&&p.by.every(i=>i===p.cat||i===p.man)
  const directions=['猫から','人から','同時に']

  function checkLesson(item,eye,t,people){
    const {who,peer,k,hit,before,after}=item
    valid(integer(item.t,1,t)&&typeof hit==='boolean'&&numeric(before,0,1)&&numeric(after,0,1))
    valid(integer(who)&&integer(peer)&&who!==peer&&eye!==peer&&eye!==who&&people[who]?.cat)
    valid(k===5?people[peer]?.cat===false:integer(k,31,36)&&people[peer]?.cat===true)
    valid(hit?after>=before:after<=before)
  }
  function checkEvidence(v,p,t,f){
    const found=v.found
    valid(integer(v.checked,p.posted+2,Math.min(t,p.seen+tipTTL))&&typeof v.hit==='boolean'&&
      (found===null||integer(found)&&f.actors[found]?.cat===true)&&v.hit===(found===p.cat)&&
      numeric(v.before,0,1)&&numeric(v.after,0,1)&&(v.hit?v.after>=v.before:v.after<=v.before))
  }
  function checkMessage(p,id,t,f){
    valid(validTip(p,t,f)&&p.read!==null&&p.from!==id)
    if(!newsTown(f))return
    valid(!('actual' in p)&&!('receipts' in p)&&typeof p.closed==='boolean'&&t<=p.seen+tipTTL&&
      deliveredTo(p,id)&&!p.path.some(h=>h.id===id))
  }
  function checkTeams(w){
    const {teams:book,board}=w.home.social,t=w.tick
    const person=i=>integer(i)&&w.actors[i]?.cat===false
    if(!teamTown(w)){
      valid(book===undefined&&w.actors.every(a=>a.circle?.squad===undefined&&a.mind.share===undefined))
      return
    }
    const busy=new Set(),members=new Set(),known=new Set()
    valid(record(book)&&integer(book.serial,0,t*n)&&list(book.clubs,0,Math.floor(n/2))&&list(book.offers,0,Math.floor(n/2)))
    for(const c of book.clubs){
      valid(integer(c.id,1,book.serial)&&!known.has(c.id)&&integer(c.born,2,t)&&list(c.ids,2,teamLimit)&&
        record(c.scores)&&Object.keys(c.scores).length===c.ids.length)
      known.add(c.id)
      for(const id of c.ids){
        const v=c.scores[id]
        valid(person(id)&&!members.has(id)&&record(v)&&integer(v.since,Math.max(c.born,w.actors[id].joined),t)&&
          [v.shares,v.runs,v.catches,v.assists].every(count=>integer(count,0,(t-v.since)*n)))
        members.add(id)
      }
    }
    for(const o of book.offers){
      const c=teamOf(w,o.from)
      valid(person(o.from)&&person(o.to)&&o.from!==o.to&&!busy.has(o.from)&&!busy.has(o.to)&&!members.has(o.to)&&
        (c?c.id===o.club&&c.ids[0]===o.from&&c.ids.length<teamLimit:o.club===null)&&
        integer(o.asked,1,t)&&o.asked===w.actors[o.from].circle.squad.asked&&o.until===o.asked+inviteLife&&o.until>t)
      busy.add(o.from);busy.add(o.to)
    }
    for(const p of board)if(p.club!=null){
      valid(p.club<=book.serial&&p.audience.every(i=>w.actors[i].joined<p.posted)&&w.actors[p.from].joined<p.posted)
    }
    for(const a of w.actors){
      const r=a.circle?.squad
      if(a.cat){valid(!r&&a.mind.share===undefined);continue}
      valid(record(r)&&integer(r.asked,-72,t)&&integer(r.spoke,-24,t)&&typeof a.mind.share==='boolean')
      if(r.lead===null)continue
      const q=r.lead,c=teamOf(w,a.id),p=board.find(b=>b.from===q.from&&b.posted===q.posted)
      valid(record(q)&&Object.keys(q).length===4&&c&&p&&p.club===c.id&&p.receipts[a.id]?.read===q.read&&
        integer(q.read,p.posted+1,t)&&c.scores[q.from]?.since<p.posted&&c.scores[a.id].since<p.posted&&
        t-p.seen<=tipTTL&&(q.started===null||integer(q.started,q.read+1,t)))
    }
  }
  function checkNews(w){
    const {social:s}=w.home,t=w.tick
    const person=i=>integer(i)&&w.actors[i]?.cat===false
    for(const a of w.actors){
      const r=a.circle
      if(a.cat||!newsTown(w)){valid(r===undefined&&a.mind.confuse===undefined);continue}
      const peer=k=>String(+k)===k&&person(+k)&&+k!==a.id
      valid(typeof a.mind.confuse==='boolean'&&record(r)&&integer(r.invited,-100,t)&&
        [r.sent,r.passed,r.sealed,r.asked,r.agreed,r.met,r.waited].every(v=>integer(v,0,t)))
      valid(record(r.checks)&&record(r.honor))
      let hits=0,miss=0
      for(const [key,pair] of Object.entries(r.checks)){
        valid(peer(key)&&list(pair,2)&&pair.every(v=>integer(v,0,t)))
        hits+=pair[0];miss+=pair[1]
      }
      const row=s.members[a.id]
      valid(hits===row.good&&miss===row.miss&&Object.entries(r.honor).every(([k,v])=>peer(k)&&numeric(v,0,1)))
      if(row.tip){
        const p=row.tip
        checkMessage(p,a.id,t,w)
        const letter=s.board.find(b=>b.posted===p.posted&&b.from===p.from)
        valid(letter&&['x','y','cat','seen','to'].every(k=>letter[k]===p[k])&&
          p.club===letter.club&&JSON.stringify(p.audience)===JSON.stringify(letter.audience)&&
          JSON.stringify(letter.path)===JSON.stringify(p.path)&&letter.receipts[a.id]?.read===p.read&&letter.receipts[a.id].checked===null)
      }
    }
    if(!newsTown(w))return
    valid(list(s.meetings,0,Math.floor(w.actors.length/2)))
    const busy=new Set()
    for(const p of s.meetings){
      valid(person(p.to)&&person(p.from)&&p.to!==p.from&&!busy.has(p.from)&&!busy.has(p.to))
      busy.add(p.to);busy.add(p.from)
      valid(integer(p.asked,1,t)&&w.actors[p.from].circle.invited===p.asked&&
        (p.agreed===null?p.until===p.asked+replyWindow:integer(p.agreed,p.asked+1,Math.min(t,p.asked+replyWindow))&&p.until===p.agreed+meetingTime)&&
        p.until>t&&list(p.waiting,0,p.agreed?2:0)&&new Set(p.waiting).size===p.waiting.length&&p.waiting.every(id=>id===p.to||id===p.from))
    }
    const ids=new Set()
    for(const p of s.board){
      const key=p.from+'-'+p.posted
      valid(!ids.has(key)&&integer(p.actual)&&w.actors[p.actual]?.cat===true&&p.read===null&&record(p.receipts))
      ids.add(key)
      for(const [key,v] of Object.entries(p.receipts)){
        valid(String(+key)===key&&person(+key)&&deliveredTo(p,+key)&&!p.path.some(h=>h.id===+key))
        if(v.checked!==null)checkEvidence(v,p,t,w)
      }
      if(p.path.length>1&&t-p.seen<=tipTTL){
        const prev=p.path[p.path.length-2]
        const parent=s.board.find(b=>b.from===prev.id&&b.posted===prev.t)
        valid(parent&&parent.receipts[p.from]?.read<p.posted&&parent.actual===p.actual&&
          ['cat','x','y','seen'].every(k=>parent[k]===p[k])&&JSON.stringify(parent.path)===JSON.stringify(p.path.slice(0,-1)))
      }
    }
  }
  function checkFeline(a,w){
    const r=a.feline,t=w.tick
    if(!catTown(w)||!a.cat){valid(r===undefined&&a.mind.watch===undefined);return}
    const partner=id=>integer(id)&&id!==a.id&&w.actors[id]?.cat===true
    valid(record(r)&&typeof a.mind.watch==='boolean'&&record(r.ties)&&record(r.models))
    valid(list(r.done,6)&&r.done.every(v=>v===-60||integer(v,1,t)))
    valid(r.offer===null||partner(r.offer.from)&&integer(r.offer.t,Math.max(1,t-4),t))
    let seen=0,sum=0
    for(const [id,row] of Object.entries(r.ties)){
      valid(String(+id)===id&&partner(+id)&&list(row,7)&&row.every(v=>integer(v,0,t)))
      seen+=row[6]
    }
    for(const [key,m] of Object.entries(r.models)){
      valid(/^3[1-6]$/.test(key)||/^touch[0-9]+$/.test(key)&&w.actors[key.slice(5)]?.cat===false)
      valid(integer(m.n,1,t*w.actors.length)&&integer(m.hits,0,m.n)&&numeric(m.z,-4,4))
      sum+=m.n
    }
    valid(seen===r.learned&&sum===seen&&list(r.recent,Math.min(seen,5)))
    let last=t
    for(const item of r.recent){
      checkLesson(item,a.id,last,w.actors)
      const key=item.k===5?'touch'+item.peer:item.k
      valid(r.models[key]?.n>0&&r.ties[item.who]?.[6]>0)
      last=item.t
    }
  }
  function checkActor(a,tick,n){
    const {nn,mind,body,traits,last}=a
    const width=nn.q.a.length
    const actionID=k=>validAction(a,k)
    if(a.cat)valid(numeric(body.zones.back,0,.2)&&numeric(body.zones.cheek,0,.2))
    else valid(body.zones===undefined)
    valid([8,12,24,40].includes(width))
    for(const [net,n] of [[nn.q,1],[nn.world,6]]){
      valid(list(net.a,width)&&net.a.every(v=>vector(v,FEATURE_COUNT)))
      valid(list(net.b,n)&&net.b.every(v=>vector(v,width))&&vector(net.bias,n))
    }
    valid(integer(nn.updates,0,tick)&&integer(nn.dreams,0,tick)&&Number.isFinite(nn.loss))
    valid(integer(mind.memory,4,64)&&integer(mind.vision,2,9)&&numeric(mind.rate,.001,.06)&&
      numeric(mind.gamma,0,.98)&&numeric(mind.plan,0,1.5)&&numeric(mind.temp,.04,.8))
    valid(mind.online===undefined||typeof mind.online==='boolean')
    valid([mind.learn,mind.dream,body.adapt].every(v=>typeof v==='boolean'))
    valid([a.h,a.f,a.s,body.base,body.stress,traits.conflict].every(v=>numeric(v,0,1))&&
      numeric(traits.care,0,2)&&numeric(traits.desire,0,2)&&vector(body.habit,n))
    valid(integer(a.asleep,0,4)&&integer(a.contacts)&&integer(a.init)&&typeof a.label==='string')
    valid(record(a.memory)&&Object.values(a.memory).every(m=>locationOK(m)&&integer(m.t,0,tick)&&
      (m.id!=null?actorID(m.id):Object.prototype.hasOwnProperty.call(types,m.type))))
    if(last!==null)valid((last.peer===null||actorID(last.peer))&&vector(last.predicted,6)&&vector(last.previous,3)&&
      [last.reward,last.joy,last.conflict,last.food,last.rest,last.cost,last.tendency,last.life].every(Number.isFinite))
    valid(list(nn.buffer,0,mind.memory))
    for(const s of nn.buffer){
      valid(integer(s.tick,1,tick)&&actionID(s.action)&&(s.peer===null||actorID(s.peer))&&vector(s.x,FEATURE_COUNT)&&vector(s.y,6))
      valid(list(s.after,1,actions.length)&&s.after.every(x=>vector(x,FEATURE_COUNT)))
      valid(list(s.alternatives,1,actions.length)&&s.alternatives.every(c=>actionID(c.k)&&vector(c.x,FEATURE_COUNT)))
    }
    const d=nn.lastDream
    if(d!==null)valid(integer(d.tick,1,tick)&&integer(d.source,1,d.tick)&&actionID(d.k)&&Number.isFinite(d.r)&&
      (d.peer===null||actorID(d.peer))&&(d.alternative===null||actionID(d.alternative.k)&&Number.isFinite(d.alternative.r)))
  }

  function checkSenses(f){
    valid(list(f.senses,f.actors.length))
    for(const [id,o] of f.senses.entries()){
      valid(integer(o.vision,2,9)&&typeof o.manual==='boolean'&&list(o.reports,0,isCat(id)?0:1))
      for(const p of o.reports)checkMessage(p,id,f.tick,f)
      valid(list(o.memory,0,f.actors.length-1)&&o.memory.every(m=>integer(m.id,0,f.actors.length-1)&&m.id!==id&&locationOK(m)&&integer(m.t,0,f.tick-1)))
      const a=f.actors[id]
      if(o.odor!==undefined){
        valid(a.act!==7&&integer(o.odor.x,-1,1)&&integer(o.odor.y,-1,1)&&integer(o.odor.power,1,3)&&Object.keys(o.odor).length===3)
      }
      // Verify sight against the recorded board and radius, never the current settings.
      const actors=f.actors.slice()
      actors[id]={...a,mind:{vision:o.vision}}
      const obs=a.act===7?{seen:[],heard:[],smell:[]}:sense({actors,items:f.items,foot:f.foot},actors[id])
      valid(list(o.seen,obs.seen.length)&&obs.seen.every((b,i)=>b.id===o.seen[i]))
      valid(list(o.heard,obs.heard.length)&&obs.heard.every((h,i)=>h.x===o.heard[i].x&&h.y===o.heard[i].y&&h.gate===o.heard[i].gate))
      valid(list(o.smell,obs.smell.length)&&obs.smell.every((item,i)=>item===f.items[o.smell[i]]))
    }
  }
  function checkFrame(f,roster,keys,tick,live=false){
    valid((live?f.home.tier:f.tier)===world.home.tier)
    valid(typeof f.foot==='boolean')
    valid(f.tick===tick&&tick>=0&&list(f.actors,initial.actors.length,roster.length))
    // A turn may include recordings on either side of an arrival.
    valid(roster.slice(f.actors.length).every(a=>a.joined>=tick))
    valid(f.actors.every((a,i)=>a.id===i&&a.cat===roster[i].cat&&(editable(world)?shortName(a.name):a.name===initial.actors[i].name)&&
      looksLike(a.look,a.cat)&&roster[i].joined<=tick&&
      locationOK(a)&&(a.club===undefined||(!a.cat&&teamTown(f)&&integer(a.club,1,tick*n)))&&validAction(a,a.act)&&[1,-1].includes(a.face)))
    valid(list(f.items,0,width*H)&&f.items.every(o=>locationOK(o)&&(!multi(world)||!isDoor(o))&&Object.prototype.hasOwnProperty.call(types,o.type)))
    const beds=f.items.filter(o=>o.bed!==undefined)
    valid(new Set(beds.map(o=>o.bed)).size===beds.length&&beds.every(o=>o.type==='bed'&&area(o)===0&&integer(o.bed,0,2)))
    if(f.foot)valid(f.actors[keeper].away==='road')
    for(const a of f.actors){
      valid(a.away===undefined||!a.cat&&['work','shop','road'].includes(a.away)&&!a.crouch&&a.hand===null&&a.gesture===null)
      valid(a.bag===undefined||a.bag===true&&a.away==='road')
      valid(typeof a.crouch==='boolean'&&typeof a.flinch==='boolean')
      if(a.cat)valid(!a.crouch&&a.hand===null&&a.gesture===null)
      else{
        valid(!a.flinch&&(a.away||!levelAt(f,a)))
        if(a.hand!==null){
          valid(isCat(a.hand))
          const peer=f.actors[a.hand]
          valid(gap(a,peer)===1&&levelAt(f,peer)<2)
        }
        if(a.gesture!==null)valid(a.gesture.peer<f.actors.length&&isCat(a.gesture.peer)&&['touch','reach','miss','avoid','withdraw'].includes(a.gesture.result))
      }
    }
    for(const group of [f.actors.filter(a=>!a.away),f.items])valid(new Set(group.map(o=>o.x+width*o.y)).size===group.length)
    valid(list(f.pairs,0,keys.length)&&new Set(f.pairs.map(pairOf)).size===f.pairs.length)
    for(const p of f.pairs){
      valid(isCat(p.cat)&&isHuman(p.man))
      const a=f.actors[p.cat],b=f.actors[p.man]
      valid(gap(a,b)===1)
      valid(!b.away&&levelAt(f,a)<2&&list(p.parts,1,2)&&p.parts.every(z=>z==='back'||z==='cheek'))
      valid(new Set(p.parts).size===p.parts.length&&initiators(p))
    }
    if(!live)checkSenses(f)
  }

  function checkScene(p,w,roster,keys){
    valid(integer(p.t,1,w.tick)&&list(p.frames,2,leadIn+1))
    valid(record(p.ref)&&integer(p.ref.n,1,w.serial)&&integer(p.ref.branch,0,w.branch))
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
      claim(directionOf(p)+key)
    }
    for(const p of w.moments){
      const key=pairOf(p),first=w.firsts[key]
      valid(isCat(p.cat)&&isHuman(p.man)&&first&&integer(p.t,first.t,w.tick))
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
      if(!count){valid(!Object.prototype.hasOwnProperty.call(w.firsts,key));continue}
      const p=w.firsts[key]
      valid(record(p)&&p.kind===undefined&&pairOf(p)===key&&actorID(p.cat)&&actorID(p.man))
      checkScene(p,w,roster,keys)
      valid(integer(p.t,1,w.tick)&&w.counts[directionOf(p)+key]>0)
    }
    valid(w.catch===total)
    checkMoments(w,roster,keys)
    valid(w.pairs.every(p=>p.key===pairOf(p)&&w.firsts[p.key]&&initiators(p)))
  }
  const lifeEvents=['depart','wage','buy','foot','return','nest','spotted','skip']
  function checkEvent(e,w,roster,keys){
    valid(integer(e.n,1,w.serial)&&integer(e.t,0,w.tick)&&typeof e.text==='string'&&
      ['daily','start','touch','sleep','food','edit','hide','body','gesture','height',...lifeEvents].includes(e.type)&&list(e.ids,0,n)&&e.ids.every(actorID))
    valid(integer(e.branch,0,w.branch)&&e.frame?.senses)
    if(e.activity==='news'||e.headline!==undefined){
      valid(newsTown(world)&&e.type==='daily'&&e.activity==='news'&&e.ids.length&&e.ids.every(isHuman)&&
        (e.headline==='read'||Object.prototype.hasOwnProperty.call(newsTitles,e.headline)))
      const report=['dispatch','public','direct','mistake','relay','read','match','different','sealed'].includes(e.headline)
      valid(report===!!e.letter)
      if(Object.prototype.hasOwnProperty.call(teamTitles,e.headline)){
        valid(teamTown(world)&&new Set(e.ids).size===e.ids.length)
        if(e.headline==='dispatch')valid(e.letter?.club!=null)
        if(e.club!=null)valid(integer(e.club,1,w.tick*n))
      }
      const tracked=['assist','track','race'].includes(e.headline)
      valid(tracked===!!e.chase)
      if(tracked){
        const q=e.chase
        valid(integer(e.club,1,w.tick*n)&&isHuman(q.from)&&q.from!==e.ids[0]&&isCat(q.cat)&&isCat(q.actual)&&
          integer(q.seen,0,e.t-1)&&integer(q.posted,q.seen+1,q.seen+7)&&integer(q.read,q.posted+1,e.t-1)&&
          integer(q.started,q.read+1,e.t)&&integer(q.confidence,1,99)&&e.t-q.seen<=tipTTL)
        if(e.headline==='track')valid(e.ids.length===1&&q.started===e.t)
        else{
          const catches=id=>e.frame.pairs.some(p=>p.cat===q.cat&&p.man===id)
          valid(e.headline==='assist'?e.ids.length===2&&e.ids[1]===q.from&&catches(e.ids[0]):
            e.ids.length>=2&&!catches(e.ids[0])&&e.ids.slice(1).every(catches))
        }
      }
      if(report){
        const p=e.letter,id=e.ids[0]
        valid(validRoute(p,e.t,e.frame)&&!('actual' in p)&&!('receipts' in p))
        if(['dispatch','public','direct','relay','mistake'].includes(e.headline)){
          valid(e.t===p.posted&&id===p.from&&integer(e.actual)&&e.frame.actors[e.actual]?.cat===true)
          if(e.headline==='mistake')valid(e.actual!==p.cat&&p.path.length===1)
        }else valid(p.posted<e.t&&deliveredTo(p,id)&&!p.path.some(h=>h.id===id))
        if(e.headline==='match'||e.headline==='different'){
          checkEvidence(e.verdict,p,e.t,e.frame)
          valid(e.verdict.checked===e.t&&e.verdict.hit===(e.headline==='match'))
        }
      }
    }
    if(isCatStory(e)){
      const [id,peer]=e.ids,users=e.frame.actors
      valid(catTown(world)&&isCat(id))
      if(e.activity==='lesson'){
        valid(e.ids.length===1&&e.lesson.t===e.t)
        checkLesson(e.lesson,id,e.t,users)
        const obs=e.frame.senses[id]
        valid(users[id].act!==7&&obs.seen.includes(e.lesson.who)&&obs.seen.includes(e.lesson.peer)&&users[e.lesson.who].act===e.lesson.k)
      }else valid(e.ids.length===2&&isCat(peer)&&id!==peer&&users[id].act===31+felineKinds.indexOf(e.activity))
    }
    if(e.spot!==undefined)valid(locationOK(e.spot))
    if(e.noise!==undefined)valid(e.type==='edit'&&e.noise===true)
    if(['touch','body'].includes(e.type)){
      valid(e.ids.length===2&&roster[e.ids[0]].cat!==roster[e.ids[1]].cat)
      if(e.type==='touch')valid(roster[e.ids[0]].cat)
      valid(e.frame.pairs.some(p=>e.ids.includes(p.cat)&&e.ids.includes(p.man)))
    }
    if(e.type==='gesture')valid(e.ids.length===2&&isHuman(e.ids[0])&&isCat(e.ids[1])&&
      e.frame.actors[e.ids[0]].gesture?.peer===e.ids[1])
    if(['sleep','food','hide','height'].includes(e.type))valid(e.ids.length===1)
    if(lifeEvents.includes(e.type)){
      const f=e.frame,id=e.ids[0]
      valid(e.ids.length===(e.type==='spotted'?2:1)&&(e.type==='nest'?isCat(id):id===keeper))
      if(['nest','spotted','buy'].includes(e.type))valid(integer(e.bed,0,2))
      if(e.type==='nest'||e.type==='spotted'){
        const cat=f.actors[e.type==='nest'?id:e.ids[1]]
        valid(cat.cat&&cat.act===7&&f.items.some(o=>o.bed===e.bed&&o.x===cat.x&&o.y===cat.y))
        if(e.type==='spotted')valid(f.senses[keeper].seen.includes(cat.id))
      }
      if(e.type==='foot')valid(f.actors[keeper].away==='road'&&f.actors[keeper].act===17)
      if(e.type==='buy')valid(f.actors[keeper].act===14&&f.actors[keeper].bag)
    }
    valid(e.ids.every(id=>id<e.frame.actors.length))
    checkFrame(e.frame,roster,keys,e.t)
  }
  function checkHome(w){
    const roster=w.actors,n=roster.length,cats=roster.filter(a=>a.cat),humans=roster.filter(a=>!a.cat)
    if(editable(w))valid(record(w.home.neighbours)&&Object.keys(w.home.neighbours).length===humans.filter(a=>a.id>=6).length)
    const h=w.home,a=w.actors[keeper]
    valid(record(h)&&[h.money,h.income,h.spent,h.today,h.worked,h.missed,h.until,h.arrival].every(v=>integer(v)))
    valid(integer(h.tier,0,stages.length-1))
    valid(socialValid(h.social,w.tick,w))
    checkNews(w)
    checkTeams(w)
    valid(list(h.rhythms,n)&&h.rhythms.every(r=>routineValid(r,w.tick)))
    valid(record(h.ranges)&&Object.keys(h.ranges).length===cats.length)
    if(multi(w)){
      valid(list(h.houses,initial.home.houses.length)&&h.houses.every((house,i)=>{
        const base=initial.home.houses[i]
        return house.zone===base.zone&&house.owner===base.owner&&list(house.guests,0,n)&&
          new Set(house.guests).size===house.guests.length&&house.guests.every(id=>integer(id,0,n-1)&&roster[id].residence!==house.zone)
      }))
    }
    for(const {id} of cats){
      const r=h.ranges[id]
      valid((editable(w)&&roster[id].kind!=='pet'?r.nest===null:integer(r.nest,0,width*H-1))&&list(r.visits,width*H)&&r.visits.every(n=>integer(n,0,w.tick)))
      valid(list(r.taste,2)&&r.taste.every(n=>numeric(n,0,1))&&list(r.meals,2)&&r.meals.every(n=>integer(n,0,w.tick)))
      valid(list(r.path,0,30)&&r.path.every(i=>integer(i,0,width*H-1)))
      valid([r.grooms,r.basks,r.checks].every(n=>integer(n,0,w.tick)))
      valid([r.lastGroom,r.lastBask,r.lastCheck].every(n=>integer(n,-120,w.tick)))
    }
    for(const {id} of humans){
      const p=purse(w,id),who=w.actors[id]
      valid(record(p)&&[p.money,p.income,p.spent,p.worked,p.missed,p.until,p.arrival,p.breaks,p.expenses,p.bought,p.shared].every(v=>integer(v)))
      valid(integer(p.lastBreak,-1,w.tick)&&integer(p.treats,0,3)&&p.bought===p.treats+p.shared)
      valid(p.spent===p.expenses+p.breaks*hobbyCost(id)+(id===2?p.beds.length*bedCost:360*p.bought))
      valid(p.expenses<=Math.floor(w.tick/dayTurns)*dailyCost(id))
      if(id>=5)valid(!who.away&&p.money===4800&&p.income===0&&p.spent===0&&p.bought===0)
      if(id===3){
        valid(p.money===4800+p.income-p.spent&&integer(p.late,0,74)&&p.income>=1375*p.worked&&p.income<=3200*p.worked)
        if(who.away==='work')valid(p.until>w.tick&&p.until<=w.tick+150&&[13,16].includes(who.act))
        if(who.away==='shop')valid(p.until===w.tick&&who.act===16)
        if(who.away==='road')valid(p.arrival<=w.tick+10&&[14,15,17].includes(who.act))
      }
      valid(list(p.ledger,0,12))
      let balance=p.money
      for(const row of p.ledger){
        valid(integer(row.t,1,w.tick)&&row.balance===balance&&(
          row.kind==='rent'&&integer(row.amount,-dailyCost(id),0)||row.kind==='hobby'&&row.amount===-hobbyCost(id)||
          row.kind==='bed'&&id===2&&row.amount===-bedCost||row.kind==='snack'&&id===3&&row.amount===-360||
          row.kind==='work'&&(id===2?integer(row.amount,2180,4400):integer(row.amount,1375,3200))))
        balance-=row.amount
      }
    }
    valid(h.money===initialCash+h.income-h.spent&&integer(h.late,0,74)&&typeof h.quiet==='boolean')
    valid(h.income>=2180*h.worked&&h.income<=4400*h.worked)
    if(a.away==='work')valid(h.until>w.tick&&h.until<=w.tick+225&&[13,16].includes(a.act))
    if(a.away==='shop')valid(h.until===w.tick&&a.act===16)
    if(a.away==='road')valid(h.arrival<=w.tick+10&&[14,15,17].includes(a.act))
    valid(list(h.beds,0,bedNames.length))
    valid(h.today===h.beds.filter(b=>Math.floor(b.t/dayTurns)===Math.floor(w.tick/dayTurns)).length*bedCost)
    valid(w.items.every(o=>o.bed===undefined||o.bed<h.beds.length))
    for(const [i,b] of h.beds.entries()){
      valid(integer(b.t,1,w.tick)&&typeof b.packed==='boolean'&&b.packed===!w.items.some(o=>o.bed===i))
      valid(integer(b.uses,0,w.tick)&&integer(b.seen,0,b.uses)&&integer(b.away,0,b.uses))
      valid(list(b.cats,multi(w)?n:2)&&b.cats.every(c=>integer(c))&&cats.reduce((sum,c)=>sum+b.cats[c.id],0)===b.uses)
      valid((b.sleeper===null||isCat(b.sleeper))&&typeof b.witnessed==='boolean')
    }

  }
  function checkState(w,roster,keys){
    const n=w.actors.length
    valid(n<=roster.length&&n>=initial.actors.length)
    if(editable(w))valid((!w.home.custom||w.home.custom===true)&&new Set(w.actors.map(a=>a.name)).size===n)
    valid(integer(w.tick)&&integer(w.seed,0,4294967295))
    valid(list(w.traces,0,traceLife*n)&&w.traces.every(r=>
      locationOK(r)&&typeof r.cat==='boolean'&&integer(r.age,0,traceLife-1)))
    checkFrame(w,roster,keys,w.tick,true)
    checkHome(w)
    valid(record(w.daybook))
    {
      const d=w.daybook
      valid(dayOK(d,w.tick,n)&&d.people.every((row,i)=>(row.joined??d.start)===Math.max(d.start,w.actors[i].joined)))
      valid(list(d.scenes,0,n*20))
      for(const s of d.scenes){
        valid(integer(s.id,0,s.frame.actors.length-1)&&typeof s.text==='string'&&typeof s.kind==='string'&&integer(s.frame.tick,d.start,w.tick))
        checkFrame(s.frame,roster,keys,s.frame.tick)
      }
      let last=d.start-1
      for(const f of d.photos){
        valid(integer(f.tick,last+1,w.tick)&&f.tick%300===0)
        checkFrame(f,roster,keys,f.tick)
        last=f.tick
      }
      if(d.nap!==null){
        valid(integer(d.nap.tick,d.start,w.tick)&&outOfHouse(d.nap.actors[keeper]))
        checkFrame(d.nap,roster,keys,d.nap.tick)
      }
    }
    w.actors.forEach((a,i)=>{
      valid(a.joined===roster[i].joined&&integer(a.lastTrip,-36,w.tick))
      if(editable(w)){
        valid(validateProfile(w,i,profileOf(a))===''&&integer(a.lastMeal,-120,w.tick))
        valid(record(a.served)&&Object.entries(a.served).every(([id,v])=>a.cat&&w.actors[id]?.cat===false&&integer(v,1,w.tick)))
      }else valid(a.residence===initial.actors[i].residence)
      checkFeline(a,w)
      checkActor(a,w.tick,n)
    })
    valid(integer(w.serial,1)&&list(w.events,1,120))
    valid(integer(w.branch))
    w.events.forEach((e,i)=>{valid(e.n===w.serial-i);checkEvent(e,w,roster,keys)})
  }
  function checkPoints(points,t,roster,keys){
    points.forEach((p,i)=>{
      valid(integer(p.total,0,keys.length*(t+i))&&vector(p.joy,p.frame.actors.length)&&p.frame.senses)
      checkFrame(p.frame,roster,keys,t+i)
      if(i)valid(p.total>=points[i-1].total)
    })
  }
  function checkOrigins(w,roster,keys){
    valid(list(w.misses,0,humans.length)&&new Set(w.misses.map(p=>p.man)).size===w.misses.length)
    for(const m of w.misses){
      const e=m.event
      checkEvent(e,w,roster,keys)
      valid(m.kind==='miss'&&e.type==='gesture'&&m.t===e.t&&m.man===e.ids[0]&&m.cat===e.ids[1])
      valid(['miss','avoid'].includes(e.frame.actors[m.man].gesture.result)&&list(m.frames,2,leadIn+1))
      m.frames.forEach((f,i)=>checkFrame(f,roster,keys,m.t+1-m.frames.length+i))
      valid(JSON.stringify(m.frames[m.frames.length-1])===JSON.stringify(e.frame))
    }
    const clips=[...savedScenes(w),...w.misses]
    valid(list(w.homeLog,0,18))
    for(const e of w.homeLog){
      valid(lifeEvents.includes(e.type))
      checkEvent(e,w,roster,keys)
    }
    const lifeOrigins=w.homeLog.filter(e=>e.type==='foot'||e.type==='buy'&&e.bed===0)
    const turns=new Set((multi(w)?[...Object.values(w.firsts),...lifeOrigins]:[...clips,...w.naps,...lifeOrigins]).map(item=>item.t))
    valid(list(w.origins,editable(w)?Math.min(turns.size,11):turns.size))
    let last=-1
    for(const o of w.origins){
      const b=o.base,t=b.tick+1
      valid(turns.has(t)&&integer(b.tick,last+1,w.tick-1)&&integer(b.branch,0,w.branch)&&b.serial<w.serial)
      last=b.tick
      valid(!['origins','experiment','firsts','moments','naps','format','rng','rules','misses'].some(k=>k in b))
      const firsts=Object.fromEntries(Object.entries(w.firsts).filter(([,p])=>p.t<t))
      const past={...b,firsts,moments:w.moments.filter(p=>p.t<t)}
      checkState(past,roster,keys)
      checkAlbum(past,roster,keys)
      valid(list(o.after,Math.min(compareTurns,w.tick-b.tick)))
      checkPoints(o.after,t,roster,keys)
      const clip=clips.find(p=>p.t===t&&(p.ref||p.event)?.branch===b.branch)
      const nap=[...w.naps,...lifeOrigins].find(e=>e.t===t&&e.branch===b.branch)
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
  const w=world
  checkState(w,roster,keys)
  valid(list(w.firstVisits,0,multi(w)?n*2:0))
  const visits=new Set()
  for(const e of w.firstVisits){
    checkEvent(e,w,roster,keys)
    const zone=area(e.spot),id=e.ids[0],who=e.frame.actors[id],key=id+'-'+zone
    valid(e.type==='daily'&&e.ids.length===1&&zone!==1&&zone!==who.residence&&
      e.activity==='visit'+zone&&who.act===zone+27&&gap(who,e.spot)===0&&!visits.has(key))
    visits.add(key)
  }
  valid(list(w.newsAlbum,0,newsTown(w)?Object.keys(newsTitles).length+(teamTown(w)?n*(n-1):0):0)&&new Set(w.newsAlbum.map(newsKey)).size===w.newsAlbum.length)
  for(const e of w.newsAlbum){
    valid(Object.prototype.hasOwnProperty.call(newsTitles,e.headline))
    checkEvent(e,w,roster,keys)
  }
  const catFirsts=new Set()
  valid(list(w.catAlbum,0,catTown(w)?cats.length*felineKinds.length:0))
  for(const e of w.catAlbum){
    checkEvent(e,w,roster,keys)
    const key=e.ids[0]+'-'+e.activity
    valid(isCatStory(e)&&!catFirsts.has(key))
    catFirsts.add(key)
  }
  for(const a of cats)if(a.feline)felineKinds.forEach((kind,i)=>{
    const occurred=Object.values(a.feline.ties).some(row=>row[i]>0)
    valid(occurred===catFirsts.has(a.id+'-'+kind))
  })
  if(w.coNap!==null){
    const e=w.coNap
    checkEvent(e,w,roster,keys)
    valid(list(e.sleepers,2)&&e.sleepers.every(isCat))
    const [a,b]=e.sleepers.map(id=>e.frame.actors[id])
    valid(e.activity==='restPair'&&e.type==='daily'&&a.act===7&&b.act===7&&
      gap(a,b)===1)
  }
  valid(list(w.naps,0,cats.length))
  for(const e of w.naps){
    checkEvent(e,w,roster,keys)
    valid(e.type==='sleep'&&isCat(e.ids[0])&&e.frame?.senses&&e.frame.actors[e.ids[0]].act===7)
    valid(e.frame.senses.some((o,i)=>!roster[i].cat&&!o.seen.includes(e.ids[0])))
  }
  valid(new Set(w.naps.map(e=>e.ids[0])).size===w.naps.length)
  checkAlbum(w,roster,keys)
  checkOrigins(w,roster,keys)
  if(w.experiment!==undefined)checkExperiment(w,roster,keys)
  return w
}
