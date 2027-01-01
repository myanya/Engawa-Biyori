import {area,localX,sameArea} from './district.js'
import {clamp} from './brain.js'
import {dayTurns} from './life.js'
// The two bowls are distinguishable by smell. No access to the other cat's map.
export const tile=p=>area(p)*88+p.y*11+localX(p)
export const unpackTile=n=>({x:11*Math.floor(n/88)+n%11,y:Math.floor(n%88/11)})
export const flavor=p=>localX(p)<5?0:1
export const flavorNames=['かつお','ささみ']
export function homeRange(a,size){
 const id=a.id
 return {nest:a.residence===1?tile({x:19,y:6}):a.residence===2?tile({x:29,y:0}):id?5:1,visits:Array(size).fill(0),meals:[0,0],taste:id?[.44,.55]:[.56,.45],path:[],
   grooms:0,basks:0,checks:0,lastGroom:-120,lastBask:-80,lastCheck:-50}
}
export function sunny(t,p){
 const time=t%dayTurns
 return time<1350&&p.y>=2&&p.y<=6&&Math.abs(localX(p)-(1+Math.floor(time/150)))<=1
}
export function catActions(w,a){
 if(!a.cat||w.home.tier<2)return []
 const r=w.home.ranges[a.id],t=w.tick
 const actions=[]
 if(t-r.lastGroom>=120)actions.push(20)
 if(t-r.lastBask>=80&&sunny(t,a))actions.push(21)
 if(t-r.lastCheck>=50)actions.push(22)
 return actions
}
const separation=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)
export function catFeatures(w,a,p,k,food){
 if(w.home.tier<2||!a.cat)return {x:[0,0,0,0,0,0,0,0],prior:0}
 const r=w.home.ranges[a.id],home=r.nest===null?null:unpackTile(r.nest)
 const taste=food?r.taste[flavor(food)]-.5:0
 const interest=1/Math.sqrt(1+r.visits[tile(p)])
 const towardHome=!home?0:+sameArea(a,home)*(separation(a,home)-separation(p,home))*a.f
 const x=[+(k===20),+(k===21),+(k===22),interest,towardHome,+sunny(w.tick,p),
   k===6?taste:0,+(k===7&&tile(a)===r.nest)]
 const prior=k===20?-.33+.23*a.body.stress:k===21?-.14+.2*a.f:k===22?-.44+.14*interest:0
 return {x,prior}
}
export function catStep(w,b,ate,record){
 const {a,goal}=b
 if(w.home.tier<2||!a.cat)return 0
 const r=w.home.ranges[a.id],t=w.tick,k=a.act,i=tile(a)
 const moved=a.x!==b.x||a.y!==b.y
 const newPlace=!r.visits[i],last=r.path[r.path.length-1]
 r.visits[i]++
 if(last!==i){r.path.push(i);if(r.path.length>30)r.path.shift()}
 let extra=moved&&newPlace?.12:0
 const log=(kind,text)=>{record(w,'daily',a.name+text,[a.id]).activity=kind}
 if(ate&&goal.food){
   const j=flavor(goal.food)
   r.meals[j]++
   extra+=(r.taste[j]-.5)*b.h
   if(a.body.adapt)r.taste[j]=clamp(r.taste[j]+.075*(.33+b.h*.65-r.taste[j]))
   if(b.h>.38)log(j?'chicken':'fish','が'+flavorNames[j]+'を食べた。')
 }
 if(k===7&&i===r.nest)extra+=.09*b.f
 if(k===20){
   extra+=.06+.24*a.body.stress
   a.body.stress*=.65
   r.lastGroom=t;r.grooms++;log('groom','が前足で顔を洗った。')
 }
 if(k===21){
   extra+=.05+.15*b.f
   a.f=clamp(a.f-.08);r.basks++;r.lastBask=t;log('sun','が日だまりでのんびり。')
 }
 if(k===22){
   r.checks++;r.lastCheck=t
   extra+=.15/Math.sqrt(r.visits[i]);log('watch','が足を止めて辺りを見回した。')
 }
 return extra
}
