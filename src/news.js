import {teamTown,teamOf,teamChoices,teamTitles,deliveredTo,resolveTeams} from './teams.js'
import {clamp,drawAt} from './brain.js'
import {gap,area,districts} from './district.js'

// The action itself carries the chosen recipient. Manual histories, dream
// samples and alternative branches can thus replay an exact delivery.
export const newsTown=w=>(w.home?.tier??w.tier)>=8
export const newsActions=['個別に教える','伝言を送る','路地に誘う'].flatMap(v=>Array(10).fill(v))
  .concat(['誘いに応じる','今回は断る','待ち合わせへ','伝言を胸にしまう'])
export const addressee=k=>k>=71&&k<=80?k-71:k>=37&&k<=66?(k-37)%10:null
export const discreet=k=>k>=23&&k<=25||k>=37&&k!==69
export const newsTitles={read:'届いた便り',public:'掲示板に投稿',direct:'ふたりの内緒話',mistake:'猫の見間違い',relay:'伝言リレー',keep:'ひとりじめ',
  sealed:'胸にしまった伝言',match:'確かにいたよ',different:'あれ、いない？',ask:'路地へのお誘い',agree:'待ち合わせの約束',
  decline:'また今度',meet:'路地で合流',waited:'待ちぼうけ',elapsed:'すれ違い',busy:'お誘い見送り',...teamTitles}
export const newsKey=e=>e.headline==='assist'?e.headline+'-'+e.ids.join('-'):e.headline
export const circleRecord=()=>({invited:-100,sent:0,passed:0,sealed:0,asked:0,agreed:0,met:0,waited:0,checks:{},honor:{}})
export const junction={x:16,y:4}
export const atSquare=a=>!a.away&&a.act!==7&&gap(a,junction)<=2
export const myMeeting=(w,id)=>w.home.social.meetings?.find(p=>p.from===id||p.to===id)
export const partnerOf=(p,id)=>p.from===id?p.to:p.from
export const lastWord=p=>p.path[p.path.length-1]
export const credibility=(r,p)=>lastWord(p).confidence*r.trustBy[p.from]/100
export const tipTTL=42
export const replyWindow=14,meetingTime=36
const certainty=n=>Math.max(1,Math.min(99,Math.round(n)))
const ownsStory=(r,p)=>r.path[0].id===p.path[0].id&&r.path[0].t===p.path[0].t
const nameOf=(w,id)=>w.actors[id].name
const learningNow=a=>a.mind.learn&&a.mind.online!==false

// This is a fallible recollection for a message, not a replacement for the
// close-range sensory and contact model. No hidden positions are consulted.
function retell(w,a,raw){
 const age=w.tick-raw.seen
 const distance=Math.min(a.mind.vision,Math.hypot(a.x-raw.x,a.y-raw.y))
 const risk=distance<=1&&!age?0:clamp(.36*(distance/a.mind.vision)**2+.035*age+.13*a.f+.2*a.body.stress,0,.62)
 const others=w.actors.filter(b=>b.cat&&b.id!==raw.cat)
 const mistake=a.mind.confuse&&others.length&&drawAt(w.seed,'sighting',a.id,raw.seen,raw.cat)<risk
 const cat=mistake?others[Math.floor(drawAt(w.seed,'sighting',a.id,raw.seen,20+raw.cat)*others.length)].id:raw.cat
 return {...raw,cat,confidence:certainty(100*(1-risk))}
}
// A delivery envelope carries no ground truth and no other reader's receipt.
const envelope=p=>({cat:p.cat,x:p.x,y:p.y,seen:p.seen,from:p.from,posted:p.posted,to:p.to,
 path:p.path.map(h=>({...h})),...(p.club?{club:p.club,audience:p.audience.slice() }:{})})
export function newsChoices(w,a,call){
 const {board,members}=w.home.social,r=members[a.id],t=w.tick,tip=r.tip
 const others=w.actors.filter(b=>!b.cat&&b!==a)
 const plan=myMeeting(w,a.id)
 const club=teamOf(w,a.id)
 const allow=p=>p.from!==a.id&&deliveredTo(p,a.id)&&(!p.club||club?.id===p.club&&club.scores[p.from]?.since<p.posted&&club.scores[a.id].since<p.posted&&!a.circle.squad.lead)&&!p.receipts[a.id]&&t-p.seen<tipTTL&&
   !p.path.some(h=>h.id===a.id)&&!board.some(b=>b.receipts[a.id]&&ownsStory(b,p))
 const letter=!tip&&(board.find(p=>p.to===a.id&&allow(p))||board.find(p=>p.club&&allow(p))||board.find(allow))
 // Prior to opening, only the sender and the type of delivery are known.
 if(letter){call.unread={from:letter.from,posted:letter.posted,personal:letter.to!==null,club:letter.club};call.extra.push(25)}
 if(call.sight)call.sight=retell(w,a,call.sight)
 if(a.circle.squad){
   if(club&&a.mind.share)call.teamSight=call.sight
   if(!call.extra.includes(23))call.sight=null
 }
 const forward=tip&&!tip.club&&!tip.closed&&t+1-tip.seen<tipTTL&&tip.path.length<3
 const canPass=forward?others.filter(b=>!tip.path.some(h=>h.id===b.id)):[]
 if(canPass.length)call.extra.push(70)
 if(plan&&plan.agreed===null&&plan.to===a.id)call.extra.push(67,68)
 if(plan?.agreed!=null&&area(a)===1)call.extra.push(69)
 for(const b of others){
   if(call.sight)call.extra.push(37+b.id)
   if(canPass.includes(b))call.extra.push(47+b.id)
   if(!plan&&t-a.circle.invited>=100)call.extra.push(57+b.id)
 }
 call.audience=others.length;call.forwardCount=canPass.length
 if(a.circle.squad)teamChoices(w,a,call)
 return call
}
const noNews=Array(13).fill(0)
export function newsFeatures(w,a,k,p,call){
 if(!a.circle)return {x:noNews,prior:0}
 const r=w.home.social.members[a.id],tip=r.tip,plan=myMeeting(w,a.id)
 const direct=k>=37&&k<47,relay=k>=47&&k<57,invite=k>=57&&k<67,agree=k===67,decline=k===68
 const id=addressee(k)??(plan?partnerOf(plan,a.id):null)
 const appointed=plan?.agreed!=null
 const toward=appointed?(k===28?1:area(a)===1&&k!==27&&k!==29?gap(a,junction)-gap(p,junction):0):0
 const x=[+direct,+relay,+invite,+agree,+decline,+(k===69),+(k===70),
   direct||k===23||k===24?call.sight.confidence/100:0,
   tip?credibility(r,tip)*Math.max(0,1-(w.tick-tip.seen)/tipTTL):0,
   id!=null?r.bond[id]:0,id!=null?r.trustBy[id]:0,id!=null?(a.circle.honor[id]??.5):0,toward]
 // Divide a category's base weight among available recipients so that
 // adding more neighbours does not by itself crowd out everyday activities.
 let prior=direct?-.29:relay?-.13:invite?-.44:agree?.03:decline?-.21:k===69?-.06:k===70?-.3:0
 if(direct||relay||invite)prior-=a.mind.temp*Math.log(relay?call.forwardCount:call.audience)
 if(appointed&&k===28)prior+=.52
 if(k===69&&atSquare(a))prior+=.13
 return {x,prior}
}
export function meetingStep(w,a,obs,dirs,reachable){
 if(gap(a,junction)<=1)return {x:a.x,y:a.y}
 return dirs.slice(1).map(([dx,dy])=>({x:a.x+dx,y:a.y+dy}))
   .find(p=>gap(p,junction)<gap(a,junction)&&reachable(w,a,p)&&!obs.seen.some(v=>gap(p,v)===0))||{x:a.x,y:a.y}
}
function bulletin(w,record,kind,text,ids,letter=null){
 const e=record(w,'daily',text,ids)
 e.activity='news';e.headline=kind
 if(letter)e.letter=envelope(letter)
 return e
}
function publish(w,b,record,pay){
 const {a,c}=b,k=c.k,id=a.id,r=w.home.social.members[id],to=addressee(k),t=w.tick
 const relay=k>=47&&k<57,club=k===85?teamOf(w,id):null
 let cat,x,y,seen,confidence,actual,path
 if(relay){
   const tip=r.tip
   ;({cat,x,y,seen}=tip)
   const source=w.home.social.board.find(p=>p.from===tip.from&&p.posted===tip.posted)
   actual=source.actual
   confidence=certainty(lastWord(tip).confidence*(.58+.34*r.trustBy[tip.from]))
   path=tip.path
   tip.closed=true;a.circle.passed++
 }else{
   ;({cat,x,y,seen,confidence}=club?c.signal.teamSight:c.signal.sight)
   // For the town's retrospective only. Kept out of the recipient's memory.
   actual=Object.values(a.memory).find(m=>m.cat&&m.t===seen&&m.x===x&&m.y===y)?.id??cat
   path=[]
   r.spoke=t
   if(club){a.circle.squad.spoke=t;club.scores[id].shares++}
   else if(k===23)r.posted++
   else a.circle.sent++
 }
 const p={cat,x,y,seen,from:id,to,posted:t,read:null,receipts:{},actual,path:[...path,{id,t,confidence}]}
 if(club){
   p.club=club.id
   p.audience=club.ids.filter(i=>i!==id)
 }
 w.home.social.board.unshift(p)
 const kind=club?'dispatch':relay?'relay':to===null?'public':'direct'
 const target=club?'仲間だけに':to===null?'掲示板に':nameOf(w,to)+(relay?'に伝言':'だけに')
 const text=a.name+'が'+target+'「'+districts[area(p)]+'に'+nameOf(w,cat)+(confidence<75?'かも':'がいたよ')+'」。'
 const e=bulletin(w,record,kind,text,[id],p)
 e.actual=actual
 pay[id]+=(relay?.072:.09)*a.traits.care-.04*a.s+(to==null?0:.08*r.bond[to])
}
// Unread, out-of-sight and expired messages cannot modify trust. Only the
// immediate sender is rated, by this reader, using current visible evidence.
function verifyNews(w,a,record,visible,connect,pay){
 const id=a.id,t=w.tick,team=w.home.social,r=team.members[id],tip=r.tip
 if(!tip)return
 if(t-tip.seen>tipTTL){r.tip=null;return}
 if(a.away||a.act===7||tip.read===t||!visible(w,a,{...tip,cat:true}))return
 const occupant=w.actors.find(b=>b.cat&&gap(b,tip)===0&&visible(w,a,b))
 const hit=occupant?.id===tip.cat
 const sender=tip.from,old=r.trustBy[sender],weight=.24*lastWord(tip).confidence/100*(1-(t-tip.seen)/(tipTTL+1))
 if(learningNow(a))r.trust=r.trustBy[sender]=clamp(old+weight*(+hit-old))
 if(hit)r.good++
 else r.miss++
 const counts=a.circle.checks[sender]||(a.circle.checks[sender]=[0,0])
 counts[hit?0:1]++
 connect(a,sender,hit?.83:-.23)
 const post=team.board.find(p=>p.from===sender&&p.posted===tip.posted)
 const result={checked:t,hit,found:occupant?.id??null,before:old,after:r.trustBy[sender]}
 Object.assign(post.receipts[id],result)
 const verdict=hit?'を見つけた。':occupant?'の代わりに'+occupant.name+'がいた。':'は見つからなかった。'
 const e=bulletin(w,record,hit?'match':'different',a.name+'が'+nameOf(w,sender)+'の情報を確認。'+nameOf(w,tip.cat)+verdict,[id],tip)
 e.verdict=result
 pay[id]+=hit?.27:-.055
 r.tip=null
}
export function newsStep(w,before,record,visible,connect,pay){
 const team=w.home.social,t=w.tick
 for(const b of before){
   const {a,c}=b,id=a.id,k=c.k,r=team.members[id]
   if(!a.circle)continue
   if(k===23||k===85||k>=37&&k<57)publish(w,b,record,pay)
   if(k===24){
     if(a.circle.squad)a.circle.squad.spoke=t
     r.spoke=t;r.kept++;pay[id]+=.06*a.s
     bulletin(w,record,'keep',a.name+'は'+nameOf(w,c.signal.sight.cat)+'の目撃情報をひとりじめ。',[id])
   }
   if(k===70){
     r.tip.closed=true;a.circle.sealed++;pay[id]+=.05*a.s
     bulletin(w,record,'sealed',a.name+'は聞いた話を自分の胸にしまった。',[id],r.tip)
   }
   if(k===25){
     const m=c.signal.unread
     const p=team.board.find(v=>v.from===m.from&&v.posted===m.posted)
     p.receipts[id]={read:t,checked:null,hit:null}
     r.tip={...envelope(p),read:t,closed:false}
     if(p.club)a.circle.squad.lead={from:p.from,posted:p.posted,read:t,started:null}
     r.read++;pay[id]+=.08*r.trustBy[p.from]
     bulletin(w,record,'read',a.name+'が'+nameOf(w,p.from)+(p.club?'からのチーム便':p.to===null?'の投稿':'からの便り')+'を読んだ。',[id],p)
   }
   verifyNews(w,a,record,visible,connect,pay)
 }
 // Retain every actionable original even if a burst of relays fills the feed.
 team.board=team.board.filter((p,i)=>i<12||t-p.seen<=tipTTL)
 settleMeetings(w,before,record,visible,connect,pay)
 if(teamTown(w))resolveTeams(w,before,record,connect,pay,tipTTL)
}
function settleMeetings(w,before,record,visible,connect,pay){
 const team=w.home.social,t=w.tick
 // Only a reply selected against a previous invitation can settle it.
 for(const p of team.meetings.slice()){
   const {from,to}=p,ids=[from,to],one=w.actors[from],two=w.actors[to],names=one.name+'と'+two.name
   const end=()=>team.meetings.splice(team.meetings.indexOf(p),1)
   if(p.agreed===null){
     if(two.act===67){
       p.agreed=t;p.until=t+meetingTime;two.circle.agreed++
       bulletin(w,record,'agree',two.name+'が'+one.name+'の誘いに応じた。路地で待ち合わせ。',[to,from])
       pay[to]+=.08+.07*team.members[to].bond[from]
     }else if(two.act===68||t>=p.until){
       if(two.act===68)bulletin(w,record,'decline',two.name+'が'+one.name+'に「また今度ね」。',[to,from])
       else bulletin(w,record,'elapsed',names+'は、お誘いの期限が過ぎた。',ids)
       end()
     }
     continue
   }
   const meet=atSquare(one)&&atSquare(two)&&visible(w,one,two)&&visible(w,two,one)
   for(const id of ids){
     const a=w.actors[id],other=partnerOf(p,id),r=a.circle
     if(atSquare(a)&&a.act===69&&!p.waiting.includes(id))p.waiting.push(id)
     if(meet||t>=p.until&&p.waiting.includes(id)&&atSquare(a)){
       const old=r.honor[other]??.5
       if(learningNow(a))r.honor[other]=old+.17*(+meet-old)
       connect(a,other,meet?.9:-.18)
       pay[id]+=meet?.37:-.09
       if(meet)r.met++
       else{
         r.waited++
         bulletin(w,record,'waited',a.name+'は路地で'+nameOf(w,other)+'を待ったが、会えなかった。',[id])
       }
     }
   }
   if(meet)bulletin(w,record,'meet',names+'が約束どおり路地で合流！',ids)
   if(!meet&&t>=p.until)bulletin(w,record,'elapsed',names+'の待ち合わせは、合流できないまま時間切れ。',ids)
   if(meet||t>=p.until)end()
 }
 // Requests do not expose another person's schedule in the action menu.
 // At most one pending or agreed plan per participant.
 for(const {a,c} of before){
   if(c.k<57||c.k>=67)continue
   const from=a.id,to=addressee(c.k)
   a.circle.invited=t
   if(myMeeting(w,from)||myMeeting(w,to)){
     bulletin(w,record,'busy',a.name+'は'+nameOf(w,to)+'に声をかけようとしたが、今回は誘えなかった。',[from])
     pay[from]-=.02;continue
   }
   team.meetings.push({from,to,asked:t,agreed:null,until:t+replyWindow,waiting:[]})
   a.circle.asked++
   bulletin(w,record,'ask',a.name+'が'+nameOf(w,to)+'に「路地で一緒に猫を探さない？」。',[from,to])
   pay[from]+=.05+.06*team.members[from].bond[to]
 }
}
