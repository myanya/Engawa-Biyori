import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create as newGarden,step} from '../src/sim.js'
// Replay the original reference scenario with its fixed seed and controls.
const create=seed=>newGarden(seed,0)
import {dayOK} from '../src/daybook.js'
import {personDay,timelineFor} from '../src/daypanel.js'
import {loadWorld} from '../src/save.js'

test('the same personal moment survives save, switching, and a day boundary clears only daily observations',()=>{
 const w=create()
 while(w.tick<1725)step(w)
 const v=loadWorld(JSON.stringify(w))
 assert.deepEqual(w.daybook,v.daybook)
 const t=v.daybook.nap.tick
 assert.equal(t,939)
 for(const a of v.actors){
   assert.equal(personDay(v,a.id).pick,t)
   const d=personDay(v,a.id,t)
   assert.equal(d.at,t)
   assert.equal(d.pick,v.tick)
   assert.equal(v.daybook.people[a.id].contacts,a.contacts)
 }
 assert.match(personDay(v,1,t).html,/いちごのベッド/)
 assert.match(personDay(v,2,t).html,/仕事中/)
 assert.ok(dayOK(v.daybook,v.tick))
 assert.equal(v.daybook.people[0].beds[0]+v.daybook.people[1].beds[0],v.home.beds[0].uses)
 while(v.tick<3600)step(v)
 assert.equal(v.daybook.nap,null)
 assert.equal(v.daybook.people[0].napped,0)
 assert.ok(v.homeLog.some(e=>e.t===t))
 assert.ok(v.firsts['0-2'])
 assert.deepEqual(timelineFor(v).map(f=>f.tick),[3600])
 v.daybook.photos[0].tick=3900
 assert.throws(()=>loadWorld(JSON.stringify(v)))
})
