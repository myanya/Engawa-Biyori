import {teamTitles,teamName} from './teams.js'
import {teamHint} from './teamview.js'
import {area,localX,districts} from './district.js'
import {portrait,nfmt} from './view.js'
import {actionName,clock} from './sim.js'
import {newsTitles,addressee,lastWord,myMeeting,partnerOf,tipTTL} from './news.js'

const pctWord=value=>Math.round(100*value)+'%'
const postTime=t=>clock(t).time+'　T '+nfmt(t)
const atPlace=p=>districts[area(p)]+'（'+(localX(p)+1)+'列 '+(p.y+1)+'行）'
const wordRoute=(w,p)=>p.club?w.actors[p.from].name+' '+p.path[0].confidence+'% → '+teamName(p.club)+'（'+p.audience.map(i=>w.actors[i].name).join('・')+'）':p.path.map(h=>w.actors[h.id].name+' '+h.confidence+'%').join(' → ')+(p.to==null?' → 掲示板':' → '+w.actors[p.to].name+'宛')
const receiptLine=v=>v.hit===null?'既読・未確認':(v.hit?'同じ場所にいた':'場所が違った')+'　信頼 '+pctWord(v.before)+' → '+pctWord(v.after)
export const specificAct=(w,a,k)=>addressee(k)==null?actionName(a,k):w.actors[addressee(k)].name+(k>=71?'をチームに誘う':['だけに教える','に取り次ぐ','を路地に誘う'][Math.floor((k-37)/10)])
export function newsNow(w,a){
 if(!a.circle||a.away)return ''
 const plan=myMeeting(w,a.id)
 if(plan){
   const other=w.actors[partnerOf(plan,a.id)].name,left=plan.until-w.tick
   return (plan.agreed!==null?other+'と路地の中央で待ち合わせ。':plan.from===a.id?other+'からの返事待ち。':other+'から路地へのお誘い。')+'あと'+left+'手。'
 }
 const last=w.events.find(e=>e.t===w.tick&&e.headline&&e.ids.includes(a.id))
 if(last)return last.text
 const tip=w.home.social.members[a.id].tip
 return tip?w.actors[tip.from].name+'の話では、'+districts[area(tip)]+'に'+w.actors[tip.cat].name+'。確信度 '+lastWord(tip).confidence+'%。':''
}
export function newsHint(w,a,menu){
 const call=menu.find(c=>c.signal)?.signal,tip=w.home.social.members[a.id].tip
 const list=[teamHint(w,a)].filter(Boolean)
 if(myMeeting(w,a.id))list.push(newsNow(w,a))
 const sight=call?.sight||(menu.some(c=>c.k===85)&&call?.teamSight)
 if(sight)list.push('目撃談　'+w.actors[sight.cat].name+'らしい（'+sight.confidence+'%）')
 if(call?.unread)list.push(w.actors[call.unread.from].name+'の'+(call.unread.club?'チーム便':call.unread.personal?'個別の便り':'投稿')+'が届いています。')
 if(tip)list.push('伝聞　'+w.actors[tip.cat].name+'・'+atPlace(tip)+'　'+lastWord(tip).confidence+'%')
 return list.join('　')
}
export function trailLine(w,e,observer){
 const p=e.letter
 if(!p)return ''
 const truth=observer&&e.actual!=null?'　目撃時の猫は'+w.actors[e.actual].name:''
 return wordRoute(w,p)+truth+(e.verdict?'　'+receiptLine(e.verdict):'')
}
function routeArt(w,p){
 const box=(id,tag)=>'<span>'+portrait(w.actors[id])+'<b>'+w.actors[id].name+'</b><small>'+tag+'</small></span>'
 const path=p.path.map(h=>box(h.id,'T '+h.t+' ・ '+h.confidence+'%'))
 path.push(p.club?'<span><b>'+teamName(p.club)+'</b><small>'+p.audience.map(i=>w.actors[i].name).join('・')+'宛</small></span>':p.to==null?'<span><b>掲示板</b><small>みんな宛</small></span>':box(p.to,'宛先'))
 return '<div class="mailRoute">'+path.join('<i aria-hidden="true">→</i>')+'</div>'
}
function reportCard(w,p,id){
 const town=id<0,own=id===p.from,actual=town&&p.actual!==p.cat
 const readers=Object.entries(p.receipts).map(([i,v])=>w.actors[i].name+'　'+receiptLine(v)).join('　／　')
 const by=town?readers||'まだ誰も読んでいません':own?'自分が送った便り':receiptLine(p.receipts[id])
 const kind=p.club?'チーム便':p.path.length>1?'伝言':p.to==null?'掲示板':'個別の便り'
 return '<article class="letterCard"><small>'+postTime(p.posted)+'　'+kind+'</small><b>'+atPlace(p)+' に'+w.actors[p.cat].name+'の姿</b>'+
   routeArt(w,p)+'<small>目撃 '+postTime(p.seen)+(actual?'　<em>実際は'+w.actors[p.actual].name+'</em>':'')+'</small><small>'+by+
   (w.tick-p.seen>tipTTL?'　・　期限終了':'')+'</small></article>'
}
export function lettersPage(w,id){
 const s=w.home.social,a=w.actors[id],all=id<0,r=s.members[id]
 const messages=s.board.filter(p=>all||p.from===id||p.receipts[id]).slice(0,12)
 let top=''
 if(all){
   top='<p>町の観察者には、個別の便りと、その後に読んだ人の確認結果も見えます。</p><button id="townStories">うわさと約束　›</button>'
 }else{
   const peers=w.actors.filter(b=>!b.cat&&b!==a).map(b=>{
    const [yes,no]=a.circle.checks[b.id]||[0,0]
    return '<div>'+portrait(b)+'<span><b>'+b.name+'</b><small>一致 '+yes+'　相違 '+no+'</small></span><span>情報への信頼 <b>'+pctWord(r.trustBy[b.id])+
     '</b><small>約束への信頼　'+pctWord(a.circle.honor[b.id]??.5)+'</small></span></div>'
   }).join('')
   top='<h3>'+a.name+'から見た信頼</h3><div class="trustRows">'+peers+'</div>'+
   '<p class="briefPost">掲示板 '+r.posted+'　個別 '+a.circle.sent+'　取り次ぎ '+a.circle.passed+'　内緒 '+(r.kept+a.circle.sealed)+'<br>誘った '+a.circle.asked+'　応じた '+a.circle.agreed+'　合流 '+a.circle.met+'　待ちぼうけ '+a.circle.waited+'</p>'+
   (newsNow(w,a)?'<p class="note">'+newsNow(w,a)+'</p>':'')
 }
 return top+'<h3>'+(all?'町に流れた話':'送った便り・読んだ便り')+'</h3>'+
  '<p class="muted">数字は伝えた人の確信度。矢印の先は送信先です。目撃から42手以内に現地を見た人が、直接教えてくれた相手への信頼を更新します。猫が移動することもあります。</p>'+
  (messages.map(p=>reportCard(w,p,id)).join('')||'<p class="note">まだ便りがありません。</p>')
}
export function newsPage(w,filter){
 const tabs=['すべて','目撃と伝言','誘いと約束']
 const list=w.newsAlbum,shown=new Set(list.filter(e=>e.headline==='mistake').map(e=>e.n))
 const cards=list.map((e,i)=>{
   if(teamTitles[e.headline])return ''
   if(shown.has(e.n)&&e.headline!=='mistake')return ''
   const meet=['ask','agree','decline','meet','waited','elapsed'].includes(e.headline)
   if(filter&&filter!==(meet?2:1))return ''
   const p=e.letter,f=e.frame,actual=e.actual!=null&&p&&e.actual!==p.cat
   let detail=''
   if(p)detail=routeArt(f,p)+'<small>目撃 '+postTime(p.seen)+'　'+atPlace(p)+(actual?'　<em>実際は'+f.actors[e.actual].name+'</em>':'')+'</small>'
   else detail='<div class="letterCast">'+e.ids.map(id=>portrait(f.actors[id])).join('')+'</div>'
   if(e.verdict)detail+='<small>'+receiptLine(e.verdict)+'</small>'
   return '<button data-news="'+i+'" class="letterCard '+(meet?'rendezvous':actual?'mixed':'')+'"><small>'+postTime(e.t)+'　'+newsTitles[e.headline]+'　›</small><b>'+e.text+'</b>'+detail+'</button>'
 }).join('')
 return '<div class="row"><button id="returnPost">‹ 戻る</button><small>町の記録　・　最初の１場面ずつ</small></div>'+
   '<p>目撃した猫と、伝わった名前は同じでしょうか。確信度と伝言の道すじをたどってみましょう。</p>'+
   '<div class="row postTabs">'+tabs.map((v,i)=>'<button data-news-tab="'+i+'" aria-pressed="'+(filter===i)+'">'+v+'</button>').join('')+'</div>'+
   (cards||'<p class="note">まだこの種類の出来事はありません。</p>')
}
