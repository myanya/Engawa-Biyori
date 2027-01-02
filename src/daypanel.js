import {area,multi,whereabouts} from './district.js'
import {purse} from './town.js'
import {workSummary} from './notebook.js'
import {clock,captureFrame} from './sim.js'
import {outOfHouse,keeper,bedNames,awayLabels,dayTurns} from './life.js'
import {startDay,dayOK} from './daybook.js'
import {scheduleText,nightAt} from './homeview.js'
import {portrait,personalStill,nfmt,labelOf} from './view.js'
import {diaryLine} from './diary.js'
const dayPlaces=[...bedNames.map(x=>x+'のベッド'),'緑のベッド','段ボール','塀の上','踏み台','縁側','庭の地面','路地']
const segmentNames=['外出','睡眠','ふれあい','移動','その他']
const stat=(label,n,unit='回')=>'<div><span>'+label+'</span><b>'+nfmt(n)+'</b><small>'+unit+'</small></div>'
export function personTabs(w,id){
  return '<div class="readers dayPeople" role="group" aria-label="暮らしを見比べる">'+w.actors.map(a=>
    '<button data-day-person="'+a.id+'" aria-pressed="'+(id===a.id)+'">'+portrait(a)+a.name+'</button>').join('')+
    '<button data-day-person="-1" aria-pressed="'+(id<0)+'">庭全体</button></div>'
}
export function timelineFor(w){
  const today=w.tick-w.tick%dayTurns
  // Keep one observation time for all four panels. Only actual stored
  // moments can be visited. No new counterfactual events are fabricated.
  const points=new Map()
  if(dayOK(w.daybook,w.tick)){
    for(const s of w.daybook.scenes)points.set(s.frame.tick,s.frame)
    for(const f of w.daybook.photos)points.set(f.tick,f)
    const nap=w.daybook.nap
    if(nap)points.set(nap.tick,nap)
  }
  for(const p of Object.values(w.firsts))if(p.t>=today)points.set(p.t,p.frames[p.frames.length-1])
  for(const e of [...w.naps,...w.homeLog])if(e.t>=today)points.set(e.t,e.frame)
  points.set(w.tick,captureFrame(w))
  return [...points.values()].sort((a,b)=>a.tick-b.tick)
}
function sampleTitle(f,id){
  const a=f.actors[id]
  if(a.away)return awayLabels[a.away]
  const bed=f.items.find(o=>o.type==='bed'&&o.x===a.x&&o.y===a.y)
  if(a.act===7)return (bed?dayPlaces[bed.bed??3]:area(a)===1?'路地':a.y<2?'縁側':'庭')+'でお昼寝'
  return labelOf(a)
}
function relativeStory(w,f,id){
  const a=f.actors[id],o=f.senses[id]
  const moment=w.daybook.scenes.find(s=>s.id===id&&s.frame.tick===f.tick)
  if(moment?.text)return moment.text
  const event=w.homeLog.find(e=>e.t===f.tick&&diaryLine(e,id).known)
  if(event)return diaryLine(event,id).text
  if(a.away)return '庭の様子はここからはわかりません。'
  if(a.act===7)return a.cat?'目を閉じて、すやすや。':'ひと休みしています。'
  if(o.seen.length)return '見えている相手　'+o.seen.map(n=>f.actors[n].name).join('、')
  if(o.heard.length)return '足音が聞こえます。'
  return '周りにほかの姿は見えません。'
}
function timeBar(w,r,day){
  const total=w.tick-(r.joined??day.start)
  if(!total)return '<div class="startDay">ここから一日を記録します。夜まで進めても、途中で止められます。</div>'
  const pieces=r.time.map((n,i)=>({n,i,p:Math.round(n/total*100)})).filter(s=>s.n>0)
  const line=pieces.map(s=>'<i class="seg'+s.i+'" style="flex:'+s.n+'"></i>').join('')
  const keys=pieces.map(s=>'<span><i class="seg'+s.i+'"></i>'+segmentNames[s.i]+' '+(s.p?s.p+'%':'1%未満')+'</span>').join('')
  return '<div class="dayMeter" role="img" aria-label="行動に費やした手数の割合">'+line+'</div><div class="dayKeys">'+keys+'</div>'
}
function personalNote(w,r,a){
  if(a.cat){
    let rows=r.beds.map((n,i)=>({n,i})).filter(s=>s.n).sort((a,b)=>b.n-a.n)
    const top=rows.slice(0,3).map(s=>dayPlaces[s.i]+' '+s.n+'回')
    return '<b>眠った場所</b><span>'+(top.join('　')||'まだ眠っていません')+(rows.length>3?'　ほか':'')+'</span>'
  }
  if(a.id===keeper){
    const seen=w.home.beds.map((b,i)=>bedNames[i]+' '+b.seen+'回')
    return '<b>見かけた昼寝</b><span>'+(seen.length?seen.join('　')+'（累計）':'買ったベッドでの目撃はまだありません')+'</span>'
  }
  const unknown=r.contacts-r.partners.reduce((s,n)=>s+n,0)
  return '<b>ふれあった相手</b><span>'+w.actors.filter(a=>a.cat).map(a=>a.name+' '+r.partners[a.id]+'回').join('　')+
    (unknown?'　相手不明 '+unknown+'回':'')+'</span>'
}
export function personDay(w,id,point){
  const day=dayOK(w.daybook,w.tick)?w.daybook:startDay(w.tick,w.actors.length)
  const a=w.actors[id],r=day.people[id],stamp=clock(w.tick)
  const times=timelineFor(w),index=times.findIndex(f=>f.tick===point)
  const i=index<0?times.length-1:index,f=times[i],now=f.tick===w.tick
  const memo=day.nap?{t:day.nap.tick}:w.homeLog.find(e=>e.type==='nest'&&outOfHouse(e.frame.actors[keeper])&&e.t>=w.tick-w.tick%dayTurns)
  const when=clock(f.tick).time
  const picture=!f.actors[id]?'<div class="note">この時刻はまだ町にいません。第'+nfmt(a.joined)+'ターンから参加しました。'+
    '<div class="dayPaging"><button id="dayBack" '+(!i?'disabled':'')+'>‹</button><button id="dayPick">いまに戻る</button><button id="dayForward">›</button></div></div>':'<div class="dayPhoto"><div class="dayShot">'+personalStill(f,id,true)+'</div><div class="dayCaption">'+
    '<span class="dayTime">'+(now?'いま':'記録')+'　'+when+'　·　T '+nfmt(f.tick)+'</span>'+
    '<strong>'+(multi(w)?whereabouts(f.actors[id])+'　':'')+sampleTitle(f,id)+'</strong><div>'+relativeStory(w,f,id)+'</div>'+
    '<div class="dayPaging"><button id="dayBack" aria-label="ひとつ前の場面" '+(!i?'disabled':'')+'>‹</button>'+
    (memo&&now&&f.tick!==memo.t?'<button id="dayPick">'+clock(memo.t).time+' のひとコマ</button>':'<button id="dayPick" '+(now?'disabled':'')+'>いまに戻る</button>')+
    '<button id="dayForward" aria-label="ひとつ先の場面" '+(now?'disabled':'')+'>›</button></div></div></div>'
  const counts=a.cat?stat('ごはん',r.ate)+stat('ひと眠り',r.napped)+stat('自分からすりすり',r.from):
    id===keeper?stat('財布',w.home.money,'円')+stat('今日の買い物',w.home.today,'円')+stat('キャッチ',r.contacts):
    (w.home.tier?id>=5?stat(a.hobby,purse(w,id).breaks):stat('財布',purse(w,id).money,'円'):stat('手を伸ばした',r.reached))+stat('キャッチ',r.contacts)+stat('猫からすりすり',r.from)
  const extra=id>=5&&!a.cat?'<button id="dayFinance">散歩の手帳</button>':w.home.tier>=2&&a.cat?'<button id="dayFinance">散歩地図</button>':w.home.tier&&!a.cat?'<button id="dayFinance">手帳と家計簿</button><button id="toShop">次のお店まで</button>':id===keeper?'<button id="dayFinance">家計簿</button><button id="toShop">次のお店まで</button>':''
  const tabCaption=w.home.tier&&!a.cat?workSummary(w,a):id===keeper?scheduleText(w):a.cat?'塀に上がった回数　'+r.climbed+'回':'食事 '+r.ate+'回　ひと休み '+r.napped+'回'
  const rhythm=w.home.tier>=3?'<button id="routine">生活習慣</button>':''
  const connection=w.home.tier>=4?(a.circle?.squad?'<button id="dayTeam">チーム ›</button>':'')+'<button id="relations">'+(a.cat?'交流':'交流・掲示板')+' ›</button>':''
  const first=clock(r.joined??day.start)
  const html=personTabs(w,id)+picture+
    '<div class="dayTitle"><b>'+first.day+'日目　'+first.time+' 〜 '+(stamp.day>first.day?'翌 ':'')+stamp.time+'</b><small>'+tabCaption+'</small>'+connection+'</div>'+
    '<div class="dayCounts">'+counts+'</div>'+
    '<div class="dayDetail">'+personalNote(w,r,a)+'</div>'+timeBar(w,r,day)+
    '<div class="dayEnd"><button id="dayDiary">'+a.name+'の日記</button>'+extra+rhythm+
      '<button class="primary" id="toNight">'+(nightAt(w.tick)-w.tick>1725?'明日の':'')+'夜まで進める</button></div>'
  return {html,prev:times[Math.max(0,i-1)].tick,next:times[Math.min(times.length-1,i+1)].tick,
    pick:memo&&now&&memo.t!==f.tick?memo.t:w.tick,at:f.tick}
}
