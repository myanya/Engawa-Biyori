import {gap} from './district.js'
import {clamp} from './brain.js'

export const catTown=w=>(w.home?.tier??w.tier)>=7
export const felineActs=['遊びに誘う','一緒に遊ぶ','あとを追う','毛づくろいする','寝床を譲る','寝床に割り込む']
export const felineKinds=['invite','play','follow','lick','yield','claim','lesson']
export const felineNames=['お誘い','ひと遊び','あとを追う','毛づくろい','寝床を譲る','割り込み','観察学習']
export const catRecord=()=>({offer:null,done:Array(6).fill(-60),ties:{},models:{},recent:[],learned:0})
export const isCatStory=e=>e.type==='daily'&&felineKinds.includes(e.activity)
const duration=[20,8,4,24,8,6]
const lessonKey=(k,id)=>k===5?'touch'+id:String(k)
const sigmoid=z=>1/(1+Math.exp(-z))
const visiblePair=(w,a,b,visible)=>b.act!==7&&visible(w,a,b)&&visible(w,b,a)
const tie=(a,id)=>a.feline.ties[id]||(a.feline.ties[id]=Array(7).fill(0))

// Snapshot only perceived candidates. A movement is one legal grid step, never
// a shortcut across a wall. The same offers are used by the player and AI.
export function felineMenu(w,a,obs,steps,reachable,levelAt){
 if(!a.feline)return null
 const cats=obs.seen.filter(b=>b.cat).sort((b,c)=>gap(a,b)-gap(a,c)||b.id-c.id)
 if(!cats.length)return null
 const r=a.feline,menu={}
 const add=(k,b,p=a)=>{
   if(b&&w.tick-r.done[k-31]>=duration[k-31])menu[k]={id:b.id,p:{x:p.x,y:p.y},distance:gap(a,b)}
 }
 const near=cats.find(b=>b.act!==7&&gap(a,b)<=2&&levelAt(w,b)<2)
 if(levelAt(w,a)<2){
   if(near&&r.offer?.from!==near.id)add(31,near)
   if(r.offer&&w.tick-r.offer.t<5)add(32,cats.find(b=>b.id===r.offer.from&&b.act!==7&&gap(a,b)<=2&&levelAt(w,b)<2))
   if(near&&gap(a,near)===1)add(34,near)
 }
 const moves=steps.slice(1).map(([dx,dy])=>({x:a.x+dx,y:a.y+dy}))
   .filter(p=>reachable(w,a,p)&&!obs.seen.some(b=>gap(b,p)===0))
 for(const b of cats){
   if(gap(a,b)<2)continue
   const p=moves.find(p=>gap(p,b)<gap(a,b))
   if(p){add(33,b,p);break}
 }
 for(const bed of w.items){
   if(bed.type!=='bed'||gap(a,bed)>1)continue
   const rival=cats.find(b=>gap(bed,b)<=1&&b.act!==7&&levelAt(w,b)<2)
   if(!rival)continue
   if(gap(a,bed)===0){
     const exit=moves.find(p=>levelAt(w,p)===0&&!w.items.some(o=>gap(p,o)===0))
     if(exit)add(35,rival,exit)
   }else if(!menu[36]&&reachable(w,a,bed)&&!obs.seen.some(b=>gap(b,bed)===0&&(!b.cat||b.act===7))){
     add(36,rival,bed)
   }
 }
 return menu
}
// An independent logistic predictor per observed kind, and per person for
// contact. Its centred estimate is a feature of both NNs, never a command.
export function felineInputs(w,a,k,offer,id){
 const model=a.feline&&a.mind.watch&&(k===5||offer)?a.feline.models[lessonKey(k,id)]:null
 return [+(k===31),+(k===32),+(k===33),+(k===34),+(k===35),+(k===36),
   offer?offer.distance/10:0,offer?w.home.social.members[a.id].bond[id]:0,model?2*sigmoid(model.z)-1:0]
}
export const felinePrior=(k,a)=>k===31?-.24:k===32?.1-.18*a.f:k===33?-.27:k===34?-.12:
 k===35?-.04-.25*a.f:k===36?-.22+.26*a.f:0

// In a tie, a single deliberate claim outranks ordinary steps onto an empty
// bed. Two claims cancel. An occupied bed opens only after a successful exit.
export function settleMoves(before){
 const landings=new Map(),same=(a,b)=>a.x===b.x&&a.y===b.y
 for(const b of before){
   if(b.away)continue
   const key=b.c.p.y*64+b.c.p.x
   if(!landings.has(key))landings.set(key,[])
   landings.get(key).push(b)
 }
 const admitted=new Set()
 for(const list of landings.values()){
   const claims=list.filter(b=>b.c.k===36)
   const b=list.length===1?list[0]:claims.length===1?claims[0]:null
   if(!b||same(b,b.c.p))continue
   if(b.c.k>=27&&b.c.k<=29&&before.some(v=>!v.away&&same(v,b.c.p)))continue
   admitted.add(b)
 }
 for(const b of admitted){
   if(b.c.k!==36)continue
   const occupant=before.find(v=>!v.away&&same(v,b.c.p))
   if(occupant&&(occupant.c.k!==35||!admitted.has(occupant)))admitted.delete(b)
 }
 return admitted
}

function learnFrom(w,watcher,b,hit,record){
 const {a,c}=b,eye=watcher.a,r=eye.feline
 const key=lessonKey(c.k,c.peer),model=r.models[key]||(r.models[key]={z:0,n:0,hits:0})
 const old=sigmoid(model.z)
 model.z=clamp(model.z+eye.mind.rate*16*(Number(hit)-old),-4,4)
 model.n++;model.hits+=Number(hit)
 const item={t:w.tick,who:a.id,peer:c.peer,k:c.k,hit,before:old,after:sigmoid(model.z)}
 r.recent.unshift(item)
 if(r.recent.length>5)r.recent.pop()
 tie(eye,a.id)[6]++
 if(++r.learned===1){
   const other=w.actors[c.peer]
   const event=record(w,'daily',eye.name+'が、'+a.name+'と'+other.name+'の様子を見て覚えた。',[eye.id])
   event.activity='lesson';event.lesson=item
 }
}
export function felineStep(w,before,pay,record,visible,levelAt,connect){
 if(!catTown(w))return
 const t=w.tick,watchers=before.filter(b=>b.a.cat&&b.a.act!==7&&!b.wasSleeping&&b.a.mind.learn&&b.a.mind.online!==false&&b.a.mind.watch)
 const newOffers=new Map()
 for(const {a,c} of before){
   if(!a.feline)continue
   const r=a.feline
   if(r.offer&&(t-r.offer.t>=5||c.k===32||a.act===7||gap(a,w.actors[r.offer.from])===Infinity))r.offer=null
 }
 for(const b of before){
   const {a,c}=b,k=c.k
   if(!a.cat||k!==5&&k<31)continue
   const id=a.id,peer=c.peer,other=w.actors[peer],r=a.feline
   let hit
   if(k===5)hit=w.pairs.some(p=>p.cat===id&&p.man===peer&&p.by.includes(id))
   else{
     const i=k-31,d=gap(a,other),moved=gap(b,a)>0
     r.done[i]=t
     if(k===31||k===32||k===34){
       hit=d<=(k===34?1:2)&&levelAt(w,a)<2&&levelAt(w,other)<2&&visiblePair(w,a,other,visible)
       // Only one open invitation per recipient. Resolve simultaneous
       // invitations in stable actor order, retaining the first one.
       if(k===31&&hit){
         hit=!newOffers.has(peer)
         if(hit)newOffers.set(peer,{from:id,t})
       }
     }else if(k===33)hit=moved&&d<c.feline.distance&&visible(w,a,other)
     else hit=moved&&gap(a,c.p)===0
     if(hit){
       if([31,32,34].includes(k)&&other.x!==a.x)a.face=Math.sign(other.x-a.x)
       tie(a,peer)[i]++
       const score=clamp(.55+.18*a.s-.42*a.body.stress-.24*a.f)
       const active=other.act!==7&&visible(w,other,a)
       if(k===32){
         a.f=clamp(a.f+.025);other.f=clamp(other.f+.025)
         pay[peer]+=.24*(1-other.f)
       }
       if(k===34){other.body.stress*=.62;pay[peer]+=.1+.08*other.traits.care}
       pay[id]+=[.13,.38,.12,.25,.18,.08][i]*score*(k===34?a.traits.care+.5:1)
       if(k===36&&active){pay[peer]-=.04;pay[id]+=.1*a.f}
       if(visible(w,a,other))connect(a,peer,k===36?.08:score)
       if(active&&k!==33)connect(other,id,k===36?-.32:k===35?.72:.52-.4*other.body.stress)
       const name=other.name
       const line=['が'+name+'を遊びに誘った。','が'+name+'の誘いに乗って、ひと遊び。',
         'が'+name+'のあとを追った。','が'+name+'の毛づくろいをした。',
         'が'+name+'に寝床を譲った。','が'+name+'のそばで寝床に割り込んだ。'][i]
       const event=record(w,'daily',a.name+line,[id,peer])
       event.activity=felineKinds[i]
     }else pay[id]-=.045
   }
   // The observer must witness both actors on both sides of the turn.
   // No target's reward, habits, hunger, preferences or NN are used.
   for(const watcher of watchers){
     const eye=watcher.a
     if(eye===a||eye===other||!watcher.seen.includes(a)||!watcher.seen.includes(other))continue
     if(visible(w,eye,a)&&visible(w,eye,other))learnFrom(w,watcher,b,hit,record)
   }
 }
 for(const [id,offer] of newOffers)w.actors[id].feline.offer=offer
}
