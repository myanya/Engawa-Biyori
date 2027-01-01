import {purse,hobbies,jobs,holiday,shiftsFor,hobbyCost,dailyCost} from './town.js'
import {dayTurns,awayLabels} from './life.js'
import {clock} from './sim.js'
import {nfmt} from './view.js'

const entryNames={work:'給料',rent:'生活費',bed:'猫ベッド',snack:'猫のおやつ',hobby:'趣味'}
export function workSummary(w,a){
 const id=a.id,t=w.tick
 if(id>=5)return (id===5?'近所の写真家':'ご近所さん')+'　趣味は'+a.hobby
 if(a.away)return jobs[id]+'　'+(a.away==='work'?clock(purse(w,id).until).time+' まで勤務':awayLabels[a.away])
 if(holiday(id,t))return jobs[id]+'　今日はお休み'
 const times=shiftsFor(id).filter(n=>n+75>t%dayTurns)
 return jobs[id]+'　'+(times.length?'次の勤務 '+clock(times[0]).time:'今日は仕事おしまい')
}
export function balanceLine(w,a){
 const p=purse(w,a.id)
 return workSummary(w,a)+'　財布 '+nfmt(p.money)+'円'+(a.id===3?'　おやつ '+p.treats+'袋':'')
}
export function ledgerRows(h){
 return h.ledger.map(r=>{
  const d=clock(r.t)
  return '<tr><td>'+d.day+'日 '+d.time+'</td><td>'+entryNames[r.kind]+'</td><td>'+(r.amount>0?'＋':'−')+nfmt(Math.abs(r.amount))+'円</td><td>'+nfmt(r.balance)+'円</td></tr>'
 }).join('')
}
export function dailyScenes(w,id){
 const titles={share:'おすそ分け',visit0:'田中家へ',visit1:'路地へ',visit2:'佐藤家へ',hello:'あいさつ',post:'初投稿',read:'掲示板',check:'確かめた',keep:'内緒',fish:'かつお',chicken:'ささみ',groom:'毛づくろい',sun:'日向ぼっこ',watch:'見回り',depart:'仕事へ',wage:'仕事帰り',buy:'買い物',return:'ただいま',hobby:w.actors[id].hobby||hobbies[id],snack:'おやつ',skip:'庭に残る'}
 const moments=w.daybook.scenes.filter(s=>s.id===id)
 return '<h3>今日のひとコマ</h3><div class="snapRow">'+(moments.map(s=>'<button data-snapshot="'+s.frame.tick+'"><small>'+clock(s.frame.tick).time+'</small>'+titles[s.kind]+' ›</button>').join('')||'<span>今日の最初の場面をここに残します。</span>')+'</div>'
}
export function notebookPage(w,a){
 const id=a.id,p=purse(w,id)
 if(id>=5)return '<h3>'+a.name+'の散歩</h3><p>町を歩いたり、'+a.hobby+'を楽しんだりしています。休憩は累計 '+p.breaks+'回。</p>'+dailyScenes(w,id)
 const income=id===2?'90分で4,400円':'60分で3,200円'
 const own=id===2?'買った寝床　'+(p.beds.length?p.beds.length+'個':'まだなし'):'おやつ　残り '+p.treats+'袋　食べてくれた回数 '+p.shared+'回'
 return '<div class="bookhead"><b>'+workSummary(w,a)+'</b><strong>財布　'+nfmt(p.money)+'円</strong></div>'+
   '<p>'+shiftsFor(id).map(t=>clock(t).time).join('、')+' 始業　'+income+'。遅れると減給、30分で欠勤。３日ごとに１日休み。</p>'+
   '<div class="dayDetail"><b>'+own+'</b><span>'+hobbies[id]+'　累計 '+p.breaks+'回</span></div>'+
   dailyScenes(w,id)+'<h3>家計簿　直近12件</h3>'+
   '<div class="lifeNote">朝８時の生活費 '+nfmt(dailyCost(id))+'円　／　'+hobbies[id]+'１回 '+hobbyCost(id)+'円<br>出勤 '+p.worked+'回　欠勤 '+p.missed+'回　収入 '+nfmt(p.income)+'円　支出 '+nfmt(p.spent)+'円</div>'+
   '<table class="ledger"><thead><tr><th>日時</th><th>内容</th><th>入出金</th><th>残高</th></tr></thead><tbody>'+ledgerRows(p)+'</tbody></table>'
}
