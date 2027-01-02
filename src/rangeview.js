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
 if(k>=71&&k<=86){
   const shape=k===86?'<circle cx="-4" cy="-4" r="11" fill="#a4dcd6"/><path d="M4 4L16 16" stroke-width="6"/>':
     k===85?'<path d="M-17-11H17V12H-17Z" fill="#ffce7a"/><path d="M-17-11L0 3L17-11" fill="none"/><circle cy="5" r="5" fill="#d37868"/>':
     '<path d="M-16 16V-15H8L1-7L8 1H-16" fill="#e4a447"/><path d="'+(k===81?'M-1 10L5 16L17 3':k>81?'M2 4L15 17M15 4L2 17':'M2 11H17M10 4V18')+'" fill="none"/>'
   return '<g transform="translate('+(x+52)+' '+(y+20)+')" pointer-events="none"><circle r="27" fill="#fffae8" stroke="#4f8978" stroke-width="4"/><g stroke="#27584a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'+shape+'</g></g>'
 }
 if(k>=37&&k<=70){
   const mail=k<57||k===70
   const icon=mail?'<rect x="-17" y="-11" width="34" height="23" rx="3" fill="#f4c983"/><path d="M-16-10L0 3L16-10" fill="none"/>':
    '<path d="M-11 18V-16H14L7-7L14 2H-11" fill="#db7158"/>'+(k===67?'<path d="M-2 9L4 15L17 3" fill="none"/>':k===68?'<path d="M0 6L12 17M12 6L0 17"/>':'')
   return '<g transform="translate('+(x+54)+' '+(y+24)+')" pointer-events="none"><circle r="28" fill="#fffbe8" stroke="#b49267" stroke-width="3"/><g stroke="#385c54" stroke-width="3" stroke-linejoin="round">'+icon+'</g></g>'
 }
 if(k>=31&&k<=36){
   const icon=[
     '<circle r="13" cy="-3" fill="#dc7658"/><path stroke="#ffe8be" d="M-11-10L9 5M-12-4L5 9M-5-15L12-3"/><path d="M-4 10Q-4 19 7 14T18 11"/>',
     '<path fill="#dc7658" d="M-9 10V-10L12-15V5H8V-8L-5-5V10Z"/><ellipse cx="-11" cy="10" rx="6" ry="5"/><ellipse cx="6" cy="5" rx="6" ry="5"/>',
     '<path d="M-15 9Q-10-4-5 9Q-10 13-15 9M2-3Q7-16 12-3Q7 1 2-3"/><path d="M-17 0v1M-11-4v1M-4-1v1M0-12v1M7-16v1M14-13v1"/>',
     '<path fill="#ebb545" d="M-4-15Q-3-3 7 0Q-3 3-4 15Q-6 3-16 0Q-6-3-4-15M12-15V-5M7-10H17M12 8V14M9 11H15"/>',
     '<rect x="-16" y="5" width="32" height="10" rx="5" fill="#7ab8a4"/><path d="M13-6H-11L-3-14M-11-6L-4 1"/>',
     '<rect x="-16" y="5" width="32" height="10" rx="5" fill="#dc7658"/><path d="M0-17V0L-8-8M0 0L8-8"/>'
   ][k-31]
   return '<g transform="translate('+(x+49)+' '+(y+20)+')" pointer-events="none"><circle r="27" fill="#fff8e6" stroke="#b68c60" stroke-width="3"/><g fill="#376c63" stroke="#376c63" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'+icon+'</g></g>'
 }
 if(k===30)return '<g transform="translate('+(x+54)+' '+(y+23)+')" pointer-events="none"><circle r="27" fill="#fff7e5" stroke="#bd9065" stroke-width="3"/><path d="M-17-10L-8-4Q6-16 19 0Q6 16-8 4L-17 10Z" fill="#639998"/><circle cx="9" cy="-1" r="3" fill="#253b39"/></g>'
 if(k<18||k>26)return ''
 const mark=['▤','♢','✦','☀','…','✉','…','✉','♪'][k-18]
 return '<g transform="translate('+(x+52)+' '+(y+20)+')" pointer-events="none"><circle r="27" fill="#fff8df" stroke="#ac6b40" stroke-width="3"/><text text-anchor="middle" y="14" font-size="41" font-weight="bold" fill="#c57431">'+mark+'</text></g>'
}
