// Journal projections are read-only. Only the town may use the global narrative.
// Missing snapshots are different from recorded turns without a sighting.
export function momentEvent(p){
  if(p.kind==='miss')return p.event
  const body=p.kind==='body',ids=body?[p.subject,p.subject===p.cat?p.man:p.cat]:[p.cat,p.man]
  return {t:p.t,type:body?'body':'touch',ids,frame:p.frames[p.frames.length-1],branch:p.ref?.branch,n:p.ref?.n}
}
export function eventKey(e){
  if(e.branch==null)return '旧版の記録'
  return '世界 '+(e.branch+1)+'　#'+e.n
}
const outcome=(role,label,text)=>({role,label,text,known:role==='self'||role==='seen'||role==='heard'})
function sleepPlace(f,a){
  if(f.items.some(o=>o.x===a.x&&o.y===a.y&&o.type==='bed'))return 'ベッド'
  return a.y<2?'縁側':'庭'
}
function selfContact(f,e,id){
  const [cat,man]=e.ids
  const peer=id===cat?man:cat
  if(!f.senses[id].seen.includes(peer))return 'そっと触れられた。相手の姿は見えなかった。'
  const name=f.actors[peer].name
  const pair=f.pairs.find(p=>p.cat===cat&&p.man===man)
  if(pair.by.length===2)return id===cat?name+'の手と、わたしのほっぺ。ぴたりと重なった。':name+'に手を伸ばしたら、同時にほっぺが触れた。'
  if(pair.parts&&pair.by.includes(man)){
    const part=pair.parts.includes('back')?'背中':'頬'
    return id===cat?name+'が、'+part+'を撫でてくれた。':name+'の'+part+'をそっと撫でた。'
  }
  if(id===cat)return pair.by.includes(id)?name+'に、こっちからすりすり。':name+'が、そっと撫でてくれた。'
  return pair.by.includes(id)?name+'をそっと撫でた。':name+'のほうから頬を寄せてきた。'
}
export function diaryLine(e,id){
  if(id<0)return {role:'town',label:'町の記録',text:e.text,known:true}
  const f=e.frame,obs=f?.senses?.[id]
  if(!obs)return outcome('missing','記録なし','このときの知覚は保存されていません。')
  const me=f.actors[id],subject=e.ids[0],a=f.actors[subject],mine=subject===id
  const self=text=>outcome('self','体験',text)
  const saw=text=>outcome('seen','目撃',text)
  if(e.type==='edit'&&e.noise&&e.ids.includes(id))return outcome('heard','音','近くで物音がして、びくっとした。')
  if(e.type==='start'||e.type==='edit')return outcome('private','町の記録','この時点に本人の日記はない。')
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
    if(line.known)rows.push({n:e.n,t:e.t,type:e.type,role:line.label,text:line.text,hasFrame:true})
  }
  return rows
}
function bearing(h){
  return (h.y<0?'北':h.y>0?'南':'')+(h.x<0?'西':h.x>0?'東':'')
}
export function clues(f,id){
  const obs=f?.senses?.[id]
  if(!obs)return ''
  const names=obs.seen.map(i=>f.actors[i].name)
  const sounds=[...new Set(obs.heard.map(bearing))]
  const last=obs.memory.slice().sort((a,b)=>b.t-a.t)[0]
  const parts=[]
  if(names.length)parts.push('視界　'+names.join('・'))
  if(sounds.length)parts.push('足音　'+sounds.join('・'))
  if(obs.smell.length)parts.push('ごはんの匂い')
  if(obs.odor)parts.push((f.actors[id].cat?'人':'猫')+'の残り香　'+(bearing(obs.odor)||'足元')+'・'+['','弱','中','強'][obs.odor.power])
  if(last)parts.push('記憶　'+lastName(f,last))
  return parts.join('　/　')||(f.actors[id].act===7?'目を閉じている。':'ほかの姿や足音、ごはんの匂いはなかった。')
}
function lastName(f,last){
  return f.actors[last.id].name+'（'+(f.tick-last.t)+'手前）'
}
