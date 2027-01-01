import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,choices,step,sense,History} from '../src/sim.js'
import {loadWorld} from '../src/save.js'
import {notebookPage} from '../src/notebook.js'
import {personalStill} from '../src/view.js'
import {duty} from '../src/town.js'
const advance=(w,t,input)=>{while(w.tick<t)step(w,input);return w}
test('two employers, separate budgets and holidays; no missed shift counted at work',()=>{
 const w=advance(create(447,1),1725)
 const {sato:s}=w.home
 assert.equal(s.worked,2);assert.equal(s.missed,0)
 assert.equal(w.home.worked,3);assert.equal(w.home.missed,0)
 assert.ok(s.shared&&s.breaks&&w.home.breaks)
 assert.equal(s.money,4800+s.income-s.bought*360-s.breaks*420)
 assert.equal(w.home.money,6500+w.home.income-w.home.beds.length*3980-w.home.breaks*260)
 const frame=w.daybook.scenes.find(e=>e.id===3&&e.kind==='depart').frame
 assert.match(personalStill(frame,3,true),/#friends/)
 assert.doesNotMatch(personalStill(frame,3,true),/#outside|#garden|#cats/)
 assert.match(notebookPage(w,w.actors[3]),/本屋の店員/)
 const v=loadWorld(JSON.stringify(w))
 advance(v,3600+225)
 assert.equal(v.home.expenses,1600);assert.equal(v.home.sato.expenses,1200)
 assert.equal(duty(v,v.actors[3]),-1)
 v.home.sato.money++
 assert.throws(()=>loadWorld(JSON.stringify(v)))
})
test('the bookseller can skip or buy independently and learns from manual commands',()=>{
 const w=advance(create(447,1),224)
 step(w,{3:13})
 assert.equal(w.actors[3].away,'work')
 assert.equal(sense(w,w.actors[3]).seen.length,0)
 advance(w,375)
 const h=new History(w)
 const p=h.w.home.sato.money
 assert.deepEqual(choices(w,w.actors[3]).map(c=>c.k),[14,15])
 h.advance({3:14})
 assert.equal(h.w.home.sato.money,p-360)
 assert.equal(h.w.actors[3].nn.buffer.at(-1).action,14)
 h.fork(375);h.advance({3:15})
 assert.equal(h.w.home.sato.money,p)
 assert.equal(h.archive.w.home.sato.treats,1)
 assert.equal(loadWorld(JSON.stringify(h.w)).home.sato.treats,0)
})
