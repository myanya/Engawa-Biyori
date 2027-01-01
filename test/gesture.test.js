import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create as newGarden,step,edit,choices,clone,levelAt,visible,sense,captureFrame,traceLife,History,sceneForEvent} from '../src/sim.js'
// Replay the original reference scenario with its fixed seed and controls.
const create=seed=>newGarden(seed,0)
import {diaryLine,clues} from '../src/diary.js'
import {loadWorld} from '../src/save.js'
import {studyDefaults,runStudy,studyCSV} from '../src/experiment.js'
import {still,personalStill} from '../src/view.js'
import {FEATURE_COUNT} from '../src/brain.js'

const tick=(w,cat=0,man=0)=>step(w,{0:cat,1:0,2:man,3:0})
const allowed=(w,id)=>choices(w,w.actors[id],true).map(c=>c.k)
const reload=w=>loadWorld(JSON.stringify(w))
function nearby(){
  const w=create()
  assert.ok(edit(w,2,'move',4,5))
  return w
}

test('a reach reveals a hand and a startle, never an automatic catch or forced flight',()=>{
  const w=nearby(),[cat,,person]=w.actors
  assert.ok(!allowed(w,2).includes(5)&&!allowed(w,2).includes(11))
  assert.ok(!allowed(w,0).includes(12))
  tick(w,0,9)
  assert.equal(person.hand,0)
  assert.equal(w.catch,0)
  assert.ok(cat.flinch&&cat.body.stress>0)
  assert.ok([0,1,2,4,5,12].every(k=>allowed(w,0).includes(k)))
  assert.ok([0,5,10,11].every(k=>allowed(w,2).includes(k)))
  for(const a of w.actors)for(const c of choices(w,a)){
    assert.equal(c.x.length,FEATURE_COUNT)
    assert.ok(c.x.every(Number.isFinite))
  }
  assert.equal(person.nn.buffer[0].action,9)
  assert.equal(person.nn.buffer[0].y[5],0)
  assert.match(diaryLine(w.events[0],0).text,/びくっ/)
  tick(w)
  assert.ok(!cat.flinch&&person.hand===0)
  tick(w,0,10)
  assert.equal(person.gesture.result,'withdraw')
  assert.equal(person.hand,null)
  assert.equal(w.catch,0)
  assert.equal(w.misses.length,0)
  assert.equal(person.nn.updates,3)
  const other=nearby()
  tick(other,0,8);tick(other,0,9)
  assert.equal(other.actors[2].crouch,true)
  assert.equal(other.actors[0].flinch,false)
  tick(other,0,4)
  assert.equal(other.actors[2].hand,null)
  assert.equal(other.actors[2].crouch,false)
})

test('all movements resolve first, a locked hand cannot switch to a neighbouring cat',()=>{
  for(const [start,cat,k,result] of [[false,2,9,'miss'],[true,2,5,'miss'],[true,12,11,'avoid'],[true,4,0,'miss']]){
    const w=nearby()
    edit(w,1,'move',5,5)
    if(start)tick(w,0,9)
    tick(w,cat,k)
    assert.equal(w.catch,0)
    assert.equal(w.actors[2].hand,null)
    assert.equal(w.actors[2].gesture.result,result)
    assert.equal(w.misses.length,1)
    const p=w.misses[0]
    assert.equal(sceneForEvent(w,p.event),p)
    assert.equal(p.cat,0)
    assert.doesNotMatch(still(p.event.frame,2,0),/data-heart-for/)
    assert.deepEqual(reload(w).misses,[p])
  }
})

test('voluntary, mutual and human strokes carry actual body parts and separate adaptation',()=>{
  const start=nearby()
  tick(start,0,9)
  const back=reload(start),face=reload(start)
  tick(back,0,5);tick(face,0,11)
  const b=back.actors[0],f=face.actors[0]
  assert.deepEqual(back.pairs[0].parts,['back'])
  assert.deepEqual(face.pairs[0].parts,['cheek'])
  assert.ok(f.last.joy>b.last.joy)
  assert.ok(b.body.zones.back>0&&b.body.zones.cheek===0)
  assert.ok(f.body.zones.cheek>0&&f.body.zones.back===0)
  assert.equal(f.label,b.label)
  assert.match(diaryLine(face.events[0],0).text,/頬/)
  const frozen=reload(start)
  frozen.actors[0].body.adapt=false
  tick(frozen,5,5)
  assert.equal(frozen.catch,1)
  assert.deepEqual(frozen.pairs[0].by,[0,2])
  assert.deepEqual(frozen.pairs[0].parts,['cheek','back'])
  assert.deepEqual(frozen.actors[0].body.zones,{cheek:0,back:0})
  assert.equal(frozen.actors[0].nn.updates,2)
  assert.equal(frozen.origins.at(-1).base.actors[2].hand,0)
  tick(frozen,5)
  assert.equal(frozen.catch,1)
  const w=nearby()
  tick(w,5,9)
  assert.deepEqual(w.firsts['0-2'].by,[0])
  assert.equal(w.actors[2].hand,null)
  assert.equal(w.catch,1)
  assert.ok(edit(start,0,'move',3,4))
  assert.equal(start.actors[2].hand,null)
  assert.doesNotThrow(()=>reload(start))
})

test('a footstool allows the climb, high cats can be seen but cannot be touched',()=>{
  const w=create(),[cat,,man]=w.actors
  assert.ok(edit(w,0,'move',2,3))
  assert.ok(edit(w,2,'move',1,3))
  assert.ok(!allowed(w,2).includes(3))
  assert.ok(!edit(w,2,'move',1,4))
  assert.ok(!edit(w,2,'move',2,4))
  tick(w,3);assert.equal(levelAt(w,cat),1)
  assert.ok(!edit(w,0,'erase',2,4))
  tick(w,4);assert.equal(levelAt(w,cat),2)
  assert.ok(visible(w,man,cat)&&visible(w,cat,man))
  assert.equal(w.events[0].type,'height')
  assert.ok(!allowed(w,0).includes(5)&&!allowed(w,2).includes(9))
  assert.equal(visible(w,man,{x:1,y:5}),false)
  assert.ok(visible(w,cat,{x:7,y:4}))
  assert.ok(!edit(w,0,'erase',1,4))
  tick(w,3);assert.equal(levelAt(w,cat),0)
  assert.ok(!allowed(w,0).includes(1))
  assert.ok(edit(w,0,'erase',1,4))
  assert.ok(edit(w,0,'fence',1,4))
  assert.doesNotThrow(()=>reload(w))
})

test('a trace spreads and fades without disclosing the owner or exact source to an observer',()=>{
  const w=create(),[cat,,man]=w.actors
  edit(w,2,'move',4,6)
  tick(w,1)
  assert.equal(sense(w,man).odor,null)
  tick(w);tick(w)
  const f=captureFrame(w)
  assert.deepEqual(f.senses[2].odor,{x:0,y:-1,power:2})
  assert.equal(sense(w,cat).odor,null)
  assert.match(clues(f,2),/猫の残り香　北・中/)
  assert.match(personalStill(f,2),/data-odor="2"/)
  assert.ok(!('traces' in f))
  assert.ok(choices(w,man).some(c=>c.x[41]>0))
  const copy=reload(w)
  for(let i=2;i<traceLife;i++){tick(w);tick(copy)}
  assert.deepEqual(w.traces,[])
  assert.equal(sense(w,man).odor,null)
  assert.equal(JSON.stringify(w),JSON.stringify(copy))
  assert.deepEqual(f.senses[2].odor,{x:0,y:-1,power:2})
})

test('seed 447 keeps the first dodge, the next voluntary catch, and a different outcome after reload',()=>{
  const w=create()
  for(let i=0;i<450;i++)step(w)
  const h=new History(reload(w)),m=h.w.misses[0]
  assert.equal(m.t,7)
  assert.equal(m.event.frame.actors[1].act,12)
  assert.deepEqual(m.frames.map(f=>f.tick),[0,1,2,3,4,5,6,7])
  assert.equal(h.w.firsts['1-3'].t,8)
  assert.deepEqual(h.w.firsts['1-3'].by,[1])
  assert.equal(h.w.events.some(e=>e.n===m.event.n),false)
  const plan=h.prepare(m.event)
  assert.equal(plan.base.actors[3].hand,1)
  h.tryChange(plan,1,'same')
  for(let i=1;i<16;i++)h.advance()
  assert.equal(JSON.stringify(h.w.experiment.trial),JSON.stringify(h.w.experiment.reference))
  h.swap()
  h.tryChange(h.prepare(m.event),1,0)
  assert.equal(h.w.tick,7)
  assert.deepEqual(h.w.pairs[0].by,[3])
  assert.deepEqual(h.w.pairs[0].parts,['back'])
  assert.equal(h.w.misses.length,0)
  assert.ok(!h.w.firsts['0-2'])
  assert.doesNotThrow(()=>reload(h.w))
  h.swap()
  assert.equal(JSON.stringify(h.w),JSON.stringify(w))
})

test('A/B trials carry the hand and scent, count gestures and never change the live garden',()=>{
  const w=create()
  for(let t=0;t<6;t++)step(w)
  const c={...studyDefaults(),cat:1,man:3,source:'current',seeds:[447],turns:1}
  c.B=clone(c.A)
  const initial=JSON.stringify(w)
  const [row]=Array.from(runStudy(w,c))
  assert.equal(JSON.stringify(w),initial)
  assert.equal(row.A.dodges,1)
  assert.equal(row.A.human,0)
  assert.deepEqual(row.A,row.B)
  step(w)
  assert.deepEqual(row.frames[0].scene[0].frame,captureFrame(w))
  const csv=studyCSV({rows:[row],config:c,start:6,branch:0})
  assert.match(csv,/猫が離れる,身をかわす,手を引く/)
  assert.match(csv,/v0.5,0,0,1,0/)
})

test('damaged hands, mismatched footage, impossible surfaces and injected scent data are rejected',()=>{
  const w=nearby()
  tick(w,0,9);tick(w,12,11)
  for(const damage of [
    v=>v.actors[2].hand=1,
    v=>v.actors[1].act=11,
    v=>v.actors[3].body.zones={},
    v=>v.actors[0].body.zones.back=5,
    v=>v.misses[0].frames.pop(),
    v=>v.origins[0].base.traces.push({x:1,y:1,age:8,cat:true}),
    v=>v.items.push({type:'fence',x:4,y:5}),
    v=>v.events[0].frame.senses[2].odor={x:1,y:0,power:1,id:0}
  ]){
    const copy=clone(w);damage(copy)
    assert.throws(()=>reload(copy))
  }
})
