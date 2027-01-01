import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create as newGarden,History,edit,step,observation,savedScenes} from '../src/sim.js'
// Replay the original reference scenario with its fixed seed and controls.
const create=seed=>newGarden(seed,0)
import {momentEvent} from '../src/diary.js'
import {loadWorld,saveLimit} from '../src/save.js'

function garden(t){
  const h=new History(create())
  while(h.w.tick<t)h.advance()
  return h
}
const first=h=>momentEvent(h.w.firsts['1-2'])
const reload=w=>loadWorld(JSON.stringify(w))
const same=(a,b)=>assert.ok(JSON.stringify(a)===JSON.stringify(b))
const state=w=>[w.tick,w.seed,w.traces,w.actors,w.items,w.pairs,w.counts,w.catch]

test('every protected moment survives a full day, reload and exact pre-turn restoration without future events',()=>{
  const h=garden(3600)
  const save=JSON.stringify(h.w)
  assert.ok(Buffer.byteLength(save)<saveLimit)
  const restored=new History(loadWorld(save))
  assert.equal(restored.earliest,3600)
  const events=[...savedScenes(restored.w).map(momentEvent),...restored.w.naps,...restored.w.misses.map(momentEvent),...restored.w.homeLog.filter(e=>e.type==='foot'||e.type==='buy'&&e.bed===0)].sort((a,b)=>a.t-b.t)
  assert.equal(events.length,20)
  const clock=create()
  for(const e of events){
    while(clock.tick<e.t-1)step(clock)
    const {base,after}=restored.prepare(e)
    assert.equal(after.length,16)
    same(state(base),state(clock))
    for(const key of ['events','trail','home','homeLog','firsts','moments','naps','misses','origins'])same(base[key],clock[key])
    for(const p of after){
      step(base)
      same(observation(base),p)
    }
  }
  same(restored.w,h.w)
})
test('change only the human’s turn, compare actual observations and swap back with both timelines intact',()=>{
  const h=garden(501),before=JSON.stringify(h.w),plan=h.prepare(momentEvent(h.w.moments.find(p=>p.t===210)))
  assert.equal(h.earliest,181)
  assert.equal(plan.base.tick,209)
  const copy=structuredClone(plan.base)
  step(copy,{2:0})
  h.tryChange(plan,2,0)
  const x=h.w.experiment
  assert.equal(x.parent,0)
  assert.equal(h.w.branch,1)
  assert.equal(h.w.tick,210)
  assert.deepEqual(x.reference[1].frame.pairs[0].by,[0,2])
  assert.deepEqual(x.trial[1].frame.pairs[0].by,[0])
  assert.equal(x.reference[1].total,x.trial[1].total)
  assert.match(x.label,/田中さん.*頬を撫でる.*待つ/)
  same(state(h.w),state(copy))
  assert.equal(h.w.actors[2].last.manual,true)
  assert.equal(h.w.actors[2].nn.updates,210)
  assert.equal(h.w.events.some(e=>e.text.includes(x.label)),true)
  assert.equal(h.w.firsts['0-2'].ref.branch,0)
  assert.ok(!h.w.moments.some(p=>p.t===210))
  for(let i=0;i<22;i++)h.advance()
  assert.equal(x.trial.length,17)
  assert.equal(h.w.actors[2].last.manual,false)
  for(let j=0;j<x.trial.length;j++)assert.equal(x.trial[j].frame.tick,x.reference[j].frame.tick)
  const branch=JSON.stringify(h.w)
  assert.ok(JSON.stringify(loadWorld(branch))===branch)
  h.swap()
  assert.ok(JSON.stringify(h.w)===before)
  h.swap()
  assert.ok(JSON.stringify(h.w)===branch)
  h.swap()
  const expected=loadWorld(before)
  step(expected);h.advance()
  same(expected,h.w)
})
test('recent diary entries and pinned naps can be tried without inventing a future',()=>{
  const h=garden(16),nap=h.w.naps[1]
  const plan=h.prepare(nap)
  assert.equal(plan.after.length,1)
  assert.ok(!plan.base.naps.some(e=>e.ids[0]===0))
  h.tryChange(plan,0,0)
  assert.equal(h.w.experiment.trial[1].frame.actors[0].act,0)
  assert.equal(h.w.experiment.reference[1].frame.actors[0].act,7)
  h.advance()
  assert.equal(h.w.experiment.reference.length,2)
  assert.equal(h.w.experiment.trial.length,3)
  const fresh=garden(51)
  const ordinary=fresh.w.events.find(e=>fresh.canTry(e)&&!fresh.w.origins.some(o=>o.base.tick===e.t-1))
  const recent=fresh.prepare(ordinary)
  same(recent.after[0].frame,ordinary.frame)
  assert.equal(recent.after.length,Math.min(16,52-ordinary.t))
  fresh.tryChange(recent,0,'same')
  same(fresh.w.experiment.reference[1],fresh.w.experiment.trial[1])
})
test('free editing at the exact start keeps the original bed and learned memories isolated, including nested forks',()=>{
  const h=garden(500),root=JSON.stringify(h.w)
  h.tryChange(h.prepare(first(h)),2,'free')
  assert.equal(h.w.tick,111)
  const x=h.w.experiment
  assert.ok(edit(h.w,0,'bed',0,0));h.mark()
  assert.equal(x.changes.length,1)
  assert.equal(x.trial[0].frame.items.length,x.reference[0].frame.items.length+1)
  assert.equal(h.archive.w.items.length,x.reference[0].frame.items.length)
  h.advance()
  assert.ok(JSON.stringify(h.archive.w)===root)
  const w=reload(h.w)
  same(w.experiment,h.w.experiment)
  const s=new History(w)
  const p=s.prepare(first(s))
  assert.ok(!p.base.experiment)
  assert.equal(p.base.items.length,w.items.length)
  s.tryChange(p,1,'adapt')
  assert.equal(s.w.branch,2)
  assert.equal(s.w.actors[1].body.adapt,false)
  assert.equal(s.archive.w.actors[1].body.adapt,true)
  assert.doesNotThrow(()=>reload(s.w))
})
test('simultaneous events share one origin, retaining other manual choices and the exact state after edits',()=>{
  const h=garden(0)
  assert.ok(edit(h.w,2,'move',4,5));assert.ok(edit(h.w,3,'move',9,6))
  h.mark()
  h.advance({0:0,1:0,2:0,3:9})
  h.advance({0:5,1:5,2:0,3:5})
  assert.equal(savedScenes(h.w).length,2)
  assert.equal(h.w.origins.length,1)
  const plan=h.prepare(momentEvent(h.w.firsts['0-2']))
  assert.equal(plan.base.actors[2].y,5)
  const original=JSON.stringify(h.w)
  h.tryChange(plan,0,0)
  assert.equal(h.w.catch,1)
  assert.deepEqual(h.w.pairs[0].by,[1,3])
  assert.ok(h.w.actors.every(a=>a.last.manual))
  assert.doesNotThrow(()=>reload(h.w))
  h.swap()
  assert.ok(JSON.stringify(h.w)===original)
})
test('damaged origins and malformed comparisons are rejected',()=>{
  const h=garden(120)
  for(const mutate of [
    w=>w.origins[0].base.actors[0].nn.q.a[0].pop(),
    w=>w.origins[1].base.tick++,
    w=>w.origins[2].after[0].frame.tick++,
    w=>w.origins[0].after.pop(),
    w=>w.origins.push(w.origins[0])
  ]){
    const broken=structuredClone(h.w)
    mutate(broken)
    assert.throws(()=>reload(broken))
  }
  h.tryChange(h.prepare(first(h)),2,'learn')
  assert.equal(h.w.actors[2].nn.updates,111)
  h.w.experiment.reference[0].frame.tick++
  assert.throws(()=>reload(h.w))
})
