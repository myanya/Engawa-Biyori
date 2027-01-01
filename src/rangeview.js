import {multi,area,backdrops,districts} from './district.js'
import {center,nfmt} from './view.js'
import {drawPose} from './poses.js'
import {flavorNames} from './range.js'
import {dailyScenes} from './notebook.js'
const pixelPosition=i=>center(i%11,Math.floor(i%88/11))
export function rangePage(w,a){
 const r=w.home.ranges[a.id],visits=r.visits
 const max=Math.max(...visits,1),count=visits.filter(n=>n>0).length
 const art=(multi(w)?[0,1,2]:[0]).map(z=>{
 let art='<svg class="rangeMap" viewBox="0 0 1536 1024" role="img" aria-label="滞在の多さと最近の散歩道"><use href="#'+backdrops[z]+'"/><rect width="1536" height="1024" opacity=".28" fill="#143b37"/>'
 visits.forEach((n,i)=>{
  if(!n||Math.floor(i/88)!==z)return
  const [x,y]=pixelPosition(i),v=Math.sqrt(n/max)
  art+='<circle cx="'+x+'" cy="'+y+'" r="'+(9+36*v)+'" fill="#ffda66" opacity="'+(.29+.65*v)+'"><title>'+n+'手</title></circle>'
 })
 const route=r.path.map((i,j)=>Math.floor(i/88)!==z?'':(j&&Math.floor(r.path[j-1]/88)===z?'L':'M')+pixelPosition(i).join(',')).join(' ')
 if(route)art+='<path d="'+route+'" stroke="#fffdf1" stroke-linecap="round" stroke-width="8" stroke-linejoin="round" stroke-dasharray="12 16" fill="none"/>'
 const [x,y]=pixelPosition(r.nest),[cx,cy]=center(a.x,a.y)
 if(r.nest!=null&&Math.floor(r.nest/88)===z)art+='<path fill="#db7845" stroke="#fffcec" stroke-width="8" d="M'+(x-41)+' '+y+'l41 -39 41 39v43h-82z"/>'
 if(area(a)===z)art+=drawPose(a,'sit',cx,cy+38,a.face<0,147)
 return '<div>'+art+'</svg>'+(multi(w)?'<b>'+districts[z]+'　'+nfmt(visits.slice(88*z,88*z+88).reduce((a,b)=>a+b,0))+'手</b>':'')+'</div>'
 }).join('')
 const taste=r.taste.map((n,i)=>'<div><b>'+flavorNames[i]+'</b><span>'+r.meals[i]+'食　好み '+Math.round(n*100)+'%</span><progress max="1" value="'+n+'"></progress></div>').join('')
 return '<div class="rangeGrid'+(multi(w)?' districtRange':'')+'"><div><div class="maps">'+art+'</div><small>黄色は滞在時間、白い点線は直近30地点。'+(r.nest==null?'決まった寝床はありません。':'家の印は自分の寝床です。')+'</small></div>'+
 '<div class="taste"><strong>歩いた範囲　'+count+' / '+visits.length+'マス</strong>'+taste+
 '<div>毛づくろい '+nfmt(r.grooms)+'回<br>日向ぼっこ '+nfmt(r.basks)+'回<br>見回り '+nfmt(r.checks)+'回</div></div></div>'+
 dailyScenes(w,a.id)+'<p class="muted">集計はこの庭の開始から。食べたときの空腹に応じて味の好みが育ち、同じごはんでも得られる報酬が変わります。</p>'
}
export function ornaments(a,x,y){
 const k=a.act
 if(k===30)return '<g transform="translate('+(x+54)+' '+(y+23)+')" pointer-events="none"><circle r="27" fill="#fff7e5" stroke="#bd9065" stroke-width="3"/><path d="M-17-10L-8-4Q6-16 19 0Q6 16-8 4L-17 10Z" fill="#639998"/><circle cx="9" cy="-1" r="3" fill="#253b39"/></g>'
 if(k<18||k>26)return ''
 const mark=['▤','♢','✦','☀','…','✉','…','✉','♪'][k-18]
 return '<g transform="translate('+(x+52)+' '+(y+20)+')" pointer-events="none"><circle r="27" fill="#fff8df" stroke="#ac6b40" stroke-width="3"/><text text-anchor="middle" y="14" font-size="41" font-weight="bold" fill="#c57431">'+mark+'</text></g>'
}
