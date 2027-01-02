import {teamTown,teamRecord} from './teams.js'
import {newsTown,circleRecord} from './news.js'
import {catTown,catRecord} from './feline.js'
// IDs only grow. Saved pictures keep the cast and appearance of their own turn.
import {brain} from './brain.js'
import {area,isDoor,span,gap} from './district.js'
import {network} from './social.js'
import {homeRange} from './range.js'
import {makeRoutine} from './routines.js'
import {startDay} from './daybook.js'
import {personalFunds} from './town.js'

export const rosterLimit=10
export const editable=w=>(w.home?.tier??w.tier)>=6
export const catKinds={pet:'飼い猫',community:'地域猫',stray:'野良猫'}
export const localHobbies=['写真','読書','お茶']
export const coats=['三毛','黒','茶','白茶','銀','こげ茶']
export const clothes=['山吹','白','青緑','すみれ','草色','あずき']
export const defaultLook=[0,1,0,1,2,2]
export const shortName=s=>typeof s==='string'&&/^[ぁ-ゖァ-ヺー一-龯々〇A-Za-z0-9ａ-ｚＡ-Ｚ０-９]{1,6}$/.test(s)
export const looksLike=(a,cat)=>Number.isInteger(a)&&a>=0&&a<(cat?coats:clothes).length

export function blankResident(w,id,cat,x,y,name,label,residence,h,f,s,aff,desire,n,width=12){
 const a={id,cat,residence,lastTrip:-36,name,label,x,y,h,f,s,face:id===0||id===2?1:-1,act:0,asleep:0,
   joined:w.tick,look:defaultLook[id]??0,helpers:[],served:{},lastMeal:-120,
   body:{base:aff,habit:Array(n).fill(0),adapt:true,stress:0},traits:{desire,conflict:id===0?.22:0,care:id===2?.72:.3},
   mind:{learn:true,dream:true,rate:.024,gamma:.74,plan:.32,temp:.16,memory:20,vision:5},
   nn:brain(w,width,id),memory:{},contacts:0,init:0,last:null,
   crouch:false,hand:null,flinch:false,gesture:null}
 if(!cat&&newsTown(w)){a.circle=circleRecord();a.mind.confuse=true}
 if(!cat&&teamTown(w)){a.circle.squad=teamRecord();a.mind.share=true}
 if(cat&&catTown(w)){a.feline=catRecord();a.mind.watch=true}
 if(cat)a.body.zones={back:0,cheek:0}
 if(!cat&&id>=5)a.hobby='写真'
 return a
}
export function initialCommunity(w){
 const [mike,kuro,,,kinako]=w.actors
 Object.assign(mike,{kind:'pet',helpers:[2]})
 Object.assign(kuro,{kind:'pet',helpers:[3]})
 Object.assign(kinako,{kind:'community',helpers:[2,3],residence:-1})
 w.home.ranges[kinako.id].nest=null
 w.home.neighbours={}
}
export function profileOf(a){
 const {name,cat,look,label,kind,residence,hobby}=a
 return {name,cat,look,label,kind,residence,hobby,helpers:[...a.helpers],
    base:a.body.base,desire:a.traits.desire,care:a.traits.care,conflict:a.traits.conflict}
}
export function validateProfile(w,id,p){
 const current=w.actors[id]
 if(!editable(w)||!Number.isInteger(id)||id<0||id>w.actors.length)return 'この町では変更できません。'
 if(!current&&id>=rosterLimit)return 'この町の住民は合計'+rosterLimit+'までです。'
 if(p.access!==undefined&&(!Array.isArray(p.access)||!p.access.every(z=>z===0||z===2)))return '出入りできる家を選び直してください。'
 if(!shortName(p.name))return '名前は日本語か英数字の１〜６文字で入力してください。'
 if(w.actors.some(a=>a.id!==id&&a.name===p.name))return '町に同じ名前の子がいます。別の名前を選んでください。'
 if(!shortName(p.label))return '自己紹介は日本語か英数字の１〜６文字で入力してください。'
 if(typeof p.cat!=='boolean'||current&&current.cat!==p.cat||!looksLike(p.look,p.cat))return '姿を選んでください。'
 if(![p.base,p.desire,p.care,p.conflict].every((v,i)=>Number.isFinite(v)&&v>=0&&v<=([1,2,2,1][i])))return '性格の数値を確認してください。'
 if(!Array.isArray(p.helpers)||new Set(p.helpers).size!==p.helpers.length||
    p.helpers.some(i=>!Number.isInteger(i)||w.actors[i]?.cat!==false))return '世話をする人を選び直してください。'
 if(p.cat){
   if(!Object.hasOwnProperty.call(catKinds,p.kind))return '暮らし方を選んでください。'
   if(p.kind==='pet'&&(p.helpers.length!==1||![0,2].includes(p.residence)))return '飼い主と帰れる家を選んでください。'
   if(p.kind!=='pet'&&p.residence!==-1)return '住む家を確認してください。'
   if(p.kind==='community'&&p.helpers.length<1)return '地域猫の世話をする人を１人以上選んでください。'
   if(p.kind==='stray'&&p.helpers.length)return '野良猫には決まった世話役がいません。'
 }else{
   if(p.helpers.length||p.kind!=null||![0,1,2].includes(p.residence))return '拠点を選んでください。'
   if(id>=5&&!localHobbies.includes(p.hobby))return '趣味を選んでください。'
   if(w.home.houses.some(h=>h.owner===id&&h.zone!==p.residence))return '家主の家は固定です。'
 }
 return ''
}
function readySquare(w,z){
 if(![0,1,2].includes(z))return
 // Scan in increasing distance from the centre. No occupied entrance,
 // piece of furniture or other resident is displaced.
 for(let r=0;r<=9;r++)for(let y=0;y<8;y++)for(let i=0;i<11;i++){
   const p={x:z*11+i,y}
   if(Math.abs(i-5)+Math.abs(y-4)!==r||isDoor(p))continue
   if(!w.items.some(o=>gap(p,o)===0)&&!w.actors.some(a=>!a.away&&gap(p,a)===0))return p
 }
}
function seatResident(w,a){
 const n=w.actors.length+1
 for(const other of w.actors)other.body.habit.push(0)
 const rows=w.home.social.members
 for(const row of rows){row.bond.push(0);row.met.push(0);row.trustBy.push(.5)}
 rows.push(network(n).members[0])
 w.home.rhythms.push(makeRoutine())
 for(const bed of w.home.beds)bed.cats.push(0)
 const day=w.daybook
 for(const row of day.people)row.partners.push(0)
 day.people.push({...startDay(w.tick,n).people[0],joined:w.tick})
 if(a.cat)w.home.ranges[a.id]=homeRange(a,span(w)*8)
 else w.home.neighbours[a.id]=personalFunds(a.id)
 w.actors.push(a)
}
// All validation, including finding space, precedes the first mutation.
export function setProfile(w,id,p){
 const error=validateProfile(w,id,p)
 if(error)throw Error(error)
 const adding=id===w.actors.length
 if(adding){
   const spot=readySquare(w,p.start)
   if(!spot||p.start!==1&&p.start!==p.residence&&!p.access?.includes(p.start))
     throw Error('出入りできる場所に空きマスが必要です。路地か自宅を選んでください。')
   if(![8,12,24,40].includes(p.width))throw Error('知能の幅を選んでください。')
   const a=blankResident(w,id,p.cat,spot.x,spot.y,p.name,p.label,p.residence,.29,.2,.55,p.base,p.desire,id+1,p.width)
   seatResident(w,a)
 }
 const a=w.actors[id],old=a.name,oldHome=a.residence
 Object.assign(a,{name:p.name,look:p.look,label:p.label,residence:p.residence,helpers:p.helpers.slice()})
 Object.assign(a.traits,{desire:p.desire,care:p.care,conflict:p.conflict})
 a.body.base=p.base
 if(a.cat){
   a.kind=p.kind
   if(adding||oldHome!==p.residence)w.home.ranges[id].nest=p.residence<0?null:p.residence===0?1:183
 }else if(id>=5)a.hobby=p.hobby
 for(const h of w.home.houses){
   const permitted=p.access?p.access.includes(h.zone):h.guests.includes(id)
   h.guests=h.guests.filter(i=>i!==id)
   if(h.zone!==p.residence&&permitted)h.guests.push(id)
 }
 w.home.custom=true
 return adding?a.name+'が町にやってきた。':old+(old!==p.name?'（今の名前は'+p.name+'）':'')+'のプロフィールを変更。'
}
export function mealTarget(w,a,obs,reach){
 if(!editable(w)||a.cat||a.hand!=null||a.away||w.tick-a.lastMeal<120)return null
 return obs.seen.find(cat=>cat.cat&&cat.helpers.includes(a.id)&&cat.act!==7&&reach(w,a,cat))??null
}
export function shareFood(w,before,record,reach){
 const pay=w.actors.map(()=>0)
 for(const {a,c} of before){
   if(c.k!==30)continue
   const cat=w.actors[c.peer]
   // A second offer or a meal planned by the cat on this turn is not a
   // second serving. A fleeing cat gets no reward and no name is inferred.
   if(!reach(w,a,cat)||[6,7,12].includes(cat.act)||cat.h<.12||cat.lastMeal===w.tick){
     pay[a.id]-=.02
     continue
   }
   const amount=Math.min(cat.h,.32)
   cat.h-=amount;cat.lastMeal=a.lastMeal=w.tick
   cat.served[a.id]=(cat.served[a.id]||0)+1
   pay[cat.id]+=.45*amount
   pay[a.id]+=.48*amount*a.traits.care
   const e=record(w,'daily',a.name+'がごはんを分け、'+cat.name+'が食べた。',[a.id,cat.id])
   e.activity='share'
 }
 return pay
}
