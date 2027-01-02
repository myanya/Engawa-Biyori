import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,edit,choices,History,step,updateResident} from '../src/sim.js'
import {profileOf} from '../src/residents.js'
import {studyDefaults,runStudy,summarize,studyCSV} from '../src/experiment.js'
import {studyReport} from '../src/study.js'
import {diaryLine} from '../src/diary.js'
import {felineAlbum,lessonList} from '../src/felineview.js'
import {loadWorld} from '../src/save.js'
import {FEATURE_COUNT} from '../src/brain.js'

const idle={0:0,1:0,2:0,3:0,4:0,5:0}
const turn=(w,acts={})=>step(w,{...idle,...acts})
const move=(w,id,x,y)=>assert.ok(edit(w,id,'move',x,y))
const option=(w,id,k)=>choices(w,w.actors[id],true).find(c=>c.k===k)
const copy=w=>loadWorld(JSON.stringify(w))
function adjacent(x=4,y=1,d=1){
 const w=create()
 move(w,0,x,y);move(w,4,x+d,y)
 return w
}

test('an invitation permits five later decisions, including manual play and ignoring the invitation',()=>{
 const w=adjacent()
 assert.equal(option(w,4,32),undefined)
 assert.equal(option(w,0,31).peer,4)
 turn(w,{0:31})
 assert.deepEqual(w.actors[4].feline.offer,{from:0,t:1})
 assert.deepEqual(w.catAlbum.map(e=>e.activity),['invite'])
 assert.equal(option(w,0,31),undefined)
 const ignored=copy(w)
 for(let i=1;i<=5;i++){
   assert.equal(option(ignored,4,32).peer,0)
   turn(ignored)
 }
 assert.equal(option(ignored,4,32),undefined)
 assert.equal(ignored.catAlbum.length,1)
 turn(w,{4:32})
 assert.equal(w.actors[4].feline.offer,null)
 assert.equal(w.actors[4].feline.ties[0][1],1)
 assert.equal(w.actors[4].nn.updates,2)
 assert.equal(w.actors[4].last.manual,true)
 assert.ok(w.home.social.members[0].bond[4]>0)
 assert.equal(w.catch,0)
 assert.deepEqual(copy(w).catAlbum.map(e=>e.activity),['invite','play'])
})
test('following uses one free step, and grooming needs its original recipient after movement',()=>{
 const w=adjacent(3,4,2)
 assert.equal(option(w,0,34),undefined)
 turn(w,{0:33})
 assert.equal(w.actors[0].x,4)
 assert.equal(w.actors[0].feline.ties[4][2],1)
 w.actors[4].body.stress=.8
 const miss=copy(w)
 turn(miss,{0:34,4:2})
 assert.equal(miss.actors[0].feline.ties[4][3],0)
 turn(w,{0:34})
 assert.ok(w.actors[4].body.stress<miss.actors[4].body.stress)
 assert.equal(w.actors[0].feline.ties[4][3],1)
 assert.equal(w.catAlbum[1].activity,'lick')
 assert.equal(w.actors[4].feline.learned,0)
})
test('claims cannot evict a sleeping or staying cat, and simultaneous yield requires a free exit',()=>{
 const w=adjacent(1,0)
 const stay=copy(w),sleep=copy(w),blocked=copy(w)
 turn(stay,{4:36})
 assert.equal(stay.actors[4].x,2)
 assert.equal(stay.catAlbum.length,0)
 turn(sleep,{0:7})
 assert.equal(option(sleep,4,36),undefined)
 move(blocked,2,2,1)
 turn(blocked,{0:35,4:36,2:4})
 assert.equal(blocked.catAlbum.length,0)
 assert.equal(blocked.actors[4].x,2)
 turn(w,{0:35,4:36})
 assert.equal(w.actors[0].y,1)
 assert.equal(w.actors[4].x,1)
 assert.deepEqual(copy(w).catAlbum.map(e=>e.activity).sort(),['claim','yield'])
})
test('a single claim beats an ordinary step, but two simultaneous claims cancel',()=>{
 const w=adjacent(0,0,2)
 const both=copy(w)
 turn(w,{0:2,4:36})
 assert.equal(w.actors[0].x,0)
 assert.equal(w.actors[4].x,1)
 turn(both,{0:36,4:36})
 assert.deepEqual([both.actors[0].x,both.actors[4].x],[0,2])
 assert.equal(both.catAlbum.length,0)
})
test('only a witness sees the outcome of a cheek contact, and only the relevant prediction input changes',()=>{
 const w=adjacent(),miss=copy(w),cold=copy(w)
 cold.actors[0].body.stress=.99
 turn(w,{0:5});turn(miss,{0:5,2:4});turn(cold,{0:5})
 const r=w.actors[4].feline,e=w.catAlbum[0]
 assert.equal(r.learned,1)
 assert.ok(r.models.touch2.z>0&&miss.actors[4].feline.models.touch2.z<0)
 assert.notEqual(w.actors[0].last.reward,cold.actors[0].last.reward)
 assert.deepEqual(r,cold.actors[4].feline)
 assert.equal(w.actors[0].feline.learned,0)
 assert.equal(diaryLine(e,4).known,true)
 assert.equal(diaryLine(e,0).known,false)
 assert.equal(diaryLine(e,2).known,false)
 assert.match(lessonList(w,w.actors[4]),/50% → 55%/)
 move(w,4,2,1)
 const trained=option(w,4,5)
 assert.equal(trained.x.length,FEATURE_COUNT)
 assert.ok(trained.x[98]>0)
 assert.equal(option(w,4,0).x[98],0)
 w.actors[4].mind.watch=false
 const silent=option(w,4,5)
 assert.equal(silent.x[98],0)
 assert.equal(silent.prior,trained.prior)
 assert.notEqual(silent.pred.q,trained.pred.q)
 assert.notDeepEqual(silent.pred.model,trained.pred.model)
 assert.equal(copy(w).actors[4].feline.learned,1)
})
test('observer needs both participants before and after, must be awake and learning',()=>{
 for(const key of ['watch','learn','online','sleep','waking','outBefore','outAfter','wall']){
   const w=adjacent(),a=w.actors[4]
   const c={0:5}
   if(key==='sleep')c[4]=7
   else if(key==='waking'){turn(w,{4:7});a.asleep=0}
   else if(key==='outBefore'){a.mind.vision=2;move(w,4,6,1);c[4]=4}
   else if(key==='outAfter'){a.mind.vision=2;c[4]=2}
   else if(key==='wall'){move(w,4,6,1);assert.ok(edit(w,0,'rock',5,1))}
   else a.mind[key]=false
   turn(w,c)
   assert.equal(a.feline.learned,0,key)
   assert.deepEqual(w.catAlbum,[],key)
 }
})
test('a new cat builds its own model of other cats, without learning from its own actions',()=>{
 const w=adjacent()
 updateResident(w,6,{...profileOf(w.actors[4]),name:'ハル',start:1,width:12,access:[0,2]})
 move(w,6,5,2)
 turn(w,{0:34,6:0})
 assert.equal(w.actors[6].feline.models[34].hits,1)
 assert.equal(w.actors[4].feline.learned,0)
 assert.equal(w.actors[0].feline.learned,0)
 assert.deepEqual(copy(w).actors[6].feline,w.actors[6].feline)
})
test('fork and JSON preserve only the past, and first scenes outlive the rolling log',()=>{
 const h=new History(create(447,7))
 for(let i=0;i<149;i++)h.advance()
 const {w}=h
 assert.deepEqual(w.catAlbum.slice(0,3).map(e=>e.t),[35,39,40])
 const lesson=w.catAlbum.find(e=>e.activity==='lesson')
 assert.equal(lesson.t,113)
 assert.equal(lesson.lesson.hit,true)
 assert.equal(h.read(112).actors[4].feline.learned,0)
 assert.equal(h.read(113).actors[4].feline.learned,1)
 const child=new History(h.read(112))
 child.advance();child.fork(112)
 assert.equal(child.w.catAlbum.some(e=>e.lesson),false)
 child.advance()
 assert.deepEqual(child.w.actors[4].feline.recent[0],lesson.lesson)
 assert.equal(w.actors[4].feline.learned,5)
 const saved=copy(w)
 for(let i=149;i<470;i++){h.advance();step(saved)}
 assert.ok(h.earliest>lesson.t&&!w.events.some(e=>e.n===lesson.n))
 const loaded=copy(w)
 assert.deepEqual(loaded.actors[4].feline,saved.actors[4].feline)
 assert.ok(loaded.actors[4].feline.recent.length<=5)
 assert.deepEqual(loaded.catAlbum,saved.catAlbum)
 assert.ok(loaded.catAlbum.length<=7*3)
 assert.match(felineAlbum(loaded,4),/ひと遊び/)
 assert.match(felineAlbum(loaded,4),/50% → 55%/)
})
test('reject corrupt models, private observations and duplicate cat firsts',()=>{
 const w=adjacent()
 turn(w,{0:5})
 for(const corrupt of [v=>v.actors[4].feline.models.touch2.n++,v=>v.actors[4].feline.models.touch2.z=8,
  v=>v.catAlbum[0].lesson.who=4,v=>v.catAlbum.push(v.catAlbum[0]),v=>v.catAlbum.length=0,
  v=>v.actors[4].feline.offer={from:2,t:1}]){
   const v=copy(w)
   corrupt(v)
   assert.throws(()=>copy(v))
 }
})
test('watch-only comparison counts new observations, never changes the live town, and exports both settings',()=>{
 const w=create(447,7),cfg=studyDefaults()
 cfg.cat=4;cfg.B[0].dream=true;cfg.B[0].watch=false
 cfg.seeds=[447];cfg.turns=149
 const rows=[...runStudy(w,cfg)].filter(Boolean)
 assert.equal(summarize([rows[0].A]).watched,5)
 assert.equal(rows[0].B.watched,0)
 assert.equal(w.tick,0)
 const result={config:cfg,rows,start:0,branch:null}
 assert.match(studyReport(result),/きなこの観察学習をオフ/)
 assert.match(studyCSV(result),/,1,5\r\n.*?,0,0\r\n/)
 for(let t=0;t<113;t++)step(w)
 cfg.source='current';cfg.turns=1
 const [res]=[...runStudy(w,cfg)]
 assert.equal(res.A.watched,1)
 assert.equal(res.B.watched,0)
 assert.equal(w.actors[4].feline.learned,1)
})
test('the documented comparison can diverge in movement while the catch totals still agree',()=>{
 const c=studyDefaults()
 c.cat=4;c.B[0].dream=true;c.B[0].watch=false
 const rows=[...runStudy(create(447,7),c)].filter(Boolean)
 assert.deepEqual(rows.map(r=>r.difference),[null,null,null,187,null])
 const example=rows.find(r=>r.seed===812)
 assert.deepEqual(example.frames[example.index].scene.map(s=>s.frame.actors[4].act),[3,7])
 assert.deepEqual(['A','B'].map(side=>summarize(rows.map(r=>r[side])).count),[7,7])
})
