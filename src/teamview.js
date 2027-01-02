import {teamOf,teamLead,teamColor,teamName,teamTitles,offerFor} from './teams.js'
import {tipTTL} from './news.js'
import {area,districts} from './district.js'
import {portrait,nfmt} from './view.js'
import {clock} from './sim.js'

const memberStamp=n=>'<svg class="clubStamp" aria-hidden="true" viewBox="0 0 60 60"><path d="M30 2 L53 10 V33 Q51 48 30 58 Q9 48 7 33 V10Z" fill="#fff1c2"/><path d="M30 7 L48 13 V32 Q46 43 30 52 Q14 43 12 32 V13Z" stroke="#be7f46" stroke-width="2" fill="none"/><g fill="'+teamColor(n)+'"><path d="M21 34q9-16 18 0q4 9-9 6q-13 3-9-6"/><ellipse cx="20" cy="25" rx="3.2" ry="4.2"/><ellipse cx="26" cy="20" rx="3.2" ry="4.2"/><ellipse cx="34" cy="20" rx="3.2" ry="4.2"/><ellipse cx="40" cy="25" rx="3.2" ry="4.2"/></g></svg>'
export function teamHint(w,a){
 if(!a.circle?.squad)return ''
 const c=teamOf(w,a.id),o=offerFor(w,a.id),p=teamLead(w,a)
 const items=[]
 if(c)items.push(teamName(c.id)+(a.id===c.ids[0]?'のまとめ役':'の仲間'))
 if(o)items.push((o.from===a.id?w.actors[o.to].name+'の参加返事待ち':w.actors[o.from].name+'からチームのお誘い')+'（あと'+(o.until-w.tick)+'手）')
 if(p)items.push(w.actors[p.from].name+'の手がかり　'+districts[area(p)]+'の'+w.actors[p.cat].name+'（あと'+(tipTTL+p.seen-w.tick)+'手）')
 return items.join('　')
}
function rosterCard(w,c,id){
 const name=i=>w.actors[i].name
 const list=c.ids.map((i,j)=>{
   const r=c.scores[i]
   return '<div class="scoreRow'+(id===i?' me':'')+'"><span>'+portrait(w.actors[i])+'<span><b>'+name(i)+'</b><small>'+(j?'仲間':'まとめ役')+' · T '+nfmt(r.since)+'</small></span></span>'+
    [r.shares,r.runs,r.assists,r.catches].map(n=>'<b>'+nfmt(n)+'</b>').join('')+'</div>'
 }).join('')
 const stamp=clock(c.born)
 return '<section class="teamBoard"><div class="clubRibbon" style="background:'+teamColor(c.id)+'">'+memberStamp(c.id)+
   '<span><strong>'+teamName(c.id)+'</strong><small>'+stamp.day+'日目 '+stamp.time+' 結成　·　T '+nfmt(c.born)+'</small></span><b>'+c.ids.length+' 人</b></div>'+
   '<div class="scoreRow cap"><span>メンバー</span><span>共有</span><span>捜索</span><span>手助け</span><span>キャッチ</span></div>'+list+'</section>'
}
export function chaseLine(e){
 const q=e.chase,f=e.frame
 return '目撃は'+f.actors[q.actual].name+'　→　'+f.actors[q.from].name+'「'+f.actors[q.cat].name+'」'+q.confidence+'%　→　'+f.actors[e.ids[0]].name+'が捜索'
}
function achievement(e,observer){
 const q=e.chase,f=e.frame
 const face=(id,tag)=>'<span>'+portrait(f.actors[id])+'<b>'+f.actors[id].name+'</b><small>'+tag+'</small></span>'
 const mismatch=observer&&q.actual!==q.cat?'<em>目撃時にいたのは'+f.actors[q.actual].name+'。</em>':''
 return '<span class="mailRoute">'+face(q.from,'T '+q.posted+'　共有')+'<i>→</i>'+face(e.ids[0],'T '+q.started+'　捜索')+'<i>→</i>'+face(q.cat,'T '+e.t+'　キャッチ')+'</span>'+
  '<small>'+mismatch+'伝わった名前は'+f.actors[q.cat].name+'（'+q.confidence+'%）。'+f.actors[e.ids[0]].name+'が読んだのはT '+q.read+'。</small>'
}
export function teamPage(w,id=-1,filter=0){
 const all=id<0,book=w.home.social.teams,clubs=book.clubs.filter(c=>all||c.ids.includes(id))
 const cards=clubs.map(c=>rosterCard(w,c,id)).join('')
 const offers=book.offers.filter(o=>all||[o.from,o.to].includes(id)).map(o=>'<p class="note">'+w.actors[o.from].name+' → '+w.actors[o.to].name+
   '　'+(o.club?teamName(o.club)+'に招待中':'結成のお誘い')+'　あと'+(o.until-w.tick)+'手</p>').join('')
 const solo=w.actors.filter(a=>a.circle&&!teamOf(w,a.id)).map(a=>a.name)
 const status=all?(solo.length?'<p class="smallCrew">単独で行動中　'+solo.join('・')+'</p>':''):'<p class="note">'+(teamHint(w,w.actors[id])||'いまはひとりで行動中。')+'</p>'
 const keys=['すべて','協力と競争','結成と別れ']
 const list=w.newsAlbum.map((e,i)=>({e,i})).filter(({e})=>teamTitles[e.headline]&&(all||e.ids.includes(id)))
  .sort((a,b)=>b.e.t-a.e.t)
 const shown=list.map(({e,i})=>{
   const kind=e.headline,assist=kind==='assist',work=['assist','race','track','dispatch','tie'].includes(kind)
   if(filter&&filter!==(work?1:2))return ''
   const extra=assist?achievement(e,all):kind==='dispatch'?'<small>宛先　'+e.letter.audience.map(j=>e.frame.actors[j].name).join('・')+'　確信度 '+e.letter.path[0].confidence+'%</small>':''
   return '<button class="letterCard teamCard '+(assist?'won':kind==='race'?'mixed':'')+'" data-team-story="'+i+'"><small><strong>'+
    teamTitles[kind]+'</strong>　'+clock(e.t).time+'　T '+nfmt(e.t)+'　›</small><b>'+e.text+'</b>'+extra+'</button>'
 }).join('')
 return '<div class="row"><button id="teamBack">‹ '+(all?'観察日記':'暮らし')+'に戻る</button><small>いま　'+clock(w.tick).time+'　T '+nfmt(w.tick)+'</small></div>'+
  (cards||(!offers&&all?'<p class="note">まだチームはありません。最初に誰が声をかけるでしょう？</p>':''))+offers+status+
  '<details class="how"><summary>チームの作り方と記録の読み方</summary><p>人を操作して宛先を選び「チームに誘う」。相手が24手以内に「参加する」を選ぶと結成です。まとめ役は４人になるまで誘えます。まとめ役が抜けると次の仲間が引き継ぎます。ひとりになると解散します。</p>'+
  '<p>「仲間に知らせる」で目撃を共有。チーム便を読んだ人は、目撃された庭へ移動したり「手がかりを追う」で近づけます。捜索を始めた人が目撃から42手以内にその名前の猫をキャッチすると、教えた人に手助け１回。各人の数字は今のチームに加わってからの累計です。</p></details>'+
  '<h3>チームの思い出</h3><div class="row postTabs">'+keys.map((key,i)=>'<button data-club-tab="'+i+'" aria-pressed="'+(filter===i)+'">'+key+'</button>').join('')+'</div>'+
  (shown||'<p class="note">まだ該当する場面はありません。</p>')+'<small>町で初めての場面を種類ごとに、連携キャッチは教えた人と触れた人の組み合わせごとに保存します。</small>'
}
