import {gap,area} from './district.js'
// Each household makes its own choices. An earlier stage is also selectable
// for paired observations of the same random draws with fewer mechanisms.
import {dayTurns,keeper,workWindow,comeHome} from './life.js'
export const stages=['留守番の庭','ふたりの仕事','猫の一日','身につく習慣','みんなの交流','路地のある町','町の仲間たち','猫社会と観察学習','人間社会と情報交換','猫キャッチチーム']
export const jobs=['','','デザイナー','本屋の店員','','写真家']
export const hobbies=['','','お茶','読書','','写真']
export const shiftsFor=id=>id>=5?[]:id===keeper?[375,900,1425]:[225,1200]
export const holiday=(id,t)=>Math.floor(t/dayTurns)%3===(id===keeper?2:1)
export const dailyCost=id=>id>=5?0:id===keeper?1600:1200
export const hobbyCost=id=>id>=5?0:id===keeper?260:420
export function personalFunds(id){
 return {money:id===keeper?6500:4800,spent:0,income:0,worked:0,missed:0,late:0,until:0,arrival:0,
  breaks:0,lastBreak:-1,expenses:0,treats:0,bought:0,shared:0,ledger:[]}
}
export const purse=(w,id)=>id===keeper?w.home:id===5?w.home.mori:id>=6?w.home.neighbours[id]:w.home.sato
export function duty(w,a){
 if(a.cat)return -1
 if(!w.home.tier)return a.id===keeper?workWindow(w):-1
 const t=w.tick+1
 if(holiday(a.id,t))return -1
 const d=t%dayTurns
 const due=shiftsFor(a.id).find(n=>n<=d&&d<n+75)
 return due===undefined?-1:d-due
}
export function till(h,t,amount,kind){
 h.money+=amount
 if(amount>0)h.income+=amount
 else h.spent-=amount
 h.ledger.unshift({t,amount,kind,balance:h.money})
 if(h.ledger.length>12)h.ledger.pop()
}
export function extraMenu(w,a){
 if(!w.home.tier||!a.away||a.id!==3)return null
 const h=w.home.sato
 return a.away==='work'?[16]:a.away==='shop'?(h.money>=360&&h.treats<3?[14,15]:[15]):[17]
}
export function humanActions(w,a,obs){
 if(!w.home.tier||a.cat||a.away||a.hand!=null)return []
 const h=purse(w,a.id),r=[]
 if(h.money>=hobbyCost(a.id)&&w.tick%dayTurns>=150&&(h.lastBreak<0||w.tick-h.lastBreak>=750))r.push(18)
 if(h.treats&&obs.seen.some(b=>b.cat&&Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1))r.push(19)
 return r
}
export function humanFeatures(w,a,k,due){
 if(!w.home.tier||a.cat)return {prior:0,x:[0,0,0,0]}
 const h=purse(w,a.id)
 let prior=0
 if(a.id===3&&k===13)prior=.04+1.1*(due+1)/75-.23*a.s
 if(a.id===3&&k===14)prior=.26-.17*h.treats
 if(k===18)prior=-.56+.5*a.f-.2*a.s
 if(k===19)prior=.15
 return {prior,x:[+(k===18),+(k===19),a.id===3?Math.min(1,h.money/10000):0,
    a.id===3&&due>=0?(due+1)/75:0]}
}
export function townStep(w,before,record){
 const t=w.tick,pay=w.actors.map(()=>0)
 if(!w.home.tier)return pay
 for(const {a:{id,cat}} of before){
  if(cat)continue
  const {a,c}=before[id],k=c.k,h=purse(w,id)
  const log=(text,kind)=>{const e=record(w,'daily',a.name+text,[id]);e.activity=kind;return e}
  if(t%dayTurns===0){
   const cost=Math.min(h.money,dailyCost(id))
   if(cost){till(h,t,-cost,'rent');h.expenses+=cost}
  }
  if(k===18){
   if(hobbyCost(id))till(h,t,-hobbyCost(id),'hobby')
   h.breaks++;h.lastBreak=t
   pay[id]+=.08+.25*a.f-.22*a.s
   log((area(a)===1?'が路地で':a.y<2?'が縁側で':'が庭で')+'ひと息。'+(id===2?'温かいお茶を飲んだ。':id>=5&&a.hobby==='お茶'?'お茶を飲んだ。':id>=5&&a.hobby==='写真'?'風景を撮った。':'本を開いた。'),'hobby')
  }
  if(k===19){
   const cat=w.actors[c.peer]
   if(cat.act!==7&&gap(a,cat)===1&&cat.h>.1){
    h.treats--;h.shared++
    pay[id]+=.34;pay[cat.id]+=.18*cat.h
    cat.h=Math.max(0,cat.h-.25)
    const e=log('のおやつを'+cat.name+'が食べた。','snack')
    e.ids.push(cat.id)
   }else pay[id]-=.025
  }
  if(id!==3)continue
  if(k===13){
   h.late=t%dayTurns-shiftsFor(id).find(n=>n<=t%dayTurns&&t%dayTurns<n+75)
   h.until=t-h.late+150
   a.away='work';a.hand=null;a.crouch=false
   pay[id]+=.3-.003*h.late;log('が本屋の仕事に出かけた。','depart')
  }else if(a.away==='work'&&t>=h.until){
   const wage=3200-25*h.late
   till(h,t,wage,'work');h.worked++;a.away='shop';pay[id]+=.5
   log('が本屋の仕事を終え、'+wage.toLocaleString('ja-JP')+'円を受け取った。','wage')
  }else if(a.away==='shop'){
   a.away='road';h.arrival=t+10
   if(k===14){
    till(h,t,-360,'snack');h.treats++;h.bought++;a.bag=true;pay[id]+=.08*a.s
    log('が猫のおやつを買った。360円。','buy')
   }else pay[id]+=.03
  }else if(a.away==='road'){
   if(t>=h.arrival&&comeHome(w,a))log('が本屋から帰ってきた。','return')
  }else if(!a.away&&!holiday(id,t)&&shiftsFor(id).some(s=>t%dayTurns===s+74)){
   h.missed++;pay[id]-=.55;log('は本屋に行かず、庭に残った。','skip')
  }
 }
 return pay
}
