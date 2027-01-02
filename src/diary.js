import {isCatStory} from './feline.js'
import {area,districts,multi} from './district.js'
import {bedNames,awayLabels} from './life.js'
// Journal projections are read-only. Only the town may use the global narrative.
export function momentEvent(p){
  if(p.kind==='miss')return p.event
  const body=p.kind==='body',ids=body?[p.subject,p.subject===p.cat?p.man:p.cat]:[p.cat,p.man]
  return {t:p.t,type:body?'body':'touch',ids,frame:p.frames[p.frames.length-1],branch:p.ref.branch,n:p.ref.n}
}
export function eventKey(e){
  return '世界 '+(e.branch+1)+'　#'+e.n
}
const outcome=(role,label,text)=>({role,label,text,known:role==='self'||role==='seen'||role==='heard'})
function sleepPlace(f,a){
  if(f.items.some(o=>o.x===a.x&&o.y===a.y&&o.type==='bed'))return 'ベッド'
  return area(a)===1?'路地':a.y<2?'縁側':'庭'
}
function selfContact(f,e,id){
  const [cat,man]=e.ids
  const peer=id===cat?man:cat
  if(!f.senses[id].seen.includes(peer))return 'そっと触れられた。相手の姿は見えなかった。'
  const name=f.actors[peer].name
  const pair=f.pairs.find(p=>p.cat===cat&&p.man===man)
  if(pair.by.length===2)return id===cat?name+'の手と、わたしのほっぺ。ぴたりと重なった。':name+'に手を伸ばしたら、同時にほっぺが触れた。'
  if(pair.by.includes(man)){
    const part=pair.parts.includes('back')?'背中':'頬'
    return id===cat?name+'が、'+part+'を撫でてくれた。':name+'の'+part+'をそっと撫でた。'
  }
  return id===cat?name+'に、こっちからすりすり。':name+'のほうから頬を寄せてきた。'
}
export function diaryLine(e,id){
  if(id<0)return {role:'town',label:'町の記録',text:e.text,known:true}
  const f=e.frame,obs=f.senses[id]
  if(!obs)return outcome('unseen','参加前','このときはまだ町にいません。')
  const me=f.actors[id],subject=e.ids[0],a=f.actors[subject],mine=subject===id
  const self=text=>outcome('self','体験',text)
  const saw=text=>outcome('seen','目撃',text)
  if(e.type==='edit'&&e.noise&&e.ids.includes(id))return outcome('heard','音','近くで物音がして、びくっとした。')
  if(e.type==='start'||e.type==='edit')return outcome('private','町の記録','この時点に本人の日記はない。')
  if(e.activity==='news'&&!e.ids.includes(id))return outcome('private','記述なし','この便りは本人の記録にはない。')
  if(e.type==='daily'&&isCatStory(e)){
    if(e.activity==='lesson')return mine?self(e.text):outcome('private','記述なし','ほかの猫の学びはわからない。')
    if(mine)return self(e.text)
    if(me.act!==7&&e.ids.every(i=>i===id||obs.seen.includes(i)))return e.ids.includes(id)?self(e.text):saw(e.text)
    return outcome('unseen','目撃なし','この出来事は、ここからは見えなかった。')
  }
  if(e.type==='daily'&&(mine||e.ids.includes(id)))return self(e.text)
  if(mine){
    if(e.type==='depart')return self('そろそろ仕事へ。行ってきます。')
    if(e.type==='wage')return self('今日の仕事がひとつ終わった。猫用品を見ていこう。')
    if(e.type==='buy')return self('「'+bedNames[e.bed]+'」のベッドを買った。3,980円。使ってくれるかな。')
    if(e.type==='return')return self('ただいま。庭に戻った。')
    if(e.type==='skip')return self('庭にいるうちに、仕事の時間を過ぎてしまった。')
    if(e.type==='foot')return self(f.foot?'門の前まで戻ってきた。':'足音を立てないように、そっと帰った。')
    if(e.type==='nest')return self(bedNames[e.bed]+'のベッドで丸くなって、すやすや。')
    if(e.type==='spotted')return self(bedNames[e.bed]+'のベッドで'+f.actors[e.ids[1]].name+'が寝てる！')
  }
  if(me.away)return outcome('unseen','外出中',awayLabels[me.away]+'。庭の様子はわからない。')
  if(e.type==='foot'&&obs.heard.some(h=>h.gate))return outcome('heard','音','門のほうから、こつこつ。まだ姿は見えない。')
  if(e.type==='body'){
    if(!mine)return outcome('private','記述なし','この出来事についての日記はない。')
    const other=obs.seen.includes(e.ids[1])?f.actors[e.ids[1]].name+'との':''
    return self(other+'触れ合いに、少し身体が慣れてきた。')
  }
  if(e.type==='touch'&&e.ids.includes(id))return self(selfContact(f,e,id))
  if(e.type==='sleep'&&mine)return self(sleepPlace(f,me)+'で'+(me.cat?'丸くなって、すやすや。':'ひと休み。うとうとしてきた。'))
  if(e.type==='food'&&mine)return self(me.cat?'ごはん、もぐもぐ。':'ごはんを食べた。')
  if(e.type==='height'&&mine)return self('踏み台から、塀の上へひと跳び。')
  if(e.type==='gesture'){
    const cat=e.ids[1],result=a.gesture.result
    if(mine){
      const name=obs.seen.includes(cat)?f.actors[cat].name:'あの子'
      return self({reach:name+'に、そっと手を伸ばした。',miss:'手が届かなかった。',avoid:name+'に、ひらりとかわされた。',withdraw:'いったん手を引いた。'}[result])
    }
    if(id===cat&&me.act!==7&&obs.seen.includes(subject)){
      if(result==='avoid')return self(a.name+'の手を、ひらりとかわした。')
      if(result==='reach')return self(a.name+'の手が近づいた。'+(me.flinch?'びくっ。':''))
      return self(result==='miss'?a.name+'から離れた。':a.name+'が手を引いた。')
    }
  }
  if(e.type==='hide'&&mine)return self('段ボールに、すっぽり。')
  if(me.act===7)return outcome('unseen','睡眠中','このときは眠っていた。')
  if(e.ids.length&&e.ids.every(other=>obs.seen.includes(other))){
    if(e.type==='return')return saw(a.name+'が庭に入ってきた。')
    if(e.type==='nest')return saw(a.name+'が'+bedNames[e.bed]+'のベッドで眠り始めた。')
    if(e.type==='height'||e.type==='gesture')return saw(e.text)
    if(e.type==='sleep')return saw(a.name+'が'+sleepPlace(f,a)+'で眠り始めた。')
    if(e.type==='food')return saw(a.name+'がごはんを食べていた。')
    if(e.type==='hide')return saw(a.name+'が段ボールに入るのが見えた。')
    if(e.type==='touch')return saw(a.name+'と'+f.actors[e.ids[1]].name+'が触れ合うのが見えた。')
  }
  return outcome('unseen','目撃なし','この出来事は、ここからは見えなかった。')
}
export function personalDiary(w,id){
  if(id<0)return w.events
  const rows=[]
  for(const e of w.events){
    const line=diaryLine(e,id)
    if(line.known)rows.push({n:e.n,t:e.t,type:e.type,role:line.label,text:line.text})
  }
  return rows
}
function bearing(h){
  return (h.y<0?'北':h.y>0?'南':'')+(h.x<0?'西':h.x>0?'東':'')
}
export function clues(f,id){
  const obs=f.senses[id]
  if(!obs)return 'このときはまだ町にいません。'
  if(f.actors[id].away)return awayLabels[f.actors[id].away]+'　／　庭は視界の外'
  const names=obs.seen.map(i=>f.actors[i].name)
  const sounds=[...new Set(obs.heard.map(bearing))]
  const last=obs.memory.slice().sort((a,b)=>b.t-a.t)[0]
  const parts=[]
  if(names.length)parts.push('視界　'+names.join('・'))
  if(sounds.length)parts.push('足音　'+sounds.join('・'))
  if(obs.smell.length)parts.push('ごはんの匂い')
  if(obs.odor)parts.push((f.actors[id].cat?'人':'猫')+'の残り香　'+(bearing(obs.odor)||'足元')+'・'+['','弱','中','強'][obs.odor.power])
  if(obs.reports?.length)parts.push((obs.reports[0].club?'チーム便　':obs.reports[0].to!=null?'個別の便り　':'掲示板　')+f.actors[obs.reports[0].from].name+'の目撃談（'+(multi(f)?districts[area(obs.reports[0])]+'・':'')+'未確認）')
  if(last)parts.push('記憶　'+lastName(f,last))
  return parts.join('　/　')||(f.actors[id].act===7?'目を閉じている。':'ほかの姿や足音、ごはんの匂いはなかった。')
}
function lastName(f,last){
  return f.actors[last.id].name+'（'+(multi(f)?districts[area(last)]+'・':'')+(f.tick-last.t)+'手前）'
}
