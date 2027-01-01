import {multi,isDoor,area} from './district.js'
// Three short shifts per day, measured from the 08:00 start. The owner
// decides when to leave within the first half hour, and can miss a shift.
export const outOfHouse=a=>!!a.away||area(a)!==0
export const keeper=2,dayTurns=3600,shifts=[375,900,1425],shiftLength=225
export const bedCost=3980,allowance=10000,initialCash=6500
export const bedNames=['いちご','ソーダ','みかん']
export const gate={x:5,y:7}
export const awayLabels={work:'仕事中',shop:'お店に寄り道',road:'帰り道'}
export function household(){
  return {money:initialCash,income:0,spent:0,today:0,worked:0,missed:0,until:0,late:0,arrival:0,
    quiet:false,beds:[],ledger:[]}
}
export function nextShift(t){
  const offset=t%dayTurns
  return t-offset+(shifts.find(v=>offset<v+75)??(dayTurns+shifts[0]))
}
export function workWindow(w){
  const due=nextShift(w.tick+1)
  return due<=w.tick+1?1+w.tick-due:-1
}
export const canBuy=h=>h.money>=bedCost&&h.beds.length<bedNames.length
export function lifeMenu(w,a){
  if(a.id!==keeper)return null
  if(a.away==='work')return [16]
  if(a.away==='shop')return canBuy(w.home)?[14,15]:[15]
  if(a.away==='road')return [17]
  return null
}
// Only what the buyer knows enters the networks. Private nap counters
// never influence purchasing. A missed episode cannot update this prior.
export function lifeInputs(w,a,k,sound){
  const h=w.home,owner=a.id===keeper,late=owner?workWindow(w):-1
  const store=owner&&a.away==='shop'
  const unseen=store&&h.beds.length&&!h.beds.some(b=>b.seen>0)
  const pressure=late<0?0:(late+1)/75
  const prior=k===13?.12+1.1*pressure-.14*a.s:k===14?
    .37+(unseen?.10:0)-(h.today+bedCost>allowance?.36:0)-.08*h.beds.length:0
  return {prior,x:[+(k===13),+(k===14),+(k===15),+(k===16),+(k===17),pressure,
    store?Math.min(1,h.money/15000):0,store?h.today/allowance:0,+!!unseen,+sound]}
}
function account(w,amount,kind){
  const h=w.home
  h.money+=amount
  if(amount>0)h.income+=amount
  else{h.spent-=amount;h.today-=amount}
  h.ledger.unshift({t:w.tick,amount,kind,balance:h.money})
  if(h.ledger.length>12)h.ledger.pop()
}
function freeSpot(w,x,y,bed){
  return !w.actors.some(a=>!a.away&&a.x===x&&a.y===y)&&
    !w.items.some(o=>o.x===x&&o.y===y&&(bed||!['bed','food'].includes(o.type)))
}
export function comeHome(w,a){
  // Choose the closest free square to the gate after everyone has moved.
  for(let r=0;r<=12;r++)for(let y=7;y>=0;y--)for(let x=0;x<11;x++){
    if(Math.abs(x-5)+7-y===r&&freeSpot(w,x+11*a.residence,y,false)){
      a.x=x+11*a.residence;a.y=y;delete a.away;delete a.bag
      return true
    }
  }
  return false
}
function unpack(w){
  for(const [i,b] of w.home.beds.entries()){
    if(!b.packed)continue
    const slots=[[2,5],[7,1],[3,6],[4,3],[8,6],[6,1],[1,2]]
    for(let y=0;y<8;y++)for(let x=0;x<11;x++)slots.push([x,y])
    const spot=slots.find(([x,y])=>(!multi(w)||!isDoor({x,y}))&&freeSpot(w,x,y,true))
    if(!spot)continue
    w.items.push({x:spot[0],y:spot[1],type:'bed',bed:i})
    b.packed=false
  }
}
export function footDue(w){
  return w.actors[keeper].away==='road'&&w.tick+2===w.home.arrival
}
export function lifeStep(w,record){
  const h=w.home,a=w.actors[keeper],t=w.tick,k=a.act
  const add=(kind,text)=>record(w,kind,text,[keeper])
  w.foot=false
  if(t%dayTurns===0)h.today=0
  if(k===13){
    h.late=t-nextShift(t);h.until=t-h.late+shiftLength
    a.away='work';a.hand=null;a.crouch=false
    add('depart',a.name+'が仕事に出かけた。'+(h.late?'予定より'+h.late+'手遅れ。':''))
    return .34-.003*h.late
  }
  if(a.away==='work'&&t>=h.until){
    const pay=4400-30*h.late
    account(w,pay,'work');h.worked++
    a.away='shop'
    add('wage',a.name+'が仕事を終えて、'+pay.toLocaleString('ja-JP')+'円を受け取った。')
    return .55
  }
  if(a.away==='shop'&&(k===14||k===15)){
    a.away='road';h.arrival=t+10
    if(k===15)return .03
    a.bag=true
    const i=h.beds.length
    account(w,-bedCost,'bed')
    h.beds.push({t,packed:true,uses:0,seen:0,away:0,cats:multi(w)?w.actors.map(()=>0):[0,0],sleeper:null,witnessed:false})
    add('buy',a.name+'が「'+bedNames[i]+'」のベッドを買った。3,980円。'+(h.today>allowance?'今日の予算を超えた。':'')).bed=i
    return .15*a.s-(h.today>allowance?.2:.04)
  }
  if(a.away==='road'){
    if(t===h.arrival-1){
      w.foot=!h.quiet
      add('foot',h.quiet?a.name+'が静かに門の前まで戻った。':'門の向こうから、'+a.name+'の足音がした。').spot={...gate}
      h.quiet=false
    }else if(t>=h.arrival&&comeHome(w,a)){
      unpack(w)
      add('return',a.name+'が帰ってきた。')
    }
  }else if(!a.away&&(!h.tier||Math.floor(t/dayTurns)%3!==2)&&shifts.some(s=>t%dayTurns===s+74)){
    h.missed++;add('skip',a.name+'は仕事の時間を過ぎても出勤しなかった。')
    return -.55
  }
  return 0
}
// Count contiguous sleeps, not frames. First sight may occur after the
// sleeper lay down. "Started while away" and "ever seen" may overlap.
export function observeBeds(w,record,visible){
  const owner=w.actors[keeper]
  let reward=0
  for(const [i,b] of w.home.beds.entries()){
    const item=w.items.find(o=>o.bed===i)
    const cat=item&&w.actors.find(a=>a.cat&&a.act===7&&a.x===item.x&&a.y===item.y)
    if(!cat){b.sleeper=null;b.witnessed=false;continue}
    const name=bedNames[i]+'のベッド'
    if(b.sleeper!==cat.id){
      b.sleeper=cat.id;b.witnessed=false
      b.uses++;b.cats[cat.id]++
      if(outOfHouse(owner))b.away++
      record(w,'nest',cat.name+'が'+name+'で眠り始めた。'+(outOfHouse(owner)?owner.name+'は留守中。':''),[cat.id]).bed=i
    }
    if(!b.witnessed&&owner.act!==7&&visible(w,owner,cat)){
      b.witnessed=true;b.seen++;reward+=.22
      record(w,'spotted',owner.name+'が'+name+'で眠る'+cat.name+'を見た。',[keeper,cat.id]).bed=i
    }
  }
  return reward
}
export function keepLife(w,e){
  if(!['depart','wage','buy','foot','return','nest','spotted','skip'].includes(e.type))return
  const away=v=>outOfHouse(v.frame.actors[keeper])
  if(!w.homeLog.some(v=>v.type===e.type&&v.bed===e.bed&&(e.type!=='nest'||away(v)===away(e))))w.homeLog.push(e)
}
