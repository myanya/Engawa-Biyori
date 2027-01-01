import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,clone,step,choices,edit,resizeBrain,History,clock,visible} from '../src/sim.js'
import {span} from '../src/district.js'
import {FEATURE_COUNT} from '../src/brain.js'
import {scene,center,cell} from '../src/view.js'
const wait={0:0,1:0,2:0,3:0}
function closePair(){
 const w=create(9)
 Object.assign(w.actors[0],{x:4,y:5})
 Object.assign(w.actors[2],{x:5,y:5})
 return w
}
test('independent networks, observations have correct dimensions',()=>{
 const w=create(),[a,b]=w.actors
 assert.notEqual(a.nn.q.a[0],b.nn.q.a[0])
 assert.notDeepEqual(a.nn.q.a,b.nn.q.a)
 for(const o of choices(w,a)) assert.equal(o.x.length,FEATURE_COUNT)
 const q=clone(a.nn.q),model=clone(a.nn.world)
 step(w,wait)
 assert.notDeepEqual(a.nn.q,q)
 assert.notDeepEqual(a.nn.world,model)
 assert.equal(a.last.manual,true)
 assert.equal(a.nn.buffer[0].action,0)
 assert.equal(a.nn.buffer[0].y[1],a.h-a.last.previous[0])
})
test('touch from cat and human, mutual touch is counted once, continuous contact is not double-counted',()=>{
 const w=closePair()
 step(w,{...wait,0:5})
 assert.equal(w.catch,1)
 assert.equal(w.actors[0].init,1)
 assert.ok(w.actors[0].last.conflict>0)
 step(w,{...wait,0:5,2:5})
 assert.equal(w.catch,1)
 step(w,{...wait,2:9})
 step(w,{...wait,2:5})
 assert.equal(w.catch,2)
 step(w,{...wait,2:9});step(w,{...wait,0:5,2:5})
 assert.equal(w.catch,3)
 assert.equal(w.pairs[0].by.length,2)
})
test('simultaneous withdrawal and contested cell',()=>{
 const w=closePair()
 step(w,{...wait,0:5,2:2})
 assert.equal(w.catch,0)
 assert.equal(w.actors[2].x,6)
 step(w,{...wait,0:2,2:4})
 assert.equal(w.actors[0].x,4)
 assert.equal(w.actors[2].x,6)
})
test('body changes independently of weights; labels persist; frozen body still permits learning',()=>{
 const w=closePair(),[a,,b]=w.actors
 a.mind.learn=false;b.body.adapt=false
 const nn=clone(a.nn)
 for(let i=0;i<12;i++){step(w,{...wait,2:9});step(w,{...wait,2:5})}
 assert.equal(a.body.habit[2]>.2,true)
 assert.equal(b.body.habit[0],0);assert.equal(a.label,'人見知り')
 assert.deepEqual(a.nn,nn);assert.equal(b.nn.updates,24)
})
test('dream replays a real transition with counterfactual kept separate',()=>{
 const w=create(),[a,b]=w.actors
 b.mind.dream=false
 step(w,{...wait,0:7,1:7})
 assert.equal(a.nn.dreams,1);assert.equal(b.nn.dreams,0)
 assert.equal(a.nn.lastDream.source,1)
 assert.notEqual(a.nn.lastDream.alternative.k,7)
 assert.equal(a.nn.buffer.length,1)
 assert.equal(a.nn.updates,1)
})
test('network width is separate from personality and memory',()=>{
 const w=create();step(w)
 const {traits,memory}=clone(w.actors[0])
 resizeBrain(w,0,24)
 assert.equal(w.actors[0].nn.q.a.length,24);assert.equal(w.actors[1].nn.world.a.length,12)
 assert.deepEqual(w.actors[0].traits,traits);assert.deepEqual(w.actors[0].memory,memory)
})
test('hiding and private visibility, editor does not overwrite personal memory',()=>{
 const w=create(447,4),[a]=w.actors
 assert.ok(!visible(w,a,{x:2,y:2}))
 assert.ok(edit(w,0,'erase',3,3));assert.ok(visible(w,a,{x:2,y:2}))
 assert.ok(edit(w,1,'move',8,5));assert.ok(!visible(w,a,w.actors[1]))
 assert.ok(!scene(w,0,{manual:true}).includes('data-who="1"'))
 assert.ok(edit(w,0,'bed',5,5));step(w,wait)
 assert.ok(edit(w,0,'erase',5,5));assert.ok(a.memory['i5-5']);step(w,wait)
 assert.equal(a.memory['i5-5'],undefined)
 assert.ok(edit(w,0,'sound',4,5));assert.ok(a.body.stress>0)
})
test('timing, UI grid coordinates, model state survives JSON save and restore',()=>{
 assert.deepEqual(clock(3600),{day:2,time:'08:00'})
 for(let x=0;x<11;x++)for(let y=0;y<8;y++)assert.deepEqual(cell(...center(x,y)),{x,y})
 const w=create()
 for(let i=0;i<24;i++)step(w)
 const saved=JSON.parse(JSON.stringify(w))
 for(let i=0;i<30;i++){step(w);step(saved)}
 assert.deepEqual(saved,w)
})
test('history retains actual inputs; reading, editing, branching and swapping are isolated',()=>{
 const h=new History(create())
 for(let i=0;i<33;i++)h.advance()
 edit(h.w,0,'rock',10,6);h.mark()
 h.advance({1:0});h.advance({0:7})
 const then=clone(h.w)
 for(let i=0;i<15;i++)h.advance()
 const now=clone(h.w)
 assert.deepEqual(h.read(35),then);assert.deepEqual(h.w,now)
 h.fork(35);h.advance(wait);h.swap();assert.deepEqual(h.w,now);h.swap()
 assert.equal(h.w.tick,36)
})
test('long run: no overlap, normalised policy, bounded history, finite independent weights',()=>{
 const h=new History(create())
 for(let i=0;i<1000;i++){
  h.advance()
  let w=h.w
  const inside=w.actors.filter(a=>!a.away)
  assert.equal(new Set(inside.map(a=>[a.x,a.y].join('/'))).size,inside.length)
  for(const a of w.actors){
   assert.ok(a.x>=0&&a.x<span(w)&&a.y>=0&&a.y<8)
   assert.ok(Math.abs(a.last.probs.reduce((sum,o)=>sum+o[1],0)-1)<1e-8)
   assert.ok(a.nn.buffer.length<=a.mind.memory)
  }
 }
 assert.equal(h.earliest,680)
 assert.throws(()=>h.read(670))
 assert.ok(h.w.catch>0)
 for(const a of h.w.actors){
  assert.equal(a.nn.updates,1000)
  for(const net of [a.nn.q,a.nn.world])assert.ok([...net.a.flat(),...net.b.flat()].every(Number.isFinite))
 }
})
