import {felineKinds,felineNames,felineActs,isCatStory} from './feline.js'
import {clock} from './sim.js'
import {portrait,nfmt} from './view.js'

const oddsText=p=>Math.round(p*100)+'%'
const observedAct=k=>k===5?'頬を寄せる':felineActs[k-31]
export function lessonText(item){
 return observedAct(item.k)+'　'+(item.hit?'成功':'不成立')+'　'+oddsText(item.before)+' → '+oddsText(item.after)
}
export function felineNow(w,a){
 if(!a.feline)return ''
 const {offer,recent}=a.feline
 if(offer)return w.actors[offer.from].name+'から遊びのお誘い。あと'+(5-w.tick+offer.t)+'手。'
 const item=recent[0]
 if(item?.t===w.tick)return w.actors[item.who].name+'を見て学習。'+lessonText(item)
 const e=w.events.find(e=>e.t===w.tick&&isCatStory(e)&&e.ids[0]===a.id)
 return e?.text||''
}
export function lessonList(w,a){
 const {recent,learned}=a.feline
 const status=!a.mind.watch?'オフ':!a.mind.learn||a.mind.online===false?'更新停止中':'学習中'
 return '<section class="watchBook"><h3>見て覚えたこと　'+nfmt(learned)+'件</h3><b>'+status+'</b>'+
   (recent.map(item=>'<div>'+portrait(w.actors[item.who])+'<span>'+w.actors[item.who].name+' → '+w.actors[item.peer].name+
   '<small>T '+nfmt(item.t)+'　'+observedAct(item.k)+' ・ '+(item.hit?'成功':'不成立')+'</small></span>'+
   '<strong>'+oddsText(item.before)+' → '+oddsText(item.after)+'</strong></div>').join('')||
   '<p>ほかの猫が誰かに働きかけて、どうなったか。両方の姿を前後とも見届けると、ここに残ります。</p>')+
   '<small>直近５件。矢印は行動が成功する見込みの変化です。初めは50%。頬を寄せるときは人ごとに、猫どうしでは行動ごとに覚えます。見込みは次の判断の材料になります。研究室で切り替えられます。</small></section>'
}
export function felinePage(w,a){
 if(!a.feline)return ''
 const rows=w.actors.filter(b=>b.cat&&b!==a).map(b=>{
   const counts=a.feline.ties[b.id]||[]
   const line=counts.map((n,i)=>n?(i===6?'見て学んだ':felineNames[i])+' '+n+'回':'').filter(Boolean)
   return '<div>'+portrait(b)+'<span><b>'+b.name+'</b><small>'+(line.join('　')||'まだ記録はありません。')+'</small></span></div>'
 }).join('')
 return '<div class="row"><h3>'+a.name+'から、ほかの猫へ</h3><button id="myStories">猫たちのひとコマ　›</button></div>'+
   '<div class="catTies">'+rows+'</div>'+lessonList(w,a)
}
export function felineAlbum(w,filter){
 const cats=w.actors.filter(a=>a.cat)
 const tabs=[{name:'みんな',id:-1},...cats].map(a=>'<button data-story-cat="'+a.id+'" aria-pressed="'+(filter===a.id)+'">'+a.name+'</button>').join('')
 const cards=w.catAlbum.map((e,i)=>{
   if(filter>=0&&!e.ids.includes(filter))return ''
   const d=clock(e.t),name=felineNames[felineKinds.indexOf(e.activity)],actors=e.frame.actors
   return '<button data-cat-event="'+i+'" class="'+(e.lesson?'witness':'')+'"><span class="who">'+
     e.ids.map(id=>portrait(actors[id])).join('')+'</span><span><small>'+d.day+'日目 '+d.time+'　T '+nfmt(e.t)+'</small>'+
     '<b>'+name+'</b>'+e.text+(e.lesson?'<small>'+lessonText(e.lesson)+'</small>':'')+'</span></button>'
 }).join('')
 return '<p>猫ごとに、その行動が初めて実った瞬間と、初めて見て学んだ瞬間を残します。カードを選ぶと時間を止めて見返せます。</p>'+
   '<div class="row storyCats">'+tabs+'</div><div class="storyCards">'+(cards||'<p class="note">まだ最初のひとコマを待っています。</p>')+'</div>'
}
