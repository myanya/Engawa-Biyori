import {profileOf,catKinds,localHobbies,coats,clothes,rosterLimit} from './residents.js'
import {districts,whereabouts} from './district.js'
import {portrait} from './view.js'
import {jobs} from './town.js'

export function residentTitle(a){
 return a.cat?catKinds[a.kind]:(jobs[a.id]||'ご近所さん')
}
function connection(w,a){
 if(a.cat){
   const names=a.helpers.map(i=>w.actors[i].name).join('・')
   return a.kind==='pet'?districts[a.residence]+'　飼い主は'+names:
     a.kind==='community'?'世話役　'+names:'決まった家や世話役なし'
 }
 const cats=w.actors.filter(c=>c.helpers.includes(a.id)).map(c=>c.name)
 return cats.length?cats.join('・')+'のお世話':a.hobby?'趣味は'+a.hobby:districts[a.residence]+'の家主'
}
function mealReport(w,a){
 const pairs=a.cat?Object.entries(a.served).map(([i,n])=>w.actors[i].name+'から '+n+'回'):
   w.actors.filter(c=>c.served[a.id]).map(c=>c.name+'に '+c.served[a.id]+'回')
 return pairs.length?'ごはん　'+pairs.join('、'):''
}
export function profileLink(w,a){
 const meal=mealReport(w,a)
 return '<div class="personNote"><span><b>'+residentTitle(a)+'</b>　'+connection(w,a)+(meal?'<small>'+meal+'</small>':'')+'</span><button id="residentEdit">プロフィール</button></div>'
}
export function townBook(w){
 const cats=w.actors.filter(a=>a.cat),humans=w.actors.filter(a=>!a.cat)
 const group=(name,people,unit,add)=>'<section><h3>'+name+'　'+people.length+unit+
    '<button id="'+add+'"'+(w.actors.length>=rosterLimit?' disabled':'')+'>＋ '+name+'を追加</button></h3>'+
    people.map(a=>'<button class="residentCard" id="member'+a.id+'">'+portrait(a)+'<span><b>'+a.name+'</b><em>'+residentTitle(a)+'</em><small>'+connection(w,a)+'</small><small class="meal">'+mealReport(w,a)+'</small></span><span aria-hidden="true">›</span></button>').join('')+'</section>'
 return '<div class="register"><div class="bookIntro"><b>町の仲間　'+w.actors.length+' / '+rosterLimit+'</b>　'+
    (w.actors.length>=rosterLimit?'この町は満員です。':'名前を押すと編集できます。')+'</div><div class="bookList">'+
    group('猫',cats,'匹','addCat')+group('人',humans,'人','addHuman')+'</div>'+
    '<p class="muted">ごはんは、相手から受け取って食べた回数です。世話役が変わっても、これまでの記録は残ります。</p></div>'
}
function freshProfile(w,cat){
 const names=cat?['すず','もち','トラ','あずき']:['小林さん','星さん','上田さん','林さん']
 const used=new Set(w.actors.map(a=>a.name))
 let name=names.find(n=>!used.has(n))
 for(let i=1;!name;i++)if(!used.has(names[0]+i))name=names[0]+i
 const look=[3,4,5,0,1,2].find(i=>!w.actors.some(a=>a.cat===cat&&a.look===i))??3
 return {name,cat,look,label:cat?'甘えん坊':'おだやか',kind:cat?'stray':undefined,helpers:[],
    residence:cat?-1:1,hobby:cat?undefined:'読書',base:.3,desire:1,care:.55,conflict:0}
}
// Changing an option never rebuilds the form. Typed names and unchecked permissions survive.
export function residentForm(w,id,cat,show,back,apply){
 const el=k=>document.getElementById(k),person=w.actors[id],p=person?profileOf(person):freshProfile(w,cat)
 const humans=w.actors.filter(a=>!a.cat),houses=w.home.houses,looks=cat?coats:clothes
 const selectBox=(key,title,options,sel)=>'<label>'+title+'<select id="'+key+'">'+options.map(([v,s])=>'<option value="'+v+'"'+(v===sel?' selected':'')+'>'+s+'</option>').join('')+'</select></label>'
 const tickBox=(key,title,on)=>'<label><input type="checkbox" id="'+key+'"'+(on?' checked':'')+'>'+title+'</label>'
 const homes=houses.map(h=>[h.zone,districts[h.zone]]),zones=[...homes,[1,'路地']]
 const form=cat?selectBox('catKind','暮らし方',Object.entries(catKinds),p.kind)+
    '<div id="petOptions">'+selectBox('owner','飼い主',humans.map(a=>[a.id,a.name]),p.helpers[0])+
    selectBox('homeZone','帰れる家',homes,p.residence)+'</div>'+
    '<div id="helpers">世話をする人（１人以上）<div class="checkGroup">'+humans.map(a=>tickBox('help'+a.id,a.name,p.helpers.includes(a.id))).join('')+'</div></div>'+
    '<div id="noHome" class="muted">決まった家や世話役はありません。訪問を許可した家には入れます。</div>':
    id>=5?selectBox('homeZone','拠点',zones,p.residence)+selectBox('pastime','趣味',localHobbies.map(s=>[s,s]),p.hobby):
    '<div class="muted">'+districts[p.residence]+'の家主　'+jobs[id]+'<br>仕事と拠点は固定です。</div>'
 const sliders=[['base','接触の心地よさ',1],['desire','接触への欲求',2],['care','感じやすさ',2],['conflict','自己像との葛藤',1]]
 show(person?p.name+'のプロフィール':cat?'猫を迎える':'人を迎える',
 '<div class="residentForm"><div class="bookIntro">'+(person?'いまは'+whereabouts(person)+'。学習、思い出、相手への慣れは引き継ぎます。':'新しい仲間は、自分だけの記憶とニューラルネットワークを持ちます。')+'</div>'+
 '<div class="editColumns"><section><div class="fields"><label>名前<input id="nick" type="text" maxlength="6"></label><label>自己紹介<input id="self" type="text" maxlength="6"></label></div>'+
 '<small>どちらも日本語か英数字で６文字まで</small><div class="lookGrid">'+
 looks.map((s,i)=>'<button id="look'+i+'">'+portrait({...p,id,look:i})+'<span>'+s+'</span></button>').join('')+'</div></section>'+
 '<section>'+form+'<div class="allowedHouses">家への出入り<div class="checkGroup">'+
 houses.map(h=>tickBox('allow'+h.zone,districts[h.zone],h.guests.includes(id))).join('')+'</div></div>'+
 (person?'':selectBox('startZone','最初の場所',zones,1))+'</section></div>'+
 '<details><summary>性格と知能</summary><div class="fields">'+sliders.map(([k,s,max])=>'<label>'+s+'　<output>'+p[k]+'</output><input type="range" id="trait'+k+'" min="0" max="'+max+'" step=".01" value="'+p[k]+'"></label>').join('')+'</div>'+
 (person?'<p>隠れ層の幅は '+person.nn.q.a.length+'。知能と学習の設定は研究室で変更できます。</p>':selectBox('newWidth','隠れ層の幅',[8,12,24,40].map(n=>[n,n]),12))+'</details>'+
 '<div id="formProblem" role="alert"></div><div class="row"><button id="bookBack">‹ 住民帳</button><button class="primary" id="savePerson">'+(person?'変更を適用':'町に迎える')+'</button></div></div>')
 el('nick').value=p.name;el('self').value=p.label
 const choose=i=>{
   p.look=i
   looks.forEach((s,j)=>el('look'+j).setAttribute('aria-pressed',String(i===j)))
 }
 looks.forEach((s,i)=>el('look'+i).onclick=()=>choose(i))
 choose(p.look)
 for(const [k] of sliders){
   const range=el('trait'+k)
   range.oninput=()=>range.previousElementSibling.textContent=range.value
 }
 const access=new Set(houses.filter(h=>h.guests.includes(id)).map(h=>h.zone))
 const refresh=()=>{
   if(cat){
     p.kind=el('catKind').value
     el('petOptions').hidden=p.kind!=='pet'
     el('helpers').hidden=p.kind!=='community'
     el('noHome').hidden=p.kind!=='stray'
   }
   p.residence=cat&&p.kind!=='pet'?-1:el('homeZone')?+el('homeZone').value:p.residence
   for(const {zone} of houses){
     const b=el('allow'+zone)
     b.disabled=p.residence===zone
     b.checked=b.disabled||access.has(zone)
     b.onchange=()=>{if(b.checked)access.add(zone);else access.delete(zone);refresh()}
   }
   if(!person){
     const start=el('startZone')
     for(const o of start.options)o.disabled=+o.value!==1&&!el('allow'+o.value).checked
     if(start.options[start.selectedIndex]?.disabled||start.selectedIndex<0)start.value='1'
   }
 }
 if(cat)el('catKind').onchange=refresh
 if(el('homeZone'))el('homeZone').onchange=refresh
 refresh()
 el('bookBack').onclick=back
 el('savePerson').onclick=()=>{
   refresh()
   p.name=el('nick').value.trim();p.label=el('self').value.trim()
   p.access=[...access]
   if(cat)p.helpers=p.kind==='pet'?[+el('owner').value]:p.kind==='community'?humans.filter(h=>el('help'+h.id).checked).map(h=>h.id):[]
   else if(id>=5)p.hobby=el('pastime').value
   if(!person){p.start=+el('startZone').value;p.width=+el('newWidth').value}
   for(const [k] of sliders)p[k]=+el('trait'+k).value
   apply(p,el('formProblem'))
 }
}
