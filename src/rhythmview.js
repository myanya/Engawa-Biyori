import {places,band} from './routines.js'
import {clock} from './sim.js'
import {signed} from './view.js'
const totalVisits=arr=>arr.reduce((a,b)=>a+b,0)
function stayBar(row){
 const total=totalVisits(row)
 if(!total)return '<span class="noVisits">—</span>'
 const best=row.indexOf(Math.max(...row))
 return '<div class="placesBar">'+row.map((n,j)=>'<i class="zone'+j+'" style="flex:'+n+'"></i>').join('')+'</div><small>'+places[best]+' '+Math.round(100*row[best]/total)+'%</small>'
}
export function routinePage(w,a){
 const r=w.home.rhythms[a.id],active=band(w.tick)
 const keys=places.slice(0,w.home.tier>=5?places.length:5).map((p,i)=>'<span><i class="zone'+i+'"></i>'+p+'</span>').join('')
 const rows=r.today.map((row,i)=>{
  const values=r.values[i],n=r.samples[i]
  let top=-1
  for(let j=0;j<values.length;j++)if(n[j]&&(top<0||values[j]>values[top]))top=j
  const best=top<0?'—':places[top]+' '+signed(values[top])
  const diff=top<0||!totalVisits(r.yesterday[i])?'':('<small>朝から '+signed(values[top]-r.earlier[i][top])+'</small>')
  return '<tr class="'+(i===active?'thisBand':'')+'"><th>'+clock(i*600).time+'〜</th><td>'+stayBar(r.yesterday[i])+'</td><td>'+stayBar(row)+'</td><td>'+best+diff+'</td></tr>'
 }).join('')
 const hints=r.sounds.map((v,i)=>({v,i})).filter(o=>o.v>0).sort((a,b)=>b.v-a.v).slice(0,3).map(o=>clock(o.i*150).time+'台').join('、')
 return '<div class="dayKeys zoneKey">'+keys+'</div><table class="routine"><thead><tr><th>時間帯</th><th>昨日の滞在</th><th>今日の滞在</th><th>報酬が高い場所</th></tr></thead><tbody>'+rows+'</tbody></table>'+
  '<p><b>門の音を覚えた時間帯</b>　'+(hints||'まだありません')+'</p>'+
  '<div class="lifeNote">４時間ごとの滞在割合。今日は現在までの記録です。右端は実際に訪れた場所での報酬の移動平均です。時刻、場所の経験、足音の記憶を行動選択に使います。どこに向かうかは毎回個体が選びます。</div>'
}
