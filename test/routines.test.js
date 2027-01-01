import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,step,choices,clone} from '../src/sim.js'
import {loadWorld} from '../src/save.js'
import {routineFeatures,learnRoutine} from '../src/routines.js'
const total=rows=>rows.flat().reduce((a,b)=>a+b)
test('place memories affect inputs but do not force an action or reveal unheard footsteps',()=>{
 const w=create(447,3),a=w.actors[0],r=w.home.rhythms[0],other=w.home.rhythms[1]
 const p={x:4,y:5},x=routineFeatures(w,a,p,3)
 learnRoutine(w,a,.8,true)
 assert.notDeepEqual(x,routineFeatures(w,a,p,3))
 assert.equal(other.sounds[0],0)
 const old=clone(r)
 a.mind.learn=false
 learnRoutine(w,a,-1,true)
 assert.deepEqual(old.values,r.values);assert.deepEqual(old.sounds,r.sounds)
 assert.equal(total(r.today),2)
 assert.ok(choices(w,a).every(e=>e.prob>0))
})
test('two days of observations, individual learning, and save/reload at rollover',()=>{
 const w=create(447,3)
 while(w.tick<3601)step(w)
 const v=loadWorld(JSON.stringify(w))
 for(const r of v.home.rhythms){
  assert.equal(total(r.today),2);assert.equal(total(r.yesterday),3599)
  assert.equal(total(r.samples),3601)
  assert.ok(r.values.flat().some(x=>x!==0))
 }
 step(v,{0:0});step(w,{0:0})
 assert.equal(JSON.stringify(v.actors),JSON.stringify(w.actors))
 assert.deepEqual(w.home.rhythms,v.home.rhythms)
 v.home.rhythms[0].values[0][0]=5
 assert.throws(()=>loadWorld(JSON.stringify(v)))
})
