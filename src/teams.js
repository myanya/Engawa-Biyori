import {area,gap,allowed,districts} from './district.js'
import {drawAt} from './brain.js'

// Invitation actions encode the addressee. IDs 0..9 are stable even after edits.
export const teamTown=w=>(w.home?.tier??w.tier)>=9
export const teamActs=[...Array(10).fill('チームに誘う'),'参加する','参加を断る','脱退する','解散する','仲間に知らせる','手がかりを追う']
export const teamTitles={invite:'チームへの誘い',form:'チーム結成',join:'新しい仲間',pass:'今回はひとりで',timeout:'招待の期限',occupied:'誘えなかった日',
  quit:'チームを離れて',close:'チーム解散',dispatch:'仲間に知らせた',track:'手がかりを追って',assist:'連携キャッチ',race:'仲間に先を越された',tie:'ふたり以上で同時に'}
export const teamBook=()=>({serial:0,clubs:[],offers:[]})
export const teamRecord=()=>({asked:-72,spoke:-24,lead:null})
export const teamOf=(w,id)=>w.home?.social?.teams?.clubs.find(c=>c.ids.includes(id))
export const offerFor=(w,id)=>w.home.social.teams.offers.find(o=>o.from===id||o.to===id)
export const teamColor=n=>['#246455','#9c5550','#795294','#375e89'][(n-1)%4]
export const teamName=n=>['ひなた','たんぽぽ','夕やけ','こもれび','すずらん','ほたる','あじさい'][ (n-1)%7 ]+'組'+(n>7?'・'+n:'')
export const inviteLife=24
export const teamLimit=4
export const deliveredTo=(p,id)=>p.club!=null?p.audience.includes(id):p.to===null||p.to===id
export const teamLead=(w,a)=>{
 const lead=a.circle?.squad?.lead
 if(!lead)return null
 const message=w.home.social.board.find(p=>p.from===lead.from&&p.posted===lead.posted)
 if(!message)return null
 const {x,y,cat,seen,from}=message
 return {x,y,cat,seen,from}
}
function memberScore(t){return {since:t,shares:0,runs:0,catches:0,assists:0}}
export function teamChoices(w,a,call){
 const id=a.id,r=a.circle.squad,c=teamOf(w,id),offer=offerFor(w,id)
 call.club=c?.id
 if(offer?.to===id){
   call.inviter=offer.from
   call.extra.push(81,82)
 }
 if(!offer&&(!c||c.ids[0]===id&&c.ids.length<teamLimit)&&w.tick-r.asked>=72){
   // Do not reveal other people's memberships or pending decisions in this menu.
   for(const b of w.actors)if(!b.cat&&b.id!==id&&!c?.ids.includes(b.id))call.extra.push(71+b.id)
 }
 if(!c)return
 call.extra.push(83)
 if(c.ids[0]===id)call.extra.push(84)
 if(call.teamSight&&w.tick-r.spoke>=24&&a.mind.share)call.extra.push(85)
 const p=teamLead(w,a)
 if(p&&area(a)===area(p))call.extra.push(86)
}
// Look only at the received coordinates and one's own field of view.
// Crossing a threshold still requires a normal, permitted travel action.
export function followStep(w,a,obs,dirs,reachable){
 const lead=teamLead(w,a),goal=obs.seen.find(b=>b.id===lead.cat)||lead
 const open=dirs.slice(1).map(([dx,dy])=>({x:a.x+dx,y:a.y+dy})).filter(p=>
   reachable(w,a,p)&&!obs.seen.some(b=>gap(p,b)===0)&&gap(p,goal)<gap(a,goal))
 return open[0]||{x:a.x,y:a.y}
}
const noClub=Array(15).fill(0)
export function teamFeatures(w,a,k,call){
 if(!a.circle?.squad||!call)return {x:noClub,prior:0}
 const ask=k>=71&&k<=80,r=w.home.social.members[a.id]
 const other=ask?k-71:call.inviter,club=teamOf(w,a.id),lead=teamLead(w,a)
 const to=lead&&area(a)!==area(lead)?(area(a)===1?area(lead):1):-1
 const travel=to>=0&&k===27+to&&allowed(w,a,area(lead))
 const trust=other==null?0:r.trustBy[other],bond=other==null?0:r.bond[other]
 const honor=other==null?0:(a.circle.honor[other]??.5)
 const ready=k===25&&call.unread.club!=null
 const x=[+ask,+(k===81),+(k===82),+(k===83),+(k===84),+(k===85),+(k===86),+ready,+!!club,
   bond,trust,honor,+(!!lead),+travel,k===85?call.teamSight.confidence/100:0]
 let prior=ask?-.12-a.mind.temp*Math.log(Math.max(1,call.audience-(club?club.ids.length-1:0))):
   k===81?.17:k===82?-.23:k===83||k===84?-1.02:k===85?.22:k===86?.24:ready?.61:travel?.87:0
 if(ask||k===81)prior+=.09*bond+.08*(trust+honor-1)
 return {x,prior}
}
function teamNote(w,record,kind,text,ids,club){
 const e=record(w,'daily',text,ids.slice())
 e.activity='news';e.headline=kind
 if(club)e.club=club.id
 return e
}
function settleSearch(w,club,before,record,connect,pay,ttl){
 const {ids,scores}=club,t=w.tick,at=id=>w.actors[id],name=id=>at(id).name
 const say=(kind,line,who)=>{
   const e=teamNote(w,record,kind,line,who,club)
   if(kind==='tie')return
   const a=at(who[0]),lead=a.circle.squad.lead
   const p=w.home.social.board.find(b=>b.from===lead.from&&b.posted===lead.posted)
   // Preserve the route for the observer even after the bulletin expires.
   e.chase={...a.circle.squad.lead,cat:p.cat,actual:p.actual,seen:p.seen,confidence:p.path[0].confidence}
 }
 const hits=w.pairs.filter(p=>p.start&&ids.includes(p.man))
 for(const {man} of hits)scores[man].catches++
 for(const id of ids){
   const a=at(id),r=a.circle.squad,lead=teamLead(w,a)
   if(!lead){r.lead=null;continue}
   if(t-lead.seen>ttl){r.lead=null;continue}
   const b=before[id],to=area(a)
   const arrived=area(b)!==area(lead)&&to!==area(b)&&to===(area(b)===1?area(lead):1)
   if(!r.lead.started&&(a.act===86||arrived&&allowed(w,a,area(lead)))&&r.lead.read<t){
     r.lead.started=t;scores[id].runs++
     say('track',a.name+'が'+name(lead.from)+'の便りを頼りに、'+districts[area(lead)]+'で目撃されたという'+name(lead.cat)+'を探し始めた。',[id])
     pay[id]+=.055
   }
 }
 // A result is reported to the people involved. Never pick a winner by array order.
 for(const cat of new Set(hits.map(h=>h.cat))){
   const winners=hits.filter(p=>p.cat===cat).map(p=>p.man)
   const runners=ids.filter(i=>at(i).circle.squad.lead?.started&&teamLead(w,at(i))?.cat===cat)
   if(winners.length>1)say('tie',winners.map(name).join('と')+'が同じ手で'+name(cat)+'をキャッチ！',winners)
   for(const id of runners){
     const source=teamLead(w,at(id)).from
     if(winners.includes(id)){
       scores[source].assists++
       const voluntary=hits.find(p=>p.cat===cat&&p.man===id).by[0]===cat
       say('assist',name(source)+'が知らせた'+name(cat)+(voluntary?'が、'+name(id)+'にすりすり！':'を、'+name(id)+'がキャッチ！'),[id,source])
       pay[id]+=.21;pay[source]+=.32*at(source).traits.care
       connect(at(id),source,.92);connect(at(source),id,.7)
     }else{
       say('race',name(id)+'も探していた'+name(cat)+'を、'+winners.map(name).join('と')+'が先にキャッチ。',[id,...winners])
       pay[id]-=.065*at(id).s
     }
     at(id).circle.squad.lead=null
   }
 }
}
function enroll(w,book,o,record,connect,pay){
 const t=w.tick,{from,to}=o,one=w.actors[from],two=w.actors[to]
 let c=teamOf(w,from)
 if(!c){
   c={id:++book.serial,born:t,ids:[from],scores:{[from]:memberScore(t)}}
   book.clubs.push(c)
 }
 c.ids.push(to);c.scores[to]=memberScore(t)
 const text=o.club?two.name+'が'+teamName(c.id)+'に加わった。':one.name+'と'+two.name+'が「'+teamName(c.id)+'」を結成！'
 teamNote(w,record,o.club?'join':'form',text,c.ids,c)
 for(const [id,peer] of [[from,to],[to,from]]){
   connect(w.actors[id],peer,.57);pay[id]+=.12*w.actors[id].traits.care
 }
}
export function resolveTeams(w,before,record,connect,pay,ttl){
 const book=w.home.social.teams,t=w.tick,actor=id=>w.actors[id]
 // All deliveries and catches use the roster at decision time. Departures
 // and replies become effective only after this turn's work has been counted.
 for(const c of book.clubs.slice()){
   settleSearch(w,c,before,record,connect,pay,ttl)
   const left=c.ids.filter(id=>actor(id).act===83),close=actor(c.ids[0]).act===84||c.ids.length-left.length<2
   for(const id of left)teamNote(w,record,'quit',actor(id).name+'が'+teamName(c.id)+'を離れた。',c.ids,c)
   if(close){
     teamNote(w,record,'close',teamName(c.id)+'は解散。また会おうね。',c.ids,c)
     book.clubs.splice(book.clubs.indexOf(c),1)
   }
   for(const id of close?c.ids:left){
     actor(id).circle.squad.lead=null
     delete c.scores[id]
   }
   c.ids=c.ids.filter(id=>!left.includes(id))
   for(const id of c.ids)if(left.includes(actor(id).circle.squad.lead?.from))actor(id).circle.squad.lead=null
 }
 for(const o of book.offers.slice()){
   const {from,to}=o,a=actor(from),b=actor(to),c=teamOf(w,from)
   const cancelled=(c?.id??null)!==o.club
   if(!cancelled&&b.act===81)enroll(w,book,o,record,connect,pay)
   else if(!cancelled&&b.act===82)teamNote(w,record,'pass',b.name+'は'+a.name+'の勧誘に「今日はひとりで」。',[to,from],c)
   else if(cancelled||t>=o.until)teamNote(w,record,'timeout',a.name+'から'+b.name+'への招待が終了した。',[from,to],c)
   else continue
   book.offers.splice(book.offers.indexOf(o),1)
 }
 // Resolve clashing invitations by a dedicated seed draw, never by NN priority.
 const asking=before.filter(b=>b.c.k>=71&&b.c.k<=80)
 for(const b of asking)b.lot=drawAt(w.seed,'recruit',b.a.id,t)
 for(const {a,c} of asking.sort((l,r)=>l.lot-r.lot)){
   const from=a.id,to=c.k-71,club=teamOf(w,from)
   a.circle.squad.asked=t
   if(offerFor(w,from)||offerFor(w,to)||teamOf(w,to)||(club?.id??null)!==(c.signal.club??null)){
     teamNote(w,record,'occupied',a.name+'は'+actor(to).name+'を今回は誘えなかった。',[from],club)
     pay[from]-=.035;continue
   }
   book.offers.push({from,to,asked:t,until:t+inviteLife,club:club?.id??null})
   teamNote(w,record,'invite',a.name+'が'+actor(to).name+'を'+(club?teamName(club.id)+'に誘った。':'「一緒に猫を探さない？」と誘った。'),[from,to],club)
 }
}
