import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,choices,step,History,sense,edit,permission,visible,captureFrame,sceneForEvent,clock} from '../src/sim.js'
import {area,localX,span,allowed,doorway} from '../src/district.js'
import {tile,unpackTile} from '../src/range.js'
import {FEATURE_COUNT} from '../src/brain.js'
import {loadWorld,saveLimit} from '../src/save.js'
import {personalStill,still,scene} from '../src/view.js'
import {socialPage} from '../src/socialview.js'
import {momentEvent} from '../src/diary.js'
import {comeHome} from '../src/life.js'
import {personDay} from '../src/daypanel.js'

const wait={0:0,1:0,2:0,3:0,4:0,5:0}
const menu=(w,id)=>choices(w,w.actors[id],true).map(c=>c.k)
const read=w=>loadWorld(JSON.stringify(w))
test('three districts have independent grids, actors, furniture and learning inputs',()=>{
 const w=create()
 assert.equal(w.home.tier,9)
 assert.equal(span(w),33)
 assert.equal(w.actors.filter(a=>a.cat).length,3)
 assert.equal(w.actors.filter(a=>!a.cat).length,3)
 assert.deepEqual(w.actors.map(area),[0,2,0,2,1,1])
 assert.equal(new Set(w.actors.map(a=>a.nn.q)).size,6)
 for(const a of w.actors){
   assert.equal(a.body.habit.length,6)
   for(const c of choices(w,a)){
     assert.equal(c.x.length,FEATURE_COUNT)
     assert.ok(c.x.every(Number.isFinite))
   }
 }
 const travel=choices(w,w.actors[4]).filter(c=>c.k>=27)
 assert.notDeepEqual(travel[0].x,travel[1].x)
 for(let x=0;x<span(w);x++)for(let y=0;y<8;y++)assert.deepEqual(unpackTile(tile({x,y})),{x,y})
 assert.ok(edit(w,0,'bed',26,4))
 assert.equal(w.items.some(o=>o.type==='bed'&&o.x===4&&o.y===4),false)
 assert.equal(edit(w,0,'fence',13,0),false)
 assert.match(scene(w,0,{zone:2}),/#satoGarden/)
 assert.doesNotMatch(scene(w,0,{zone:2}),/data-who="0"/)
 assert.equal(read(w).actors.length,6)
})
test('adjacent coordinates on different maps never share perception, movement, food or touch',()=>{
 const w=create(),a=w.actors[0],b=w.actors[5]
 assert.ok(edit(w,0,'move',10,6))
 assert.ok(edit(w,5,'move',11,6))
 w.traces.push({x:11,y:6,cat:false,age:3})
 b.act=1
 assert.ok(!visible(w,a,b))
 const obs=sense(w,a)
 assert.ok(!obs.seen.includes(b)&&!obs.heard.length&&!obs.smell.length&&!obs.odor)
 assert.ok(!menu(w,0).some(k=>[2,5,6].includes(k)))
 assert.ok(!menu(w,5).includes(4))
 const old=a.body.stress
 edit(w,0,'sound',11,6)
 assert.equal(a.body.stress,old)
 assert.ok(b.body.stress>0)
 assert.doesNotMatch(personalStill(captureFrame(w),0),/data-who="5"/)
})
test('entry rights are applied on the next decision, including manual moves and historical branches',()=>{
 const h=new History(create()),w=h.w,cat=w.actors[1]
 assert.equal(allowed(w,cat,0),false)
 assert.equal(permission(w,2,1),false)
 assert.ok(!edit(w,1,'move',6,5))
 h.advance({...wait,1:28})
 assert.equal(area(cat),1)
 assert.ok(!menu(w,1).includes(27))
 assert.ok(menu(w,1).includes(29))
 permission(w,0,1);h.mark()
 assert.ok(menu(w,1).includes(27))
 h.advance({...wait,1:27})
 assert.equal(area(cat),0)
 assert.equal(cat.nn.buffer.at(-1).action,27)
 assert.equal(cat.nn.updates,2)
 assert.ok(cat.last.manual)
 assert.ok(read(w).firstVisits.some(e=>e.ids[0]===1&&e.activity==='visit0'))
 permission(w,0,1);h.mark()
 assert.ok(menu(w,1).includes(28))
 h.advance({...wait,1:28})
 assert.ok(!menu(w,1).includes(27))
 h.fork(1)
 assert.equal(h.w.firstVisits.length,0)
 assert.ok(menu(h.w,1).includes(27))
 h.swap()
 assert.equal(h.w.firstVisits.length,1)
 assert.ok(!menu(h.w,1).includes(27))
})
test('arrival is simultaneous and never leaks occupancy through the action menu',()=>{
 const w=create()
 step(w,{...wait,0:28,2:28})
 assert.equal(area(w.actors[0]),0)
 assert.equal(area(w.actors[2]),0)
 assert.equal(w.firstVisits.length,0)
 assert.ok(edit(w,4,'move',13,0))
 assert.ok(menu(w,0).includes(28))
 step(w,{...wait,0:28})
 assert.equal(area(w.actors[0]),0)
 step(w,{...wait,4:3})
 step(w,{...wait,0:28,1:28})
 assert.equal(area(w.actors[0]),1)
 assert.equal(area(w.actors[1]),1)
 assert.equal(localX(w.actors[0]),2)
 assert.equal(localX(w.actors[1]),8)
 const sato=w.actors[3]
 sato.away='road';sato.x=16
 assert.ok(comeHome(w,sato))
 const gate=doorway(2)
 assert.deepEqual([sato.x,sato.y],[gate.x,gate.y])
})
test('a later cat id can catch an earlier human id, with hearts, preference, memory and a durable fork',()=>{
 const w=create()
 assert.ok(edit(w,4,'move',4,1))
 step(w,{...wait,4:5})
 const p=w.firsts['4-2']
 assert.ok(p&&p.cat===4&&p.man===2)
 assert.equal(sceneForEvent(w,w.events.find(e=>e.type==='touch')),p)
 assert.ok(w.actors[4].body.habit[2]>0&&w.actors[2].body.habit[4]>0)
 const photo=still(p.frames.at(-1),4,2,true)
 assert.match(photo,/data-heart-for="4"/)
 assert.match(photo,/data-heart-for="2"/)
 const h=new History(read(w)),e=momentEvent(p)
 h.tryChange(h.prepare(e),4,'same')
 assert.deepEqual(h.w.experiment.trial[1],h.w.experiment.reference[1])
 assert.equal(read(h.w).firsts['4-2'].t,1)
})
test('two people can each read the same report, and only the witness revises source-specific trust',()=>{
 const w=create()
 assert.ok(edit(w,3,'move',4,3))
 step(w,{...wait,2:23})
 step(w,{...wait,3:25})
 assert.doesNotMatch(socialPage(w,5),/田中さんの投稿/)
 step(w,{...wait,5:25})
 const t=read(w).home.social
 const receipts=t.board[0].receipts
 assert.equal(receipts[3].hit,true)
 assert.equal(receipts[5].hit,null)
 assert.ok(t.members[3].trustBy[2]>.5)
 assert.equal(t.members[3].trustBy[5],.5)
 assert.equal(t.members[5].trustBy[2],.5)
 assert.doesNotMatch(socialPage(w,5),/同じ場所にいた/)
 assert.doesNotMatch(personalStill(captureFrame(w),5),/data-report=/)
})
for(const tier of [8,9])test('seed 447 retains every first catch and first visit through the next morning, tier '+tier,()=>{
 const w=create(447,tier)
 while(w.tick<3600)step(w)
 assert.equal(Object.keys(w.firsts).length,9)
 assert.ok(w.origins.length<=11)
 const text=JSON.stringify(w)
 assert.ok(Buffer.byteLength(text)<saveLimit)
 const saved=loadWorld(text),e=saved.firstVisits[0]
 assert.deepEqual([e.t,e.ids[0],area(e.spot),clock(e.t).time],[4,4,0,'08:01'])
 assert.equal(saved.daybook.scenes.length,0)
 // Team activity changes the schedule. A day without a shared nap is valid too.
 if(tier===8)assert.equal(saved.coNap.sleepers.length,2)
 else{
   assert.equal(w.coNap,null)
   assert.equal(saved.coNap,null)
   assert.deepEqual(saved.home.social.teams,w.home.social.teams)
   assert.ok(saved.newsAlbum.some(e=>e.headline==='race'&&e.t===81))
   assert.equal(saved.newsAlbum.filter(e=>e.headline==='assist'&&e.t===24).length,2)
 }
 for(const p of Object.values(saved.firsts)){
   assert.ok(new History(saved).canTry(momentEvent(p)))
   const picture=still(p.frames.at(-1),p.cat,p.man,true)
   assert.match(picture,/data-heart-for=/)
   assert.doesNotMatch(picture,/Infinity|NaN|undefined/)
 }
 step(w);step(saved)
 assert.deepEqual(w.actors,saved.actors)
 for(const a of saved.actors)assert.doesNotMatch(personDay(saved,a.id).html,/NaN|undefined/)
})
test('invalid homes, impossible pairs, off-map positions and missing people are rejected',()=>{
 const w=create()
 for(const change of [
  b=>b.home.houses[1].owner=5,b=>b.home.houses[0].guests.push(99),
  b=>b.actors[1].x=33,b=>b.actors.pop(),b=>b.home.social.members[3].trustBy.pop(),
  b=>b.home.ranges[4].visits.pop(),b=>b.items.push({x:19,y:0,type:'rock'}),
  b=>b.pairs=[{cat:5,man:4}]
 ]){
   const bad=structuredClone(w)
   change(bad)
   assert.throws(()=>read(bad))
 }
})
