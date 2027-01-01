import {gap,area} from './district.js'
// A bounded record for the observer. Never passed into the networks.
import {dayTurns,keeper,outOfHouse} from './life.js'
const blankDay=n=>({time:[0,0,0,0,0],beds:Array(10).fill(0),partners:Array(n).fill(0),contacts:0,
  napped:0,ate:0,reached:0,from:0,climbed:0,away:0})
export function startDay(t,n=4){
  return {start:t,end:t,scenes:[],photos:[],nap:null,people:Array.from({length:n},()=>blankDay(n))}
}
export function dayOK(d,t,n=d?.people?.length){
  const count=k=>Number.isInteger(k)&&k>=0&&k<=dayTurns*4
  const array=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(count)
  return d&&d.end===t&&Number.isSafeInteger(d.start)&&d.start>=t-t%dayTurns&&d.start<=t&&
    Array.isArray(d.photos)&&d.photos.length<=12&&Array.isArray(d.people)&&d.people.length===n&&d.people.every(r=>r&&
    array(r.time,5)&&array(r.beds,10)&&array(r.partners,n)&&r.time.reduce((a,b)=>a+b,0)===t-(r.joined??d.start)&&
    [r.contacts,r.napped,r.ate,r.reached,r.from,r.climbed,r.away].every(count))
}
function place(o,a){
  if(o?.type==='bed')return o.bed??3
  return o?.type==='box'?4:o?.type==='fence'?5:o?.type==='step'?6:area(a)===1?9:a.y<2?7:8
}
export function noteDay(w,before,frame,snapshot){
  if(!w.daybook||w.daybook.end!==w.tick-1)w.daybook=startDay(w.tick-1,w.actors.length)
  if(w.tick%dayTurns===0){
    w.daybook=startDay(w.tick,w.actors.length)
    w.daybook.photos.push(frame||snapshot(w))
    return
  }
  // One snapshot every two hours, plus the first nap away from the buyer.
  if(w.tick%300===0)w.daybook.photos.push(frame||snapshot(w))
  if(frame){
    for(const e of w.events){
      if(e.t!==w.tick)break
      const kind=e.activity||e.type
      if(!['share','visit0','visit1','visit2','depart','wage','buy','return','skip','snack','hobby','fish','chicken','groom','sun','watch','hello','post','read','check','keep'].includes(kind))continue
      for(const id of kind==='share'?e.ids:[e.ids[0]]){
        if(!w.daybook.scenes.some(s=>s.id===id&&s.kind===kind))w.daybook.scenes.push({id,kind,frame,text:e.text})
      }
    }
  }
  if(frame&&!w.daybook.nap&&outOfHouse(w.actors[keeper])&&w.events.some(e=>e.t===w.tick&&e.type==='nest'))w.daybook.nap=frame
  w.daybook.end=w.tick
  for(const {a,wasSleeping,away,x,y} of before){
    const row=w.daybook.people[a.id],k=a.act
    const moved=!away&&!a.away&&(x!==a.x||y!==a.y)
    const contacts=w.pairs.filter(p=>p.cat===a.id||p.man===a.id)
    row.time[a.away?0:k===7?1:contacts.length?2:moved?3:4]++
    if(a.away)row.away++
    const o=w.items.find(item=>item.x===a.x&&item.y===a.y)
    if(k===7&&!wasSleeping){
      row.napped++
      row.beds[place(o,a)]++
    }
    if(a.cat&&a.lastMeal===w.tick)row.ate++
    if(k===6&&w.items.some(f=>f.type==='food'&&gap(a,f)<=1))row.ate++
    if(k===9)row.reached++
    if(moved&&o?.type==='fence'&&!w.items.some(item=>item.x===x&&item.y===y&&item.type==='fence'))row.climbed++
    for(const p of contacts){
      if(!p.start)continue
      row.contacts++
      if(k!==7)row.partners[a.cat?p.man:p.cat]++
      if(p.by.length===1&&p.by[0]===p.cat)row.from++
    }
  }
}
