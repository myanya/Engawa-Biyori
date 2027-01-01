import {test} from 'node:test'
import assert from 'node:assert/strict'
import {drawAt} from '../src/brain.js'
import {create,step,History,clone,edit,savedScenes,resizeBrain} from '../src/sim.js'
import {momentEvent} from '../src/diary.js'
import {studyDefaults,measurePair,runStudy,summarize,parseSeeds,studyCSV,configurePair} from '../src/experiment.js'
import {loadWorld} from '../src/save.js'
import {studyFrame,studyReport} from '../src/study.js'

const trial=(w,c)=>Array.from(runStudy(w,c)).filter(Boolean)
const same=(a,b)=>assert.ok(JSON.stringify(a)===JSON.stringify(b))
const wait={0:0,1:0,2:0,3:0}
test('split draws are keyed by seed, actor, purpose, absolute turn and slot, never by call order',()=>{
 const sample=(...args)=>drawAt(447,...args)
 const values=new Set()
 for(const key of ['weights','action','recall','alternative','environment']){
   for(let id=0;id<4;id++)for(const t of [1,2,4294967297])for(let k=0;k<2;k++){
     const u=sample(key,id,t,k)
     assert.ok(u>=0&&u<1)
     assert.ok(!values.has(u))
     values.add(u)
   }
 }
 const first=sample('action',3,101)
 for(let i=0;i<300;i++)sample('environment',0,101,i)
 assert.equal(first,sample('action',3,101))
 assert.notEqual(first,drawAt(448,'action',3,101))
 const w=create(),seed=w.seed,others=clone(w.actors.slice(1))
 resizeBrain(w,0,40)
 assert.equal(w.seed,seed)
 assert.deepEqual(others,w.actors.slice(1))
})
test('with learning rate zero a sleeping cat cannot move the other three actors’ draws',()=>{
 for(const mode of ['split','legacy']){
  const a=create(447,mode)
  for(const v of a.actors)v.mind.rate=0
  const b=clone(a)
  b.actors[0].mind.dream=false
  let diverged=false
  for(let i=0;i<80;i++){
    step(a,{0:7});step(b,{0:7})
    if(a.actors.slice(1).some((v,j)=>v.act!==b.actors[j+1].act))diverged=true
    if(mode==='split')same(a.actors.slice(1),b.actors.slice(1))
  }
  assert.equal(diverged,mode==='legacy')
  assert.equal(a.actors[0].nn.dreams,80)
  assert.equal(b.actors[0].nn.dreams,0)
 }
})
test('daytime and dream training can run independently, including with adaptation frozen',()=>{
 for(const online of [true,false])for(const dream of [true,false]){
   const w=create(),a=w.actors[0],old=clone(a.nn.q)
   const c=studyDefaults()
   Object.assign(c.B[0],{online,dream,adapt:false})
   configurePair(w,c,'B')
   step(w,{...wait,0:7})
   assert.equal(a.body.adapt,false)
   assert.equal(a.nn.updates,+online)
   assert.equal(a.nn.dreams,+dream)
   assert.equal(JSON.stringify(a.nn.q)===JSON.stringify(old),!online&&!dream)
   same(loadWorld(JSON.stringify(w)),w)
 }
})
test('seed parser accepts uint32 and Japanese delimiters, rejects repetitions, fractions and oversize runs',()=>{
 assert.deepEqual(parseSeeds('０ ４４７、812， 4294967295'),[0,447,812,4294967295])
 for(const input of ['', '2 -1','2.0','1e5','1,01','4294967296',Array.from({length:13},(_,k)=>k).join(',')])
   assert.throws(()=>parseSeeds(input))
})
test('opportunities require a legal selected partner, excluding ongoing touches, simultaneous contacts and missing denominators are distinct',()=>{
 const w=create(447,'split',3),c=studyDefaults()
 const s={turns:0,error:0,opportunities:0,cat:0,human:0,both:0,first:null,firstCat:null}
 const measure=(...args)=>measurePair(s,c,...args)
 step(w,wait,measure)
 assert.equal(summarize([s]).rate,null)
 assert.equal(summarize([s]).first,null)
 edit(w,2,'move',4,5)
 step(w,{...wait,0:5,2:5},measure)
 assert.equal(s.both,1)
 assert.equal(s.opportunities,1)
 assert.equal(s.firstCat,null)
 assert.equal(summarize([s]).rate,0)
 step(w,{...wait,0:5},measure)
 step(w,wait,measure)
 assert.equal(s.opportunities,1)
 step(w,{...wait,0:5},measure)
 assert.equal(s.firstCat,5)
 assert.equal(summarize([s]).rate,.5)
 const b={...s,opportunities:8,cat:0,first:null,firstCat:null}
 const pooled=summarize([s,b])
 assert.equal(pooled.rate,.1)
 assert.equal(pooled.first,2)
 assert.equal(pooled.firstN,1)
 assert.equal(pooled.firstCatN,1)
 assert.ok(Number.isFinite(pooled.error))
})
test('v0.3 paired run shows the same draw at the first different decision and agrees with the live policy',()=>{
 const c=studyDefaults(),w=create(447,'split',3)
 const rows=trial(w,c),r=rows[0],sample=r.frames[r.index]
 assert.deepEqual(rows.map(r=>r.difference),[66,34,224,70,127])
 assert.ok(rows.every(row=>row.frames.length===9))
 const choice=sample.options[0]
 assert.equal(choice.value,drawAt(447,'action',0,66))
 assert.equal(choice.A.act,2)
 assert.equal(choice.B.act,1)
 for(const key of ['A','B']){
  const v=choice[key]
  assert.ok(choice.value>=v.low&&choice.value<v.high)
 }
 assert.equal(sample.scene[0].frame.tick,sample.scene[1].frame.tick)
 const first=summarize(rows.map(row=>row.A)),second=summarize(rows.map(row=>row.B))
 assert.deepEqual([first.opportunities,first.cat,first.count],[79,8,23])
 assert.deepEqual([second.opportunities,second.cat,second.count],[88,8,25])
 for(let i=0;i<66;i++)step(w)
 assert.deepEqual(sample.scene[0].frame.actors.map(a=>[a.act,a.x,a.y]),w.actors.map(a=>[a.act,a.x,a.y]))
 const result={config:c,rows,start:0,branch:null}
 assert.match(studyReport(result),/10.1%/)
 assert.match(studyFrame(r,-1,r.index),/0.34290/)
 const csv=studyCSV(result)
 assert.equal(csv.charCodeAt(0),0xfeff)
 assert.equal(csv.trim().split('\r\n').length,11)
 assert.ok(!/undefined|NaN|Infinity/.test(csv))
})
test('experiments never mutate a live or archived garden, equal conditions match even with old saves and seed order reversed',()=>{
 const h=new History(create(447,'legacy'))
 for(let i=0;i<80;i++)h.advance()
 h.fork(71)
 const before=JSON.stringify(h.w),parent=JSON.stringify(h.archive.w)
 const c=studyDefaults()
 c.B=clone(c.A);c.source='current';c.turns=45;c.seeds=[0,4294967295]
 const rows=trial(h.w,c)
 for(const r of rows){
   assert.equal(r.difference,null)
   assert.deepEqual(r.A,r.B)
   assert.equal(r.frames[r.index].scene[0].frame.tick,116)
   assert.deepEqual(...r.frames[r.index].scene)
 }
 c.seeds.reverse()
 assert.deepEqual(trial(h.w,c).reverse(),rows)
 assert.ok(JSON.stringify(h.w)===before)
 assert.ok(JSON.stringify(h.archive.w)===parent)
})
test('new worlds, split checkpoints and legacy saves all continue from the correct generator',()=>{
 const h=new History(create())
 for(let i=0;i<450;i++)h.advance()
 const fresh=new History(loadWorld(JSON.stringify(h.w)))
 const first=momentEvent(savedScenes(fresh.w)[0])
 fresh.tryChange(fresh.prepare(first),1,'same')
 assert.equal(fresh.w.rng,'split')
 assert.equal(fresh.w.seed,447)
 same(fresh.w.experiment.reference[1],fresh.w.experiment.trial[1])
 fresh.swap()
 for(let i=0;i<10;i++){fresh.advance();h.advance()}
 same(fresh.w,h.w)
 const old=create(447,'legacy')
 for(let i=0;i<50;i++)step(old)
 const serialized=clone(old)
 serialized.format='engawa-5'
 delete serialized.rng
 const migrated=loadWorld(JSON.stringify(serialized))
 assert.equal(migrated.rng,'legacy')
 for(let i=0;i<35;i++){step(old);step(migrated)}
 same(migrated.actors,old.actors)
 assert.equal(migrated.seed,old.seed)
 serialized.format='engawa-6'
 assert.throws(()=>loadWorld(JSON.stringify(serialized)))
})
