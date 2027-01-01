// Exercise the actual standalone script with a lightweight DOM adapter.
// This does not substitute for a browser layout / input-device test.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {execFileSync} from 'node:child_process'
function boot(){
 execFileSync(process.execPath,['build.js'])
 const html=readFileSync('engawa.html','utf8')
 const version=JSON.parse(readFileSync('package.json','utf8')).version
 assert.ok(html.includes('class="version">v'+version+'</span>'))
 assert.equal(html.match(/data:image\/png;base64,/g).length,2)
 assert.ok(!html.includes('src="./src/'))
 const el=new Map(),handlers={}
 const register=html=>{
  for(const [_,id] of html.matchAll(/ id="([^"]+)"/g)){
   const obj={dataset:{},appendChild(){},classList:{toggle(){}},querySelectorAll(){return []},
    showModal(){this.open=true},close(){this.open=false},
    set innerHTML(v){this.html=v;register(v)},get innerHTML(){return this.html||''}}
   el.set(id,obj)
  }
 }
 register(html)
 const $=s=>el.get(s)
 const click=s=>$(s).onclick()
 const timers=new Map(),downloads=[],alerts=[]
 let serial=0
 const document={getElementById:$,querySelectorAll:()=>[],addEventListener:(s,f)=>handlers[s]=f,
  createElement:()=>({click(){downloads.push({name:this.download,blob:this.href})},remove(){}})}
 const setInterval=f=>{timers.set(++serial,f);return serial}
 const cb=()=>{for(const f of [...timers.values()])f()}
 const dispatch=dataset=>handlers.click({target:{closest:()=>({dataset})}})
 const URL={createObjectURL:b=>b,revokeObjectURL(){}}
 const env={document,setInterval,clearInterval:id=>timers.delete(id),setTimeout:()=>{},clearTimeout:()=>{},
  confirm:()=>true,alert:t=>alerts.push(t),Blob,URL}
 runInNewContext(html.split('<script>')[1].split('</script>')[0],env)
 return {$,click,cb,handlers,timers,downloads,alerts,dispatch}
}
test('offline bundle: initialization, pause, takeover, diary, time travel, settings and return',()=>{
 const {$,click,cb,handlers}=boot()
 assert.ok($('scene').html.includes('data-who="3"'))
 cb();click('play');assert.ok($('tick').textContent.includes('1'))
 click('manual');click('step');assert.ok($('log').disabled)
 click('dream');assert.ok($('panel').open);click('close')
 click('manual');click('play');click('lab');$('width').value='24';click('apply')
 click('inspect');assert.match($('content').html,/隠れ層24/);click('close')
 click('log');click('split');click('step');click('log');click('swap')
 assert.ok($('tick').textContent.includes('2'))
 click('edit');click('edit');click('help');click('close');click('file');click('close')
 handlers.click({target:{closest:()=>({dataset:{event:'1'}})}})
 assert.ok($('frame').html.includes('#garden'));click('back');click('close')
})
test('offline bundle: save as, rejected file, reload, clip playback, cancellation and AI clock',async()=>{
 const {$,click,cb,timers,downloads,alerts,dispatch}=boot()
 const save=async name=>{
  click('file');$('savename').value=name;click('export');click('close')
  return downloads.at(-1).blob.text()
 }
 const upload=async text=>{
  $('upload').files=[new Blob([text])]
  await $('upload').onchange()
 }
 for(let t=0;t<50;t++)cb()
 const fifty=await save('クロの庭.json')
 assert.equal(downloads[0].name,'クロの庭.json')
 assert.equal(JSON.parse(fifty).tick,50)
 assert.equal(await save('別名'),fifty)
 assert.equal(downloads[1].name,'別名.json')
 cb()
 click('file')
 await upload('{"format":"engawa-2"}')
 assert.equal(alerts.length,1)
 assert.ok($('panel').open)
 assert.match($('tick').textContent,/51/)
 await upload(fifty)
 assert.equal($('panel').open,false)
 assert.match($('tick').textContent,/50/)
 assert.equal(timers.size,0)
 click('log')
 assert.match($('content').html,/ふたり同時/)
 dispatch({clip:'1-2'})
 assert.equal(timers.size,0)
 for(let i=0;i<10;i++)cb()
 assert.match($('point').textContent,/42$/)
 assert.equal($('toggleClip').textContent,'▶ 最初から再生')
 assert.equal(($('frame').html.match(/data-heart-for=/g)||[]).length,2)
 click('toggleClip')
 assert.match($('point').textContent,/34$/)
 assert.doesNotMatch($('frame').html,/data-heart-for=/)
 assert.equal(timers.size,1)
 cb();click('toggleClip');cb()
 assert.match($('point').textContent,/35$/)
 click('prev');click('next');click('toggleClip')
 for(let i=0;i<10;i++)cb()
 assert.match($('point').textContent,/42$/)
 assert.match($('frame').html,/♥/)
 assert.equal(timers.size,0)
 click('toggleClip');click('back')
 assert.equal(timers.size,0)
 click('close')
 assert.equal(timers.size,0)
 assert.equal(await save('再生後'),fifty)
 click('play');click('log');dispatch({clip:'1-2'})
 assert.equal(timers.size,0)
 click('toggleClip')
 $('panel').oncancel({preventDefault(){}})
 assert.equal(timers.size,1)
 cb()
 assert.match($('tick').textContent,/51/)
 const state=JSON.parse(fifty)
 delete state.firsts;delete state.trail;state.format='engawa-1'
 click('file');await upload(JSON.stringify(state));click('log')
 assert.match($('content').html,/記録なし/)
 assert.ok(!$('content').html.includes('data-clip='))
})
test('expired diary rows, the album and a reloaded save all use the correct read-only scenes',async()=>{
 const {$,click,cb,timers,downloads,dispatch}=boot()
 dispatch({rate:'16'})
 for(let i=0;i<112;i++)cb()
 click('play');click('log')
 for(const [n,t] of [[10,42],[16,56],[23,79]]){
  const tag=$('content').html.match(new RegExp('<button [^>]*data-event="'+n+'"[^>]*>'))[0]
  assert.ok(!tag.includes('disabled'))
  $('panel').scrollTop=880
  dispatch({event:String(n)})
  assert.doesNotMatch($('content').html,/id="branch"/)
  assert.equal(timers.size,0)
  assert.equal($('toggleClip').textContent,'▶ 最初から再生')
  assert.ok($('point').textContent.endsWith('T '+t))
  assert.equal(($('frame').html.match(/data-heart-for=/g)||[]).length,2)
  click('toggleClip')
  for(let i=0;i<8;i++)cb()
  assert.ok($('point').textContent.endsWith('T '+t))
  click('back');assert.equal($('panel').scrollTop,880)
 }
 assert.equal(timers.size,0)
 click('close');click('file')
 $('savename').value='思い出';click('export')
 $('upload').files=[downloads[0].blob]
 await $('upload').onchange()
 click('log');click('allMoments')
 assert.equal($('content').html.match(/data-moment=/g).length,14)
 dispatch({moment:'2'});assert.match($('dtitle').textContent,/ミケから/)
 assert.equal(timers.size,0)
 click('toggleClip')
 for(let i=0;i<8;i++)cb()
 assert.match($('point').textContent,/56$/)
 click('back');click('toDiary');click('close')
 assert.match($('tick').textContent,/448/)
 assert.equal(timers.size,0)
})
test('opening and reopening a scene waits for Play, stepping stays paused and the world resumes on close',()=>{
 const {$,click,cb,dispatch,timers}=boot()
 for(let t=0;t<50;t++)cb()
 click('log')
 dispatch({event:'10'})
 assert.equal(timers.size,0)
 assert.match($('point').textContent,/42$/)
 click('savedClip')
 function paused(t){
   assert.equal(timers.size,0)
   for(let i=0;i<12;i++)cb()
   assert.ok($('point').textContent.endsWith('T '+t))
   assert.equal($('clipState').textContent,'停止中')
   assert.equal($('toggleClip').textContent,t===42?'▶ 最初から再生':'▶ 再生')
   assert.equal($('next').disabled,t===42)
   assert.equal(($('frame').html.match(/data-heart-for=/g)||[]).length,t===42?2:0)
   assert.match($('tick').textContent,/50/)
 }
 paused(42)
 click('prev');paused(41)
 click('next');paused(42)
 click('toggleClip');cb()
 assert.equal($('clipState').textContent,'再生中')
 assert.match($('point').textContent,/35$/)
 click('next');paused(36)
 click('toggleClip');cb();click('back')
 dispatch({clip:'1-2'});paused(42)
 click('close')
 assert.equal(timers.size,1)
 cb();assert.match($('tick').textContent,/51/)
})
test('switching journals keeps the same incident and turn, pauses clips and preserves the saved world',async()=>{
 const {$,click,dispatch,cb,timers,downloads}=boot()
 for(let t=0;t<85;t++)cb()
 click('play')
 async function save(){
   click('file');$('savename').value='日記';click('export');click('close')
   return downloads[downloads.length-1].blob.text()
 }
 const before=await save()
 click('log');dispatch({nap:'1'})
 const point=$('point').textContent
 assert.match(point,/T 13$/)
 for(const [reader,label] of [['0','体験'],['3','目撃'],['2','目撃なし']]){
   dispatch({reader});cb()
   assert.equal($('role').textContent,label)
   assert.equal($('point').textContent,point)
   assert.equal($('identity').textContent,'世界 1　#5')
   assert.equal(timers.size,0)
 }
 assert.doesNotMatch($('story').textContent+$('frame').html,/ミケ|すやすや|眠/)
 click('back')
 assert.doesNotMatch($('content').html,/data-event="5"|data-nap="1"/)
 dispatch({reader:'3'})
 assert.match($('content').html,/data-nap="1"/)
 assert.doesNotMatch($('content').html,/data-event="23"|身体が/)
 dispatch({reader:'-1'});dispatch({clip:'1-2'})
 click('toggleClip');cb()
 const at=$('point').textContent
 dispatch({reader:'1'})
 assert.equal(timers.size,0)
 assert.equal($('clipState').textContent,'停止中')
 cb()
 assert.equal($('point').textContent,at)
 assert.doesNotMatch($('story').textContent,/ほっぺ|同時/)
 dispatch({reader:'-1'});click('close')
 assert.equal(await save(),before)
 click('file');$('upload').files=[downloads[0].blob];await $('upload').onchange()
 click('log');dispatch({nap:'1'});dispatch({reader:'2'})
 assert.equal($('point').textContent,point)
 assert.equal($('role').textContent,'目撃なし')
 assert.doesNotMatch($('content').html,/id="branch"/)
 click('close');click('log')
 assert.equal($('dtitle').textContent,'町の観察日記')
})
