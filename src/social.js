import {teamOf,teamTown,teamLimit} from './teams.js'
import {newsTown,newsChoices,newsStep,tipTTL,lastWord} from './news.js'
import {felineStep} from './feline.js'
import {gap,sameArea,span,multi} from './district.js'
import {clamp} from './brain.js'
import {places,region} from './routines.js'

const distance=gap
const socialEnabled=w=>w.home.tier>=4
const canLearn=a=>a.mind.learn&&a.mind.online!==false
const links=n=>({bond:Array(n).fill(0),met:Array(n).fill(0),trustBy:Array(n).fill(.5),trust:.5,good:0,miss:0,posted:0,kept:0,read:0,
  spoke:-75,signalled:-35,greetings:0,rests:0,tip:null})
export const network=n=>({members:Array.from({length:n},()=>links(n)),board:[],together:[]})

// Build an offer from private perception before any moves are resolved.
export function conversation(w,a,obs){
 if(!socialEnabled(w)||a.away||a.hand!=null)return null
 const team=w.home.social,r=team.members[a.id],extra=[]
 const near=obs.seen.filter(b=>b.cat===a.cat&&distance(b,a)<=2).sort((x,y)=>distance(a,x)-distance(a,y))[0]
 const friend=near?.id??(multi(w)?a.id:w.actors.find(b=>b.cat===a.cat&&b.id!==a.id).id)
 if(near&&w.tick-r.signalled>=35)extra.push(26)
 if(a.cat)return {extra,friend}
 let sight=null
 if(w.tick-r.spoke>=75||a.circle?.squad&&w.tick-a.circle.squad.spoke>=24&&teamOf(w,a.id)){
   const cat=obs.seen.filter(b=>b.cat).sort((x,y)=>distance(a,x)-distance(a,y))[0]
   const memory=Object.values(a.memory).filter(m=>m.cat&&w.tick-m.t<=6).sort((x,y)=>y.t-x.t)[0]
   const clue=cat||memory
   if(clue){
     sight={cat:clue.id,x:clue.x,y:clue.y,seen:cat?w.tick:memory.t}
     if(w.tick-r.spoke>=75)extra.push(23,24)
   }
 }
 if(newsTown(w))return newsChoices(w,a,{extra,friend,sight})
 const unread=team.board.find(p=>p.from!==a.id&&!p.receipts[a.id]&&w.tick-p.seen<tipTTL)
 if(unread&&!r.tip)extra.push(25)
 return {extra,friend,sight,unread}
}
export function socialFeatures(w,a,k,p,call,peer){
 if(!socialEnabled(w))return {x:[0,0,0,0,0,0,0,0],prior:0}
 const r=w.home.social.members[a.id],tip=r.tip
 const familiar=peer&&Number.isInteger(peer.id)?r.bond[peer.id]:0
 const towards=tip&&!a.away&&sameArea(a,tip)?(distance(a,tip)-distance(p,tip))*r.trustBy[tip.from]*(tip.path?lastWord(tip).confidence/100:1):0
 const strength=tip?clamp(1-(w.tick-tip.seen)/tipTTL):0
 const direction=peer?distance(a,peer)-distance(p,peer):0
 const friend=newsTown(w)&&call?.sight&&(k===23||k===24)?call.sight.cat:call?.friend
 const x=[+(k===23),+(k===24),+(k===25),+(k===26),towards*strength,
   k===25?r.trustBy[call.unread.from]:0,k>=23&&k<=26&&call?r.bond[k===25?call.unread.from:friend]:0,direction*familiar]
 const prior=k===23?-.32:k===24?-.37:k===25?-.25:k===26?-.27:0
 return {x,prior}
}
const learnBond=(r,id,value)=>{r.bond[id]=clamp(r.bond[id]+.09*(value-r.bond[id]),-1,1)}
export function socialStep(w,before,record,visible,levelAt){
 const pay=w.actors.map(()=>0)
 if(!socialEnabled(w))return pay
 const team=w.home.social,rows=team.members,t=w.tick
 const log=(kind,text,ids)=>{
   const e=record(w,'daily',text,ids)
   e.activity=kind
 }
 const connect=(a,id,score)=>{
   rows[a.id].met[id]++
   if(canLearn(a))learnBond(rows[a.id],id,score)
 }
 for(const p of w.pairs)if(p.start){
   for(const [me,other] of [[p.cat,p.man],[p.man,p.cat]]){
     const a=w.actors[me]
     if(a.act!==7&&visible(w,a,w.actors[other]))
       connect(a,other,clamp(a.body.base+a.body.habit[other]-a.body.stress+.25*a.s-.34,-1,1))
   }
 }
 felineStep(w,before,pay,record,visible,levelAt,connect)
 const sleeping=w.actors.filter(a=>a.cat&&a.act===7),rests=[]
 for(const one of sleeping)for(const two of sleeping)if(one.id<two.id&&gap(one,two)===1){
   const key=one.id+'-'+two.id
   rests.push(key)
   if(team.together.includes(key))continue
   for(const a of [one,two]){rows[a.id].rests++;pay[a.id]+=.04}
   // The sleepers are recorded for the observer, not as witnesses.
   const e=record(w,'daily',one.name+'と'+two.name+'が隣り合って、すやすや。',[])
   e.activity='restPair';e.sleepers=[one.id,two.id];e.spot={x:one.x,y:one.y}
 }
 team.together=rests
 for(const {a,c} of before){
  const id=a.id,k=c.k,r=rows[id]
  if(k===26){
   const other=w.actors[c.signal.friend]
   r.signalled=t
   if(!other.away&&other.act!==7&&distance(a,other)<=2&&visible(w,other,a)&&visible(w,a,other)){
    const quality=clamp(.48+.25*a.s-.55*other.body.stress,-1,1)
    connect(a,other.id,quality);connect(other,id,.37-.62*other.body.stress)
    pay[id]+=.22*quality;pay[other.id]+=.06*quality
    r.greetings++
    log('hello',a.name+'が'+other.name+'に'+(a.cat?'ゆっくりまばたき。':'声をかけた。'),[id,other.id])
   }else pay[id]-=.04
  }
  if(newsTown(w))continue
  if(k===23||k===24){
   const clue=c.signal.sight
   r.spoke=t
   if(k===24){
    r.kept++;pay[id]+=.06*a.s
    log('keep',a.name+'は目撃情報を自分の胸にしまった。',[id])
   }else{
    const post={...clue,from:id,posted:t,read:null,receipts:{}}
    team.board.unshift(post)
    r.posted++
    pay[id]+=.095*a.traits.care-.065*a.s+.03*r.bond[c.signal.friend]
    log('post',a.name+'が掲示板に「'+(multi(w)&&post.x<11?'田中家の':'')+places[region(post)]+'で'+w.actors[post.cat].name+'を見たよ」。',[id])
   }
  }
  if(k===25){
   // The chosen post existed at the start of the turn. A simultaneous
   // publication cannot replace it or be read until the next turn.
   const p=c.signal.unread
   p.receipts[id]={read:t,checked:null,hit:null}
   r.tip={from:p.from,cat:p.cat,x:p.x,y:p.y,seen:p.seen,posted:p.posted,read:t}
   r.read++;pay[id]+=.08*r.trustBy[p.from]
   log('read',a.name+'が'+w.actors[p.from].name+'の投稿を読んだ。',[id])
  }
  const tip=r.tip
  if(!tip)continue
  if(t-tip.seen>tipTTL){r.tip=null;continue}
  if(a.away||k===7||tip.read===t)continue
  // Only an observed, unobscured cell can supply negative evidence.
  const cat=w.actors[tip.cat]
  const seen=visible(w,a,cat)
  const site=visible(w,a,{...tip,cat:true})
  if(!seen&&!site)continue
  const hit=seen&&distance(cat,tip)===0
  if(hit)r.good++
  else r.miss++
  if(canLearn(a)){
    const old=r.trustBy[tip.from]
    r.trust=r.trustBy[tip.from]=clamp(old+.16*(+hit-old))
  }
  connect(a,tip.from,hit?.83:-.23)
  const p=team.board.find(p=>p.from===tip.from&&p.posted===tip.posted)
  if(p)Object.assign(p.receipts[id],{checked:t,hit})
  pay[id]+=hit?.27:-.055
  log('check',a.name+(hit?'が投稿と同じ場所に猫を見つけた。':'が見たときには、投稿と場所が違った。'),[id])
  r.tip=null
 }
 if(newsTown(w))newsStep(w,before,record,visible,connect,pay)
 else team.board.length=Math.min(team.board.length,12)
 return pay
}
export function reportsFor(w,a){
 const p=w.home?.social?.members[a.id].tip
 return p?[{...p}]:[]
}
export function validRoute(p,t,w){
 const people=w.actors
 const person=id=>Number.isInteger(id)&&people[id]?.cat===false
 if(!p||!Array.isArray(p.path)||!p.path.length||p.path.length>3||!person(p.from)||
   !(p.to===null&&p.path.length===1||person(p.to))||!Number.isInteger(p.seen)||p.seen<0||p.posted>t||
   !Number.isInteger(p.cat)||people[p.cat]?.cat!==true||!Number.isInteger(p.x)||p.x<0||p.x>=span(w)||
   !Number.isInteger(p.y)||p.y<0||p.y>=8)return false
 if(p.club!=null||p.audience!=null){
   if(!teamTown(w)||!Number.isInteger(p.club)||p.club<1||p.to!==null||p.path.length!==1||
     !Array.isArray(p.audience)||!p.audience.length||p.audience.length>=teamLimit||
     !p.audience.every(id=>person(id)&&id!==p.from)||new Set(p.audience).size!==p.audience.length)return false
 }
 const used=new Set([p.to])
 let prev=null
 for(const h of p.path){
   if(!h||!person(h.id)||used.has(h.id)||!Number.isInteger(h.confidence)||h.confidence<1||h.confidence>99||
     !Number.isInteger(h.t)||h.t<=p.seen||h.t>p.seen+tipTTL||
     (prev?h.t<prev.t+2||h.confidence>=prev.confidence:h.t>p.seen+7))return false
   used.add(h.id);prev=h
 }
 return lastWord(p).id===p.from&&lastWord(p).t===p.posted
}
export function validTip(p,t,w){
 const number=(x,lo,hi)=>Number.isInteger(x)&&lo<=x&&x<=hi
 return p&&number(p.x,0,span(w)-1)&&number(p.y,0,7)&&Number.isInteger(p.cat)&&w.actors[p.cat]?.cat===true&&
   Number.isInteger(p.from)&&w.actors[p.from]?.cat===false&&
   number(p.seen,0,t)&&(newsTown(w)?validRoute(p,t,w):number(p.posted,p.seen+1,Math.min(t,p.seen+7)))&&
   (p.read===null||number(p.read,p.posted+1,Math.min(t,p.seen+tipTTL)))
}
export function socialValid(s,t,w){
 const count=n=>Number.isInteger(n)&&n>=0&&n<=w.actors.length*t
 const level=n=>Number.isFinite(n)&&n>=-1&&n<=1
 const full=ar=>Array.isArray(ar)&&ar.length===w.actors.length
 const receipt=(p,v)=>Number.isInteger(v.read)&&v.read>p.posted&&v.read<=Math.min(t,p.seen+tipTTL)&&
   (v.checked===null?v.hit===null:Number.isInteger(v.checked)&&v.checked>v.read&&v.checked<=t&&typeof v.hit==='boolean')
 return s&&Array.isArray(s.together)&&s.together.every(k=>w.actors.some(a=>a.cat&&w.actors.some(b=>b.cat&&b.id>a.id&&k===a.id+'-'+b.id)))&&
   Array.isArray(s.board)&&s.board.length<=(teamTown(w)?112:newsTown(w)?76:12)&&s.board.every(p=>validTip(p,t,w)&&
    Object.entries(p.receipts).every(([key,v])=>w.actors[key]?.cat===false&&+key!==p.from&&receipt(p,v)))&&
   full(s.members)&&s.members.every((m,i)=>full(m.bond)&&m.bond.every(level)&&full(m.met)&&m.met.every(count)&&
    full(m.trustBy)&&m.trustBy.every(n=>level(n)&&n>=0)&&level(m.trust)&&m.trust>=0&&
    [m.good,m.miss,m.posted,m.kept,m.read,m.greetings,m.rests].every(count)&&
    [m.spoke,m.signalled].every(n=>Number.isInteger(n)&&n>=-75&&n<=t)&&
    (!m.tip||!w.actors[i].cat&&validTip(m.tip,t,w)&&m.tip.from!==i&&m.tip.read!==null&&t-m.tip.seen<=tipTTL))
}
