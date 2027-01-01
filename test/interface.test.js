// Exercise the actual standalone script with a lightweight DOM adapter.
// This does not substitute for a browser layout / input-device test.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {execFileSync} from 'node:child_process'
test('offline bundle: initialization, pause, takeover, diary, time travel, settings and return',()=>{
 execFileSync(process.execPath,['build.js'])
 const html=readFileSync('engawa.html','utf8')
 assert.equal(html.match(/data:image\/png;base64,/g).length,2)
 assert.ok(!html.includes('src="./src/'))
 const el=new Map(),handlers={}
 const register=html=>{
  for(const [_,id] of html.matchAll(/ id="([^"]+)"/g)){
   const obj={dataset:{},classList:{toggle(){}},querySelectorAll(){return []},
    showModal(){this.open=true},close(){this.open=false},
    set innerHTML(v){this.html=v;register(v)},get innerHTML(){return this.html||''}}
   el.set(id,obj)
  }
 }
 register(html)
 const $=s=>el.get(s)
 const click=s=>$(s).onclick()
 let cb
 const document={getElementById:$,querySelectorAll:()=>[],addEventListener:(s,f)=>handlers[s]=f}
 runInNewContext(html.split('<script>')[1].split('</script>')[0],{document,setInterval:f=>{cb=f;return 1},clearInterval:()=>{},setTimeout:()=>{},clearTimeout:()=>{},confirm:()=>true})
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
