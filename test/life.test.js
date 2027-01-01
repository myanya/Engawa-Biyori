import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create as newGarden,choices,History,step,sense,visible,edit,captureFrame,clone} from '../src/sim.js'
// Replay the original reference scenario with its fixed seed and controls.
const create=seed=>newGarden(seed,0)
import {loadWorld,UnsupportedGarden} from '../src/save.js'
import {observeBeds,lifeInputs,canBuy,workWindow,keeper,bedCost,allowance} from '../src/life.js'
import {diaryLine,clues} from '../src/diary.js'
import {personalStill,scene} from '../src/view.js'
import {homePage,lifeEntries} from '../src/homeview.js'
import {studyDefaults,runStudy} from '../src/experiment.js'
const advance=(w,t,control)=>{while(w.tick<t)step(w,control);return w}
const reload=w=>loadWorld(JSON.stringify(w))
const matchState=(a,b)=>assert.ok(JSON.stringify(a)===JSON.stringify(b))
const town=advance(create(),1725)
const pick=(type,b=town)=>b.homeLog.find(e=>e.type===type)
const missed=town.homeLog.find(e=>e.type==='nest'&&e.frame.actors[2].away)

test('income, a purchase and an unseen nap remain separate after the rolling journal expires',()=>{
 const w=reload(town),h=w.home
 assert.equal(h.worked,3)
 assert.equal(h.money,6500+h.income-2*bedCost)
 assert.equal(h.today,7960)
 assert.deepEqual(h.beds.map(b=>[b.uses,b.away,b.seen]),[[29,13,16],[0,0,0]])
 assert.equal(missed.t,939)
 assert.equal(w.events.some(e=>e.n===missed.n),false)
 assert.equal(diaryLine(missed,1).role,'self')
 assert.equal(diaryLine(missed,2).known,false)
 assert.doesNotMatch(lifeEntries(w,2),new RegExp('data-life-event="'+missed.n+'"'))
 assert.match(lifeEntries(w,1),new RegExp('data-life-event="'+missed.n+'"'))
 assert.doesNotMatch(personalStill(missed.frame,2,true),/#garden|クロ|#cats|#heart/)
 assert.match(personalStill(missed.frame,2),/data-outside="work"/)
 assert.match(personalStill(missed.frame,1),/data-bed="0"/)
 assert.doesNotMatch(scene(missed.frame,1),/data-who="2"/)
 const buy=pick('buy')
 assert.equal(diaryLine(buy,0).known,false)
 assert.match(diaryLine(buy,2).text,/3,980/)
 assert.match(personalStill(buy.frame,2),/774 516 756 504/)
 assert.match(homePage(w,0),/留守番のひとコマ/)
 assert.match(homePage(w,1),/11,470円/)
 assert.equal(w.actors[keeper].nn.updates,w.tick)
})
test('departure is optional, simultaneous with contact, and late arrival reduces wages',()=>{
 const w=advance(create(),374)
 assert.equal(workWindow(w),0)
 const initial=clone(w)
 const pay=advance(w,600).home.income
 assert.equal(pay,4400)
 const late=advance(clone(initial),380,{2:0})
 step(late,{2:13})
 assert.equal(late.actors[2].away,'work')
 assert.equal(late.actors[2].last.manual,true)
 assert.ok(!late.pairs.some(p=>p.man===2))
 assert.deepEqual(sense(late,late.actors[2]),{seen:[],heard:[],smell:[],odor:null})
 assert.ok(late.actors.every(a=>!visible(late,a,late.actors[2])))
 assert.equal(edit(late,2,'move',0,0),false)
 const restored=reload(late)
 advance(late,600);advance(restored,600)
 matchState(late,restored)
 assert.equal(late.home.income,pay-180)
 assert.equal(late.actors[2].away,'shop')
 assert.deepEqual(choices(late,late.actors[2]).map(c=>c.k),[14,15])
 step(late,{2:15})
 assert.equal(late.home.beds.length,0)
 assert.match(personalStill(captureFrame(late),2),/6 516 756 504/)
 const absent=advance(initial,449,{2:0})
 assert.equal(absent.home.missed,1)
 assert.equal(absent.home.income,0)
 assert.ok(!choices(absent,absent.actors[2],true).some(c=>c.k===13))
})
test('a full night does not discard the first shopping choice or change its parent world',()=>{
 const h=new History(reload(town)),base=JSON.stringify(h.w)
 const buy=pick('buy',h.w),plan=h.prepare(buy)
 assert.equal(plan.base.tick,600)
 assert.equal(plan.base.home.beds.length,0)
 h.tryChange(plan,2,15)
 assert.equal(h.w.home.money,10900)
 assert.equal(h.w.home.beds.length,0)
 assert.equal(h.w.actors[2].act,15)
 advance(h.w,616)
 assert.ok(!h.w.actors[2].away)
 assert.ok(!h.w.items.some(o=>o.bed!=null))
 matchState(h.w,reload(h.w))
 h.swap()
 assert.equal(JSON.stringify(h.w),base)
})
test('gate footsteps are directional, anonymous, audible before entry and removable for just one arrival',()=>{
 const h=new History(reload(town)),e=pick('foot',h.w),f=e.frame
 assert.equal(e.t,610)
 assert.equal(f.foot,true)
 assert.ok(f.senses[1].heard.some(s=>s.gate&&!('id' in s)))
 assert.equal(f.senses[1].seen.includes(2),false)
 assert.equal(diaryLine(e,1).role,'heard')
 assert.doesNotMatch(diaryLine(e,1).text+clues(f,1),/田中/)
 const plan=h.prepare(e)
 h.tryChange(plan,2,'quiet')
 assert.equal(h.w.foot,false)
 assert.equal(h.w.home.quiet,false)
 assert.deepEqual(h.w.actors.map(a=>a.act),f.actors.map(a=>a.act))
 assert.ok(!sense(h.w,h.w.actors[1]).heard.some(s=>s.gate))
 matchState(h.w,reload(h.w))
 h.advance()
 assert.equal(h.w.actors[2].away,undefined)
 assert.ok(h.w.items.some(o=>o.bed===0))
 assert.equal(h.w.foot,false)
 h.swap()
 assert.equal(pick('foot',h.w).frame.foot,true)
})
test('count a continuous sleep once, including an owner who sees it only after returning',()=>{
 const w=clone(town),b=w.home.beds[0],start=[b.uses,b.seen,b.away]
 const bed=w.items.find(o=>o.bed===0),cat=w.actors[1],buyer=w.actors[2]
 Object.assign(cat,{x:bed.x,y:bed.y,act:7})
 w.actors[0].act=0
 b.sleeper=null
 buyer.away='road'
 const tick=()=>observeBeds(w,()=>({}),visible)
 tick();tick()
 assert.deepEqual([b.uses,b.seen,b.away],[start[0]+1,start[1],start[2]+1])
 delete buyer.away
 Object.assign(buyer,{x:bed.x+1,y:bed.y,act:7})
 tick()
 assert.equal(b.seen,start[1])
 buyer.act=0
 assert.ok(tick()>0);assert.equal(tick(),0)
 assert.deepEqual([b.uses,b.seen,b.away],start.map(v=>v+1))
})
test('later purchases have no access to the number of unwitnessed bed uses',()=>{
 const w=advance(create(),1125)
 const a=w.actors[2],b=w.home.beds[0]
 const list=choices(w,a),brain=lifeInputs(w,a,14,false)
 b.uses+=40;b.away+=40;b.cats[0]+=40
 assert.deepEqual(choices(w,a),list)
 assert.deepEqual(lifeInputs(w,a,14,false),brain)
 b.seen=0
 assert.notDeepEqual(lifeInputs(w,a,14,false),brain)
})
test('the third bed can exceed the daily allowance, money cannot go negative, and beds can move',()=>{
 const w=advance(create(5),1725)
 assert.equal(w.home.today-allowance,1940)
 assert.ok(w.home.money>=0)
 assert.match(homePage(w,1),/1,940円/)
 assert.equal(canBuy({...w.home,beds:[],money:3979}),false)
 assert.equal(canBuy(w.home),false)
 const o=w.items.find(o=>o.bed===1)
 assert.equal(edit(w,2,'erase',o.x,o.y),false)
 assert.ok(edit(w,2,'cot1',0,0))
 assert.equal(w.items.find(o=>o.bed===1).x,0)
 advance(w,3600)
 assert.equal(w.home.today,0)
 assert.equal(w.home.spent,11940)
 matchState(w,reload(w))
})
test('reject corrupt accounts, invalid occupancy, forged senses and old schemas before changing a garden',()=>{
 const damaged=mutate=>{
   const w=clone(town);mutate(w)
   assert.throws(()=>reload(w))
 }
 damaged(w=>w.home.money++)
 damaged(w=>w.home.beds[0].uses=0)
 damaged(w=>w.home.beds[0].seen=500)
 damaged(w=>w.home.ledger[0].amount=99999)
 damaged(w=>w.items.find(o=>o.bed===0).bed=2)
 damaged(w=>pick('foot',w).frame.senses[1].heard[0].gate=false)
 damaged(w=>w.actors[0].away='work')
 assert.throws(()=>loadWorld('{"format":"engawa-7","rules":4,"rng":"split"}'),UnsupportedGarden)
})
test('paired studies from an off-site world use the same wallet and timetable without affecting the source',()=>{
 const w=advance(create(),592),before=JSON.stringify(w)
 const c={...studyDefaults(),source:'current',turns:60,seeds:[447]}
 c.B=clone(c.A)
 const [row]=Array.from(runStudy(w,c)).filter(Boolean)
 assert.deepEqual(row.A,row.B)
 assert.equal(before,JSON.stringify(w))
})
