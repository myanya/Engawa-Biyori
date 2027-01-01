import {clamp} from './brain.js'
import {places,region} from './routines.js'

const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)
const socialEnabled=w=>w.home.tier>=4
const canLearn=a=>a.mind.learn&&a.mind.online!==false
const links=()=>({bond:[0,0,0,0],met:[0,0,0,0],trust:.5,good:0,miss:0,posted:0,kept:0,read:0,
  spoke:-75,signalled:-35,greetings:0,rests:0,tip:null})
export const network=()=>({members:Array.from({length:4},links),board:[],together:false})
export const tipTTL=42
// Build an offer from private perception before any moves are resolved.
export function conversation(w,a,obs){
 if(!socialEnabled(w)||a.away||a.hand!=null)return null
 const team=w.home.social,r=team.members[a.id],extra=[]
 const friend=a.cat?1-a.id:5-a.id
 const near=obs.seen.find(b=>b.id===friend&&distance(b,a)<=2)
 if(near&&w.tick-r.signalled>=35)extra.push(26)
 if(a.cat)return {extra,friend}
 let sight=null
 if(w.tick-r.spoke>=75){
   const cat=obs.seen.filter(b=>b.cat).sort((x,y)=>distance(a,x)-distance(a,y))[0]
   const memory=Object.values(a.memory).filter(m=>m.cat&&w.tick-m.t<=6).sort((x,y)=>y.t-x.t)[0]
   const clue=cat||memory
   if(clue){
     sight={cat:clue.id,x:clue.x,y:clue.y,seen:cat?w.tick:memory.t}
     extra.push(23,24)
   }
 }
 const unread=team.board.find(p=>p.from!==a.id&&p.read===null&&w.tick-p.seen<tipTTL)
 if(unread&&!r.tip)extra.push(25)
 return {extra,friend,sight,unread}
}
export function socialFeatures(w,a,k,p,call,peer){
 if(!socialEnabled(w))return {x:[0,0,0,0,0,0,0,0],prior:0}
 const r=w.home.social.members[a.id],tip=r.tip
 const familiar=peer&&Number.isInteger(peer.id)?r.bond[peer.id]:0
 const towards=tip&&!a.away?(distance(a,tip)-distance(p,tip))*r.trust:0
 const strength=tip?clamp(1-(w.tick-tip.seen)/tipTTL):0
 const direction=peer?distance(a,peer)-distance(p,peer):0
 const x=[+(k===23),+(k===24),+(k===25),+(k===26),towards*strength,
   k===25?r.trust:0,k>=23&&call?r.bond[call.friend]:0,direction*familiar]
 const prior=k===23?-.32:k===24?-.37:k===25?-.25:k===26?-.27:0
 return {x,prior}
}
const learnBond=(r,id,value)=>{r.bond[id]=clamp(r.bond[id]+.09*(value-r.bond[id]),-1,1)}
export function socialStep(w,before,record,visible){
 const pay=[0,0,0,0]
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
 const [one,two]=w.actors,rest=one.act===7&&two.act===7&&distance(one,two)===1
 if(rest&&!team.together){
   for(const a of [one,two]){rows[a.id].rests++;pay[a.id]+=.04}
   // The observer can see both sleepers. Neither learns the other's identity.
   log('restPair','ミケとクロが隣り合って、すやすや。',[])
 }
 team.together=rest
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
  if(k===23||k===24){
   const clue=c.signal.sight
   r.spoke=t
   if(k===24){
    r.kept++;pay[id]+=.06*a.s
    log('keep',a.name+'は目撃情報を自分の胸にしまった。',[id])
   }else{
    const post={...clue,from:id,posted:t,read:null,checked:null,hit:null}
    team.board.unshift(post)
    r.posted++
    pay[id]+=.095*a.traits.care-.065*a.s+.03*r.bond[5-id]
    log('post',a.name+'が掲示板に「'+places[region(post)]+'で'+w.actors[post.cat].name+'を見たよ」。',[id])
   }
  }
  if(k===25){
   // The chosen post existed at the start of the turn. A simultaneous
   // publication cannot replace it or be read until the next turn.
   const p=c.signal.unread
   p.read=t
   r.tip={from:p.from,cat:p.cat,x:p.x,y:p.y,seen:p.seen,posted:p.posted,read:t}
   r.read++;pay[id]+=.08*r.trust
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
  if(canLearn(a))r.trust=clamp(r.trust+.16*(+hit-r.trust))
  connect(a,tip.from,hit?.83:-.23)
  const p=team.board.find(p=>p.from===tip.from&&p.posted===tip.posted)
  if(p){p.checked=t;p.hit=hit}
  pay[id]+=hit?.27:-.055
  log('check',a.name+(hit?'が投稿と同じ場所に猫を見つけた。':'が見たときには、投稿と場所が違った。'),[id])
  r.tip=null
 }
 team.board.length=Math.min(team.board.length,12)
 return pay
}
export function reportsFor(w,a){
 const p=w.home?.social?.members[a.id].tip
 return p?[{...p}]:[]
}
export function validTip(p,t){
 const number=(x,lo,hi)=>Number.isInteger(x)&&lo<=x&&x<=hi
 return p&&number(p.x,0,10)&&number(p.y,0,7)&&number(p.cat,0,1)&&number(p.from,2,3)&&
   number(p.seen,0,t)&&number(p.posted,p.seen+1,Math.min(t,p.seen+7))&&
   (p.read===null||number(p.read,p.posted+1,Math.min(t,p.seen+tipTTL)))
}
export function socialValid(s,t){
 const count=n=>Number.isInteger(n)&&n>=0&&n<=2*t
 const level=n=>Number.isFinite(n)&&n>=-1&&n<=1
 const four=ar=>Array.isArray(ar)&&ar.length===4
 return s&&typeof s.together==='boolean'&&Array.isArray(s.board)&&s.board.length<=12&&
   s.board.every(p=>validTip(p,t)&&(p.checked===null?p.hit===null:
     p.read!==null&&Number.isInteger(p.checked)&&p.checked>p.read&&p.checked<=t&&typeof p.hit==='boolean'))&&
   four(s.members)&&s.members.every((m,i)=>four(m.bond)&&m.bond.every(level)&&four(m.met)&&m.met.every(count)&&
    level(m.trust)&&m.trust>=0&&[m.good,m.miss,m.posted,m.kept,m.read,m.greetings,m.rests].every(count)&&
    [m.spoke,m.signalled].every(n=>Number.isInteger(n)&&n>=-75&&n<=t)&&
    (!m.tip||i>=2&&validTip(m.tip,t)&&m.tip.from!==i&&m.tip.read!==null&&t-m.tip.seen<=tipTTL))
}
