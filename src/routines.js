import {area} from './district.js'
import {dayTurns} from './life.js'
import {clamp} from './brain.js'
// A region and a time of day are features, never prescribed destinations.
// The observational counters below are separate from the learned estimates.
export const places=['縁側','庭の西','庭の東','門の前','外出先','路地','佐藤家の縁側','佐藤家の庭']
export const region=p=>p.away?4:area(p)===1?5:area(p)===2?p.y<2?6:7:p.y<2?0:p.y>=6&&p.x>=4&&p.x<=6?3:p.x<5?1:2
const blankPeriod=()=>places.map(()=>0)
const blankTimes=()=>Array.from({length:6},blankPeriod)
export function makeRoutine(){
 return {today:blankTimes(),yesterday:blankTimes(),values:blankTimes(),earlier:blankTimes(),
  samples:blankTimes(),sounds:Array(24).fill(0)}
}
export const band=t=>Math.floor(t%dayTurns/600)
const hourSlot=t=>Math.floor(t%dayTurns/150)
export function routineFeatures(w,a,p,k){
 if(w.home.tier<3)return [0,0,0,0,0]
 const i=band(w.tick+1),r=w.home.rhythms[a.id],slot=r.values[i]
 const to=a.away||k===13?4:region(p)
 const towards=a.away||area(a)!==0?0:(Math.abs(a.x-5)+Math.abs(a.y-7)-Math.abs(p.x-5)-Math.abs(p.y-7))
 const time=2*Math.PI*(w.tick%dayTurns)/dayTurns
 const memory=r.sounds[hourSlot(w.tick)]
 return [Math.sin(time),Math.cos(time),slot[to],slot[to]-slot[region(a)],towards*memory]
}
export function learnRoutine(w,a,reward,heard){
 if(w.home.tier<3)return
 const r=w.home.rhythms[a.id],b=band(w.tick),j=region(a),hour=hourSlot(w.tick)
 if(w.tick>0&&w.tick%dayTurns===0){
  r.earlier=r.values.map(row=>row.slice())
  r.yesterday=r.today
  r.today=blankTimes()
 }
 r.today[b][j]++
 if(!a.mind.learn||a.mind.online===false)return
 r.samples[b][j]++
 r.values[b][j]+=.045*(reward-r.values[b][j])
 if(heard)r.sounds[hour]=clamp(r.sounds[hour]+.35*(1-r.sounds[hour]))
 else if(w.tick%150===149)r.sounds[hour]*=.92
}
export function routineValid(r,tick){
 const matrix=(m,p)=>Array.isArray(m)&&m.length===6&&m.every(row=>Array.isArray(row)&&row.length===places.length&&row.every(p))
 const num=x=>Number.isInteger(x)&&x>=0&&x<=tick
 return r&&[r.today,r.yesterday,r.samples].every(m=>matrix(m,num))&&
  [r.values,r.earlier].every(m=>matrix(m,x=>Number.isFinite(x)&&Math.abs(x)<=1.5))&&
  r.sounds.length===24&&r.sounds.every(v=>Number.isFinite(v)&&0<=v&&v<=1)
}
