import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,History,edit,step,savedScenes,sceneForEvent} from '../src/sim.js'
import {loadWorld} from '../src/save.js'
import {still} from '../src/view.js'

const wait={0:0,1:0,2:0,3:0}
const reload=w=>loadWorld(JSON.stringify(w))
function oldSave(w){
  const {firsts,moments,trail,...old}=w
  return JSON.stringify({...old,format:'engawa-1'})
}
function pair(){
  const w=create(447,'split',3)
  edit(w,2,'move',4,5)
  return w
}
test('one permanent first per pair, including a first-turn touch, both directions and simultaneous',()=>{
  for(const [by,actions] of [[[0],{0:5}],[[2],{2:5}],[[0,2],{0:5,2:5}]]){
    const w=pair()
    step(w,{...wait,...actions})
    const first=w.firsts['0-2']
    assert.deepEqual(first.by,by)
    assert.deepEqual(first.frames.map(f=>f.tick),[0,1])
    const saved=JSON.stringify(first)
    step(w,wait);step(w,{...wait,0:5,2:5})
    edit(w,2,'move',6,4)
    assert.equal(w.catch,2)
    assert.equal(JSON.stringify(reload(w).firsts['0-2']),saved)
  }
})
test('3,600 turns, full diary rollover, JSON and repeated viewing leave the world and learning intact',()=>{
  const h=new History(create(447,'legacy'))
  const entries=[]
  while(h.w.tick<3600){
    h.advance()
    for(const e of h.w.events){
      if(e.t<h.w.tick)break
      const important=e.type==='body'||e.type==='touch'&&e.text.startsWith('初めて、')
      assert.equal(!!sceneForEvent(h.w,e),important)
      if(important)entries.push(e)
    }
  }
  assert.equal(h.earliest,3280)
  assert.equal(h.w.events.length,120)
  assert.ok(h.w.events.every(e=>e.t>121))
  assert.throws(()=>h.read(42))
  const w=reload(h.w),before=JSON.stringify(w)
  assert.deepEqual(w.naps.map(e=>e.t),[2,13])
  assert.ok(!w.naps[1].frame.senses[2].seen.includes(0))
  assert.ok(w.naps[1].frame.senses[3].seen.includes(0))
  assert.equal(w.trail.length,0)
  assert.deepEqual(Object.values(w.firsts).map(p=>p.t),[42,49,88,121])
  assert.deepEqual(w.firsts['1-2'].by,[1,2])
  const scenes=savedScenes(w)
  assert.equal(scenes.length,14)
  assert.equal(scenes.filter(p=>p.kind==='body').length,2)
  assert.equal(scenes.filter(p=>p.kind==='touch').length,8)
  assert.deepEqual(entries.map(e=>sceneForEvent(w,e)),scenes)
  assert.ok(w.events.every(e=>!sceneForEvent(w,e)))
  for(let i=0;i<2;i++)for(const p of scenes){
    assert.equal(p.frames.length,9)
    p.frames.forEach((f,j)=>{
      assert.equal(f.tick,p.t-8+j)
      assert.ok(f.actors.every(a=>!('nn'in a)&&!('memory'in a)))
      const svg=still(f,p.cat,p.man)
      assert.match(svg,/#garden/)
      const touching=f.pairs.some(o=>o.cat===p.cat&&o.man===p.man)
      const hearts=Array.from(svg.matchAll(/data-heart-for="(\d+)"/g),m=>+m[1]).sort()
      assert.deepEqual(hearts,touching?[p.cat,p.man]:[])
      if(j===8)assert.equal(hearts.length,2)
    })
  }
  assert.equal(JSON.stringify(w),before)
  // JSON writes -0 as 0. Compare in the save format after further learning.
  for(let i=0;i<100;i++){step(w);h.advance()}
  assert.equal(JSON.stringify(w),JSON.stringify(h.w))
})
test('save just before a first preserves the eight preceding turns including edits',()=>{
  const w=pair()
  for(let i=0;i<10;i++)step(w,wait)
  edit(w,0,'box',0,0)
  const copy=reload(w)
  step(w,{...wait,0:5});step(copy,{...wait,0:5})
  assert.deepEqual(copy,w)
  const frames=copy.firsts['0-2'].frames
  assert.deepEqual(frames.map(f=>f.tick),[3,4,5,6,7,8,9,10,11])
  assert.equal(frames[6].items.length+1,frames[7].items.length)
  assert.ok(edit(copy,0,'erase',0,0))
  assert.deepEqual(frames,w.firsts['0-2'].frames)
})
test('v1 migration distinguishes a new pair from a known or lost first, never backfills from a later direction',()=>{
  const w=pair()
  const empty=loadWorld(oldSave(w))
  assert.equal(empty.format,'engawa-7')
  assert.deepEqual(empty.firsts,{})
  step(empty,{...wait,0:5})
  assert.equal(empty.firsts['0-2'].frames.length,2)
  step(w,{...wait,2:5});step(w,wait);step(w,{...wait,0:5})
  const known=loadWorld(oldSave(w))
  assert.deepEqual(known.firsts['0-2'],{cat:0,man:2,t:1,by:[2],frames:[],legacy:true})
  assert.deepEqual(known.actors,w.actors)
  w.events=w.events.slice(0,1)
  const lost=loadWorld(oldSave(w))
  step(lost,wait);step(lost,{...wait,0:5,2:5})
  assert.deepEqual(reload(lost).firsts['0-2'],{cat:0,man:2,t:null,by:[],frames:[],legacy:true})
})
test('forked worlds keep their own firsts, including two firsts on a single turn',()=>{
  const h=new History(pair())
  edit(h.w,3,'move',9,6);h.mark()
  h.advance({...wait,0:5,3:5})
  assert.deepEqual(Object.keys(h.w.firsts),['0-2','1-3'])
  const parent=JSON.stringify(h.w)
  h.fork(0)
  assert.deepEqual(h.w.firsts,{})
  h.advance({...wait,2:5})
  h.swap();assert.equal(JSON.stringify(h.w),parent)
  h.swap();assert.deepEqual(h.w.firsts['0-2'].by,[2])
})
test('invalid and incomplete saves, inconsistent clips or damaged networks fail validation',()=>{
  const w=pair()
  step(w,{...wait,0:5})
  for(const mutate of [
    v=>v.format='engawa-8',v=>delete v.trail,v=>delete v.moments,v=>v.actors[0].x=11,
    v=>v.actors[1].nn.world.a[0].pop(),v=>v.actors[2].nn.buffer[0].after=[],
    v=>v.events[0].text='<script>',v=>v.events[0].ids=[23],v=>v.firsts={},
    v=>v.firsts['0-2'].by=[1],v=>v.firsts['0-2'].frames[1].tick=2,
    v=>v.firsts['0-2'].frames[0].actors[1].name='別の猫',v=>v.firsts['0-2'].frames[1].pairs=[]
  ]){
    const copy=JSON.parse(JSON.stringify(w))
    mutate(copy)
    assert.throws(()=>reload(copy))
  }
  assert.throws(()=>loadWorld('{"tick"'))
  assert.throws(()=>loadWorld('{"__proto__":{}}'))
})
test('v0.1.1 clips survive migration and the next new direction still records after a save',()=>{
  const w=pair()
  step(w,{...wait,0:5})
  const v2={...w,format:'engawa-2'}
  delete v2.moments
  const h=new History(reload(v2))
  const previous=h.w.events.find(e=>e.type==='touch')
  assert.equal(previous.t,1)
  step(h.w,wait)
  step(h.w,{...wait,2:5})
  const next=h.w.events.find(e=>e.type==='touch')
  const restored=reload(h.w)
  assert.equal(savedScenes(restored).length,2)
  assert.deepEqual(sceneForEvent(restored,previous),w.firsts['0-2'])
  assert.deepEqual(sceneForEvent(restored,next).by,[2])
  assert.equal(sceneForEvent(restored,next).t,3)
})
test('simultaneous body and touch milestones are separate and branch-local',()=>{
  const w=pair()
  for(const i of [0,2])w.actors[i].body.base=.49
  const h=new History(w)
  h.advance({...wait,0:5,2:5})
  const events=w.events.filter(e=>['body','touch'].includes(e.type))
  assert.equal(events.length,3)
  const restored=reload(w)
  for(const e of events){
    const scene=sceneForEvent(restored,e)
    if(e.type==='body')assert.equal(scene.subject,e.ids[0])
    else assert.deepEqual(scene.by,[0,2])
  }
  h.fork(0);h.advance(wait)
  assert.deepEqual(savedScenes(h.w),[])
  h.swap()
  assert.deepEqual(savedScenes(h.w),savedScenes(restored))
  const broken=reload(w)
  broken.moments.push(broken.moments[0])
  assert.throws(()=>reload(broken))
  const damaged=reload(w)
  damaged.moments[0].frames[1].pairs=[]
  assert.throws(()=>reload(damaged))
})

test('a focused memory shows hearts only when that exact pair is touching',()=>{
  const w=pair()
  edit(w,3,'move',5,4)
  step(w,{...wait,3:5})
  assert.deepEqual(w.pairs.map(p=>p.key),['0-3'])
  assert.doesNotMatch(still(w,0,2),/data-heart-for=/)
  const scene=still(w,0,3)
  assert.match(scene,/data-heart-for="0"/)
  assert.match(scene,/data-heart-for="3"/)
  assert.doesNotMatch(scene,/data-heart-for="2"/)
})
