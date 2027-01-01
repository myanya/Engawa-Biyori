import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {History,create as newGarden,captureFrame} from '../src/sim.js'
// Replay the original reference scenario with its fixed seed and controls.
const create=seed=>newGarden(seed,0)
import {scene,still,personalStill} from '../src/view.js'
import {artwork,poseKeys,poseNames} from '../src/poses.js'

test('all 32 named crops are distinct, in bounds and present in the offline sheets',()=>{
  const unique=new Set()
  for(let id=0;id<4;id++){
    const cat=id<2,keys=poseKeys(cat),sheet=cat?'cats':'humans'
    const png=readFileSync('assets/'+sheet+'.png')
    assert.equal(keys.length,8)
    for(const key of keys){
      const art=artwork(id,key),[x,y,w,h]=art.box.split(' ').map(Number)
      assert.ok(poseNames[key])
      assert.equal(art.sheet,sheet)
      assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=png.readUInt32BE(16)&&y+h<=png.readUInt32BE(20))
      unique.add(sheet+art.box)
    }
  }
  assert.equal(unique.size,32)
})
const poses=svg=>Object.fromEntries([...svg.matchAll(/data-who="(\d)".*?data-pose="(\w+)"/g)].map(([,id,key])=>[id,key]))
test('the original gestures and the alternate choice are legible in the same saved garden',()=>{
  const h=new History(create())
  const expected={2:['sleep','crouch'],5:['sleep','bend'],6:['sleep','bend'],7:['dodge','pull'],8:['nuzzle','bend']}
  for(let t=1;t<=8;t++){
    h.advance()
    if(!expected[t])continue
    const f=captureFrame(h.w),before=JSON.stringify(f)
    const svg=still(f,1,3,true),cast=poses(svg)
    assert.deepEqual([cast[1],cast[3]],expected[t])
    assert.equal((svg.match(/data-heart-for=/g)||[]).length,t===8?2:0)
    assert.deepEqual(cast,poses(scene(h.w,1)))
    assert.equal(JSON.stringify(f),before)
  }
  const clip=h.w.firsts['1-3'].frames
  const last=still(clip.at(-1),1,3,true)
  h.tryChange(h.prepare(h.w.misses[0].event),1,0)
  assert.equal(h.w.tick,7)
  const alt=poses(scene(h.w,1,{zoom:true}))
  assert.equal(alt[1],'arch')
  assert.equal(alt[3],'pet')
  assert.equal(still(clip.at(-1),1,3,true),last)
})
test('daily life, surprise, height and shared initiative use observable poses without modifying learning',()=>{
  const h=new History(create()),control=new History(create())
  for(let t=1;t<=222;t++){
    h.advance();control.advance()
    const f=captureFrame(h.w),image=scene(h.w,0,{zoom:true}),cast=poses(image)
    assert.deepEqual(cast,poses(still(f,0)))
    if(t===12)assert.equal(cast[3],'eat')
    if(t===31)assert.equal(cast[1],'eat')
    if(t===64)assert.equal(cast[0],'leap')
    if(t===100)assert.equal(cast[3],'offer')
    if(t===146){
      assert.deepEqual([cast[1],cast[3]],['sleep','pet'])
      const sleeper=personalStill(f,1,true)
      assert.deepEqual(poses(sleeper),{1:'sleep'})
      assert.doesNotMatch(sleeper,/佐藤|#humans/)
      // The sleeping cat's drawing and zoom must not track an unseen person.
      f.actors[3].x+=3
      assert.equal(personalStill(f,1,true),sleeper)
    }
    if(t===210)assert.deepEqual([cast[0],cast[2]],['nuzzle','stroke'])
    if(t===222)assert.equal(cast[0],'startle')
  }
  assert.deepEqual(h.w,control.w)
})
test('two cats sharing one person keep their own pose and hearts in the close-up',()=>{
  const h=new History(create())
  for(let t=0;t<338;t++)h.advance()
  const f=captureFrame(h.w)
  const svg=scene(f,2,{zoom:true})
  assert.equal((svg.match(/data-heart-for=/g)||[]).length,3)
  const cast=poses(svg)
  assert.deepEqual([cast[0],cast[1],cast[2]],['arch','nuzzle','stroke'])
  const x=Object.fromEntries([...svg.matchAll(/data-who="(\d)".*?data-pose="\w+" transform="translate\(([-.\d]+)/g)].map(([,id,v])=>[id,Number(v)]))
  assert.ok(x[0]<x[2]&&x[2]<x[1])
  for(const cat of [0,1]){
    const framed=still(f,cat,2,true)
    assert.equal((framed.match(/data-heart-for=/g)||[]).length,2)
    assert.match(framed,new RegExp('data-heart-for="'+cat+'"'))
    assert.match(framed,/data-heart-for="2"/)
  }
})
