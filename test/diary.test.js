import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,History,step,edit,captureFrame,sceneForEvent,savedScenes} from '../src/sim.js'
import {clues,diaryLine,personalDiary,eventKey,momentEvent} from '../src/diary.js'
import {personalStill} from '../src/view.js'
import {loadWorld} from '../src/save.js'

const reload=w=>loadWorld(JSON.stringify(w))
function garden(t){
  const w=create(447,'legacy')
  while(w.tick<t)step(w)
  return w
}
test('one resolved nap, four distinct observers, independent of later edits and perception settings',()=>{
  const w=garden(13),e=w.events.find(e=>e.n===5)
  assert.equal(e,w.naps[1])
  assert.equal(eventKey(e),'世界 1　#5')
  assert.equal(e.t,13)
  assert.deepEqual(e.spot,{x:w.actors[0].x,y:w.actors[0].y})
  assert.deepEqual([-1,0,1,2,3].map(id=>diaryLine(e,id).role),['town','self','seen','unseen','seen'])
  assert.match(diaryLine(e,0).text,/すやすや/)
  assert.match(diaryLine(e,3).text,/ミケが庭で/)
  assert.doesNotMatch(diaryLine(e,2).text+personalStill(e.frame,2)+clues(e.frame,2),/ミケ|昼寝|眠|data-who="0"/)
  assert.equal(personalDiary(w,2).some(r=>r.n===5),false)
  assert.equal(personalDiary(w,3).find(r=>r.n===5).role,'目撃')
  const before=JSON.stringify(e)
  w.actors[2].mind.vision=9
  assert.ok(edit(w,2,'move',0,0))
  assert.ok(edit(w,2,'sound',0,0))
  assert.equal(diaryLine(w.events[0],2).role,'heard')
  assert.equal(diaryLine(w.events[0],0).known,false)
  assert.equal(JSON.stringify(reload(w).naps[1]),before)
})
test('occlusion, sleeping, directional footsteps, scent, remembered and current sightings stay separate',()=>{
  const w=create(447,'legacy')
  w.tick=8
  Object.assign(w.actors[2],{x:2,y:3,memory:{p0:{id:0,x:3,y:4,t:3}}})
  Object.assign(w.actors[0],{x:4,y:3,act:2})
  w.actors[3].act=7
  const f=captureFrame(w),o=f.senses[2]
  assert.ok(!o.seen.includes(0))
  assert.deepEqual(o.heard,[{x:1,y:0}])
  assert.deepEqual(o.memory,[{id:0,t:3,x:3,y:4}])
  assert.equal(o.smell.length,1)
  assert.deepEqual(o.reports,[])
  assert.match(clues(f,2),/足音　東.*匂い.*記憶　ミケ（5手前）/)
  assert.doesNotMatch(personalStill(f,2),/ミケ/)
  assert.deepEqual(f.senses[3].seen,[])
  assert.deepEqual(f.senses[3].smell,[])
  assert.ok(edit(w,0,'erase',3,3))
  assert.ok(captureFrame(w).senses[2].seen.includes(0))
  assert.ok(!o.seen.includes(0))
})
test('paired hearts require a visible pair, touch is felt while asleep and adaptation stays private',()=>{
  const w=garden(80),before=JSON.stringify(w)
  const event=n=>w.events.find(e=>e.n===n)
  const hearts=(n,id)=>(personalStill(event(n).frame,id).match(/data-heart-for=/g)||[]).length
  assert.deepEqual([0,1,2,3].map(i=>hearts(10,i)),[0,2,2,0])
  assert.equal(hearts(14,0),1)
  assert.doesNotMatch(diaryLine(event(14),0).text+personalStill(event(14).frame,0),/佐藤/)
  assert.match(diaryLine(event(14),0).text,/触れられた/)
  assert.equal(diaryLine(event(16),2).role,'seen')
  assert.equal(diaryLine(event(23),0).role,'self')
  assert.equal(diaryLine(event(23),3).known,false)
  for(const n of [10,14,16,23]){
    const e=event(n),p=momentEvent(sceneForEvent(w,e))
    assert.equal(eventKey(p),eventKey(e))
    for(let id=0;id<4;id++)assert.deepEqual(diaryLine(p,id),diaryLine(e,id))
  }
  assert.equal(JSON.stringify(w),before)
})
test('legacy captures are unknown, never mistaken for a missed sighting, new observations start on load',()=>{
  const w=garden(45)
  w.format='engawa-3'
  delete w.naps;delete w.branch
  for(const e of w.events){delete e.frame;delete e.branch;delete e.spot}
  for(const p of savedScenes(w)){
    delete p.ref
    for(const f of p.frames){delete f.senses;for(const pair of f.pairs)delete pair.by}
  }
  for(const f of w.trail)delete f.senses
  const migrated=reload(w)
  assert.equal(personalDiary(migrated,2).length,0)
  const old=momentEvent(migrated.firsts['1-2'])
  assert.equal(diaryLine(old,2).role,'missing')
  assert.equal(eventKey(old),'旧版の記録')
  assert.doesNotMatch(personalStill(old.frame,2),/data-who/)
  while(migrated.tick<60)step(migrated)
  const newer=reload(migrated)
  assert.equal(diaryLine(momentEvent(newer.firsts['0-3']),3).role,'self')
  assert.equal(diaryLine(momentEvent(newer.firsts['1-2']),2).role,'missing')
})
test('the same event number on different forks has a distinct identity and keeps common history',()=>{
  const h=new History(garden(13))
  const original=JSON.stringify(h.w)
  h.fork(13)
  assert.equal(eventKey(h.w.naps[1]),'世界 1　#5')
  assert.equal(eventKey(h.w.events[0]),'世界 2　#6')
  h.swap()
  assert.equal(JSON.stringify(h.w),original)
  h.fork(13)
  assert.equal(eventKey(reload(h.w).events[0]),'世界 3　#6')
  assert.equal(eventKey(h.w.naps[1]),'世界 1　#5')
})
test('corrupt perceptions cannot add an invisible actor or an invented sound to a saved view',()=>{
  const w=garden(13)
  for(const patch of [{seen:[0]},{heard:[{x:0,y:1}]},{smell:[99]},{vision:200},{reports:[{}]}]){
    const copy=structuredClone(w)
    Object.assign(copy.naps[1].frame.senses[2],patch)
    assert.throws(()=>reload(copy))
  }
})
