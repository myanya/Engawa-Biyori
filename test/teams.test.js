import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,step,choices,History,edit,updateResident} from '../src/sim.js'
import {profileOf} from '../src/residents.js'
import {teamOf,offerFor,teamLead,teamLimit,inviteLife} from '../src/teams.js'
import {teamPage,chaseLine} from '../src/teamview.js'
import {diaryLine} from '../src/diary.js'
import {socialPage} from '../src/socialview.js'
import {specificAct} from '../src/newsview.js'
import {scene,personalStill} from '../src/view.js'
import {loadWorld} from '../src/save.js'
import {studyDefaults,runStudy,studyCSV} from '../src/experiment.js'
import {studyReport} from '../src/study.js'

const read=w=>loadWorld(JSON.stringify(w))
const idle=w=>Object.fromEntries(w.actors.map(a=>[a.id,0]))
const turn=(w,c={})=>step(w,{...idle(w),...c})
const waitFor=(w,n)=>{while(w.tick<n)turn(w)}
const runTo=(w,n)=>{while(w.tick<n)step(w);return w}
const menu=(w,id)=>choices(w,w.actors[id],true)
const action=(w,id,k)=>menu(w,id).find(c=>c.k===k)
const events=(w,k)=>w.newsAlbum.filter(e=>e.headline===k)
const squad=(w,id)=>w.actors[id].circle.squad
function pair(){
 const w=create()
 turn(w,{2:74})
 turn(w,{3:81})
 return w
}
function trio(){
 const w=pair()
 waitFor(w,73)
 turn(w,{2:76})
 turn(w,{5:81})
 return w
}
test('the invited person chooses to join next turn, decline or let the invitation lapse',()=>{
 const w=create()
 assert.equal(action(w,2,74).peer,3)
 assert.match(specificAct(w,w.actors[2],74),/佐藤さんをチームに誘う/)
 assert.ok(!action(w,0,74))
 turn(w,{2:74,3:81})
 assert.equal(teamOf(w,2),undefined)
 assert.ok(action(w,3,81)&&action(w,3,82))
 assert.ok(!action(w,5,81))
 assert.equal(diaryLine(events(w,'invite')[0],5).known,false)
 const declined=read(w),late=read(w)
 turn(w,{3:81})
 assert.deepEqual(teamOf(w,3).ids,[2,3])
 assert.equal(w.actors[3].nn.buffer.at(-1).action,81)
 assert.equal(w.actors[3].last.manual,true)
 assert.ok(action(w,2,84)&&action(w,3,83)&&!action(w,3,84))
 turn(declined,{3:82});assert.ok(!teamOf(declined,3)&&!offerFor(declined,3))
 assert.equal(events(declined,'pass').length,1)
 waitFor(late,1+inviteLife)
 assert.ok(!offerFor(late,2)&&!teamOf(late,3)&&!action(late,3,81))
 assert.equal(events(late,'timeout').length,1)
})
test('crossing and overlapping invitations resolve once and never reveal existing membership to the sender',()=>{
 const w=create(),copy=read(w)
 turn(w,{2:74,3:73,5:74});turn(copy,{5:74,3:73,2:74})
 const offers=w.home.social.teams.offers
 assert.deepEqual(offers,copy.home.social.teams.offers)
 assert.equal(offers.length,1)
 turn(w,{[offers[0].to]:81})
 assert.equal(w.home.social.teams.clubs.length,1)
 const other=pair()
 assert.ok(action(other,5,73))
 turn(other,{5:73})
 assert.ok(!offerFor(other,5)&&!teamOf(other,5))
 assert.ok(!action(other,5,73))
})
test('the roster grows only by consent; a leader can leave, hand over, or disband',()=>{
 const w=trio(),c=teamOf(w,3)
 assert.deepEqual(c.ids,[2,3,5])
 const closed=read(w)
 turn(w,{2:83})
 assert.deepEqual(c.ids,[3,5])
 assert.ok(action(w,3,84)&&!action(w,5,84))
 assert.ok(!teamOf(w,2)&&!c.scores[2])
 assert.equal(teamOf(read(w),3).born,2)
 turn(w,{5:83})
 assert.ok(!teamOf(w,3))
 turn(closed,{2:84})
 assert.equal(closed.home.social.teams.clubs.length,0)
 assert.equal(events(read(closed),'close').length,1)
})
test('dissolution cancels an outstanding invitation even if a reply is simultaneous',()=>{
 const w=pair()
 waitFor(w,73);turn(w,{2:76})
 assert.ok(action(w,5,81))
 turn(w,{5:81,2:84})
 assert.ok(!teamOf(w,5)&&!offerFor(w,5)&&!teamOf(w,2))
 assert.deepEqual(read(w).home.social.teams.clubs,[])
})
test('a team letter requires an individual read, is private, cannot be forwarded and expires from the original observation',()=>{
 const w=pair()
 assert.ok(action(w,2,85))
 turn(w,{2:85,3:25})
 const p=w.home.social.board[0]
 assert.deepEqual(p.audience,[3])
 assert.ok(!teamLead(w,w.actors[3])&&action(w,3,25)&&!action(w,5,25))
 assert.doesNotMatch(socialPage(w,3),/mailRoute/)
 assert.doesNotMatch(socialPage(w,5),/mailRoute/)
 turn(w,{3:25})
 const r=w.home.social.members[3]
 assert.ok(r.tip&&!('actual' in r.tip)&&!('receipts' in r.tip))
 assert.match(socialPage(w,3),/チーム便/)
 assert.ok(!action(w,3,52))
 assert.equal(squad(w,3).lead.read,4)
 assert.ok(!('actual' in teamLead(w,w.actors[3])))
 assert.equal(r.trustBy[2],.5)
 assert.ok(!action(w,3,86))
 turn(w,{3:28});turn(w,{3:27})
 assert.ok(action(w,3,86))
 const before={x:w.actors[3].x,y:w.actors[3].y}
 turn(w,{3:86})
 const a=w.actors[3]
 assert.ok(Math.abs(a.x-before.x)+Math.abs(a.y-before.y)<=1)
 assert.equal(teamOf(w,3).scores[3].runs,1)
 waitFor(w,p.seen+43)
 assert.equal(squad(read(w),3).lead,null)
 assert.ok(!action(w,3,86))
})
test('the audience is fixed at send time; a later joiner cannot read an old dispatch',()=>{
 const w=pair()
 waitFor(w,73);turn(w,{2:76})
 turn(w,{2:85,5:81})
 const c=teamOf(w,5)
 assert.deepEqual(c.ids,[2,3,5])
 assert.deepEqual(w.home.social.board[0].audience,[3])
 assert.ok(!action(w,5,25)&&action(w,3,25))
 turn(w,{3:25})
 assert.ok(squad(w,3).lead)
 turn(w,{2:83})
 assert.equal(squad(read(w),3).lead,null)
 assert.ok(!action(w,5,25))
})
test('roster and per-recipient progress work with a fourth member and a concurrent independent group',()=>{
 const w=trio()
 for(let i=6;i<=9;i++)updateResident(w,i,{...profileOf(w.actors[5]),name:'追加'+i,start:1,width:12,access:[0,2]})
 waitFor(w,146)
 turn(w,{2:80,6:78});turn(w,{9:81,7:81})
 assert.equal(teamOf(w,9).ids.length,teamLimit)
 assert.notEqual(teamOf(w,6).id,teamOf(w,9).id)
 assert.ok(!action(w,2,79))
 turn(w,{2:85});turn(w,{3:25,9:25})
 const p=read(w).home.social.board[0]
 assert.deepEqual(p.audience,[3,5,9])
 assert.deepEqual(Object.keys(p.receipts),['3','9'])
 assert.ok(action(w,5,25)&&!action(w,7,25))
})
test('both simultaneous assists survive the rolling log, including a wrong initial sighting and both hearts',()=>{
 const h=new History(create())
 while(h.w.tick<350)h.advance()
 const saved=read(h.w),first=events(saved,'assist').filter(e=>e.t===24)
 assert.deepEqual(first.map(e=>e.ids),[[3,2],[2,3]])
 const e=first[0]
 assert.ok(e.t<h.earliest&&!saved.events.some(v=>e.n===v.n))
 assert.match(chaseLine(e),/目撃はミケ.*きなこ.*佐藤さん/)
 assert.equal(diaryLine(e,5).known,false)
 assert.match(teamPage(saved),/目撃時にいたのはミケ/)
 assert.doesNotMatch(teamPage(saved,3),/目撃時にいたのはミケ/)
 assert.doesNotMatch(personalStill(e.frame,3),/data-club=/)
 const frame=scene(e.frame,3,{focus:[3,4],zoom:true,names:true})
 assert.match(frame,/data-heart-for="3"/)
 assert.match(frame,/data-heart-for="4"/)
 assert.match(frame,/data-club="1"/)
 assert.equal(events(saved,'race')[0].t,81)
})
test('forking before a reply or a catch never edits an earlier score or retains future messages',()=>{
 const h=new History(create())
 while(h.w.tick<24)h.advance()
 const first=h.read(4)
 assert.ok(offerFor(first,3)&&!teamOf(first,2))
 assert.equal(teamOf(h.read(23),2).scores[2].assists,0)
 assert.equal(teamOf(h.w,2).scores[2].assists,1)
 const at=read(h.read(13))
 runTo(at,24)
 assert.deepEqual(at.home.social,h.w.home.social)
 h.fork(4)
 h.advance({...idle(h.w),3:82})
 assert.ok(!teamOf(h.w,2)&&!events(h.w,'assist').length)
 assert.equal(read(h.w).home.social.teams.serial,0)
 assert.equal(teamOf(h.archive.w,2).scores[2].assists,1)
})
test('a controlled study toggles only this person’s ability to share sightings with teammates',()=>{
 const w=create(),cfg=studyDefaults()
 cfg.turns=60;cfg.seeds=[447];cfg.B[0].dream=true;cfg.B[1].share=false
 const rows=[...runStudy(w,cfg)].filter(Boolean),r=rows[0]
 assert.equal(r.difference,6)
 assert.deepEqual([r.A.shared,r.B.shared,r.A.assists,r.B.assists],[2,0,1,0])
 const report={config:cfg,rows,start:0,branch:null}
 assert.match(studyReport(report),/田中さんの仲間への共有をオフ/)
 assert.match(studyCSV(report),/人_仲間への目撃共有,仲間に共有,手助け/)
 assert.equal(w.tick,0)
 assert.equal(w.actors[2].mind.share,true)
})
test('edited saves cannot introduce duplicate members, fake claims, extra recipients or an invalid lead',()=>{
 const broken=(w,f)=>{const x=structuredClone(w);f(x);assert.throws(()=>read(x))}
 const w=runTo(create(),9)
 broken(w,x=>teamOf(x,2).ids.push(3))
 broken(w,x=>teamOf(x,2).scores[3].runs=-1)
 broken(w,x=>x.home.social.board[0].audience=[5])
 broken(w,x=>x.home.social.board[0].audience.push(0))
 broken(w,x=>squad(x,3).lead.from=5)
 broken(w,x=>x.home.social.teams.offers.push({from:2,to:3,asked:8,until:32,club:1}))
 runTo(w,24)
 broken(w,x=>events(x,'assist')[0].chase.started=0)
 broken(w,x=>events(x,'assist')[0].chase.cat=0)
})
test('two touching hands tie, both score once, neither loses, and both keep their own reward',()=>{
 const w=pair()
 assert.ok(edit(w,2,'move',3,4))
 assert.ok(edit(w,3,'move',5,4))
 turn(w,{2:9,3:9})
 turn(w,{2:5,3:5})
 assert.equal(w.catch,2)
 assert.equal(events(w,'tie').length,1)
 assert.deepEqual(events(w,'tie')[0].ids,[2,3])
 assert.equal(events(w,'race').length,0)
 const scores=teamOf(read(w),2).scores
 assert.equal(scores[2].catches,1)
 assert.equal(scores[3].catches,1)
 assert.notEqual(w.actors[2].last.reward,w.actors[3].last.reward)
})
test('a member may keep a sighting secret or continue using the ordinary board with team sharing off',()=>{
 const w=pair()
 assert.ok(action(w,2,85)&&action(w,2,24))
 turn(w,{2:24})
 assert.equal(w.home.social.board.length,0)
 assert.ok(!action(w,2,85))
 const off=pair()
 off.actors[2].mind.share=false
 assert.ok(!action(off,2,85)&&action(off,2,23)&&action(off,2,42))
 turn(off,{2:23})
 assert.ok(action(off,5,25))
 assert.equal(read(off).actors[2].mind.share,false)
})
test('leaving the reported garden cannot be credited as searching for that report',()=>{
 const w=pair()
 assert.ok(edit(w,3,'move',7,4))
 turn(w,{2:85});turn(w,{3:25})
 assert.ok(action(w,3,86))
 turn(w,{3:28})
 assert.equal(teamOf(w,3).scores[3].runs,0)
 assert.equal(squad(w,3).lead.started,null)
 turn(w,{3:27})
 assert.equal(teamOf(w,3).scores[3].runs,1)
})
