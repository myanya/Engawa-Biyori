import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,updateResident,step,choices,edit,History,captureFrame} from '../src/sim.js'
import {allowed,area} from '../src/district.js'
import {profileOf,rosterLimit} from '../src/residents.js'
import {townBook,profileLink} from '../src/residentview.js'
import {personDay} from '../src/daypanel.js'
import {still,portrait,scene} from '../src/view.js'
import {dayOK} from '../src/daybook.js'
import {loadWorld} from '../src/save.js'
import {momentEvent} from '../src/diary.js'
import {rangePage} from '../src/rangeview.js'
import {poseKeys,drawPose} from '../src/poses.js'

const read=w=>loadWorld(JSON.stringify(w))
const stay=w=>Object.fromEntries(w.actors.map(a=>[a.id,0]))
const change=(w,i,mods)=>updateResident(w,i,{...profileOf(w.actors[i]),...mods})
const add=(w,cat,mods={})=>updateResident(w,w.actors.length,{
  ...profileOf(w.actors[cat?4:5]),name:'新人'+w.actors.length,look:4,start:1,width:8,access:[],...mods})
const meal=(w,id)=>choices(w,w.actors[id],true).find(c=>c.k===30)

test('a move and a new owner change access without resetting the body, brain, or attachment',()=>{
 const w=create(),k=w.actors[4]
 assert.equal(k.kind,'community')
 assert.deepEqual(k.helpers,[2,3])
 assert.ok(edit(w,4,'move',4,1))
 step(w,{...stay(w),4:5})
 const brain=structuredClone(k.nn),body=structuredClone(k.body),social=structuredClone(w.home.social)
 const old=w.firsts['4-2'].frames.at(-1)
 change(w,4,{name:'さくら',look:3,kind:'pet',helpers:[5],residence:2,access:[]})
 assert.ok(!allowed(w,k,0)&&allowed(w,k,2))
 assert.equal(area(k),0)
 assert.deepEqual(k.nn,brain);assert.deepEqual(k.body,body);assert.deepEqual(w.home.social,social)
 assert.match(portrait(k),/#cream/)
 assert.match(still(old,4,2,true),/#kinako/)
 assert.equal(old.actors[4].name,'きなこ')
 assert.match(profileLink(w,k),/森さん/)
 const saved=read(w),h=new History(saved)
 const plan=h.prepare(momentEvent(saved.firsts['4-2']))
 assert.equal(plan.base.actors[4].name,'きなこ')
 change(w,4,{kind:'stray',helpers:[],residence:-1})
 assert.equal(w.home.ranges[4].nest,null)
 assert.ok(!allowed(w,k,2))
 assert.doesNotMatch(rangePage(w,k),/NaN|undefined/)
 assert.equal(read(w).actors[4].kind,'stray')
})

test('a late arrival starts a personal day, without appearing in earlier diaries or branches',()=>{
 const w=create(447,6),h=new History(w)
 for(let i=0;i<24;i++)h.advance()
 const first=Object.values(w.firsts)[0]
 assert.ok(first)
 const old=w.actors[0].nn
 const cat=add(w,true,{kind:'stray',helpers:[],width:24}),person=add(w,false,{hobby:'お茶',look:5})
 h.mark()
 assert.equal(old,w.actors[0].nn)
 assert.equal(cat.joined,24);assert.equal(cat.nn.q.a.length,24)
 assert.notEqual(person.nn,cat.nn);assert.notEqual(person.memory,cat.memory)
 assert.match(personDay(w,person.id,4).html,/まだ町にいません/)
 assert.equal(h.read(23).actors.length,6)
 assert.equal(h.read(24).actors.length,8)
 assert.ok(dayOK(w.daybook,w.tick,8))
 for(let i=0;i<12;i++)h.advance()
 const saved=read(w)
 assert.equal(saved.daybook.people[6].time.reduce((s,v)=>s+v,0),12)
 assert.equal(saved.actors[7].nn.updates,12)
 const prior=new History(saved),plan=prior.prepare(momentEvent(first))
 assert.equal(plan.base.actors.length,6)
 prior.tryChange(plan,0,'same')
 assert.equal(read(prior.w).actors.length,6)
 step(saved);step(w)
 assert.deepEqual(saved.actors,w.actors)
 h.fork(22)
 assert.equal(read(h.w).actors.length,6)
 h.swap()
 assert.equal(h.w.actors.length,8)
})

test('food requires an actual nearby helper, a hungry cat and a successful simultaneous resolution',()=>{
 const w=create(),cat=w.actors[4]
 edit(w,4,'move',4,1)
 assert.equal(meal(w,2).peer,4)
 assert.equal(meal(w,5),undefined)
 step(w,{...stay(w),2:30,4:2})
 assert.deepEqual(cat.served,{})
 edit(w,4,'move',4,1)
 step(w,{...stay(w),2:30})
 assert.deepEqual(cat.served,{2:1})
 assert.equal(w.catch,0)
 assert.equal(w.actors[2].last.manual,true)
 assert.equal(w.actors[2].nn.updates,2)
 assert.equal(meal(w,2),undefined)
 assert.equal(w.daybook.people[4].ate,1)
 assert.deepEqual(w.daybook.scenes.filter(s=>s.kind==='share').map(s=>s.id),[2,4])
 change(w,4,{kind:'stray',helpers:[]})
 assert.match(townBook(read(w)),/田中さんから 1回/)
 assert.match(profileLink(w,w.actors[2]),/きなこに 1回/)
})

test('two simultaneous offers do not make a cat eat twice, or grant privileged sight',()=>{
 const w=create()
 edit(w,4,'move',4,1);edit(w,3,'move',5,1)
 assert.ok(meal(w,2)&&meal(w,3))
 step(w,{...stay(w),2:30,3:30})
 assert.equal(Object.values(w.actors[4].served).reduce((s,v)=>s+v),1)
 assert.equal(w.daybook.people[4].ate,1)
 assert.equal(w.actors[3].lastMeal,-120)
 change(w,4,{kind:'stray',helpers:[]})
 assert.equal(meal(w,3),undefined)
})

test('all costumes render on either species independently of id and every network remains trainable',()=>{
 const w=create()
 for(const cat of [false,true,true,false])add(w,cat)
 for(const a of w.actors.slice(-2)){
   for(let look=0;look<6;look++){
     for(const pose of ['stand',...poseKeys(a.cat)])assert.doesNotMatch(drawPose({...a,look},pose,0,0),/undefined|NaN/)
   }
 }
 for(let i=0;i<5;i++)step(w)
 const saved=read(w)
 assert.equal(saved.actors.length,rosterLimit)
 for(const a of saved.actors){
    assert.equal(a.nn.updates,5)
    assert.doesNotMatch(personDay(saved,a.id).html,/undefined|NaN/)
 }
 assert.doesNotMatch(scene(captureFrame(w),8,{zone:1}),/NaN|undefined/)
 assert.match(townBook(saved),/id="addCat" disabled/)
 assert.throws(()=>add(w,true))
})

test('profile edits reject invalid identities, damaged saves and impossible placements atomically',()=>{
 const w=create(),initial=JSON.stringify(w)
 for(const p of [{name:'<a>'},{name:'クロ'},{look:7},{helpers:[2,2]},{helpers:[1]},{helpers:[]},{kind:'pet',residence:-1},{cat:false}])
   assert.throws(()=>change(w,4,p))
 assert.throws(()=>change(w,2,{residence:1}))
 assert.throws(()=>add(w,true,{start:2}))
 assert.throws(()=>add(w,false,{hobby:'お散歩'}))
 assert.equal(JSON.stringify(w),initial)
 for(const f of [b=>b.actors[4].helpers.push(44),b=>b.actors[4].name='</svg>',b=>b.actors[3].look=-1,b=>b.actors[1].joined=10]){
   const b=JSON.parse(initial);f(b);assert.throws(()=>read(b))
 }
 assert.throws(()=>add(create(447,5),false))
})

test('a meal and a first catch on the same turn leave the original fork free of future meals',()=>{
 const w=create()
 edit(w,4,'move',4,1)
 step(w,{...stay(w),2:30,4:5})
 assert.equal(w.actors[4].served[2],1)
 const h=new History(read(w)),plan=h.prepare(momentEvent(w.firsts['4-2']))
 assert.deepEqual(plan.base.actors[4].served,{})
 h.tryChange(plan,4,'same')
 assert.equal(read(h.w).actors[4].served[2],1)
})
