import {districts,area,whereabouts,allowed,backdrops} from './district.js'
import {scene,portrait} from './view.js'
import {types,clock} from './sim.js'

export function townGrid(w,chosen){
 const cards=[0,2,1].map(z=>{
   const agents=w.actors.filter(a=>!a.away&&area(a)===z)
   return '<button class="mapCard" data-area="'+z+'" aria-label="'+districts[z]+'を見る">'+
     scene(w,chosen,{zone:z,names:true})+
     '<span>'+districts[z]+'　'+agents.length+'</span></button>'
 }).join('')
 const names=w.actors.map(a=>'<button class="miniWho'+(chosen===a.id?' on':'')+'" data-agent="'+a.id+'">'+
   portrait(a)+'<span>'+a.name+'<small>'+whereabouts(a)+'</small></span></button>').join('')
 return cards+'<div class="townNames"><b>いまの居場所</b>'+names+'</div>'
}
export function accessPage(w){
 const houses=w.home.houses.map(h=>{
   const goods=w.items.filter(o=>area(o)===h.zone)
   const rooms=Object.keys(types).map(k=>{
     const count=goods.filter(o=>o.type===k).length
     return count?'<span>'+types[k]+' '+count+'</span>':''
   }).filter(Boolean).join('　')
   const list=w.actors.filter(a=>a.residence!==h.zone).map(a=>{
     const yes=allowed(w,a,h.zone)
     return '<button data-guest="'+a.id+'" data-house="'+h.zone+'" aria-pressed="'+yes+'">'+portrait(a)+a.name+
         '<span>'+(yes?'✓ 許可':'不可')+'</span></button>'
   }).join('')
   return '<section><svg viewBox="0 0 1536 1024"><use href="#'+backdrops[h.zone]+'"/></svg><h3>'+districts[h.zone]+'</h3>'+
    '<p>家主　'+w.actors[h.owner].name+'　／　飼い猫　'+w.actors.filter(a=>a.cat&&a.residence===h.zone).map(a=>a.name).join('・')+'</p>'+
    '<small>'+rooms+'</small><div>'+list+'</div></section>'
 }).join('')
 return '<p>家ごとに、訪問できる猫と人を選べます。家族はいつでも帰宅できます。</p><div class="houses">'+houses+
   '</div><p class="muted">変更は次の行動から有効です。訪問中に許可を外しても、そのまま過ごして路地へ出られます。きなこは路地を拠点にする猫、森さんは近所を歩く写真家です。</p>'
}
export function destinations(w,id){
 const visits=w.daybook.scenes.filter(s=>s.id===id&&s.kind.startsWith('visit'))
 return !visits.length?'':'<div class="snapRow visits"><strong>今日最初の移動</strong>'+visits.map(s=>'<button data-snapshot="'+s.frame.tick+'">'+clock(s.frame.tick).time+'　'+districts[area(s.frame.actors[id])]+'へ ›</button>').join('')+'</div>'
}
