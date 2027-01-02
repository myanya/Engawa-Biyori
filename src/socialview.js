import {newsTown} from './news.js'
import {lettersPage} from './newsview.js'
import {felinePage} from './felineview.js'
import {localX,multi,area} from './district.js'
import {places,region} from './routines.js'
import {clock} from './sim.js'
import {tipTTL} from './news.js'
import {portrait,nfmt,signed} from './view.js'
const stampPost=t=>clock(t).day+'日 '+clock(t).time
const socialTitles={hello:'あいさつ',post:'投稿',read:'読んだ',check:'確かめた',keep:'内緒'}
export function socialPage(w,id){
 const team=w.home.social,all=id<0,a=w.actors[id],m=team.members[id]
 const back='<div class="row boardhead"><button id="backDay">‹ 暮らしに戻る</button><span>'+stampPost(w.tick)+'</span></div>'
 const members=all?'':'<div class="relations">'+w.actors.filter(b=>b.id!==id).map(b=>{
   const feeling=m.bond[b.id]
   return '<div>'+portrait(b)+'<b>'+b.name+'</b><strong>'+signed(feeling)+'</strong><small>交流 '+nfmt(m.met[b.id])+'回</small></div>'
 }).join('')+'</div>'
 const scenes=all?[]:w.daybook.scenes.filter(s=>s.id===id&&socialTitles[s.kind])
 const links=scenes.length?'<div class="snapRow socialSnaps">'+scenes.map(s=>
    '<button data-snapshot="'+s.frame.tick+'"><small>'+clock(s.frame.tick).time+'</small>'+socialTitles[s.kind]+' ›</button>').join('')+'</div>':''
 const notice='<p class="muted">数字は本人から見た親しみ（−1 〜 ＋1）。気づいたふれあいや、あいさつの経験から変わります。</p>'
 if(a?.cat)return back+felinePage(w,a)+members+notice+
    '<div class="bookhead"><b>まばたきであいさつ　'+m.greetings+'回</b><b>隣で眠った回数　'+m.rests+'回</b></div>'+
    (w.coNap?'<button class="napLink" id="pairedNap">初めて並んでお昼寝　'+w.coNap.sleepers.map(i=>w.actors[i].name).join('と')+'　'+stampPost(w.coNap.t)+'　›</button>':'')+
    '<p>近くの猫にゆっくりまばたき。目の合う距離にいて、相手が起きていればあいさつが届きます。</p>'+links+
    '<p class="muted">隣同士の眠りは観察者の記録です。眠っている間に相手の姿を覚えることはありません。</p>'
 if(newsTown(w))return back+lettersPage(w,id)+members+links+(all?'':notice)
 const stats=all?'<p>観察者の記録。投稿を読んだ人が自分の目で確かめた結果を表示します。</p>':
   '<div class="bookhead">'+w.actors.filter(v=>!v.cat&&v.id!==id).map(v=>'<b>'+v.name+'の情報への信頼　'+Math.round(m.trustBy[v.id]*100)+'%</b>').join('')+'<span>一致 '+m.good+'回　場所違い '+m.miss+'回</span></div>'+
   '<p>投稿 '+m.posted+'回　内緒 '+m.kept+'回　読んだ投稿 '+m.read+'件</p>'+links
 const posts=team.board.filter(p=>all||p.from===id||p.receipts[id])
 const feed=posts.map(p=>{
   const own=p.from===id
   const readers=Object.entries(p.receipts).map(([i,r])=>w.actors[i].name+' '+(r.hit===true?'一致':r.hit===false?'場所違い':'既読')).join('　')
   if(!all&&!own)p={...p,...p.receipts[id]}
   const state=all?(readers?'既読 '+Object.keys(p.receipts).length:'未読'):own?'自分の投稿':p.hit===true?'同じ場所にいた':p.hit===false?'場所が違った':w.tick-p.seen>tipTTL?'確認できず':p.read===null?'未読':'未確認'
   const by=all?(readers?'　'+readers:''):own?'':p.checked!==null?'　確認 '+clock(p.checked).time:p.read!==null?'　既読 '+clock(p.read).time:''
   return '<article>'+portrait(w.actors[p.from])+'<div><small>'+stampPost(p.posted)+'　'+w.actors[p.from].name+'の投稿'+by+'</small>'+
     '<b>'+clock(p.seen).time+'　'+(multi(w)&&area(p)===0?'田中家の':'')+places[region(p)]+'（'+(localX(p)+1)+'列 '+(p.y+1)+'行）で'+w.actors[p.cat].name+'を見たよ</b></div><span class="tag">'+state+'</span></article>'
 }).join('')
 return back+members+stats+'<h3>猫友掲示板</h3><div class="boardFeed">'+(feed||'<p>まだ投稿がありません。</p>')+'</div>'+
   '<div class="lifeNote">直近12件のうち、本人には自分の投稿と読んだ投稿が表示されます。マスは左上を１列１行として数えます。目撃から42手以内に確かめると信頼を更新します。猫は途中で移動することもあります。</div>'+(all?'':notice)
}
