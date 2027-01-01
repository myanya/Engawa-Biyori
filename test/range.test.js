import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,step,choices} from '../src/sim.js'
import {rangePage} from '../src/rangeview.js'
import {loadWorld} from '../src/save.js'
const wait={0:0,1:0,2:0,3:0}
test('the current patch of sunlight, grooming and the taste of a meal are local to the cat',()=>{
 const w=create(447,2),a=w.actors[0],r=w.home.ranges[0]
 Object.assign(a,{x:2,y:5,h:.98,f:.7})
 const actions=()=>choices(w,a,true).map(c=>c.k)
 assert.ok(actions().includes(21))
 step(w,{...wait,0:21})
 assert.equal(r.basks,1)
 assert.ok(!actions().includes(21))
 a.body.stress=1
 step(w,{...wait,0:20})
 assert.ok(a.body.stress<.7)
 const before=r.taste.slice()
 step(w,{...wait,0:6})
 assert.ok(r.taste[0]>before[0])
 assert.equal(r.taste[1],before[1])
 assert.deepEqual(w.home.ranges[1].meals,[0,0])
 assert.equal(a.nn.buffer.at(-1).action,6)
})
test('route length is bounded, notebook reflects actual visits and a corrupt path is rejected',()=>{
 const w=create(447,2)
 while(w.tick<450)step(w)
 const v=loadWorld(JSON.stringify(w))
 for(const a of v.actors.slice(0,2)){
  const r=v.home.ranges[a.id]
  assert.equal(r.visits.reduce((x,y)=>x+y),450)
  assert.equal(r.path.length,30)
  assert.ok(r.grooms&&r.checks&&r.basks)
  assert.match(rangePage(v,a),/散歩道/)
 }
 v.home.ranges[1].path.push(-1)
 assert.throws(()=>loadWorld(JSON.stringify(v)))
})
