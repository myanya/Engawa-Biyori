import {keeper,dayTurns,nextShift,workWindow,bedNames,allowance,awayLabels,canBuy} from './life.js'
import {awayArt,cushion,entry,nfmt} from './view.js'
import {diaryLine} from './diary.js'
import {clock} from './sim.js'

function yen(n){return nfmt(n)+'円'}
export function scheduleText(w){
  const a=w.actors[keeper]
  if(a.away==='work')return clock(w.home.until).time+' まで仕事中'
  if(a.away==='shop')return 'お店でひと休み'
  if(a.away==='road')return a.bag?'買い物袋を手に、帰り道':'手ぶらで帰り道'
  if(workWindow(w)>=0)return 'そろそろ仕事の時間'
  const next=clock(nextShift(w.tick+1))
  return '次の仕事は'+(next.day>clock(w.tick).day?'明日 ':' ')+next.time+' から'
}
export function pocket(w){
  const a=w.actors[keeper],h=w.home
  return a.away==='shop'?yen(h.money)+' 所持 ・ '+(canBuy(h)?'ベッドは3,980円。'+(h.today+3980>allowance?'買うと予算を超えます。':''):'買えるベッドはありません。'):
    scheduleText(w)+'　財布 '+yen(h.money)
}
export const nightAt=t=>t-t%dayTurns+(t%dayTurns>=1725?dayTurns:0)+1725
function homeHeader(w){
  const h=w.home,a=w.actors[keeper],now=clock(w.tick),over=h.today-allowance
  const art=awayArt(a.away?a:{away:'shop'})
  const budget=over>0?'予算を '+yen(over)+' 超過':'予算の残り '+yen(-over)
  return '<div class="homeHead">'+art+'<div><small>'+now.day+'日目　'+now.time+'　／　'+(a.away?awayLabels[a.away]:'在宅')+'</small>'+
    '<strong>'+scheduleText(w)+'</strong><div>財布 <b>'+yen(h.money)+'</b>　<span class="'+(over>0?'tooMuch':'')+'">'+budget+'</span></div></div></div>'
}
function accountPage(w){
  const h=w.home
  const rows=h.ledger.map(r=>{
    const date=clock(r.t)
    return '<tr><td>'+date.day+'日 '+date.time+'</td><td>'+(r.kind==='work'?'仕事':'猫ベッド')+'</td><td class="'+(r.amount<0?'tooMuch':'')+'">'+(r.amount>0?'＋':'−')+yen(Math.abs(r.amount))+'</td><td>'+yen(r.balance)+'</td></tr>'
  }).join('')
  return '<div class="lifeNote">朝８時からの猫用品の予算は１万円。仕事は10:30、14:00、17:30から各90分です。１回4,400円で、遅れると１手ごとに30円減ります。30分を過ぎると欠勤です。</div>'+
    '<div class="row"><b>累計　出勤 '+h.worked+'回　欠勤 '+h.missed+'回</b><span>収入 '+yen(h.income)+'　支出 '+yen(h.spent)+'</span></div>'+
    '<table class="ledger"><thead><tr><th>直近12件</th><th>内容</th><th>入出金</th><th>残高</th></tr></thead><tbody>'+rows+'</tbody></table>'+
    (rows?'':'<p>まだ入出金はありません。最初の所持金は6,500円です。</p>')
}
function sleepPage(w){
  const h=w.home
  const cards=bedNames.map((name,i)=>{
    const bed=h.beds[i]
    const icon='<svg class="cot" viewBox="-65 -66 130 87">'+cushion(i)+'</svg>'
    const status=!bed?'未購入':bed.packed?(w.actors[keeper].away?'持ち帰り中':'未配置'):bed.cats.map((n,j)=>w.actors[j].name+' '+n).join('　')
    const counts=bed?'<div class="sleepStats"><span>昼寝 <b>'+bed.uses+'</b></span><span>留守中 <b>'+bed.away+'</b></span><span>目撃 <b>'+bed.seen+'</b></span></div>':'<div class="price">3,980円</div>'
    return '<div class="bedInfo'+(!bed?' emptyBed':'')+'">'+icon+'<div><b>'+name+'</b><small>'+status+'</small></div>'+counts+'</div>'
  }).join('')
  const nap=w.homeLog.find(e=>e.type==='nest'&&e.frame.actors[keeper].away)
  const start=nap?'<button class="memoryLink" data-featured="yes" data-life-event="'+nap.n+'"><b>留守番のひとコマ</b>　'+w.actors[nap.ids[0]].name+'の昼寝を見返す　›</button>':
    '<div class="lifeNote">'+(h.beds.length?'留守中に猫がベッドで眠ったら、最初の一場面をここに残します。':'田中さんは仕事帰りに猫用品店へ寄ります。夜まで進めて、何を買ったか見てみましょう。')+'</div>'
  return start+cards+'<p class="muted">ひと眠りを１回と数えます。「留守中」は眠り始めた時に不在だった回数。「目撃」は寝ている間に田中さんが一度でも見た回数です。帰宅後に見つけると両方に入ります。</p>'
}
export function homePage(w,tab){
  return (tab?homeHeader(w):'')+'<div class="row skipTime"><button id="toShop">次のお店まで進める</button><button class="primary" id="toNight">'+(w.tick%dayTurns>=1725?'明日の':'')+'夜まで進める</button></div>'+
    '<div class="homeTabs"><button id="homeBeds" class="'+(tab?'':'on')+'">寝床の記録</button><button id="homeMoney" class="'+(tab?'on':'')+'">家計簿</button><button id="homeDiary">暮らしの日記　›</button></div>'+
    (tab?accountPage(w):sleepPage(w))
}
export function lifeEntries(w,reader){
  return w.homeLog.slice().sort((a,b)=>a.n-b.n).map(e=>{
    const line=diaryLine(e,reader)
    if(!line.known)return ''
    const row=reader<0?e:{...e,text:line.text,role:line.label}
    return entry(row,Infinity,true,true)
  }).join('')||'<div class="lifeNote">この視点の記録はまだありません。</div>'
}
