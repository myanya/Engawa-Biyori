import {teamTown,teamOf,teamName} from './teams.js'
import {teamPage,chaseLine} from './teamview.js'
import {newsTown,addressee} from './news.js'
import {specificAct,newsPage,newsNow,newsHint,trailLine} from './newsview.js'
import {catTown,isCatStory} from './feline.js'
import {felineAlbum,felineNow,lessonList,lessonText} from './felineview.js'
import {editable,rosterLimit} from './residents.js'
import {townBook,residentForm,profileLink} from './residentview.js'
import {permission,updateResident} from './sim.js'
import {allowed,area,localX,districts,multi,whereabouts} from './district.js'
import {townGrid,accessPage,destinations} from './districtview.js'
import {socialPage} from './socialview.js'
import {routinePage} from './rhythmview.js'
import {rangePage} from './rangeview.js'
import {duty,extraMenu,stages} from './town.js'
import {balanceLine,notebookPage} from './notebook.js'
import {personDay,personTabs} from './daypanel.js'
import {keeper,workWindow,lifeMenu,bedNames,footDue,dayTurns} from './life.js'
import {pocket,nightAt,lifeEntries,homePage} from './homeview.js'
import {drawPose,poseKeys,poseNames,artwork} from './poses.js'
import {switches,studyForm,studySubjects,studyChange,studyReport,studyFrame} from './study.js'
import {parseSeeds,studyDefaults,runStudy,summarize,ratio,studyCSV} from './experiment.js'
import {diaryLine,personalDiary,clues,eventKey,momentEvent} from './diary.js'
import {create,History,choices,actionName,levelAt,types,edit,note,clock,resizeBrain,pairKeys,savedScenes,sceneForEvent,captureFrame} from './sim.js'
import {loadWorld,saveLimit,UnsupportedGarden} from './save.js'
import {scene,portrait,cell,labelOf,meter,entry,still,personalStill,nfmt,signed} from './view.js'
const $=id=>document.getElementById(id)
let hist=new History(create()),chosen=0,playing=true,rate=1,timer=null
let ui={zoom:false,manual:false,grid:false,ears:false,view:false,tool:''}
let clipTimer=null,reader=-1,changeReader=null
let reopen=false,notifier,diaryFilter=-1,controlsFor=null,lastEvents=null,previousFrame=null
const active=()=>hist.w.actors[chosen]
const btn=(id,f)=>$(id).onclick=f
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(notifier);notifier=setTimeout(()=>$('toast').hidden=true,2800)}
function schedule(){
  clearInterval(timer)
  if(playing)timer=setInterval(()=>{
    if(document.hidden||$('panel').open)return
    for(let i=0;i<(rate===16?4:1);i++)hist.advance()
    draw()
  },rate===1?700:175)
}
function setplay(v){playing=v&&!ui.manual&&!ui.tool;schedule();draw()}
function tabs(){
  $('agenttabs').innerHTML=hist.w.actors.map(a=>'<button data-agent="'+a.id+'" class="'+(a.id===chosen?'on':'')+'">'+portrait(a)+a.name+'</button>').join('')
}
function lookAt(zone){
  if(ui.manual)return
  ui.zone=zone
  if(ui.tool.startsWith('cot')&&(zone??area(active()))!==0)ui.tool='bed'
  ui.zoom=false
  draw()
}
btn('follow',()=>lookAt(null))
btn('overview',()=>lookAt(-1))
districts.forEach((_,i)=>btn('area'+i,()=>lookAt(i)))
function showRegister(title,html){
  show(title,html)
  $('panel').classList.toggle('registerPanel',true)
}
function openRegister(){
  const w=hist.w
  if(!editable(w)||ui.manual||ui.tool)return
  showRegister('町の住民帳',townBook(w))
  for(const a of w.actors)btn('member'+a.id,()=>editMember(a.id,a.cat))
  if(w.actors.length<rosterLimit){
    btn('addCat',()=>editMember(w.actors.length,true))
    btn('addHuman',()=>editMember(w.actors.length,false))
  }
}
function editMember(id,cat){
  const w=hist.w,adding=id===w.actors.length
  residentForm(w,id,cat,showRegister,openRegister,(profile,error)=>{
    try{updateResident(w,id,profile)}
    catch(e){error.textContent=e.message;return}
    hist.mark();chosen=id;ui.zoom=false;controlsFor=null
    resetView();closePanel(false)
    toast(profile.name+(adding?'が町にやってきました。':'のプロフィールを変更しました。'))
  })
}
btn('residents',openRegister)
function openAccess(){
  show('家ごとの出入り',accessPage(hist.w))
}
btn('access',openAccess)
function paintDistrict(w,a){
  const town=multi(w),overview=town&&ui.zone===-1
  $('places').hidden=!town||ui.manual
  $('places').classList.toggle('openTown',editable(w))
  $('residents').hidden=!editable(w)
  $('residents').disabled=!!ui.tool||ui.manual
  $('panel').classList.toggle('expanded',w.actors.length>6||w.actors.some(a=>a.name.length>4))
  $('townGrid').hidden=!overview
  $('visual').hidden=overview
  $('agenttabs').classList.toggle('six',town)
  $('panel').classList.toggle('six',town)
  if(!town)return
  $('access').disabled=!!ui.tool
  $('overview').disabled=!!ui.tool
  for(const [id,z] of [['follow',null],['overview',-1],['area0',0],['area1',1],['area2',2]]){
    const on=(ui.zone??null)===z
    $(id).setAttribute?.('aria-pressed',String(on))
    $(id).classList.toggle('on',on)
    $(id).classList.toggle('current',ui.zone==null&&area(a)===z&&!a.away)
  }
  if(overview){
    $('townGrid').innerHTML=townGrid(w,chosen)
    $('scene').innerHTML=''
  }else if($('townGrid').innerHTML)$('townGrid').innerHTML=''
}
function draw(){
  const w=hist.w,a=active(),day=clock(w.tick),m=ui.manual
  $('day').textContent=day.day+'日目'
  $('clock').textContent=day.time
  $('tick').textContent='第 '+nfmt(w.tick)+' ターン'
  $('play').disabled=m||!!ui.tool
  $('play').textContent=playing?'Ⅱ 一時停止':'▶ 再生'
  $('step').disabled=!!ui.tool
  $('step').textContent=m?'待つ':'１手進む'
  $('mode').textContent=ui.tool?'配置するマスを選択':m?a.name+'を操作中':(playing?'● 観察中':'Ⅱ 一時停止')+'　／　'+w.catch+' キャッチ'
  $('compare').hidden=!w.experiment||m||!!ui.tool
  if(!m&&!ui.tool&&(hist.archive||w.branch))$('mode').textContent='世界'+(w.branch+1)+'　'+$('mode').textContent
  const positions=w.actors.map(v=>({x:v.x,y:v.y}))
  const animate=previousFrame&&w.tick===previousFrame.t+1&&rate===1&&!ui.zoom&&
    !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  paintDistrict(w,a)
  $('map').classList.toggle('piloting',m)
  $('map').classList.toggle('posting',m&&!!a.circle)
  if(ui.zone!==-1)$('scene').innerHTML=scene(w,chosen,{...ui,prev:animate?previousFrame.pos:null})
  if(animate)$('scene').querySelectorAll('.hop').forEach(n=>n.beginElement?.())
  previousFrame={t:w.tick,pos:positions}
  for(const id of ['grid','view','ears'])$(id).classList.toggle('on',ui[id])
  $('zoom').classList.toggle('on',ui.zoom)
  $('zoom').setAttribute?.('aria-pressed',String(ui.zoom))
  $('edit').textContent=ui.tool?'編集を終了':'庭を編集'
  $('edit').disabled=m
  $('study').disabled=m
  $('life').disabled=m||!!ui.tool
  $('zoom').disabled=!!ui.tool||m&&!!a.away
  $('zoom').textContent=a.away?(m||ui.zoom?'庭全体':'外出先'):ui.zoom?'全体':'拡大'
  if(m&&a.away)$('zoom').textContent='外出先'
  for(const id of ['grid','view','ears'])$(id).disabled=!!a.away&&(m||ui.zoom)
  if(m&&a.away)$('mode').textContent=a.name+'を操作中　／　'+labelOf(a)
  if(m&&a.away){$('step').disabled=true;$('step').textContent='外出中'}
  if(ui.zone===-1){
    for(const id of ['view','ears','grid','zoom','edit'])$(id).disabled=true
  }else if(multi(w)){
    const z=ui.zone??area(a)
    $('mode').textContent=districts[z]+'　／　'+$('mode').textContent
    if(z!==area(a))for(const id of ['view','ears'])$(id).disabled=true
  }
  $('editbar').hidden=!ui.tool
  if(ui.tool)$('editbar').innerHTML=Object.entries({...types,...Object.fromEntries(((ui.zone??area(a))===0?w.home.beds:[]).map((b,i)=>['cot'+i,bedNames[i]+'を移す'])),move:'選択個体を移す',sound:'物音',erase:'片付ける'}).map(([k,t])=>'<button class="'+(ui.tool===k?'on':'')+'" data-tool="'+k+'">'+t+'</button>').join('')
  const d=a.nn.lastDream
  const level=levelAt(w,a),part=w.pairs.filter(p=>a.id===p.man||a.id===p.cat).flatMap(p=>p.parts)
  const tactile=part.length?'　'+[...new Set(part.map(z=>z==='back'?'背中':'頬'))].join('・'):''
  const club=teamOf(w,a.id)
  const desc=(club?teamName(club.id)+'　':'')+(newsNow(w,a)||felineNow(w,a)||(m&&a.away?(a.away==='shop'?'買うかどうか、ここで選べます。':a.away==='work'?'仕事が終わると猫用品店に寄ります。':'門の向こうが、いつもの庭です。'):
    !a.cat&&(a.away||duty(w,a)>=0)?(w.home.tier?balanceLine(w,a):pocket(w)):a.flinch?'びくっ。少し緊張が高まりました。':
    a.hand!=null?w.actors[a.hand].name+'に手を伸ばしています。':
    a.act===7&&d?'夢の中で、第'+d.source+'ターンの「'+actionName(a,d.k)+'」を思い返しています。':
    a.last?.peer!=null?w.actors[a.last.peer].name+'と触れ合っています。'+tactile:
    a.last?'直前の報酬　'+signed(a.last.reward)+'<br>世界モデルの予測　'+signed(a.last.predicted[0]):'最初の一歩を選んでいます。'))
  $('chosenName').textContent=a.name
  $('chosenTrait').textContent=a.label
  $('life').setAttribute?.('aria-label',a.name+'の暮らし')
  $('sharedBeds').textContent=multi(w)?'田中家の寝床':'庭の寝床'
  $('sharedBeds').disabled=m||!!ui.tool
  $('detailsNow').innerHTML=
  '<div class="status">'+(multi(w)?whereabouts(a)+'　·　':'')+(m?'手動':!a.mind.learn?'学習を固定':a.mind.online!==false?'AI 学習中':a.mind.dream?'夢だけで学習':'学習を固定')+'　·　'+labelOf(a)+(level===2?'　塀の上':level===1?'　踏み台':a.crouch&&a.act!==8?'　しゃがみ中':'')+'</div>'+
  meter('空腹',a.h,'#da9a43')+meter('疲れ',a.f,'#8871a7')+meter(a.cat?'甘えたい':'触れたい',a.s,'#de806c')+meter('緊張',a.body.stress)+
  '<div class="numbers"><div><b>'+a.contacts+'</b><small>キャッチ</small></div><div><b>'+nfmt(a.nn.updates)+'</b><small>学習ターン</small></div><div><b>'+nfmt(a.nn.dreams)+'</b><small>夢の再学習</small></div></div><div class="brief">'+desc+'</div>'
  const key=m?'manual':w.events.slice(0,3).map(e=>e.n+e.text+(e.t<hist.earliest)).join()
  if(key!==lastEvents)$('events').innerHTML=m?'操作中は本人の知覚だけを表示します。AIに戻すと町の観察日記を開けます。':w.events.slice(0,3).map(e=>entry(e,hist.earliest,sceneForEvent(w,e))).join('')
  lastEvents=key
  for(const id of ['log','alllog'])$(id).disabled=m
  const due=!a.away&&duty(w,a)>=0
  const optionsNow=m?choices(w,a,true).filter(e=>e.k>=18):[]
  const targets=optionsNow.filter(e=>addressee(e.k)!=null)
  const optional=optionsNow.filter(e=>addressee(e.k)==null).map(e=>e.k)
  const mode=m?[chosen,a.hand,a.crouch,a.away,due,...optional,...targets.map(e=>e.k),...optionsNow.filter(e=>e.feline).map(e=>e.peer)].join('-'):'auto'
  if(controlsFor===mode){
    if(m)syncActions(w,a)
    return
  }
  controlsFor=mode
  $('controls').classList.toggle('manual',m)
  const moves=a.cat?[5,12]:a.hand!=null?[5,11,10]:[a.crouch?10:8,9]
  const button=k=>{
    const target=optionsNow.find(e=>e.k===k&&e.feline)
    const label=k===25&&optionsNow.find(e=>e.k===k)?.signal?.unread?.club?'チーム便を読む':target?w.actors[target.peer].name+'・'+actionName(a,k):k===10&&a.hand==null?'立ち上がる':actionName(a,k)
    return '<button data-act="'+k+'" aria-label="'+label+'">'+(['待つ','↑','→','↓','←'][k]||label)+'</button>'
  }
  const recipients=[...new Set(targets.map(c=>c.peer))]
  const addresses=targets.length?'<div class="postBox"><label>宛先<select id="address">'+recipients.map(i=>'<option value="'+i+'">'+w.actors[i].name+'</option>').join('')+'</select></label><div class="activities" id="sendTo"></div></div>':''
  const manual='<button class="primary" id="manual">'+(m?'AIに戻す':'自分で操作')+'</button>'
  const pad=[1,4,0,2,3,6,7].map(button)
  const extra=moves.map(button)
  if(due)extra.push(button(13))
  const remote=lifeMenu(w,a)||extraMenu(w,a)
  const awayPad=remote?'<div class="direct awayPad">'+remote.map(button).join('')+manual+'</div>':''
  $('controls').innerHTML=(m?awayPad||'<div class="direct"><div class="pad">'+pad.join('')+
    '</div><div class="actions">'+extra.join('')+manual+'</div></div>'+(optional.length?'<div class="activities">'+optional.map(button).join('')+'</div>':'')+addresses:manual)+
    '<button id="lab">研究室</button><button id="inspect">内面を見る</button><button id="dream">夢の記録</button>'+
    (m?'<p id="manualHint" class="muted">１タップで全員が同時に１手動きます。</p>':'')
  if(targets.length){
    const field=$('address')
    field.value=String(recipients.includes(ui.recipient)?ui.recipient:recipients[0])
    const sendTo=()=>{$('sendTo').innerHTML=targets.filter(c=>c.peer===+field.value).map(c=>button(c.k)).join('')}
    field.onchange=()=>{ui.recipient=+field.value;sendTo()}
    sendTo()
  }
  if(m)syncActions(w,a)
  btn('manual',()=>{ui.manual=!ui.manual;ui.zone=null;ui.tool='';setplay(!ui.manual)})
  btn('lab',lab)
  btn('inspect',inspect)
  btn('dream',dream)
}
function syncActions(w,a){
  const menu=choices(w,a,true),can=new Set(menu.map(e=>e.k))
  $('controls').querySelectorAll('[data-act]').forEach(b=>b.disabled=!can.has(+b.dataset.act))
  const approach=menu.find(e=>e.k===5||e.k===9),dodge=menu.find(e=>e.k===12)
  const name=approach?w.actors[approach.peer].name:''
  const high=levelAt(w,a)===2
  const tip=w.home.social.members[a.id].tip
  const meal=menu.find(e=>e.k===30)
  const signal=menu.find(e=>e.k===23)?.signal.sight
  const info=a.circle&&!a.away?newsHint(w,a,menu):''
  $('manualHint').textContent=info?info:a.away?(w.home.tier?balanceLine(w,a):pocket(w)):tip&&area(tip)!==area(a)?'目撃情報は'+districts[area(tip)]+'のものです。':tip?'掲示板の目撃場所に「？」を表示中。':signal?w.actors[signal.cat].name+'の目撃情報を投稿するか、内緒にできます。':high?'塀の上です。人の手は届きません。':
    a.feline?.offer?felineNow(w,a):
    dodge?w.actors[dodge.peer].name+'の手が近づいています。':
    a.hand!=null?name+'に手を伸ばしています。待つこともできます。':
    meal?w.actors[meal.peer].name+'にごはんを分けられます。':
    approach?(a.cat?name+'に頬を寄せられます。':name+'に手が届きます。'):
    '１タップで全員が同時に１手動きます。'
}
function select(i){chosen=i;if(!ui.tool)ui.zone=null;tabs();draw()}
function playOne(k=0){
  if(ui.tool)return
  playing=false;schedule()
  const from=area(active())
  hist.advance(ui.manual?{[chosen]:k}:{})
  if(k>=27&&k<=29&&area(active())===from)toast('入口が混み合っていて、移動できませんでした。')
  draw()
}
function stopClip(){clearInterval(clipTimer);clipTimer=null}
function show(title,html){
  stopClip();changeReader=null
  $('panel').classList.toggle('registerPanel',false)
  $('panel').classList.toggle('wide',false)
  $('panel').classList.toggle('personal',reader>=0)
  $('dtitle').textContent=title
  $('content').innerHTML=html
  if(!$('panel').open){
    reopen=playing;setplay(false)
    $('panel').showModal()
  }
  $('panel').scrollTop=0
}
function closePanel(resume=reopen){
  stopStudy();stopFast();displayTurn=null
  reader=-1;changeReader=null
  stopClip();$('panel').close();setplay(resume)
}
btn('close',()=>closePanel())
$('panel').oncancel=e=>{e.preventDefault();closePanel()}
btn('play',()=>setplay(!playing))
btn('step',()=>playOne())
for(const id of ['grid','view','ears','zoom'])btn(id,()=>{if(id==='zoom')ui.zone=null;ui[id]=!ui[id];draw()})
// A static catalogue. Browsing never changes the selected actor or the diary.
btn('poses',()=>{
  const tabs=hist.w.actors.map(a=>'<button id="poseTab'+a.id+'">'+portrait(a)+a.name+'</button>').join('')
  show('しぐさ帳','<div class="readers poseTabs" role="group" aria-label="しぐさを見る相手">'+tabs+'</div><div id="poseCards" aria-live="polite"></div>')
  function browse(id){
    const a=hist.w.actors[id]
    for(const b of hist.w.actors)$('poseTab'+b.id).setAttribute?.('aria-pressed',String(b.id===id))
    $('poseCards').innerHTML=poseKeys(a.cat).map(key=>{
      const art=artwork(a,key)
      const h=Math.min(104,116*art.h/art.w)
      return '<div class="poseCard"><svg viewBox="0 0 132 120" aria-hidden="true">'+
        '<ellipse cx="66" cy="109" fill="#7a5a3721" rx="'+Math.min(51,art.w*h/art.h*.44)+'" ry="7"/>'+
        drawPose(a,key,66,110,false,h)+'</svg>'+poseNames[key]+'</div>'
    }).join('')
  }
  for(const a of hist.w.actors)btn('poseTab'+a.id,()=>browse(a.id))
  browse(chosen)
})
btn('edit',()=>{ui.zoom=false;ui.tool=ui.tool?'':'bed';setplay(false)})
$('map').onclick=e=>{
  const r=$('map').getBoundingClientRect()
  const p=cell((e.clientX-r.left)*1536/r.width,(e.clientY-r.top)*1024/r.height)
  if(p)p.x+=11*(ui.zone??area(active()))
  if(ui.tool){
    if(!p||!edit(hist.w,chosen,ui.tool,p.x,p.y)){
      toast(ui.tool==='move'&&p&&multi(hist.w)&&!allowed(hist.w,active(),area(p))?'この家を訪問するには「出入り」で許可してください。':'そこには配置できません。入口以外の空きマスを選んでください。')
      return
    }
    hist.mark();draw()
  }else if(!ui.manual){
    const who=e.target.closest('[data-who]')
    if(who){const id=+who.dataset.who;if(hist.w.actors[id].away)ui.zoom=true;select(id)}
    else if(p&&!ui.zoom){const a=hist.w.actors.find(v=>!v.away&&v.x===p.x&&v.y===p.y);if(a)select(a.id)}
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||b.disabled)return
  const ds=b.dataset
  if(ds.clubTab!=null&&!ui.manual)openTeam(teamPerson,+ds.clubTab)
  if(ds.teamStory!=null&&!ui.manual){
    reader=teamPerson
    replay(hist.w.newsAlbum[+ds.teamStory],openTeam)
  }
  if(ds.newsTab!=null&&!ui.manual)openNews(+ds.newsTab)
  if(ds.news!=null&&!ui.manual){
    reader=-1
    replay(hist.w.newsAlbum[+ds.news],openNews)
  }
  if(ds.storyCat!=null&&!ui.manual)openStories(+ds.storyCat)
  if(ds.catEvent!=null&&!ui.manual){
    const card=hist.w.catAlbum[+ds.catEvent]
    if(!card)return
    reader=card.lesson?card.ids[0]:-1
    replay(card,openStories)
  }
  if(ds.area!=null)lookAt(+ds.area)
  if(ds.guest!=null&&!ui.manual&&permission(hist.w,+ds.house,+ds.guest)){
    hist.mark();openAccess()
  }
  if(ds.agent!=null)select(+ds.agent)
  if(ds.snapshot!=null&&!ui.manual)openDay(+ds.snapshot)
  if(ds.dayPerson!=null&&!ui.manual){
    const id=+ds.dayPerson
    if($('content').querySelector?.('.boardhead')){
      if(id>=0)select(id)
      openSocial(id)
    }
    else if(id<0)openHome()
    else{
      const rhythm=!!$('content').querySelector?.('#nextDay')
      const book=!!$('content').querySelector?.('#backDay')
      select(id)
      if(rhythm)openRoutine()
      else if(book&&(hist.w.home.tier>=2||!active().cat))openBook()
      else openDay(displayTurn)
    }
  }
  if(ds.rate){
    rate=+ds.rate
    document.querySelectorAll('[data-rate]').forEach(t=>t.classList.toggle('on',t===b))
    if(!ui.manual&&!ui.tool)setplay(true)
  }
  if(ds.act!=null&&ui.manual)playOne(+ds.act)
  if(ds.tool){ui.tool=ds.tool;draw()}
  if(ds.reader!=null&&changeReader&&reader!==+ds.reader){
    reader=+ds.reader
    $('panel').classList.toggle('personal',reader>=0)
    for(const b of $('content').querySelectorAll('[data-reader]'))b.setAttribute('aria-pressed',+b.dataset.reader===reader)
    changeReader()
  }
  if(ds.lifeEvent!=null&&!ui.manual){
    const e=hist.w.homeLog.find(e=>e.n===+ds.lifeEvent)
    replay(e,ds.featured?()=>openHome():homeDiary)
  }
  if(ds.miss!=null&&!ui.manual)watchClip(hist.w.misses[+ds.miss])
  if(ds.visit!=null&&!ui.manual)replay(hist.w.firstVisits[+ds.visit])
  if(ds.nap!=null&&!ui.manual)replay(hist.w.naps[+ds.nap])
  if(ds.moment!=null&&!ui.manual)watchClip(savedScenes(hist.w)[+ds.moment],momentsList)
  if(ds.clip!=null&&!ui.manual)watchClip(hist.w.firsts[ds.clip])
  if(ds.event!=null&&!ui.manual)replay(hist.w.events.find(e=>e.n===+ds.event))
})
document.addEventListener('keydown',e=>{
  if($('panel').open||ui.tool||e.metaKey||e.altKey||e.ctrlKey)return
  if(e.code==='Space'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return
  let k=['Space','ArrowUp','ArrowRight','ArrowDown','ArrowLeft','KeyT','KeyE','KeyS','KeyC','KeyR','KeyX','KeyP','KeyD'].indexOf(e.code)
  if(k===5&&!active().cat&&active().hand==null)k=9
  if(ui.manual&&k!==-1){e.preventDefault();if(choices(hist.w,active(),true).some(b=>b.k===k))playOne(k);else toast('この場所ではできません')}
  else if(k===0&&!e.repeat){e.preventDefault();setplay(!playing)}
})
function inspect(){
  const a=active(),w=hist.w,l=a.last
  let text='<p>いま選べる行動の予測です。手動でも次の行動をAIに任せた場合の値を表示します。</p><table><tr><th>行動</th><th>選択率</th><th>予測報酬</th><th>接触予測</th></tr>'
  for(const e of choices(w,a,ui.manual).sort((x,y)=>y.prob-x.prob))text+='<tr><td>'+(e.feline?w.actors[e.peer].name+'・':'')+specificAct(w,a,e.k)+'</td><td>'+(e.prob*100).toFixed(1)+'%</td><td>'+signed(e.pred.model[0])+'</td><td>'+Math.round(100*Math.max(0,Math.min(1,e.pred.model[5])))+'%</td></tr>'
  text+='</table>'+(a.feline?lessonList(w,a):'')+'<h3>直前の行動と身体</h3>'
  if(l)text+='<div class="note">'+(l.manual?'手動':'AI')+' · '+labelOf(a)+'　合計 '+signed(l.reward)+'<br>接触 '+signed(l.joy)+'　自己像の葛藤 '+signed(-l.conflict)+'<br>食事 '+signed(l.food)+'　休息 '+signed(l.rest)+'<br>移動と欲求 '+signed(l.tendency)+'　負担 '+signed(-l.cost)+(w.home.tier||a.id===keeper?'　暮らし '+signed(l.life):'')+'</div>'
  if(l){
    text+='<h3>自分の身体をどう予測したか</h3><table><tr><th>変化量</th><th>１手前の予測</th><th>実際</th></tr>'
    ;[a.h,a.f,a.s].forEach((v,i)=>{text+='<tr><td>'+['空腹','疲れ','接触欲求'][i]+'</td><td>'+signed(l.predicted[i+1])+'</td><td>'+signed(v-l.previous[i])+'</td></tr>'})
    text+='</table><h3>身体の慣れ</h3>'
  }
  for(const b of w.actors.filter(b=>a.cat!==b.cat)){
    const known=a.memory['p'+b.id]
    if(ui.manual&&!known&&!a.body.habit[b.id])continue
    text+=meter(b.name+'への慣れ',a.body.habit[b.id]/Math.max(.001,1-a.body.base))
    if(known)text+='<small>最後に見た位置　'+(multi(w)?districts[area(known)]+'　':'')+(localX(known)+1)+'列 '+(known.y+1)+'行　'+(w.tick-known.t)+'手前</small>'
  }
  if(a.cat)text+=meter('頬の慣れ',a.body.zones.cheek/.2)+meter('背中の慣れ',a.body.zones.back/.2)
  text+='<h3>現在の知覚</h3><p>'+clues(captureFrame(w),a.id)+'</p>'
  text+='<h3>学習状態</h3><p>行動価値と世界モデルは個体別。各NNは入力'+a.nn.q.a[0].length+'、隠れ層'+a.nn.q.a.length+'。経験 '+a.nn.buffer.length+'件、報酬予測の誤差（移動平均） '+a.nn.loss.toFixed(3)+'。</p>'
  show(a.name+'の内面',text)
}
function dream(){
  const a=active(),d=a.nn.lastDream
  let txt='<p>眠っている間、記憶から経験を１件選び、学び直します。強い報酬や不快感のあった出来事ほど夢に出やすくなります。</p>'
  if(d){
    txt+='<div class="note"><b>第'+d.tick+'ターンで見た夢</b><p>第'+d.source+'ターンの「'+actionName(a,d.k)+'」'+(d.peer!=null?'　相手は'+hist.w.actors[d.peer].name:'')+'<br>経験した報酬　'+signed(d.r)+'</p>'
    if(d.alternative)txt+='<p>あのとき「'+actionName(a,d.alternative.k)+'」を選んだら？<br>世界モデルの予想　'+signed(d.alternative.r)+'</p>'
    txt+='</div><p>別の行動の予想は想像として表示し、実体験の記録には混ぜません。</p>'
  }else txt+='<div class="note">まだ夢の記録がありません。手動で何手か過ごしてから「眠る」を選ぶと試せます。学習と夢の設定を有効にしてください。</div>'
  show(a.name+'の夢',txt)
}
function lab(){
  const a=active()
  const slider=(group,k,label,min,max,step)=>'<label class="slider">'+label+'<output>'+a[group][k]+'</output><input type="range" data-group="'+group+'" data-key="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+a[group][k]+'"></label>'
  let text='<p class="muted">この個体だけを変更します。行動を変える前に日記から分岐すると、元の世界と見比べられます。</p>'
  text+='<h3>性格と身体</h3><div class="opts">'+slider('traits','desire','接触への欲求',0,2,.01)+slider('traits','conflict','自己像との葛藤',0,1,.01)+slider('traits','care','接触の感じやすさ',0,2,.01)+slider('body','stress','緊張',0,1,.01)+'</div>'
  text+='<h3>知能と学習</h3><div class="opts">'+slider('mind','rate','学習率',.001,.06,.001)+slider('mind','gamma','将来の重み',0,.98,.01)+slider('mind','plan','世界モデルの重み',0,1.5,.01)+slider('mind','temp','探索の温度',.04,.8,.01)+slider('mind','memory','経験の件数',4,64,1)+slider('mind','vision','視野の半径',2,9,1)+'</div>'
  text+='<div class="row">'+[['mind','learn','学習全体'],['mind','online','毎ターン学習'],['mind','dream','夢の再学習'],['body','adapt','身体の慣れ'],...(a.feline?[['mind','watch','猫の観察学習']]:[]),...(a.circle?[['mind','confuse','目撃談での見間違い']]:[]),...(a.circle?.squad?[['mind','share','仲間への目撃共有']]:[])].map(([g,k,n])=>'<label><input type="checkbox" data-group="'+g+'" data-key="'+k+'" '+(a[g][k]!==false?'checked':'')+'>'+n+'</label>').join('')+'</div>'
  text+='<h3>ネットワーク構造</h3><label>隠れ層の幅　<select id="width">'+[8,12,24,40].map(n=>'<option '+(n===a.nn.q.a.length?'selected':'')+'>'+n+'</option>').join('')+'</select></label><p class="muted">幅を変えると、この個体の２つのNNと学習用の経験を初期化します。身体と場所の記憶は残ります。</p><div class="row"><button id="apply" class="primary">変更を適用</button></div>'
  show(a.name+'の研究室',text)
  $('content').querySelectorAll('input[type=range]').forEach(el=>el.oninput=()=>el.previousElementSibling.textContent=el.value)
  btn('apply',()=>{
    const n=+$('width').value
    if(a.nn.q.a.length!==n){
      if(!confirm('この個体のNNと学習用の経験を初期化しますか？'))return
      resizeBrain(hist.w,chosen,n)
    }
    $('content').querySelectorAll('[data-key]').forEach(el=>a[el.dataset.group][el.dataset.key]=el.type==='checkbox'?el.checked:+el.value)
    a.nn.buffer=a.nn.buffer.slice(-a.mind.memory)
    note(hist.w,'edit',a.name+'の実験条件を変更。',[a.id]);hist.mark();closePanel()
  })
}
function sceneTitle(p){
  if(p.kind==='miss')return '届かなかった手'
  if(p.kind==='body')return '触れ合いに慣れた日'
  if(p.kind!=='touch')return '初めてのキャッチ'
  if(p.by.length===2)return '初めて同時に触れた日'
  return hist.w.actors[p.by[0]].name+'から初めて触れた日'
}
function sceneCaption(p){
  if(p.kind==='miss')return p.event.text
  const {day,time}=clock(p.t)
  const a=hist.w.actors
  const parts=p.frames[p.frames.length-1]?.pairs.find(q=>q.cat===p.cat&&q.man===p.man)?.parts
  const who=p.kind==='body'?a[p.subject].name+'が慣れた':p.by.length===2?'ふたり同時':a[p.by[0]].name+'から'
  return day+'日目 '+time+'　'+who+(parts&&p.kind!=='body'?'・'+parts.map(z=>z==='cheek'?'頬':'背中').join('と'):'')
}
function pairPortrait(cat,man,recorded){
  return '<span class="faces">'+portrait(cat)+portrait(man)+
    (recorded?'<svg class="pairHeart" aria-hidden="true" viewBox="0 0 19 18"><use href="#heart" width="19" height="18"/></svg>':'')+'</span>'
}
function readers(){
  return '<div class="readers" role="group" aria-label="日記の視点">'+[null,...hist.w.actors].map((a,i)=>
    '<button data-reader="'+(i-1)+'" aria-pressed="'+(i-1===reader)+'">'+(a?portrait(a)+a.name:'町全体')+'</button>'
  ).join('')+'</div>'
}
function diaryName(){return reader<0?'町の観察日記':hist.w.actors[reader].name+'の日記'}
function misses(w){
  const rows=w.misses.map((p,i)=>{
    const e=p.event,line=diaryLine(e,reader)
    if(!line.known)return ''
    const a=e.frame.actors[p.man],d=clock(e.t)
    const title=reader<0?a.name+' と '+e.frame.actors[p.cat].name:line.label
    return '<button data-miss="'+i+'">'+portrait(a)+'<span>'+title+'<small>'+d.day+'日目 '+d.time+'　T '+p.t+'</small></span>›</button>'
  }).join('')
  return rows?'<h3>届かなかった手</h3><div class="naps misses">'+rows+'</div>':''
}
function naps(w){
  const rows=w.naps.map((e,i)=>{
    const line=diaryLine(e,reader)
    if(!line.known)return ''
    const a=e.frame.actors[e.ids[0]],date=clock(e.t)
    return '<button data-nap="'+i+'">'+portrait(a)+'<span>'+a.name+'のお昼寝<small>'+date.day+'日目 '+date.time+'　T '+e.t+'</small></span>›</button>'
  }).join('')
  return rows?'<h3>あの日のお昼寝</h3><div class="naps">'+rows+'</div>':''
}
// The selected event never changes with the reader. On another turn only
// show the current frame's clues, without giving away the eventual outcome.
function paintScene(e,f,title,caption,partner,zoom){
  const town=reader<0,atEvent=f.tick===e.t
  $('dtitle').textContent=town?title:diaryName()
  const teamCatch=atEvent&&['assist','tie','race'].includes(e.headline)
  const target=teamCatch&&e.headline==='race'?e.ids[1]:e.ids[0]??e.sleepers?.[0]??chosen
  // The other human is the source of a tip, not the cat in this encounter.
  if(teamCatch)partner=e.chase?.cat??f.pairs.find(p=>p.man===target&&e.ids.every(id=>f.pairs.some(v=>v.cat===p.cat&&v.man===id)))?.cat
  const actor=f.actors[target]?target:f.actors[partner]?partner:0
  const observed=f.actors[town?actor:reader]
  if(!observed){
    $('frame').innerHTML='<div class="note">このときはまだ町にいません。</div>'
    $('role').textContent='参加前';$('story').textContent='';$('clues').textContent=''
    $('point').textContent=clock(f.tick).time+'　T '+f.tick
    $('clipZoom').hidden=true
    return
  }
  const zone=town&&atEvent&&e.spot&&e.type==='edit'?area(e.spot):area(observed)
  $('point').textContent=(multi(f)?(observed.away?'外出先':districts[zone])+'　':'')+clock(f.tick).time+'　T '+f.tick
  $('identity').textContent=eventKey(e)
  $('frame').innerHTML=town?scene(f,actor,{zone:zoom?null:zone,names:true,zoom,focus:partner==null||!f.actors[partner]?[]:[actor,partner]}):personalStill(f,reader,zoom)
  const outside=observed.away
  $('clipZoom').hidden=!town&&!!outside
  $('clipZoom').textContent=zoom?'庭全体':outside?'外出先':'拡大'
  $('clipZoom').setAttribute?.('aria-pressed',String(zoom))
  if(town){
    $('role').textContent='町の記録'
    $('story').textContent=caption
    $('clues').textContent=''
    return
  }
  const line=atEvent?diaryLine({...e,frame:f},reader):{label:'このとき',text:labelOf(f.actors[reader])}
  $('role').textContent=line.label
  $('story').textContent=line.text
  $('clues').textContent=clues(f,reader)
}
function sceneHeader(){
  return readers()+'<div class="storyline"><span class="tag" id="role"></span><b id="story"></b><small id="identity"></small></div><div id="clues"></div><div class="sceneWindow"><div id="frame"></div><button id="clipZoom" aria-pressed="false">拡大</button></div>'
}
function momentsList(){
  const w=hist.w,clips=savedScenes(w)
  const rows=clips.map((p,i)=>{
    const a=w.actors[p.cat],b=w.actors[p.man],date=clock(p.t)
    if(reader>=0){
      const line=diaryLine(momentEvent(p),reader)
      if(!line.known)return ''
      return '<button class="event" data-moment="'+i+'"><time>'+date.day+'日 '+date.time+'</time><em>'+line.label+'</em><span>'+line.text+'</span><span>▶</span></button>'
    }
    return '<button class="moment" data-moment="'+i+'">'+pairPortrait(a,b,true)+
      '<span><strong>'+a.name+' と '+b.name+'</strong><small>'+date.day+'日目 '+date.time+'　T '+nfmt(p.t)+'</small></span>'+
      '<span class="momentTitle">'+sceneTitle(p)+'</span><span class="triangle">▶</span></button>'
  }).filter(Boolean)
  show(reader<0?'大切な場面':diaryName()+'　／　大切な場面',readers()+
    '<div class="row"><button id="toDiary">‹ 観察日記へ</button><small>古い順 ・ '+rows.length+'件 ・ 時間は停止中</small></div>'+
    (reader<0?'<p>猫から、人から、ふたり同時。それぞれの初キャッチと、相手に触れられることに慣れた瞬間を残します。</p>':'')+
    (rows.join('')||'<p class="note">この視点で見られる場面はまだありません。</p>'))
  changeReader=momentsList
  btn('toDiary',diary)
}
function album(w){
  const keys=pairKeys(w.actors)
  const cards=keys.map(key=>{
    const [cat,man]=key.split('-').map(i=>w.actors[i]),p=w.firsts[key]
    const name=cat.name+' と '+man.name
    const faces=pairPortrait(cat,man,!!p)
    const label=!p?'まだ触れ合っていません':sceneCaption(p)
    const body=faces+'<span><strong>'+name+'</strong><small>'+label+'</small></span>'
    if(!p)return '<div class="keepsake empty">'+body+'</div>'
    return '<button class="keepsake" data-clip="'+key+'" aria-label="'+name+'の初キャッチを再生">'+body+'<span class="triangle">▶</span></button>'
  })
  return '<div class="row"><h3>初めてのキャッチ</h3><span class="tag">'+Object.keys(w.firsts).length+' / '+keys.length+' 組が出会いました</span></div>'+
    '<div class="album">'+cards.join('')+'</div>'+
    '<button id="allMoments">大切な場面をすべて見る　'+savedScenes(w).length+'件　›</button>'+
    '<p class="muted">▶ で思い出を開けます。「直前から分岐」がある場面では、違う１手を試せます。終了前に世界を保存してください。</p>'
}
function experimentButton(e){
  return hist.canTry(e)?'<button id="whatIf" class="primary">直前から分岐</button>':''
}
function syncExperiment(e,atEvent){
  if(!hist.canTry(e))return
  $('whatIf').disabled=!atEvent||clipTimer!=null||!diaryLine(e,reader).known
  $('whatIf').textContent=reader<0?'直前から分岐':'町全体で分岐'
}
function watchClip(p,back=diary){
  if(!p?.frames.length)return
  const frames=p.frames,actors=frames[frames.length-1].actors
  const scroll=$('panel').open?$('panel').scrollTop:0
  const names=actors[p.cat].name+' と '+actors[p.man].name
  // Open paused at the encounter. Play rewinds the preserved lead-in.
  let i=frames.length-1,zoom=reader<0
  const event=momentEvent(p),partner=event.ids[1]
  show('', '<div class="clip">'+sceneHeader()+'<div class="row clipnav"><button id="prev">１手前</button><button class="primary" id="toggleClip">▶ 最初から再生</button><button id="next">１手後</button></div>'+
    '<div class="row stamp"><b id="point"></b><span class="tag" role="status" id="clipState">停止中</span><span id="distance"></span></div><div class="row"><button id="back">'+(back===momentsList?'大切な場面へ':'日記一覧')+'</button>'+(experimentButton(event)||'<small>再生専用 ・ 直前の状態なし</small>')+'</div></div>')
  function paint(){
    const f=frames[i],left=p.t-f.tick
    const story=p.kind==='miss'?(left?names+'　'+(f.actors[p.man]?labelOf(f.actors[p.man]):'参加前'):event.text):names+'　'+sceneCaption(p)
    paintScene(event,f,sceneTitle(p),story,partner,zoom)
    syncExperiment(event,!left)
    $('distance').textContent=left?left+'手前':reader>=0?'記録の時点':p.kind==='miss'?'手が届かなかった瞬間':p.kind==='body'?'身体が慣れた瞬間':p.kind==='touch'?'触れた瞬間':'初めて触れた瞬間'
    $('prev').disabled=i===0
    $('next').disabled=!left
    $('clipState').textContent=clipTimer!=null?'再生中':'停止中'
    $('toggleClip').textContent=clipTimer!=null?'一時停止':left?'▶ 再生':'▶ 最初から再生'
  }
  function move(delta){
    i=Math.min(frames.length-1,Math.max(0,i+delta))
    if(i===frames.length-1)stopClip()
    paint()
  }
  function play(){
    if(i===frames.length-1)i=0
    clipTimer=setInterval(()=>{if(!document.hidden)move(1)},560)
    paint()
  }
  btn('clipZoom',()=>{zoom=!zoom;paint()})
  changeReader=()=>{stopClip();zoom=false;paint()}
  btn('toggleClip',()=>{if(clipTimer==null)play();else{stopClip();paint()}})
  btn('prev',()=>{stopClip();move(-1)})
  btn('next',()=>{stopClip();move(1)})
  if(hist.canTry(event))btn('whatIf',()=>setupTrial(event,()=>watchClip(p,back)))
  btn('back',()=>{back();$('panel').scrollTop=scroll})
  paint()
}
let teamPerson=-1,teamTab=0
function openTeam(id=teamPerson,filter=teamTab){
  reader=-1;teamPerson=id;teamTab=filter
  show(id<0?'猫キャッチチーム':hist.w.actors[id].name+'のチーム',teamPage(hist.w,id,filter))
  btn('teamBack',()=>id<0?diary():openDay(displayTurn))
}
let newsTab=0,newsOrigin=false
function openNews(filter=newsTab){
  reader=-1;newsTab=filter
  show('うわさと約束',newsPage(hist.w,filter))
  btn('returnPost',()=>newsOrigin?openSocial(-1):diary())
}
let storyCat=-1,storyOrigin=-1
function openStories(filter=storyCat){
  reader=-1
  storyCat=filter
  show('猫たちのひとコマ','<button id="storyBack">‹ '+(storyOrigin<0?'観察日記':'交流')+'に戻る</button>'+felineAlbum(hist.w,filter))
  btn('storyBack',()=>storyOrigin<0?diary():openSocial(storyOrigin))
}
function diary(){
  const w=hist.w
  const visits=w.firstVisits.map((e,i)=>{
    if(reader>=0&&!diaryLine(e,reader).known)return ''
    const a=w.actors[e.ids[0]],d=clock(e.t)
    return '<button data-visit="'+i+'">'+portrait(a)+'<span>'+a.name+' → '+districts[area(e.spot)]+'<small>'+d.day+'日目 '+d.time+'　T '+e.t+'</small></span>›</button>'
  }).join('')
  const lifeLink=(visits?'<h3>はじめてのおじゃまします</h3><div class="naps">'+visits+'</div>':'')+'<button class="toLife" id="lifeLink">暮らしの日記　›</button>'
  if(reader>=0){
    const archived=new Set(w.events.filter(e=>sceneForEvent(w,e)).map(e=>e.n))
    const rows=personalDiary(w,reader).map(e=>entry(e,hist.earliest,archived.has(e.n)))
    show(diaryName(),readers()+'<p>自分の体験と、見たり聞いたりしたことを綴ります。</p>'+
      '<button id="allMoments">大切な場面を見る　›</button>'+lifeLink+misses(w)+naps(w)+
      '<h3>最近の記録</h3>'+(rows.join('')||'<p class="note">まだ記録がありません。</p>'))
    changeReader=diary
    btn('lifeLink',homeDiary)
    btn('allMoments',momentsList)
    return
  }
  const filter='<select aria-label="出来事を絞り込む" id="filter">'+['全員',...w.actors.map(a=>a.name)].map((n,i)=>'<option value="'+(i-1)+'" '+(diaryFilter===i-1?'selected':'')+'>'+n+'</option>').join('')+'</select>'
  const gardenTools=w.experiment||hist.archive?'<div class="gardenTools"><b>世界'+(w.branch+1)+'</b>'+
    (w.experiment?'<button id="trialLink">庭を比べる</button>':'')+
    (hist.archive?'<button id="swap">別の世界へ　›</button>':'')+'</div>':''
  show(diaryName(),readers()+gardenTools+
    (teamTown(w)?'<button id="teamStories">猫キャッチチーム　›</button>':'')+
    (newsTown(w)?'<button id="newsStories">うわさと約束　›</button>':'')+
    (catTown(w)?'<button id="catStories">猫たちのひとコマ　'+w.catAlbum.length+'件　›</button>':'')+album(w)+lifeLink+misses(w)+naps(w)+'<div class="row diarytools">'+filter+'<button id="split">いま分岐する</button></div>'+
    (hist.earliest===w.tick?'<p>通常の日記からの分岐は、第'+nfmt(w.tick)+'ターンが起点です。</p>':
    '<p>通常の日記から「この時点から分岐」を使えるのは、第'+nfmt(hist.earliest)+'〜'+nfmt(w.tick)+'ターンです。</p>')+
    (w.events.filter(e=>diaryFilter<0||e.ids.includes(diaryFilter)).map(e=>entry(e,hist.earliest,sceneForEvent(w,e))).join('')||'<p class="note">まだ記録がありません。</p>'))
  btn('lifeLink',homeDiary)
  btn('allMoments',momentsList)
  changeReader=diary
  if(teamTown(w))btn('teamStories',()=>openTeam(-1,0))
  if(newsTown(w))btn('newsStories',()=>{newsOrigin=false;openNews(0)})
  if(catTown(w))btn('catStories',()=>{storyOrigin=-1;openStories(-1)})
  $('filter').onchange=()=>{diaryFilter=+$('filter').value;diary()}
  btn('split',()=>fork(w.tick))
  if(w.experiment)btn('trialLink',()=>compareGardens())
  if(hist.archive)btn('swap',swapWorld)
}
function resetView(){
  if(!active())chosen=0
  studyResult=null;draft=studyDefaults();ui.manual=false
  previousFrame=null;lastEvents=null;ui.zone=null;ui.tool='';diaryFilter=-1;tabs()
}
function swapWorld(){
  hist.swap();resetView();closePanel(false);toast('世界'+(hist.w.branch+1)+'に戻りました。')
}
function allowFork(){
  return !hist.archive||confirm('現在の庭は残ります。比較用の世界'+(hist.archive.w.branch+1)+'を新しい分岐で置き換えますか？')
}
function fork(t){
  if(!allowFork())return
  hist.fork(t);resetView();closePanel(false);toast('新しい世界です。日記の「別の世界へ」で戻れます。')
}
function replay(e,back=diary){
  if(!e)return
  const saved=sceneForEvent(hist.w,e),past=e.t<hist.earliest
  if(past&&saved)return watchClip(saved)
  let t=e.t,f,zoom=reader<0&&(['assist','race','tie'].includes(e.headline)||isCatStory(e)&&!e.lesson||['touch','gesture','body','height','sleep','food','nest','spotted','depart','buy','wage'].includes(e.type))
  show('','<div class="clip">'+sceneHeader()+
    '<div class="row stamp">'+(past?'':'<button id="prev">前の１手</button>')+'<b id="point"></b><span class="tag">停止中</span>'+(past?'<small>保存した一場面</small>':'<button id="next">次の１手</button>')+'</div>'+
    '<div class="row"><button id="back">'+(back===diary?'日記一覧':back===openTeam?'チームへ':back===openNews?'うわさと約束へ':back===openStories?'ひとコマへ':'暮らしへ')+'</button>'+(saved?'<button id="savedClip">▶ 保存した場面</button>':'')+
    experimentButton(e)+(past?'':'<button id="branch">この時点から分岐</button>')+'</div></div>')
  function paint(){
    syncExperiment(e,t===e.t)
    paintScene(e,f,'観察日記　／　場面を見返す',e.text,e.type==='edit'||e.activity==='news'?null:e.ids[1],zoom)
    if(t===e.t&&e.lesson&&(reader<0||reader===e.ids[0]))$('story').textContent+='　'+lessonText(e.lesson)
    if(reader<0)$('clues').textContent=f.actors.map(a=>a.name+' · '+labelOf(a)).join('　')
    if(e.chase&&reader<0&&t===e.t)$('clues').textContent=chaseLine(e)
    if(e.letter&&t===e.t&&(reader<0||e.ids.includes(reader)))$('clues').textContent=trailLine(f,e,reader<0)
    if(saved)$('savedClip').hidden=reader>=0&&(t!==e.t||!diaryLine(e,reader).known)
  }
  function frame(){
    f=t===e.t?e.frame:captureFrame(hist.read(t))
    if(!past){
      // Edits at the same tick share a single branch point after the final edit.
      const laterEdit=t===e.t&&hist.w.events.some(other=>other.t===t&&other.n>e.n&&other.type==='edit')
      $('branch').textContent=laterEdit?'この手の編集後から分岐':'この時点から分岐'
      $('prev').disabled=t<=hist.earliest;$('next').disabled=t>=hist.w.tick
    }
    paint()
  }
  if(!past){
    btn('prev',()=>{t--;frame()});btn('next',()=>{t++;frame()})
    btn('branch',()=>fork(t))
  }
  if(hist.canTry(e))btn('whatIf',()=>setupTrial(e,()=>replay(e,back)))
  if(saved)btn('savedClip',()=>watchClip(saved))
  btn('back',()=>back())
  btn('clipZoom',()=>{zoom=!zoom;paint()})
  changeReader=()=>{zoom=false;paint()}
  frame()
}
// Choosing a condition only previews the fork. The live history changes on
// the explicit start button, never while browsing or returning to the album.
function setupTrial(e,back){
  const plan=hist.prepare(e),original=plan.after[0].frame
  const previous=reader
  reader=-1
  const pair=e.type==='touch'&&original.pairs.find(p=>p.cat===e.ids[0]&&p.man===e.ids[1])
  let id=pair?pair.by[pair.by.length-1]:e.type==='gesture'&&sceneForEvent(hist.w,e)?e.ids[1]:e.ids[0],change
  const date=clock(plan.base.tick)
  show('もしも、あのとき','<div class="setup"><div class="row"><b>世界'+(hist.w.branch+1)+'　'+date.day+'日目 '+date.time+'</b><span class="tag">T '+plan.base.tick+' から分岐</span></div>'+
    '<div class="preview"><div id="beforeMap"></div><div><small>元の庭の第'+nfmt(original.tick)+'ターン</small><h3 id="was"></h3><p id="outcome"></p></div></div>'+
    '<div class="pick"><label>誰の条件を変える？<select id="actorChoice">'+original.actors.map(a=>'<option value="'+a.id+'">'+a.name+'</option>').join('')+
    '</select></label><label>変えるのは１つだけ<select id="condition"></select></label></div>'+
    '<p id="effect" class="note"></p><div class="setupButtons"><button id="cancelTrial">場面に戻る</button><button id="freeTrial">直前の庭で止める</button>'+
    '<button id="startTrial" class="primary">１手試して比べる</button></div>'+
    '<p class="muted">元の庭は第'+nfmt(hist.w.tick)+'ターンのまま残ります。寝床を動かすなら、直前の庭で止めて「庭を編集」を使えます。</p></div>')
  function explain(){
    const v=$('condition').value
    change=/^[0-9]+$/.test(v)?+v:v
    const label=typeof change==='number'?'「'+specificAct(plan.base,plan.base.actors[id],change)+'」を選ぶのは次の１手だけです。その後はAIに戻ります。':
      change==='quiet'?'この帰宅の足音だけを変えます。反応するかは、聞いた個体に任せます。':
      change==='same'?'元と同じ入力で１手進めます。両方の庭で結果を確かめられます。':
      'これまでの経験は残り、変更はこの庭で続きます。行動は元と同じ方法で選びます。'
    $('effect').textContent=label
  }
  function renderOptions(){
    const a=plan.base.actors[id],act=original.actors[id].act
    $('beforeMap').innerHTML=still(plan.base,id)
    $('was').textContent=a.name+'　「'+specificAct(plan.base,a,act)+'」'
    $('outcome').textContent=pointStory(original,id)
    const options=choices(plan.base,a,true).filter(c=>c.k!==act).map(c=>[String(c.k),'１手だけ「'+specificAct(plan.base,a,c.k)+'」'])
    if(id===keeper&&footDue(plan.base))options.unshift(['quiet',original.foot?'足音を立てずに帰る':'足音を立てて帰る'])
    for(const [key,title,on] of [['adapt','身体の慣れ',a.body.adapt],['learn','学習',a.mind.learn],['dream','夢の再学習',a.mind.dream]]){
      options.push([key,title+(on?'を止める':'を有効にする')])
    }
    options.push(['same','変更せずに再現する'])
    $('condition').innerHTML=options.map(([value,title])=>'<option value="'+value+'">'+title+'</option>').join('')
    $('condition').value=options[0][0]
    explain()
  }
  function start(option){
    if(!allowFork())return
    hist.tryChange(plan,id,option)
    chosen=id;resetView();reopen=false
    if(option==='free'){
      closePanel(false);toast('分岐先で停止中です。編集したら「１手進む」で試せます。')
    }else{draw();compareGardens()}
  }
  $('actorChoice').value=String(id)
  $('actorChoice').onchange=()=>{id=+$('actorChoice').value;renderOptions()}
  $('condition').onchange=explain
  btn('cancelTrial',()=>{reader=previous;back()})
  btn('freeTrial',()=>start('free'))
  btn('startTrial',()=>start(change))
  renderOptions()
}
function pointStory(f,id){
  const a=f.actors[id],pair=f.pairs.find(p=>id===p.cat||id===p.man)
  if(a.away)return a.name+'は'+(a.act===14?(a.id===3?'おやつを買った。':'ベッドを買った。'):a.act===15?'買わずに帰った。':a.away==='road'&&f.foot?'門の前で足音を立てた。':labelOf(a)+'。')
  if(a.act===17)return a.name+'が帰ってきた。'
  if(!pair&&a.gesture?.result==='miss')return a.name+'の手は届かなかった。'
  if(!pair&&a.gesture?.result==='avoid')return f.actors[a.gesture.peer].name+'が'+a.name+'の手をかわした。'
  if(!pair&&a.act===10)return a.name+(a.gesture?'は手を引いた。':'は立ち上がった。')
  if(a.act>=18)return a.name+'　'+actionName(a,a.act)
  if(!pair)return a.name+'は'+['その場で待機。','北へ。','東へ。','南へ。','西へ。','手が届かなかった。','食事中。','お昼寝中。','しゃがんだ。','手を伸ばした。','姿勢を戻した。','手が届かなかった。','身をかわした。'][a.act]
  const cat=f.actors[pair.cat].name,man=f.actors[pair.man].name
  if(pair.by.length===2)return cat+'と'+man+'が同時にタッチ。'
  return pair.by[0]===pair.cat?cat+'から'+man+'にすりすり。':man+'が'+cat+(pair.parts.includes('back')?'の背中':'の頬')+'をなでなで。'
}
function compareGardens(){
  const x=hist.w.experiment
  if(!x)return
  const last=()=>Math.min(x.reference.length,x.trial.length)-1
  let i=last()
  const canReturn=hist.archive?.w.branch===x.parent
  const card=(s,title)=>'<div class="garden '+s+'"><div class="row"><b>'+title+'</b><small id="'+s+'Count"></small></div>'+
    '<div id="'+s+'Map"></div><strong id="'+s+'Story"></strong><div id="'+s+'Details" class="details"></div></div>'
  show('ふたつの庭を比べる','<div class="comparison">'+readers()+'<div id="changeSummary"></div>'+
    '<div class="gardens">'+card('source','元の庭　世界'+(x.parent+1))+card('trial','分岐先　世界'+(hist.w.branch+1))+'</div>'+
    '<div class="comparisonNav"><button id="comparePrev">１手前</button><b id="elapsed"></b><button id="compareNext"></button></div>'+
    '<small id="comparisonHint"></small><div class="row compareButtons">'+(canReturn?'<button id="returnSource">元の庭に戻る</button>':'')+
    '<button id="keepTrial" class="primary">分岐先の庭へ</button></div></div>')
  $('panel').classList.toggle('wide',true)
  function paintSide(s,points){
    const p=points[i],f=p.frame,actor=reader<0?x.focus:reader,a=f.actors[actor]
    if(!a){
      for(const key of ['Map','Count','Story','Details'])$(s+key).textContent=key==='Story'?'このときはまだ町にいません。':''
      return
    }
    $(s+'Map').innerHTML=reader<0?still(f,actor):personalStill(f,reader)
    $(s+'Count').textContent=reader<0?'キャッチ ＋'+(p.total-points[0].total):a.name
    const contact=f.pairs.find(q=>actor===q.man||actor===q.cat)
    const own=contact?diaryLine({type:'touch',frame:f,ids:[contact.cat,contact.man]},actor).text:labelOf(a)
    $(s+'Story').textContent=reader<0?pointStory(f,actor):own
    $(s+'Details').textContent=reader<0?a.name+'　'+labelOf(a)+'　／　接触の報酬 '+signed(p.joy[actor]):clues(f,reader)
  }
  function paint(){
    const t=x.start+i,atEnd=i===last(),d=clock(t)
    const changes=x.changes.filter(c=>c.t<=t)
    const edit=changes[changes.length-1]
    $('changeSummary').textContent=reader<0?x.label+(edit?'　／　'+edit.text+(edit.spot?' ('+edit.spot.x+', '+edit.spot.y+')':''):''):diaryName()+'から見た同じ１手'
    paintSide('source',x.reference);paintSide('trial',x.trial)
    $('elapsed').textContent=d.day+'日目 '+d.time+'　T '+t+'　＋'+i+'手'
    $('comparePrev').disabled=i===0
    $('compareNext').disabled=atEnd&&i+1>=x.reference.length
    $('compareNext').textContent=!atEnd?'１手後':i+1<x.reference.length?'分岐先を１手進める':'比較はここまで'
    $('comparisonHint').textContent='元の庭の記録は分岐から'+(x.reference.length-1)+'手分。'+
      (hist.w.tick>t?'分岐先の現在は第'+nfmt(hist.w.tick)+'ターンです。':'元の庭の時間と学習は止まっています。')
  }
  btn('comparePrev',()=>{if(i>0)i--;paint()})
  btn('compareNext',()=>{
    if(i===last()&&i+1<x.reference.length){hist.advance();draw()}
    if(i<last())i++
    paint()
  })
  changeReader=paint
  if(canReturn)btn('returnSource',swapWorld)
  btn('keepTrial',()=>closePanel(false))
  paint()
}
btn('compare',()=>compareGardens())

btn('log',diary);btn('alllog',diary)
let fastTimer=null
function stopFast(){clearInterval(fastTimer);fastTimer=null}
let displayTurn=null
function openDay(t=null){
  stopFast();reader=-1
  const w=hist.w,person=active(),d=personDay(w,chosen,t)
  displayTurn=d.at
  show(person.name+'の暮らし',d.html+(multi(w)?destinations(w,chosen):'')+(editable(w)&&!ui.tool?profileLink(w,person):''))
  if(editable(w)&&!ui.tool)btn('residentEdit',()=>editMember(chosen,person.cat))
  if(person.circle?.squad)btn('dayTeam',()=>openTeam(chosen,0))
  if(w.home.tier>=4)btn('relations',()=>openSocial(chosen))
  if(w.home.tier>=3)btn('routine',openRoutine)
  btn('dayBack',()=>openDay(d.prev))
  btn('dayForward',()=>openDay(d.next))
  btn('dayPick',()=>openDay(d.pick))
  btn('dayDiary',()=>{reader=chosen;diary()})
  if(person.cat&&w.home.tier>=2)btn('dayFinance',openBook)
  if(chosen===keeper||w.home.tier&&!person.cat){
    btn('dayFinance',()=>w.home.tier?openBook():openHome(1))
    if(chosen<5)btn('toShop',()=>skipTo(true,()=>openDay(),chosen))
  }
  btn('toNight',()=>skipTo(false,()=>openDay()))
}
function openSocial(id){
  const w=hist.w
  show(id<0?'町全体の掲示板':w.actors[id].name+'の交流',personTabs(w,id)+socialPage(w,id))
  btn('backDay',()=>openDay(displayTurn))
  if(id<0&&newsTown(w))btn('townStories',()=>{newsOrigin=true;openNews(0)})
  if(w.actors[id]?.feline)btn('myStories',()=>{storyOrigin=id;openStories(id)})
  if(w.actors[id]?.cat&&w.coNap)btn('pairedNap',()=>{
    const e=w.coNap,at=clock(e.t)
    show('初めて並んでお昼寝','<div class="row"><button id="backPair">‹ 交流に戻る</button><b>'+at.day+'日目　'+at.time+'　·　T '+nfmt(e.t)+'</b></div><div class="pairedView">'+still(e.frame,e.sleepers[0],e.sleepers[1],true)+'</div><small>庭全体の記録　／　停止中</small>')
    btn('backPair',()=>openSocial(id))
  })
}
function openRoutine(){
  const w=hist.w
  show(active().name+'の生活習慣',personTabs(w,chosen)+'<div class="row"><button id="backDay">‹ 暮らしに戻る</button><b>'+clock(w.tick).day+'日目　'+clock(w.tick).time+'</b><button class="primary" id="nextDay">翌日の同じ時刻へ</button></div>'+routinePage(w,active()))
  btn('backDay',()=>openDay(displayTurn))
  btn('nextDay',()=>skipTo(false,openRoutine,keeper,true))
}
function openBook(){
  const w=hist.w
  show(active().name+(active().cat?'の散歩地図':'の手帳'),personTabs(w,chosen)+'<button id="backDay">‹ 暮らしに戻る</button>'+(active().cat?rangePage(w,active()):notebookPage(w,active())))
  btn('backDay',()=>openDay(displayTurn))
}
function openHome(tab=0){
  stopFast();reader=-1
  show(tab?hist.w.actors[keeper].name+'の家計簿':multi(hist.w)?'田中家の寝床':'庭全体の寝床',personTabs(hist.w,tab?keeper:-1)+homePage(hist.w,tab))
  btn('homeBeds',()=>openHome())
  btn('homeMoney',()=>{select(keeper);openHome(1)})
  btn('homeDiary',homeDiary)
  btn('toNight',()=>skipTo(false))
  btn('toShop',()=>skipTo(true))
}
function homeDiary(){
  show(reader<0?'暮らしの日記':diaryName()+'　／　暮らし',readers()+
    '<div class="row"><button id="toHome">町の家計と寝床</button><button id="toDiary">観察日記へ</button></div>'+
    '<p class="muted">最初の出勤や帰宅、ベッドごとの買い物と昼寝。名前を押すと、それぞれが体験した場面を読めます。</p>'+lifeEntries(hist.w,reader))
  changeReader=homeDiary
  btn('toHome',()=>openHome())
  btn('toDiary',diary)
}
function skipTo(shop,finish=()=>openHome(),buyer=keeper,fullDay=false){
  const w=hist.w,start=w.tick,end=fullDay?start+dayTurns:shop?start+dayTurns*(w.home.tier?2:1):nightAt(start)
  reopen=false
  show(fullDay?'翌日の同じ時刻へ':shop?'お店に着くまで':'夜の19:30まで','<div class="fast"><b id="skipClock"></b><progress id="skipMeter"></progress><p>１手ずつ、全員が行動して学習しています。</p><button id="stopFast">ここで止める</button></div>')
  const stop=()=>{
    stopFast();displayTurn=null;previousFrame=null;draw();finish()
  }
  btn('stopFast',stop)
  function run(){
    if(document.hidden)return
    for(let n=0;n<16;n++){
      if(!shop||w.actors[buyer].away!=='shop')hist.advance()
      if(shop&&w.actors[buyer].away==='shop'){
        stopFast();chosen=buyer;ui.zone=null;ui.zoom=true;ui.manual=true;tabs();previousFrame=null
        closePanel(false);toast('お店に着きました。買い物を選ぶか、AIに戻せます。');return
      }
      if(w.tick>=end){stop();if(shop)toast('お店には立ち寄りませんでした。');return}
    }
    const stamp=clock(w.tick)
    $('skipClock').textContent=stamp.day+'日目　'+stamp.time+'　／　'+nfmt(w.tick-start)+'手経過'
    $('skipMeter').max=end-start;$('skipMeter').value=w.tick-start
  }
  fastTimer=setInterval(run,10)
}
btn('life',()=>openDay())
btn('sharedBeds',()=>{displayTurn=null;openHome()})
btn('help',()=>show('遊び方',(teamTown(hist.w)?'<h3>猫キャッチチーム</h3><p>「観察日記 → 猫キャッチチーム」で、仲間の目撃がキャッチにつながった場面を見返せます。同じ色の足元の旗が仲間の印。人を選んだときは「暮らし → チーム」へ。自分で操作する場合は宛先を選んで「チームに誘う」から始めます。</p>':'')+(newsTown(hist.w)?'<h3>うわさと約束</h3><p>「観察日記」から、町に広まった話と実際の目撃を見比べられます。人の「暮らし」→「交流・掲示板」では本人の情報と信頼を確認できます。手動では宛先を選んで、目撃談を教えたり路地に誘ったりできます。返事は14手以内。約束したら36手以内に「路地に出る」で移動し、「待ち合わせへ」で中央の旗に近づきます。</p>':'')+(catTown(hist.w)?'<h3>猫たちのひとコマ</h3><p>観察日記で猫たちの初めての場面を開けます。遊びのお誘いに応じられるのは次の５手。相手のすぐそばで毛づくろいをしたり、寝床を譲ったりもできます。ほかの猫を見て学んだことは、猫を選んで「暮らし」→「交流」へ。</p>':'')+(editable(hist.w)?'<h3>町の仲間たち</h3><p>「住民帳」で猫や人を迎えたり、プロフィールを編集したりできます。飼い主と世話役は、そばにいる猫にごはんを分けられます。食べてもらえた回数は住民帳に残ります。</p>':'')+'<h3>路地のある町</h3><p>「追跡」は選んだ子についていきます。家や路地のボタンでカメラを固定し、「町全体」で３か所を同時に見られます。顔を押すと追跡に戻ります。「出入り」で訪問を許可できます。</p><p>「自分で操作」では、どのマスからでも１手で路地へ、次の１手で許可された家へ行けます。手を伸ばしているときは先に引きましょう。入口がふさがっていたり、行き先が重なったりすると移動は失敗します。家ごとに視野、足音、匂いが分かれています。家と路地はそれぞれ編集できます。</p><h3>みんなの交流</h3><p>猫や人を選んで「暮らし」から「交流」を開きます。人は猫の目撃を投稿する、内緒にする、投稿を読む、猫はまばたきであいさつすることを選べます。隣で眠ったら、猫の「交流」から「初めて並んでお昼寝」を見返せます。掲示板は「庭全体」で全員の投稿、「名前」で本人が読んだ投稿と自分の投稿を表示します。手動や「音・匂い」では、読んだ目撃談の場所に「？」が付きます。</p><h3>生活習慣</h3><p>暮らしの「生活習慣」で昨日と今日の居場所を比べます。「翌日の同じ時刻へ」は3,600手ぶんの行動と学習を進めます。途中で止められます。</p><h3>猫の散歩道</h3><p>猫の「暮らし」から「散歩地図」を開きます。黄色の丸は滞在時間、白い点線は最近の道順です。左の器はかつお、右はささみ。日だまりは朝から夕方にかけて右に移ります。身づくろいや日向ぼっこを手動でも選べます。</p><h3>ふたりの仕事</h3><p>人を選んで「暮らし」から「手帳と家計簿」を開くと、仕事や趣味の場面を振り返れます。田中さんはベッド、佐藤さんはおやつを買えます。仕事や休日、財布は別々です。保存・読込から新しい庭の設定を変えられます。</p><h3>田中さんの留守に</h3><p>猫か人を選んで、名前の横の「暮らし」を押してください。上の絵は記録した時刻、下の数字は今朝８時から現在までの集計です。別の子に切り替えても絵の時刻は同じです。「庭全体」では留守中も含めた寝床の利用回数がわかります。「次のお店まで進める」では店頭で手動に切り替わり、１手の買い物を選べます。庭に戻すには「AIに戻す」を押します。</p><h3>まずは眺める</h3><p>猫も人もそれぞれ学びます。「拡大」を押すと、選んだ子や人の仕草を近くで追いかけられます。思い出では「庭全体」と「拡大」を切り替えられます。猫と人が触れ合うと１キャッチ。続けて触れている間は１回と数えます。</p><h3>触れてみる</h3><p>好きな個体を選び「自分で操作」。十字キーで上下左右に歩きます。人は猫の隣で「手を伸ばす」。次の手で背中か頬を撫でるか、待つか、手を引きます。先にしゃがむと猫は驚きにくくなります。</p><p>猫は人の隣で「頬を寄せる」。人が手を伸ばしたら身をかわすこともできます。驚いても次の行動は自由です。「届かなかった手」に、人ごとに最初の空振りを残します。</p><p>食べ物の隣で「食べる」、どこでも「眠る」。１手ごとにほかの猫や人も動きます。選択した行動の結果はその個体の経験になります。AIに戻すと自動で進みます。</p><h3>実験する</h3><p>観察日記で世界を分岐してから「庭を編集」で物を置いたり、研究室で身体の慣れや将来の重みを変えたりできます。「音・匂い」で足音の方向は♪、餌は点線、残り香は紫の波線で表示します。猫は踏み台を経由して塀に登れます。塀の上は見晴らしがよく、人の手が届きません。植木鉢は視線を遮り、段ボールに入った猫は遠くから見えません。</p><p>「夢の記録」では最後に再学習した記憶を見られます。「学習全体」を止めると夢での更新も止まります。「毎ターン学習」を止めて夢だけで学習させることもできます。</p><h3>同じ場面を読み比べる</h3><p>観察日記で「町全体」や名前を選ぶと、その視点で知っていることが並びます。「あの日のお昼寝」には、少なくとも１人が見逃した最初のお昼寝を猫ごとに残します。場面を開いたまま名前を切り替えると、そのときの視野や音、匂い、記憶を比べられます。表示中は世界も学習も止まります。</p><h3>もしも、あのとき</h3><p>「路地のある町」では各ペアの初キャッチ、最初のベッド購入と門の足音の直前を長期保存します。ほかの思い出にも直前の記録がある間は、「直前から分岐」を押すと、１手前に戻り、１人か１匹の行動や設定を１つ変えて試せます。「庭を比べる」で、元の庭に残っている最大16手と同じ時点を並べます。自分で庭を編集するときは「直前の庭で止める」を使ってください。元の庭は「別の世界へ」で開けます。</p><h3>比較実験</h3><p>初期の庭か、いまの庭のコピーを選び、猫と人の設定を２通り試します。個体・ターン・用途ごとに抽選値をそろえます。シードの行を開くと、選んだふたりの行動や位置に最初の違いが出た手を見比べられます。結果はCSVに保存できます。</p><h3>中断する</h3><p>「保存・読込」から現在の世界を書き出せます。「観察日記」の「大切な場面をすべて見る」で猫から、人から、ふたり同時の初キャッチと、身体が接触に慣れた瞬間を見返せます。思い出はハートが出た瞬間で止まります。「最初から再生」で出会う前から見返せます。「１手前」で少しずつ戻ることもできます。日記の右に ▶ がある場面は、巻き戻しの期限が過ぎても再生できます。通常の巻き戻しは最大320ターン、比較できる世界は２つ。終了前に残したい世界をそれぞれ保存してください。</p>'))
function defaultName(){
  return 'engawa-W'+(hist.w.branch+1)+'-T'+hist.w.tick+'-'+new Date().toISOString().replace(/[-:.TZ]/g,'')
}
function download(){
  const name=$('savename').value.trim().replace(/\.json$/i,'').replace(/[\\/:*?"<>|]/g,'-')||defaultName()
  saveBlob(name+'.json',new Blob([JSON.stringify(hist.w)],{type:'application/json'}))
}
function saveBlob(name,b){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(b);a.download=name
  $('panel').appendChild(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
btn('file',()=>{
  const n=savedScenes(hist.w).length+hist.w.misses.length+hist.w.naps.length+hist.w.firstVisits.length+new Set(hist.w.newsAlbum.map(e=>e.n)).size+hist.w.catAlbum.length+(hist.w.coNap?1:0)
  const w=hist.w
  const seedLabel='初期シード '+w.seed
  show('世界を保存・読込','<div class="row"><b>世界'+(w.branch+1)+' ・ 第'+nfmt(w.tick)+'ターン</b><span class="tag">'+seedLabel+'</span></div>'+
    '<p>この庭の学習状態と日記、思い出'+n+'件、分岐用の記録'+w.origins.length+'件を保存します。２つの庭を残すにはそれぞれ別名で保存してください。</p>'+
    '<label for="savename">保存名</label><div class="row saveas"><input type="text" id="savename" maxlength="70" value="'+defaultName()+'"><span>.json</span><button id="export" class="primary">JSONに保存</button></div>'+
    '<div class="row loadGarden"><button id="load">JSONを読み込む</button><small>v0.6.5の庭で保存したJSONを開けます。</small></div>'+
    '<h3>新しい庭の設定</h3><label>暮らし　<select id="gardenMode">'+stages.map((name,i)=>'<option value="'+i+'">'+name+'</option>').join('')+'</select></label><div class="seedRow"><input type="text" inputmode="numeric" aria-label="初期シード" id="gardenSeed"><button id="new" class="primary">このシードで開始</button></div>'+
    '<p class="muted">0〜4294967295。新しい庭の既定値は447です。読込と新規作成で、現在の庭と分岐先を置き換えます。</p>'+
    '<div class="row"><button id="random">ランダムで開始</button></div>')
  $('gardenSeed').value=String(w.seed)
  $('gardenMode').value=String(w.home.tier)
  btn('export',download)
  btn('load',()=>$('upload').click())
  btn('new',()=>{
    let seeds
    try{seeds=parseSeeds($('gardenSeed').value)}catch(e){alert(e.message);return}
    if(seeds.length!==1){alert('庭を作るときはシードを１つだけ指定してください。');return}
    replaceWorld(create(seeds[0],+$('gardenMode').value))
  })
  btn('random',()=>replaceWorld(create(Math.floor(Math.random()*4294967296),+$('gardenMode').value)))
})
function replaceWorld(w){
  if(!confirm('現在の世界と比較用の世界を置き換えますか？'))return
  studyResult=null;draft=studyDefaults();ui.zone=null;ui.zoom=false
  hist=new History(w);previousFrame=null;lastEvents=null;ui.manual=false;ui.tool='';chosen=0;diaryFilter=-1;tabs();closePanel(false)
}
$('upload').onchange=async()=>{
  try{
    const file=$('upload').files[0]
    if(!file)return
    if(file.size>saveLimit)throw Error()
    const w=loadWorld(await file.text())
    if(!$('panel').open||!$('load'))return
    scene(w,0);w.events.forEach(e=>entry(e,0))
    replaceWorld(w)
  }catch(e){alert(e instanceof UnsupportedGarden?e.message:'読み込めませんでした。元の世界を保持しています。縁側日和の保存JSONを指定してください。')}
  finally{$('upload').value=''}
}
let studyTimer=null,studyResult=null,draft=studyDefaults()
function stopStudy(){clearInterval(studyTimer);studyTimer=null}
function studySetup(){
  const w=hist.w
  reader=-1
  if(w.home.custom)draft.source='current'
  show('比較実験',studyForm(w.actors,studyResult))
  $('panel').classList.toggle('wide',true)
  $('studySource').disabled=!!w.home.custom
  const fields={studyMan:'man',studyCat:'cat',studyTurns:'turns',studySource:'source'}
  for(const [name,key] of Object.entries(fields)){
    $(name).value=String(draft[key])
    $(name).onchange=()=>{draft[key]=key==='source'?$(name).value:+$(name).value;refresh()}
  }
  $('studySeeds').value=draft.seeds.join(', ')
  if(catTown(w))btn('watchOnly',()=>{
    draft.A[0].online=true
    draft.A[0].watch=true
    draft.B=draft.A.map(v=>({...v}))
    draft.B[0].watch=false
    syncFields();refresh()
  })
  if(teamTown(w))btn('shareOnly',()=>{
    draft.A[1].share=true
    draft.B=draft.A.map(v=>({...v}))
    draft.B[1].share=false
    syncFields();refresh()
  })
  if(newsTown(w))btn('confuseOnly',()=>{
    draft.A[1].confuse=true
    draft.B=draft.A.map(v=>({...v}))
    draft.B[1].confuse=false
    syncFields();refresh()
  })
  function syncFields(){
    for(const side of ['A','B'])for(let i=0;i<2;i++)for(const k of Object.keys(!i&&catTown(w)?{...switches,watch:true}:i&&newsTown(w)?{...switches,confuse:true,...(teamTown(w)?{share:true}:{})}:switches)){
      const field=$(side+i+k)
      field.checked=draft[side][i][k]
      field.onchange=()=>{draft[side][i][k]=field.checked;refresh()}
    }
  }
  syncFields()
  function refresh(){
    const labels=studySubjects(w.actors,draft)
    for(const side of ['A','B'])labels.forEach((html,i)=>$('subject'+side+i).innerHTML=html)
    $('differences').textContent=studyChange(w.actors,draft)
    $('startNote').textContent=draft.source==='fresh'?'シードごとに初期の庭を２つ用意します。今の庭は停止したままです。':
      (w.home.custom?'住民を編集した町は現在の状態から比較します。':'')+'T '+nfmt(w.tick)+' の身体・記憶・NNをコピーし、下の設定とシードで続きを試します。'
    $('studyPlan').textContent='同じシードのAとBに同じ抽選値を使います。'
  }
  refresh()
  if(studyResult)btn('studyLast',studyResults)
  btn('studyStart',()=>{
    try{draft.seeds=parseSeeds($('studySeeds').value)}catch(e){$('studyError').textContent=e.message;return}
    launchStudy(JSON.parse(JSON.stringify(draft)))
  })
}
function launchStudy(config){
  const w=hist.w,total=config.seeds.length*config.turns
  const result={config,start:config.source==='current'?w.tick:0,branch:config.source==='current'?w.branch:null,rows:[]}
  const batch=runStudy(w,config)
  show('比較実験　／　実行中','<div class="running">'+pairPortrait(w.actors[config.cat],w.actors[config.man],false)+
    '<h3 id="progressTitle"></h3><progress id="progress" max="'+total+'" value="0"></progress><p id="progressNote"></p>'+
    '<button id="abortStudy">中止して条件に戻る</button></div>')
  let done=0
  function progress(){
    const i=Math.min(config.seeds.length-1,Math.floor(done/config.turns))
    $('progressTitle').textContent='シード '+config.seeds[i]+'　（'+(i+1)+' / '+config.seeds.length+'）'
    $('progress').value=done
    $('progressNote').textContent='両方の庭で '+nfmt(done)+' / '+nfmt(total)+' 手を計算'
  }
  progress()
  btn('abortStudy',()=>{stopStudy();studySetup()})
  studyTimer=setInterval(()=>{
    if(document.hidden)return
    const start=Date.now()
    for(let n=0;n<24;n++){
      const item=batch.next()
      if(item.done){
        stopStudy();studyResult=result;studyResults();return
      }
      done++
      if(item.value)result.rows.push(item.value)
      if(Date.now()-start>=22)break
    }
    progress()
  },12)
}
function studyResults(){
  reader=-1
  const result=studyResult
  show('比較実験　／　結果',studyReport(result))
  $('panel').classList.toggle('wide',true)
  btn('studyEdit',studySetup)
  btn('studyCSV',()=>saveBlob('engawa-experiment-T'+result.start+'-'+result.config.seeds[0]+'.csv',
    new Blob([studyCSV(result)],{type:'text/csv;charset=utf-8'})))
  result.rows.forEach((r,i)=>btn('inspectSeed'+i,()=>{
    const scroll=$('panel').scrollTop
    let index=r.index
    show('比較実験　／　庭を比べる','<div class="comparison">'+readers()+'<div id="studyScene"></div><div class="row"><button id="studyPrev">１手前</button><button id="studyBack">結果に戻る</button><button id="studyNext">１手後</button></div></div>')
    $('panel').classList.toggle('wide',true)
    changeReader=()=>{
      $('studyScene').innerHTML=studyFrame(r,reader,index)
      $('studyPrev').disabled=index===0
      $('studyNext').disabled=index===r.frames.length-1
    }
    btn('studyPrev',()=>{if(index>0)index--;changeReader()})
    btn('studyNext',()=>{if(index<r.frames.length-1)index++;changeReader()})
    changeReader()
    btn('studyBack',()=>{studyResults();$('panel').scrollTop=scroll})
  }))
}
btn('study',()=>studyResult?studyResults():studySetup())

tabs();draw();schedule()
