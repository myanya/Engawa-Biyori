import {teamTown,teamOf,teamBook,teamActs,teamFeatures,followStep} from './teams.js'
import {newsActions,newsTown,newsFeatures,newsTitles,newsKey,meetingStep,addressee,myMeeting} from './news.js'
import {felineActs,felineInputs,felineMenu,felinePrior,settleMoves,isCatStory} from './feline.js'
import {blankResident,editable,initialCommunity,mealTarget,shareFood,setProfile} from './residents.js'
import {multi,span,area,localX,gap,sameArea,doorway,isDoor,prepareDistrict,passages,routeFeatures,arrive,allowed} from './district.js'
import {network,conversation,socialFeatures,socialStep,reportsFor} from './social.js'
import {makeRoutine,routineFeatures,learnRoutine} from './routines.js'
import {homeRange,catActions,catFeatures,catStep} from './range.js'
import {stages,personalFunds,duty,extraMenu,humanActions,humanFeatures,townStep} from './town.js'
import {startDay,noteDay} from './daybook.js'
import {household,keeper,gate,workWindow,lifeInputs,lifeMenu,lifeStep,footDue,observeBeds,keepLife} from './life.js'
import {brain,drawAt,prediction,clamp,update} from './brain.js'
export const W=11,H=8
export const dirs=[[0,0],[0,-1],[1,0],[0,1],[-1,0]]
export const actions=['待つ','北へ','東へ','南へ','西へ','触れる','食べる','眠る','しゃがむ','手を伸ばす','手を引く','頬を撫でる','身をかわす','仕事に行く','ベッドを買う','買わずに帰る','働く','家に向かう','休憩','おやつを出す','毛づくろい','日向ぼっこ','見回す','掲示板に投稿','内緒にする','投稿を読む','あいさつ','田中家に入る','路地に出る','佐藤家に入る','ごはんを分ける',...felineActs,...newsActions,...teamActs]
export function actionName(a,k){
  if(k===26&&a.cat)return 'まばたき'
  if(k===14&&a.id===3)return 'おやつを買う'
  if(k===18&&a.id>=5)return a.hobby==='お茶'?'お茶を飲む':a.hobby==='読書'?'本を読む':'写真を撮る'
  if(k===18)return a.id===2?'お茶を飲む':'本を読む'
  if(k===10&&a.crouch&&a.hand==null&&a.gesture?.result!=='withdraw')return '立ち上がる'
  if(k===5)return a.cat?'頬を寄せる':'背を撫でる'
  return actions[k]
}
export const types={bed:'猫ベッド',food:'ごはん',box:'段ボール',rock:'植木鉢',step:'踏み台',fence:'塀'}
export const clone=v=>typeof structuredClone==='function'?structuredClone(v):JSON.parse(JSON.stringify(v))
const dist=gap
const at=(a,b)=>a.x===b.x&&a.y===b.y
const near=(a,xs)=>xs.reduce((v,x)=>!v||dist(a,x)<dist(a,v)?x:v,null)
export const clock=t=>{let m=Math.floor(480+t*.4);return {day:1+Math.floor(m/1440),time:[Math.floor(m/60)%24,m%60].map(x=>String(x).padStart(2,'0')).join(':')}}
// One supported garden. These tags identify the snapshot, never select code paths.
export const gardenFormat=Object.freeze({format:'engawa-17',rules:14,rng:'split'})
export function create(seed=447,tier=stages.length-1){
  if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('invalid garden seed')
  const w={...gardenFormat,home:household(),foot:false,coNap:null,newsAlbum:[],catAlbum:[],firstVisits:[],homeLog:[],traces:[],misses:[],branch:0,origins:[],naps:[],firsts:{},moments:[],trail:[],seed:seed>>>0,tick:0,items:[
    ['bed',1,0],['food',8,1],['box',8,5],['rock',3,3],['rock',7,3],['food',2,6],['bed',5,0],
    ['step',9,4],['fence',9,3],['fence',10,3],['step',2,4],['fence',1,4]
  ].map(([type,x,y])=>({type,x,y})),actors:[],events:[],pairs:[],counts:{},catch:0,serial:0}
  if(!Number.isInteger(tier)||!stages[tier])throw Error('invalid stage')
  const spec=[['ミケ','人見知り',4,4,.17,.21,.66,.3,.65,true,0],['クロ','好奇心旺盛',8,6,.37,.53,.42,.6,.94,true,2],
              ['田中さん','甘やかし上手',3,1,.23,.12,.76,.76,.83,false,0],['佐藤さん','せっかち',7,4,.45,.25,.64,.55,.98,false,2]]
  if(tier>=5)spec.push(['きなこ','のんびり屋',5,4,.19,.28,.58,.47,.77,true,1],['森さん','気長な写真家',3,2,.27,.13,.74,.61,.82,false,1])
  const n=spec.length
  w.daybook=startDay(0,n)
  Object.assign(w.home,personalFunds(2),{tier,sato:personalFunds(3),social:network(n),ranges:{},rhythms:Array.from({length:n},makeRoutine)})
  if(newsTown(w))w.home.social.meetings=[]
  if(teamTown(w))w.home.social.teams=teamBook()
  if(multi(w)){prepareDistrict(w);w.home.mori=personalFunds(5)}
  for(const [i,[name,label,x,y,h,f,s,aff,desire,cat,base]] of spec.entries()){
    const residence=multi(w)?base:0
    const a=blankResident(w,i,cat,x+residence*W,y,name,label,residence,h,f,s,aff,desire,n)
    if(a.cat)w.home.ranges[i]=homeRange(a,span(w)*H)
    w.actors.push(a)
  }
  if(editable(w))initialCommunity(w)
  note(w,'start',multi(w)?'路地をはさんだ朝。３匹と３人の観察を始めた。':'縁側の朝。２匹と２人の観察を始めた。',[])
  return w
}
function recordEvent(w,type,text,ids){
  const e={n:++w.serial,branch:w.branch,t:w.tick,type,text,ids}
  if(ids.length&&!w.actors[ids[0]].away){
    const {x,y}=w.actors[ids[0]]
    e.spot={x,y}
  }
  w.events.unshift(e)
  if(w.events.length>120)w.events.pop()
  return e
}
// Edits can occur several times within one turn. Record each one immediately.
export function note(w,type,text,ids,spot){
  const e=recordEvent(w,type,text,ids)
  if(spot)e.spot=spot
  e.frame=captureFrame(w)
  const x=w.experiment
  if(x&&type==='edit'&&w.tick-x.start<=compareTurns){
    const changes=x.changes
    changes.push({t:w.tick,text,spot:e.spot})
    if(changes.length>20)changes.shift()
    x.trial[w.tick-x.start]=observation(w,e.frame)
  }
  return e
}
export function levelAt(w,p){
  if(p.away)return 0
  const item=w.items.find(o=>at(o,p))
  return item?.type==='fence'?2:item?.type==='step'?1:0
}
function withinReach(w,a,b){
  return !a.away&&!b.away&&dist(a,b)===1&&levelAt(w,a)<2&&levelAt(w,b)<2
}
// Only vacated cells leave a trace. Its widening radius trades precision for
// range. The observer never gets a name, an absolute position or a time.
export const traceLife=8
function scent(w,a){
  let best=0,odor=null
  for(const r of w.traces||[]){
    if(r.cat===a.cat)continue
    const d=dist(a,r)
    if(d>1+Math.floor(r.age/2))continue
    const score=11-r.age-2*d
    if(score<=best)continue
    best=score
    odor={x:Math.sign(r.x-a.x),y:Math.sign(r.y-a.y),power:Math.min(3,Math.ceil(score/4))}
  }
  return odor
}
export function visible(w,a,p){
  if(a.away||p.away||!sameArea(a,p))return false
  let dx=p.x-a.x,dy=p.y-a.y,n=Math.max(Math.abs(dx),Math.abs(dy))
  const high=levelAt(w,a)===2
  if(dx*dx+dy*dy>(a.mind.vision+Number(high))**2)return false
  for(let i=1;i<n;i++){
    const x=Math.round(a.x+i*dx/n),y=Math.round(a.y+i*dy/n)
    if(w.items.some(o=>o.x===x&&o.y===y&&(o.type==='rock'||o.type==='fence'&&!high&&levelAt(w,p)<2)))return false
  }
  if(dist(a,p)>1&&p.cat&&w.items.some(o=>o.type==='box'&&at(o,p)))return false
  return true
}
export function sense(w,a){
  const seen=[],heard=[],smell=[]
  if(a.away)return {seen,heard,smell,odor:null}
  if(w.foot&&a.act!==7&&dist(a,gate)<=8)heard.push({x:Math.sign(gate.x-a.x),y:Math.sign(gate.y-a.y),gate:true})
  for(const b of w.actors)if(a!==b&&!b.away){
    if(visible(w,a,b))seen.push(b)
    else if(dist(a,b)<=6&&(b.act>=1&&b.act<=4||b.act===33||b.act===35||b.act===36))heard.push({x:Math.sign(b.x-a.x),y:Math.sign(b.y-a.y)})
  }
  for(const o of w.items)if(o.type==='food'&&dist(a,o)<=6)smell.push(o)
  return {seen,heard,smell,odor:scent(w,a)}
}
function remember(w,a,obs){
  for(const b of obs.seen)a.memory['p'+b.id]={x:b.x,y:b.y,cat:b.cat,id:b.id,t:w.tick}
  for(const o of w.items)if(visible(w,a,o)||obs.smell.includes(o))a.memory['i'+o.x+'-'+o.y]={...o,t:w.tick}
  for(const [key,m] of Object.entries(a.memory)){
    const stale=m.id!=null?w.tick-m.t>a.mind.memory:w.tick-m.t>4*a.mind.memory
    const empty=visible(w,a,m)&&(m.id!=null?w.actors[m.id].away||!at(w.actors[m.id],m):!w.items.some(o=>at(o,m)&&o.type===m.type))
    if(stale||empty)delete a.memory[key]
  }
}
function targets(w,a,obs){
  if(a.away)return {}
  const mem=Object.values(a.memory).filter(m=>sameArea(a,m))
  const beds=mem.filter(m=>m.type==='bed')
  const plush=a.cat&&a.f>.23&&near(a,beds.filter(m=>m.bed!=null))
  return {friend:near(a,obs.seen.filter(b=>b.cat!==a.cat))||near(a,mem.filter(m=>m.cat!=null&&m.cat!==a.cat)),
   food:near(a,[...obs.smell,...mem.filter(m=>m.type==='food')]),bed:plush||near(a,beds),
   sound:obs.heard[0]}
}
function reachable(w,a,p){
  if(!sameArea(a,p)||p.y<0||p.y>=H)return false
  if(!a.cat&&area(a)!==1&&((a.y<=1)!==(p.y<=1))&&Math.abs(localX(a)-5)>1)return false
  if(levelAt(w,p)>(a.cat?levelAt(w,a)+1:0))return false
  return !w.items.some(o=>at(p,o)&&(o.type==='rock'||(!a.cat&&o.type==='box')))
}
function progress(a,p,target){return target&&sameArea(a,p)&&sameArea(a,target)?dist(a,target)-dist(p,target):0}
function options(w,a,obs,forced=false){
  const g=targets(w,a,obs),opts=[]
  const raised=a.hand!=null
  const threat=a.cat&&obs.seen.find(b=>b.hand===a.id)
  const peer=raised?obs.seen.find(b=>b.id===a.hand):
    obs.seen.find(b=>b.cat!==a.cat&&withinReach(w,a,b))||g.friend
  const seen=obs.seen.includes(peer),close=seen&&withinReach(w,a,peer)
  const nearFood=g.food&&dist(a,g.food)<=1, inBed=g.bed&&at(a,g.bed)
  const feel=peer?clamp(a.body.base+a.body.habit[peer.id]-a.body.stress):a.body.base
  const outside=lifeMenu(w,a)||extraMenu(w,a),late=duty(w,a),onDuty=!outside&&late>=0
  const extra=a.cat?catActions(w,a):humanActions(w,a,obs)
  const meal=mealTarget(w,a,obs,withinReach)
  if(meal)extra.push(30)
  const signal=conversation(w,a,obs)
  if(signal)extra.push(...signal.extra)
  const catMenu=forced?null:felineMenu(w,a,obs,dirs,reachable,levelAt)
  if(catMenu)for(const k of Object.keys(catMenu))extra.push(+k)
  extra.push(...passages(w,a))
  for(let k=0;k<actions.length;k++){
    if(outside?!outside.includes(k):k>12&&!(k===13&&onDuty)&&!extra.includes(k))continue
    const feline=catMenu?.[k]
    const [dx,dy]=dirs[k]||dirs[0],p=k===86?followStep(w,a,obs,dirs,reachable):k===69?meetingStep(w,a,obs,dirs,reachable):feline?.p||{x:a.x+dx,y:a.y+dy},move=k>0&&k<5
    if(forced&&k!==7)continue
    if(move&&(!reachable(w,a,p)||obs.seen.some(b=>at(p,b))))continue
    if((k===19||k===5)&&!close||k===6&&(!nearFood||levelAt(w,a)===2))continue
    if(k===8&&(a.cat||raised||a.crouch))continue
    if(k===9&&(a.cat||raised||!close))continue
    if(k===10&&!raised&&!a.crouch)continue
    if((k===11||k===5&&!a.cat)&&(!raised||!close))continue
    if(k===12&&!threat)continue
    const dp=progress(a,p,peer),df=progress(a,p,g.food),db=progress(a,p,g.bed)
    const dir=g.sound?(dx*g.sound.x+dy*g.sound.y):0
    // No trace coordinates or unobserved postures enter the learning buffer.
    const o=obs.odor
    const life=lifeInputs(w,a,k,!!g.sound?.gate)
    const daily=humanFeatures(w,a,k,late)
    const local=catFeatures(w,a,p,k,g.food)
    const route=routeFeatures(w,a,k)
    const social=socialFeatures(w,a,k,p,signal,peer)
    const news=newsFeatures(w,a,k,p,signal),club=teamFeatures(w,a,k,signal)
    const target=k>=37?addressee(k):feline?feline.id:k===30?meal.id:k===12?threat.id:k===10?a.hand:k===5||k===9||k===11||k===19?peer.id:null
    const x=[1,a.h,a.f,a.s,+close,+!!inBed,feel,a.body.stress,df,db,dp,dir,a.h*df,a.f*db,a.s*dp,
      +(k===5)*a.s,+(k===6)*a.h,+(k===7)*a.f,+(k===5)*feel,...actions.slice(0,13).map((_,i)=>+(k===i)),
      +a.crouch,+raised,+(seen&&peer.crouch),+(seen&&peer.hand!=null||!!threat),
      +a.flinch,+(seen&&peer.flinch),levelAt(w,a)/2,a.away?0:levelAt(w,p)/2,seen?levelAt(w,peer)/2:0,
      o?o.power/3:0,o?dx*o.x+dy*o.y:0,a.body.zones?.back||0,a.body.zones?.cheek||0,...life.x,...daily.x,...local.x,...routineFeatures(w,a,p,k),...social.x,...route.x,+(k===30),+(k===30)*a.traits.care,...felineInputs(w,a,k,feline,target),...news.x,...club.x]
    // JSON stores both signed zeroes as 0. Keep in-memory experience
    // vectors identical to their serialized form for exact replays.
    for(let i=0;i<x.length;i++)if(x[i]===0)x[i]=0
    // Light action priors never force a social response.
    let prior=k===6?1.4*(a.h-.3):k===7?(a.f-.54)*1.55+(inBed?.11:0):k===0?-.04:0
    if(move)prior+=.23*df*a.h*a.h+.06*db*a.f
    if(k===8)prior+=seen&&dist(a,peer)<=2?.06:-.32
    if(k===9)prior+=.18*a.s
    if(k===5||k===11)prior+=.1*a.s
    if(raised&&k===0)prior+=.04
    prior+=life.prior+daily.prior+local.prior+social.prior+route.prior+news.prior+club.prior
    if(a.cat&&g.bed?.bed!=null){
      if(move)prior+=.31*db*a.f
      if(inBed&&k===7)prior+=.49*a.f
    }
    if(feline)prior+=felinePrior(k,a)
    const pred=prediction(a,x)
    opts.push({k,x,p,pred,peer:target,prior,signal,feline})
  }
  return opts
}
export function choices(w,a,manual=false){
  const obs=sense(w,a)
  const list=options(w,a,obs,!manual&&a.asleep>0)
  const peak=Math.max(...list.map(e=>e.pred.value+e.prior))
  let total=0
  for(const e of list){e.prob=Math.exp((e.pred.value+e.prior-peak)/a.mind.temp);total+=e.prob}
  for(const e of list)e.prob/=total
  return list
}
function sampleChoice(w,list,id){
  let u=drawAt(w.seed,'action',id,w.tick+1)
  for(const e of list)if((u-=e.prob)<=0)return e
  return list[list.length-1]
}
export function interact(w,plans){
  const pairs=new Map()
  for(const [id,choice] of plans.entries())if(choice.k===5||choice.k===11){
    const other=choice.peer
    if(other==null||!withinReach(w,w.actors[id],w.actors[other]))continue
    const cat=w.actors[id].cat?id:other,man=cat===id?other:id,key=cat+'-'+man
    if(plans[cat].k===12||id===man&&w.actors[man].hand!==cat)continue
    if(!pairs.has(key))pairs.set(key,{key,cat,man,by:[],parts:[]})
    const pair=pairs.get(key)
    pair.by.push(id)
    const zone=id===cat||choice.k===11?'cheek':'back'
    if(!pair.parts.includes(zone))pair.parts.push(zone)
  }
  return [...pairs.values()]
}
// Resolve hands against the final positions, using only the target selected
// before movement. No automatic pursuit, substitution or flight.
function gestures(w,before,pairs){
  w.traces=w.traces.filter(r=>r.age<traceLife-1).map(r=>({...r,age:r.age+1}))
  for(const b of before){
    const {a,x,y}=b
    a.flinch=false
    a.gesture=null
    if(!b.away&&!at(b,a)){
      w.traces.push({x,y,cat:a.cat,age:0})
      if(a.cat&&levelAt(w,a)===2&&levelAt(w,b)!==2)
        recordEvent(w,'height',a.name+'が踏み台から塀に跳び乗った。',[a.id])
    }
  }
  for(const {a,c} of before){
    if(a.cat||a.away||c.k>=13)continue
    const k=c.k,peer=k===9?c.peer:a.hand
    if(k===8)a.crouch=true
    if((k===10&&a.hand==null)||(k>=1&&k<=4)||k===6||k===7)a.crouch=false
    a.hand=null
    if(peer==null)continue
    const cat=w.actors[peer],caught=pairs.some(p=>p.cat===peer&&p.man===a.id)
    let result,text
    if(caught)result='touch'
    else if(![0,5,9,11].includes(k)){
      result='withdraw';text=a.name+'がそっと手を引いた。'
    }else if(cat.act===12){
      result='avoid';text=cat.name+'が'+a.name+'の手をひらりとかわした。'
    }else if(!withinReach(w,a,cat)){
      result='miss';text=cat.name+'が離れ、'+a.name+'の手は空を切った。'
    }else{
      a.hand=peer
      if(k===0)continue
      result='reach'
      const startle=cat.body.base+cat.body.habit[a.id]-cat.body.stress<(a.crouch?.24:.5)
      if(startle){
        cat.flinch=true
        cat.body.stress=clamp(cat.body.stress+(a.crouch?.025:.075))
      }
      text=a.name+'が'+(a.crouch?'しゃがんで':'')+cat.name+'に手を伸ばした。'+(startle?cat.name+'はびくっ。':'')
    }
    a.gesture={peer,result}
    if(text)recordEvent(w,'gesture',text,[a.id,peer])
  }
}
// Only the drawing data is retained. A frame is never a simulation checkpoint.
export const leadIn=8
export function pairKeys(actors){
  return actors.filter(a=>a.cat).flatMap(a=>actors.filter(b=>!b.cat).map(b=>a.id+'-'+b.id))
}
// Snapshot knowledge separately from the networks. The diary consumes these
// observations, never writing prose, testimony or hindsight into AI memory.
function recordSenses(w,a){
  const asleep=a.act===7
  const obs=asleep?{seen:[],heard:[],smell:[]}:sense(w,a)
  const seen=obs.seen.map(b=>b.id)
  const memory=Object.values(a.memory).filter(m=>m.id!=null&&m.t<w.tick&&!seen.includes(m.id))
    .map(({id,t,x,y})=>({id,t,x,y}))
  return {vision:a.mind.vision,seen,heard:obs.heard,smell:obs.smell.map(o=>w.items.indexOf(o)),
    memory,...(a.circle&&myMeeting(w,a.id)?.agreed!=null?{rendezvous:true}:{}),reports:reportsFor(w,a),manual:!!a.last?.manual,...(obs.odor?{odor:obs.odor}:{})}
}
export function captureFrame(w){
  return {
    tick:w.tick,tier:w.home.tier,foot:w.foot,items:w.items.map(o=>({...o})),
    actors:w.actors.map(({id,cat,name,x,y,act,face,crouch,hand,flinch,gesture,away,bag,look,residence,hobby})=>
      ({id,cat,name,x,y,act,face,crouch,hand,flinch,gesture,look,residence,...(teamOf(w,id)?{club:teamOf(w,id).id}:{}),...(hobby?{hobby}:{}),...(away?{away}:{}),...(bag?{bag}:{})})),
    pairs:w.pairs.map(({cat,man,by,parts})=>({cat,man,by:[...by],parts:[...parts]})),
    senses:w.actors.map(a=>recordSenses(w,a))
  }
}
// Each pair has three possible first approaches and up to two habituations.
// These small visual records live with their world, outside the rolling log.
function pendingMoments(w){
  if(w.misses.length<w.actors.filter(a=>!a.cat).length)return true
  if(Object.keys(w.counts).length<3*pairKeys(w.actors).length)return true
  return w.actors.some(a=>w.actors.some(b=>a.cat!==b.cat&&a.body.base+a.body.habit[b.id]<.5))
}
export function savedScenes(w){
  return [...Object.values(w.firsts),...w.moments].sort((a,b)=>a.t-b.t)
}
export function sceneForEvent(w,e){
  if(e?.type==='gesture')return w.misses.find(m=>m.t===e.t&&m.event.n===e.n&&m.event.branch===e.branch)
  if(!e||!['touch','body'].includes(e.type))return
  const [a,b]=e.ids,cat=w.actors[a].cat?a:b,man=cat===a?b:a
  const first=w.firsts[cat+'-'+man]
  if(e.type==='touch'&&first?.t===e.t)return first
  return w.moments.find(p=>p.t===e.t&&p.cat===cat&&p.man===man&&p.kind===e.type&&
    (p.kind!=='body'||p.subject===a))
}
function storeMoments(w,events,frame){
  if(!events.length)return
  // Simultaneous events use the same immutable view of the resolved turn.
  const frames=[...w.trail,frame]
  for(const event of events){
    const key=event.cat+'-'+event.man
    if(event.kind==='touch'&&!w.firsts[key]){
      const {cat,man,by,ref}=event
      w.firsts[key]={cat,man,by,t:w.tick,frames,ref}
    }else w.moments.push({...event,t:w.tick,frames})
  }
  if(!pendingMoments(w))w.trail=[]
}
// Keep the exact state just before a protected event, separately from its
// picture. Never store the album, other checkpoints or a comparison inside it.
export const compareTurns=16
function beforeTurn(w){
  const {tick,branch,seed,serial,catch:total}=w
  // During resolution only these parts mutate in place. The networks are
  // copied once, only if a milestone occurs, before training starts.
  const actors=w.actors.map(a=>({...a,...(a.circle?{circle:clone(a.circle)}:{}),...(a.feline?{feline:clone(a.feline)}:{}),served:{...a.served},memory:{...a.memory},body:{...a.body,habit:a.body.habit.slice()}}))
  return {tick,branch,seed,serial,catch:total,home:clone(w.home),daybook:{...w.daybook,scenes:w.daybook.scenes.slice(),photos:w.daybook.photos.slice(),people:clone(w.daybook.people)},foot:w.foot,traces:w.traces,actors,counts:{...w.counts},items:w.items.slice(),
    pairs:w.pairs,events:w.events.slice(),trail:w.trail.slice()}
}
export function observation(w,frame=captureFrame(w)){
  return {frame,total:w.catch,joy:w.actors.map(a=>a.last?.joy??0)}
}
function recordOutcome(w,frame){
  let point
  for(const o of w.origins){
    if(w.tick-o.base.tick>compareTurns)continue
    if(!point)point=observation(w,frame)
    o.after.push(point)
  }
  const x=w.experiment
  if(x&&w.tick-x.start<=compareTurns)x.trial.push(point??observation(w,frame))
}
// Rolling checkpoints share sealed past records. Only the lists to which
// subsequent turns append must be independent.
function copyGarden(w){
  const {origins,actors,events,daybook,firsts,moments,trail,naps,misses,homeLog,firstVisits,coNap,catAlbum,newsAlbum,...rest}=w
  // Films, past journal entries and completed training samples are immutable.
  // Only the containers and mutable weights need copying at every checkpoint.
  return {...w,...clone(rest),actors:actors.map(a=>{
    const snapshot=clone({...a,nn:{...a.nn,buffer:[]}})
    snapshot.nn.buffer=a.nn.buffer.slice()
    return snapshot
  }),events:events.slice(),firsts:{...firsts},moments:moments.slice(),trail:trail.slice(),
    naps:naps.slice(),misses:misses.slice(),homeLog:homeLog.slice(),firstVisits:firstVisits.slice(),coNap,catAlbum:catAlbum.slice(),newsAlbum:newsAlbum.slice(),
    daybook:{...daybook,scenes:daybook.scenes.slice(),photos:daybook.photos.slice(),people:clone(daybook.people)},
    origins:origins.map(o=>({base:o.base,after:o.after.slice()}))}
}
export function originFor(w,e){
  return w.origins.find(o=>o.base.tick===e.t-1&&o.base.branch===e.branch)
}
export function restoreOrigin(w,o){
  const t=o.base.tick
  const firsts=Object.fromEntries(Object.entries(w.firsts).filter(([,p])=>p.t<=t))
  const past={...gardenFormat,newsAlbum:w.newsAlbum.filter(e=>e.t<=t),catAlbum:w.catAlbum.filter(e=>e.t<=t),firstVisits:w.firstVisits.filter(e=>e.t<=t),coNap:w.coNap&&w.coNap.t<=t?w.coNap:null,homeLog:w.homeLog.filter(e=>e.t<=t),misses:w.misses.filter(p=>p.t<=t),...o.base,firsts,moments:w.moments.filter(p=>p.t<=t),naps:w.naps.filter(e=>e.t<=t)}
  // An older milestone can have later observations in the original world.
  // The new world must never start with those observations in its album.
  const origins=w.origins.filter(v=>v.base.tick<t).map(v=>({base:v.base,after:v.after.slice(0,t-v.base.tick)}))
  return {...clone(past),origins}
}
// State transitions are simultaneous. No observer can inspect another agent's planned action.
export function step(w,control={},measure=null){
  const people=w.actors
  const moments=[],priorSerial=w.serial
  // Batch experiments run the identical policy and learning updates without
  // building a second album of checkpoints for every transient world.
  const pending=!measure&&pendingMoments(w)
  const saveFoot=!measure&&footDue(w)&&!w.homeLog.some(e=>e.type==='foot')
  const atShop=!measure&&people[keeper].away==='shop'&&!w.home.beds.length
  // The district protects the first catch of each pair, the first purchase
  // and first footfall. In an editable town keep up to 11 such checkpoints.
  // Films are independent of this budget.
  const pairPending=()=>people.some(a=>a.cat&&people.some(b=>!b.cat&&!b.away&&dist(a,b)<=2&&!w.firsts[a.id+'-'+b.id]))
  const room=!editable(w)||!measure&&w.origins.length<11
  const needBase=multi(w)?room&&pending&&Object.keys(w.firsts).length<pairKeys(people).length&&pairPending():pending||w.naps.length<people.filter(a=>a.cat).length
  const prior=!measure&&room&&(needBase||atShop||saveFoot)?beforeTurn(w):null
  if(pending){
    w.trail.push(captureFrame(w))
    if(w.trail.length>leadIn)w.trail.shift()
  }
  const before=people.map(a=>{
    const obs=sense(w,a);remember(w,a,obs)
    const manual=Object.prototype.hasOwnProperty.call(control,a.id),list=choices(w,a,manual)
    let c=sampleChoice(w,list,a.id)
    if(manual)c=list.find(e=>e.k===control[a.id])||list.find(e=>e.k===0||e.k===15)||list[0]
    return {a,c,list,learned:a.feline?.learned,seen:obs.seen,wasSleeping:a.act===7,away:a.away,h:a.h,f:a.f,s:a.s,x:a.x,y:a.y,sleep:a.asleep>0,manual,goal:targets(w,a,obs)}
  })
  const plans=before.map(b=>b.c)
  for(const {a,c} of before)if(c.k>=27&&c.k<=29)c.p=doorway(c.k-27,area(a))
  const admitted=settleMoves(before)
  for(const b of before){
    const {a,c}=b
    if(admitted.has(b)){
      if(a.x!==c.p.x)a.face=Math.sign(c.p.x-a.x)
      a.x=c.p.x;a.y=c.p.y
    }
    a.act=c.k
    a.asleep=c.k===7?(!b.sleep?4:Math.max(0,a.asleep-1)):0
  }
  w.tick++
  const trip=before.map(b=>arrive(w,b,recordEvent))
  const jobPayoff=lifeStep(w,recordEvent)
  const feeding=shareFood(w,before,recordEvent,withinReach)
  const income=townStep(w,before,recordEvent)
  const pairs=interact(w,plans)
  gestures(w,before,pairs)
  for(const p of pairs){
    const {cat,man,by,key}=p,A=people[cat],B=people[man]
    p.start=!w.pairs.some(o=>o.key===key)
    if(!p.start)continue
    A.contacts++;B.contacts++;w.catch++
    const who=by.length===2?'同時に':(by[0]===cat?'猫から':'人から')
    const q=who+key,first=!w.counts[q]
    w.counts[q]=(w.counts[q]||0)+1
    by.forEach(i=>people[i].init++)
    let msg=by.length===2?A.name+'と'+B.name+'が同時に触れ合った。':by[0]===cat?
      A.name+'が'+B.name+'に自分から頬を寄せた。':B.name+'が'+A.name+(p.parts.includes('cheek')?'の頬':'の背中')+'をそっと撫でた。'
    if(first||w.counts[q]%5===0||!w.events.some(e=>e.type==='touch'&&w.tick-e.t<10&&e.ids.includes(cat)&&e.ids.includes(man))){
      const {branch,n}=recordEvent(w,'touch',(first?'初めて、':'')+msg,[cat,man])
      if(first)moments.push({kind:'touch',cat,man,by:[...by],ref:{branch,n}})
    }
  }
  const previous=w.pairs
  w.pairs=pairs
  const exchange=socialStep(w,before,recordEvent,visible,levelAt)
  const discovery=observeBeds(w,recordEvent,visible)
  let samples=[]
  for(const b of before){
    const {a,c,goal}=b,k=c.k
    const bed=w.items.some(o=>o.type==='bed'&&at(o,a))
    const moved=!b.away&&!at(b,a)
    const touching=pairs.filter(p=>p.cat===a.id||p.man===a.id)
    const ate=k===6&&w.items.some(o=>o.type==='food'&&dist(o,a)<=1)
    a.h=clamp(a.h+.008-(ate?.54:0))
    a.f=clamp(a.f+(k===7?-(bed?.2:.135):moved?.017:.009))
    a.s=clamp(a.s+.012*a.traits.desire)
    if(a.away||b.away){
      a.h=b.h+(.26-b.h)*.025
      a.f=b.f+(.34-b.f)*.015
      a.s=clamp(b.s+.002*a.traits.desire)
    }
    if(k===18)a.f=clamp(a.f-.16)
    a.body.stress*=.976
    let joy=0,conflict=0,peer=null
    for(const p of touching){
      peer=a.cat?p.man:p.cat
      // Touch sensitivity is physical, distinct from learned action values.
      const zones=a.body.zones
      const local=zones?p.parts.reduce((sum,z)=>sum+zones[z]+(z==='cheek'?.055:-.035),0)/p.parts.length:0
      const feel=clamp(a.body.base+a.body.habit[peer]+local-a.body.stress-.09*a.h)
      if(zones&&a.body.adapt){
        a.body.zones={...zones}
        for(const z of p.parts)a.body.zones[z]+=.06*(.2-zones[z])
      }
      const relief=Math.min(a.s,.4*feel+.055)
      a.s-=relief
      // A satisfying touch pays less when the need is already met; unpleasant stimuli persist.
      const comfort=(feel-.39)*a.traits.care*(feel<.39?1:Math.min(1,b.s*2))
      joy+=(p.start?1:.4)*(.85*comfort+relief*2.4*a.traits.desire)
      if(p.by.includes(a.id))conflict+=a.traits.conflict*(p.start?1:.3)
      if(a.body.adapt){
        const old=a.body.habit[peer]
        a.body.habit[peer]=Math.max(old,clamp(old+.055*(1-a.body.base-old),0,1-a.body.base))
        if(a.body.base+old<.5&&a.body.base+a.body.habit[peer]>=.5){
          const {branch,n}=recordEvent(w,'body',a.name+'の身体が、'+people[peer].name+'の接触に慣れてきた。',[a.id,peer])
          moments.push({kind:'body',cat:p.cat,man:p.man,subject:a.id,ref:{branch,n}})
        }
      }
    }
    const tendency=progress(b,a,goal.food)*b.h*.28+progress(b,a,goal.bed)*b.f*.17+
      progress(b,a,goal.friend)*(b.s*a.traits.desire*.29-a.body.stress*.3)+
      (a.cat&&levelAt(w,a)===2?.026:0)
    const roaming=catStep(w,b,ate,recordEvent)
    const food=(b.h-a.h)*b.h*1.65-(k===6?.095:0)
    const rest=(b.f-a.f)*b.f*2.7-(k===7?.094:0)
    const cost=.12*(a.f**4+a.h**4)+.08*a.s**3+(moved?.014:0)+((k===5||k===11)&&!touching.length?.055:0)+(a.flinch?.08:0)
    const life=feeding[a.id]+trip[a.id]+exchange[a.id]+roaming+income[a.id]+(a.id===keeper?jobPayoff+discovery:0)
    const reward=clamp(joy-conflict+tendency+food+rest-cost+life,-1.5,1.5)
    learnRoutine(w,a,reward,!!goal.sound?.gate&&!b.wasSleeping)
    a.last={reward,joy,conflict,food,rest,cost,tendency,life,manual:b.manual,peer,
      probs:b.list.map(e=>[e.k,e.prob]),predicted:c.pred.model,previous:[b.h,b.f,b.s]}
    samples.push({tick:w.tick,x:c.x,action:k,peer,y:[reward,a.h-b.h,a.f-b.f,a.s-b.s,+moved,+!!touching.length],
      alternatives:b.list.map(e=>({k:e.k,x:e.x}))})
    if(k===7&&!b.sleep&&!(a.cat&&w.items.some(o=>o.bed!=null&&at(o,a))))recordEvent(w,'sleep',a.name+'が'+(bed?'ベッドで':area(a)===1?'路地で':a.y<2?'縁側で':'庭で')+'眠り始めた。',[a.id])
    if(ate&&b.h>.38&&(!a.cat||w.home.tier<2))recordEvent(w,'food',a.name+'がごはんを食べた。',[a.id])
    if(moved&&a.cat&&w.items.some(o=>o.type==='box'&&at(o,a)))recordEvent(w,'hide',a.name+'が段ボールに入った。',[a.id])
  }
  // Observe the resulting state before updating any network.
  for(const a of people){
    const obs=sense(w,a);remember(w,a,obs)
    samples[a.id].after=options(w,a,obs,a.asleep>0).map(o=>o.x)
  }
  let frame
  const napCount=w.naps.length,missCount=w.misses.length
  if(!measure&&w.serial!==priorSerial){
    // A simultaneous turn has one resolved view, even with several events.
    frame=captureFrame(w)
    for(const e of w.events){
      if(e.n<=priorSerial)break
      e.frame=frame
      keepLife(w,e)
      if(e.activity==='restPair'&&!w.coNap)w.coNap=e
      const id=e.ids[0]
      if(e.headline){
        const keep=kind=>{
          const memory={...e,headline:kind},key=newsKey(memory)
          if(newsTitles[kind]&&!w.newsAlbum.some(p=>newsKey(p)===key))w.newsAlbum.push(memory)
        }
        keep(e.headline)
        if(e.letter&&e.actual!=null&&e.actual!==e.letter.cat&&e.letter.path.length===1)keep('mistake')
      }
      if(isCatStory(e)&&!w.catAlbum.some(p=>p.ids[0]===id&&p.activity===e.activity))w.catAlbum.push(e)
      if((e.activity==='visit0'||e.activity==='visit2')&&area(e.spot)!==people[id].residence&&
        !w.firstVisits.some(p=>p.ids[0]===id&&p.activity===e.activity))w.firstVisits.push(e)
      if(e.type==='gesture'&&['miss','avoid'].includes(people[id].gesture.result)&&!w.misses.some(m=>m.man===id)){
        w.misses.push({kind:'miss',t:w.tick,man:id,cat:e.ids[1],event:e,frames:[...w.trail,frame]})
      }
      if(e.type==='sleep'&&people[id].cat&&!w.naps.some(n=>n.ids[0]===id)&&
        people.some(b=>!b.cat&&!frame.senses[b.id].seen.includes(id)))w.naps.push(e)
    }
    storeMoments(w,moments,frame)
  }
  const milestone=measure?false:multi(w)?moments.some(m=>m.kind==='touch'&&w.firsts[m.cat+'-'+m.man]?.t===w.tick):
    moments.length||w.naps.length!==napCount||w.misses.length!==missCount
  if(!measure&&room&&(saveFoot||atShop&&plans[keeper].k===14||milestone)){
    // Use the same numeric representation (including signed zero) before
    // and after a save. Simultaneous milestones share one checkpoint.
    w.origins.push({base:JSON.parse(JSON.stringify(prior)),after:[]})
  }
  for(const a of people)update(w,a,samples[a.id],a.act===7)
  if(measure)measure(w,before,previous)
  else{noteDay(w,before,frame,captureFrame);recordOutcome(w,frame)}
  return w
}
export function edit(w,i,type,x,y){
  if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=span(w)||y<0||y>=H)return false
  const atIndex=w.items.findIndex(v=>at(v,{x,y}))
  if(type==='sound'){
    let ids=[]
    for(const a of w.actors)if(!a.away&&dist(a,{x,y})<4){a.body.stress=clamp(a.body.stress+.7);ids.push(a.id)}
    note(w,'edit','庭で物音がした。'+(ids.length?ids.map(id=>w.actors[id].name).join('、')+'が反応。':'周囲に誰もいなかった。'),ids,{x,y}).noise=true
    return true
  }
  if(type==='move'){
    if(multi(w)&&!sameArea(w.actors[i],{x})&&!allowed(w,w.actors[i],area({x})))return false
    if(w.actors[i].away||!w.actors[i].cat&&levelAt(w,{x,y}))return false
    if(w.actors.some(a=>!a.away&&at(a,{x,y}))||w.items.some(o=>at(o,{x,y})&&(o.type==='rock'||(!w.actors[i].cat&&o.type==='box'))))return false
    for(const b of w.home.beds)if(b.sleeper===i){b.sleeper=null;b.witnessed=false}
    Object.assign(w.actors[i],{x,y,asleep:0,act:0})
    Object.assign(w.actors[i],{hand:null,crouch:false,flinch:false,gesture:null})
    for(const actor of w.actors)if(actor.hand===i){actor.hand=null;actor.gesture=null}
    w.pairs=w.pairs.filter(p=>p.cat!==i&&p.man!==i)
    note(w,'edit',w.actors[i].name+'の位置を変更。',[i],{x,y})
    return true
  }
  if(/^cot[0-2]$/.test(type)){
    const index=+type[3],b=w.home.beds[index]
    if(area({x})!==0||multi(w)&&isDoor({x,y})||!b||atIndex>=0||w.actors.some(a=>!a.away&&at(a,{x,y}))||w.actors[keeper].away&&b.packed)return false
    const o=w.items.find(o=>o.bed===index)
    if(o&&w.actors.some(a=>!a.away&&at(a,o)))return false
    if(o)Object.assign(o,{x,y})
    else w.items.push({x,y,type:'bed',bed:index})
    b.packed=false;b.sleeper=null;b.witnessed=false
    note(w,'edit','買ったベッドの位置を変更。',[],{x,y})
    return true
  }
  if(type==='erase'){
    if(atIndex<0||w.items[atIndex].bed!=null||levelAt(w,{x,y})&&w.actors.some(a=>!a.away&&at(a,{x,y})))return false
    const item=w.items.splice(atIndex,1)[0]
    note(w,'edit',types[item.type]+'を片付けた。',[],{x,y})
    return true
  }
  if(multi(w)&&isDoor({x,y})||!Object.prototype.hasOwnProperty.call(types,type)||atIndex>=0||w.actors.some(a=>!a.away&&at(a,{x,y})))return false
  w.items.push({x,y,type})
  note(w,'edit',types[type]+'を置いた。',[],{x,y})
  return true
}
export function updateResident(w,id,profile){
  const text=setProfile(w,id,profile)
  note(w,'edit',text,[id])
  return w.actors[id]
}
export function permission(w,zone,id){
  const h=w.home.houses?.find(v=>v.zone===zone),a=w.actors[id]
  if(!h||!a||a.residence===zone||id===h.owner)return false
  const grant=!h.guests.includes(id)
  h.guests=grant?[...h.guests,id]:h.guests.filter(i=>i!==id)
  note(w,'edit',a.name+'の'+w.actors[h.owner].name+'宅への訪問を'+(grant?'許可。':'停止。'),[])
  return true
}
export function resizeBrain(w,i,n){
  if(![8,12,24,40].includes(n))throw Error('width')
  const a=w.actors[i];a.nn=brain(w,n,i);a.last=null
  note(w,'edit',a.name+'のNNを作り直した。',[i])
}
// Roll a fixed-size history. Replaying reads from an independent copy; resuming from a fork never alters the parent.
export class History{
  constructor(w){this.nextBranch=w.branch;this.w=w;this.points=new Map();this.inputs=new Map();this.archive=null;this.mark()}
  mark(){this.points.set(this.w.tick,copyGarden(this.w))}
  advance(c={}){
    const t=this.w.tick
    if(Object.keys(c).length)this.inputs.set(t,{...c})
    step(this.w,c)
    if(this.w.tick%16===0)this.mark()
    this.prune()
  }
  prune(){
    const low=this.w.tick-320
    for(const k of this.points.keys())if(k<low-16)this.points.delete(k)
    for(const k of this.inputs.keys())if(k<low-16)this.inputs.delete(k)
  }
  get earliest(){return Math.max(this.w.tick-320,this.points.keys().next().value)}
  read(t){
    if(!Number.isInteger(t)||t<this.earliest||t>this.w.tick)throw Error('outside history')
    const k=Math.max(...[...this.points.keys()].filter(v=>v<=t))
    const copy=copyGarden(this.points.get(k))
    while(copy.tick<t)step(copy,this.inputs.get(copy.tick)||{})
    return copy
  }
  canTry(e){
    return !!e?.frame?.senses&&e.t>0&&e.type!=='edit'&&
      (e.t-1>=this.earliest||!!originFor(this.w,e))
  }
  prepare(e){
    if(!this.canTry(e))throw Error('no state before this event')
    const o=originFor(this.w,e)
    let base,after
    if(o){
      base=restoreOrigin(this.w,o)
      // A comparison follows the original cast only. A later arrival is an
      // intervention and has no identity in a fork from before that edit.
      after=o.after.filter(p=>p.frame.actors.length===base.actors.length)
    }else{
      // For a recent, non-protected entry, use the rolling history and the
      // player's actual inputs. Never extrapolate beyond the original garden.
      base=this.read(e.t-1)
      const copy=copyGarden(base)
      after=[]
      const end=Math.min(this.w.tick,base.tick+compareTurns)
      while(copy.tick<end){
        step(copy,this.inputs.get(copy.tick)||{})
        after.push(observation(copy))
        const edited=this.points.get(copy.tick)
        if(edited&&edited.serial!==copy.serial)break
      }
    }
    return {base,after}
  }
  fork(t){this.install(this.read(t),'ここから世界を分岐。')}
  install(w,text,experiment){
    this.archive={w:this.w,points:this.points,inputs:this.inputs}
    this.w=w;this.points=new Map();this.inputs=new Map()
    delete w.experiment
    w.branch=++this.nextBranch
    note(w,'edit',text,[])
    if(experiment)w.experiment=experiment
    this.mark()
  }
  tryChange(plan,id,change){
    const {base,after}=plan,w=copyGarden(base),a=w.actors[id]
    const original=after[0].frame,control={}
    // Preserve manual commands from the original turn, including other actors.
    for(const b of original.actors)if(original.senses[b.id].manual)control[b.id]=b.act
    let label
    if(typeof change==='number'){
      if(!choices(w,a,true).some(c=>c.k===change))throw Error('invalid action')
      control[id]=change
      label=a.name+'の１手を「'+actionName(a,original.actors[id].act)+'」から「'+actionName(a,change)+'」に変更'
    }else if(change==='quiet'&&footDue(w)){
      w.home.quiet=!w.home.quiet
      label=w.home.quiet?'門の前で足音を立てずに帰る':'門の前で足音を立てて帰る'
    }else if(change==='adapt'||change==='learn'||change==='dream'){
      const key={adapt:'身体の慣れ',learn:'学習',dream:'夢の再学習'}[change]
      const part=change==='adapt'?a.body:a.mind
      part[change]=!part[change]
      label=a.name+'の'+key+'を'+(part[change]?'有効にした':'止めた')
    }else if(change==='same')label='同じ条件で最初の１手を再現'
    else if(change==='free')label='直前の庭から自由に実験'
    else throw Error('unknown condition')
    const originalPoint=observation(base)
    const experiment={start:w.tick,parent:this.w.branch,focus:id,label,
      reference:[originalPoint,...clone(after)],trial:[observation(w)],changes:[]}
    this.install(w,'世界'+(experiment.parent+1)+'から分岐。'+label+'。',experiment)
    if(change!=='free')this.advance(control)
  }
  swap(){
    if(!this.archive)return
    const tmp={w:this.w,points:this.points,inputs:this.inputs}
    Object.assign(this,this.archive);this.archive=tmp
  }
}
