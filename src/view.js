import {teamOf,teamColor,teamName} from './teams.js'
import {discreet,myMeeting,junction} from './news.js'
import {area,backdrops,sameArea} from './district.js'
import {sunny} from './range.js'
import {ornaments} from './rangeview.js'
import {bookArt} from './shops.js'
import {keeper,awayLabels,bedNames} from './life.js'
import {drawPose,stage,poseNames} from './poses.js'
import {W,H,sense,visible,actionName,clock,levelAt} from './sim.js'
export const center=(x,y)=>[238+x%W*106,[233,331,454,537,620,703,786,869][y]]
export function cell(x,y){
  const r=Math.round((x-238)/106)
  for(let i=0;i<H;i++){
    const [cx,cy]=center(r,i)
    if(Math.abs(cx-x)<=54&&Math.abs(cy-y)<=50&&r>=0&&r<W)return {x:r,y:i}
  }
}
export function portrait(a){
  return '<svg class="portrait" viewBox="0 0 100 100">'+drawPose(a,'stand',50,a.cat?92:172,false,a.cat?84:168)+'</svg>'
}
const props={
 step:'<path fill="#985c3c" d="M-39-22H39V1H26V-9H-26V1H-39Z"/><path fill="#d39755" d="M-48-30H48V-17H-48Z"/><path fill="#f9cc84" d="M-48-30L-35-52H35L48-30Z"/><path stroke="#be8347" stroke-width="3" d="M-40-42H40M-31-36H-6M16-47H27"/>',
 fence:'<path fill="#dbbf92" d="M-51-71H51V0H-51Z"/><path fill="#af8970" d="M-51-16H51V0H-51Z"/><path fill="#a58c73" stroke="none" d="M-51-66H51V-48H-51Z"/><path fill="#4f6269" d="M-53-76H53V-59H-53Z"/><path fill="#829997" d="M-53-74L-44-95H44L53-74Z"/><path stroke="#435357" d="M-30-94L-36-73V-59M-10-94L-12-73V-59M10-94L12-73V-59M30-94L36-73V-59"/><path stroke="#ffdfa3" d="M-44-42H-31M-27-42H-22M13-27H36"/>',
 food:'<path d="M-40 -25h80l-7 21Q0 10 -33 -4Z" fill="#3e9eaa"/><ellipse cy="-25" rx="40" ry="16" fill="#fff3d1"/><ellipse cy="-26" rx="29" ry="11" fill="#b46c38" stroke="none"/><path stroke="#f4b069" d="M-18 -28h8m8 6h7m5 -9h8"/>',
 bed:'<ellipse cy="-19" rx="57" ry="33" fill="#358477"/><ellipse cy="-29" rx="56" ry="28" fill="#7ac3a1"/><ellipse cy="-26" rx="41" ry="17" fill="#b9dbac" stroke="#478d7a" />',
 rock:'<path d="M-33 -39h66L22 0h-44Z" fill="#d87e4c"/><path d="M-39 -50H39V-33H-39Z" fill="#efaa63"/><path d="M0 -48Q-53 -32 -45 -77Q-22 -78 -12 -66Q-20 -108 6 -102Q18 -99 14 -72Q29 -96 49 -79Q49 -53 9 -49Z" fill="#539054"/><path stroke="#abd56c" d="M-14 -58l-17 -10M2 -56l1 -32M13 -58l19 -16"/>',
 box:'<path d="M-49 -62h98V0h-98Z" fill="#c28747"/><path d="M-49 -62H49L39 -34H-39Z" fill="#704832"/><path d="M-50 -34H50V3H-50Z" fill="#e1a960"/><path d="M-52 -35L-64 -7H-10L0 -35L10 -7H65L51 -35Z" fill="#ffcd85"/>'
}
export const labelOf=a=>a.away?awayLabels[a.away]:a.act===17?'帰宅したところ':a.act===10&&!a.gesture?'立ち上がる':a.act===7?'お昼寝中':a.hand!=null&&a.act===0?'手を伸ばして待つ':
  a.gesture?.result==='miss'?'届かなかった':a.gesture?.result==='avoid'?'かわされた':actionName(a,a.act)
// Fit the visible participants and the outside edges of both heart labels.
// The world is never recentered on a hidden partner, even on a saved turn.
function cropFor(cast,subjects){
  const group=cast.filter(d=>subjects.includes(d.a.id))
  const x0=Math.min(...group.map(d=>d.x)),x1=Math.max(...group.map(d=>d.x))
  const top=Math.min(...group.map(d=>d.y-d.h)),bottom=Math.max(...group.map(d=>d.y))
  const width=Math.ceil(Math.max(444,x1-x0+328,1.5*(bottom-top+165))/3)*3
  const height=width*2/3
  const x=Math.max(0,Math.min(1536-width,Math.round((x0+x1-width)/2)))
  const y=Math.max(0,Math.min(1024-height,Math.round((top+bottom-height-40)/2)))
  return [x,y,width,height]
}
function accents(d){
  const x=d.x+(d.left?1:-1)*d.w*.52,y=d.y-d.h*.8
  let shape=''
  if(d.pose==='eat'&&d.a.cat){
    return '<g transform="translate('+(d.x+(d.left?-1:1)*d.w*.31)+' '+(d.y-1)+')" pointer-events="none" fill="#c47932" stroke="#fff2cc" stroke-width="2"><path d="M-9 0h6v6h-6zM0 3h7v6h-7zM10 -1h5v5h-5z"/></g>'
  }
  if(d.a.flinch)shape='<path d="M-30 0h17v7h-17zM-20-24l15 13-5 6-15-13zM-2-33h7v17h-7z" fill="#ffb125"/>'
  else if(d.pose==='dodge')shape='<path d="M-19 6l22-8m-10 18 15-6" fill="none" stroke="#fffbe2" stroke-width="5"/>'
  else if(d.a.gesture?.result==='miss'||d.a.gesture?.result==='avoid')
    shape='<path d="M0-10L9 4V12L5 16H-4L-9 12V4Z" fill="#59b5de"/><path d="M-4 6v6h4" fill="none"/>'
  else if(d.pose==='sleep')shape='<text x="-8" y="4" font-size="25" font-weight="bold" fill="#425d96">Zz</text>'
  if(!shape)return ''
  return '<g transform="translate('+x+' '+y+') scale('+(d.left&&d.pose!=='sleep'?-1:1)+' 1)" pointer-events="none" stroke="#fff8de" stroke-width="4" paint-order="stroke">'+shape+'</g>'
}
function nameBadge(a,x,y,active){
  const width=Math.max(a.cat?90:130,a.name.length*25+20)
  return '<g pointer-events="none" transform="translate('+x+' '+y+')"><rect x="'+(-width/2)+'" width="'+width+'" height="38" rx="15" fill="'+(active?'#1c5046':'#fffaf0')+'" stroke="#fff7d7" stroke-width="3"/><text text-anchor="middle" y="27" font-family="sans-serif" font-weight="bold" font-size="25" fill="'+(active?'white':'#2d453e')+'">'+a.name+'</text></g>'
}
export function cushion(i){
  const [rim,light,shade]=[['#e57f79','#ffb9a3','#bd585c'],['#719bcc','#badffc','#4c70a3'],['#ed9e49','#ffcf85','#c6793c']][i]
  return '<g data-bed="'+i+'" stroke="#633f39" stroke-width="4"><title>'+bedNames[i]+'のベッド</title>'+
    '<ellipse cy="-16" rx="56" ry="27" fill="'+shade+'"/><ellipse cy="-28" rx="57" ry="29" fill="'+light+'"/>'+
    '<ellipse cy="-26" rx="41" ry="18" stroke="'+rim+'" stroke-width="6" fill="#fff2d7"/>'+
    '<path fill="'+rim+'" d="M-54-23Q0 9 54-23L50-5Q0 26 -50-5Z"/>'+
    '<use href="#paw" x="-10" y="-10" width="20" height="20" color="#fff9e8" stroke="none"/></g>'
}
export function awayArt(a,attrs='class="board"'){
  if(a.id===3)return bookArt(a,attrs)
  const x=a.away==='shop'||a.bag?774:6,y=a.away==='road'?516:4
  return '<svg '+attrs+' viewBox="'+x+' '+y+' 756 504" overflow="hidden" data-outside="'+a.away+'"><title>'+a.name+'　'+awayLabels[a.away]+'</title><use href="#outside"/></svg>'
}
function inset(a){
  return '<g data-who="'+a.id+'" transform="translate(36 695)"><rect x="-6" y="-6" width="348" height="290" fill="#fff9e8" rx="13"/>'+
    awayArt(a,'width="336" height="224"')+'<text text-anchor="middle" font-size="29" font-weight="bold" x="168" y="264" fill="#214940">'+a.name+' ・ '+awayLabels[a.away]+'</text></g>'
}
export function scene(w,chosen,ui={}){
  const pov=ui.recorded
  const base=w.actors[chosen],me=pov?{...base,mind:{vision:pov.vision}}:base
  const zone=ui.manual||ui.zoom?area(me):ui.zone??area(me)
  const here=zone===area(me)
  if(me.away&&(ui.manual||ui.zoom))return awayArt(me)
  const obs=pov?{odor:pov.odor,seen:pov.seen.map(i=>w.actors[i]),heard:pov.heard,smell:pov.smell.map(i=>w.items[i])}:
    ui.manual||ui.ears&&here?sense(w,me):null
  const camera=ui.manual?[me,...obs.seen]:w.actors.filter(a=>!a.away&&area(a)===zone)
  const inSight=o=>pov&&me.act===7?o.x===me.x&&o.y===me.y:visible(w,me,o)
  let out=''
  const time=(480+w.tick*.4)%1440
  if(time>=1080||time<360)out+='<rect width="1536" height="1024" fill="#1f2455" opacity=".43"/>'
  else if(time>=990||time<420)out+='<rect width="1536" height="1024" fill="#f58a44" opacity=".2"/>'
  if((w.home?.tier??w.tier)>=2)for(let j=2;j<=6;j++)for(let i=0;i<=10;i++){
    if(!sunny(w.tick,{x:i,y:j}))continue
    const [x,y]=center(i,j)
    out+='<rect x="'+(x-53)+'" y="'+(y-42)+'" width="106" height="84" fill="#fff299" opacity=".26"/>'
  }
  if(ui.manual)out+='<rect width="1536" height="1024" fill="#132d35" opacity=".19"/>'
  if(ui.manual||ui.view||ui.grid||ui.tool||ui.ears)for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const [X,Y]=center(x,y)
    const seen=inSight({x:x+zone*W,y})
    let fill=ui.manual&&!seen?'#102237dc':ui.view&&seen?'#fff5b342':'none'
    let stroke=ui.tool||ui.grid?'#44342854':ui.view&&seen?'#fffbe584':'none'
    out+='<rect x="'+(X-52)+'" y="'+(Y-41)+'" width="104" height="82" rx="10" fill="'+fill+'" stroke="'+stroke+'" stroke-width="2"/>'
  }
  for(const o of w.items){
    if(area(o)!==zone)continue
    const [x,y]=center(o.x,o.y)
    if(ui.manual&&!inSight(o)&&!obs.smell.includes(o)) continue
    if(ui.ears&&obs?.smell.includes(o))out+='<ellipse cx="'+x+'" cy="'+y+'" rx="99" ry="67" stroke="#fff4ce" stroke-dasharray="8 7" fill="#e6b14c44" stroke-width="5"/>'
    if(pov&&!inSight(o))continue
    out+='<g transform="translate('+x+' '+(y+17)+')" stroke="#563f35" stroke-width="4" stroke-linejoin="round"><ellipse cy="-2" rx="49" ry="12" stroke="none" fill="#31221550"/>'+(o.bed==null?props[o.type]:cushion(o.bed))+'</g>'
  }
  const agreed=pov?pov.rendezvous:w.home&&myMeeting(w,chosen)?.agreed!=null
  if(zone===1&&agreed&&!me.away&&me.act!==7){
    const [x,y]=center(junction.x,junction.y)
    out+='<g data-meeting="square" transform="translate('+x+' '+y+')" pointer-events="none"><ellipse rx="46" ry="27" fill="#fff2d6aa" stroke="#c96338" stroke-dasharray="10 6" stroke-width="4"/><path d="M-15 3V-81" stroke="#593e31" stroke-width="6"/><path d="M-12-80H36L20-61L36-42H-12Z" fill="#d76444" stroke="#fff5d9" stroke-width="4"/></g>'
  }
  const tip=pov?pov.reports?.[0]:w.home?.social?.members[chosen].tip
  if(here&&tip&&area(tip)===zone&&(ui.manual||ui.ears)&&!me.away&&me.act!==7){
    const [x,y]=center(tip.x,tip.y)
    out+='<g data-report="pending" transform="translate('+x+' '+y+')" pointer-events="none"><circle r="39" fill="#fff9e5" stroke="#935530" stroke-width="5" stroke-dasharray="10 6"/><text font-size="52" y="17" text-anchor="middle" fill="#955433" font-weight="bold">?</text></g>'
  }
  if(!zone&&w.foot&&!ui.manual)out+='<g fill="#21584d" stroke="#fffaf0" stroke-width="10" paint-order="stroke" font-size="50" font-weight="700"><text x="670" y="962">♪ こつこつ</text></g>'
  if(obs&&(ui.ears||ui.manual))for(const h of obs.heard){
    const [x,y]=center(me.x,me.y)
    out+='<text x="'+(x+h.x*136)+'" y="'+(y+h.y*102)+'" font-size="54" stroke="white" paint-order="stroke" stroke-width="9" fill="#3569a9">'+(h.gate?'♪♪':'♪')+'</text>'
  }
  if(obs?.odor){
    const [x,y]=center(me.x,me.y),o=obs.odor
    out+='<g data-odor="'+o.power+'" transform="translate('+(x+o.x*124)+' '+(y+o.y*95+(o.x||o.y?0:58))+')" fill="none" stroke-linecap="round">'
    for(let i=0;i<o.power;i++){
      const path='M'+(18*i-9*(o.power-1))+' 17q-12-7 0-19t0-19'
      out+='<path d="'+path+'" stroke="#fff8ec" stroke-width="12"/><path d="'+path+'" stroke="#9454a3" stroke-width="6"/>'
    }
    out+='</g>'
  }
  const focus=ui.focus||[]
  const cast=stage(w,camera,center,levelAt,focus,!!ui.tool)
  const chosenPose=cast.find(d=>d.a.id===chosen)
  const subjects=focus.length>1?[...focus]:[chosen,chosenPose?.partner]
  // A shared encounter can include a second cat or a second person.
  for(const d of cast)if(d.onFarSide&&(subjects.includes(d.partner)||subjects.includes(d.a.id))){
    subjects.push(d.a.id,d.partner,cast.find(v=>v.a.id===d.partner).partner)
  }
  const crop=ui.zoom?cropFor(cast,subjects):[0,0,1536,1024]
  const visibleIds=cast.map(d=>d.a.id)
  const contacts=ui.manual?w.pairs.filter(p=>visibleIds.includes(p.cat)&&visibleIds.includes(p.man)):
    focus.length>1?w.pairs.filter(p=>focus.includes(p.cat)&&focus.includes(p.man)):w.pairs
  const shadows=[],figures=[],labels=[],hearts=[]
  // A foreground hand is part of a complete human pose. Keep that pose on
  // top of its cat, while unrelated figures still follow the depth of the map.
  const order=d=>d.y+(d.partner!=null?(d.a.cat?-24:24):0)
  for(const d of cast.slice().sort((a,b)=>order(a)-order(b))){
    const {a,pose,x,y,h,left}=d,active=a.id===chosen,top=y-h
    const other=cast.find(v=>v.a.id===d.partner)
    const touch=(pov&&active?w.pairs:contacts).find(p=>p.cat===a.id||p.man===a.id)
    const featured=!focus.length||focus.includes(a.id)
    const baseY=y-6+(pose==='leap'?14:0)
    const rx=Math.min(48,d.w*.44)
    let figure='<g data-who="'+a.id+'"><title>'+a.name+'　'+(ui.manual&&!active&&discreet(a.act)?'':pose==='stand'?labelOf(a):poseNames[pose])+'</title>'
    if(ui.prev&&sameArea(ui.prev[a.id],a)&&!ui.manual&&(a.act>=1&&a.act<=4||[33,35,36,69,86].includes(a.act))){
      const prev=ui.prev[a.id]
      const [px,gy]=center(prev.x,prev.y),py=gy-levelAt(w,prev)*39+30
      const dx=px-d.cx,dy=py-d.ground
      if(dx||dy)figure+='<animateTransform attributeName="transform" type="translate" values="'+dx+' '+dy+';'+Math.round(dx*.5)+' '+(Math.round(dy*.5)-(pose==='leap'?27:13))+';0 0" dur=".28s" begin="indefinite" class="hop" fill="freeze"/>'
    }
    shadows.push('<ellipse cx="'+x+'" cy="'+baseY+'" rx="'+rx+'" ry="13" fill="#42251952"/>')
    if(active)shadows.push('<ellipse cx="'+x+'" cy="'+baseY+'" rx="'+(rx+6)+'" ry="17" stroke="#fffaf0" stroke-width="5" fill="#fff3b039"/>')
    const club=a.club??teamOf(w,a.id)?.id
    if(club&&!ui.manual){
      shadows.push('<g pointer-events="none" data-club="'+club+'"><title>'+teamName(club)+'</title><ellipse cx="'+x+'" cy="'+baseY+'" rx="'+(rx+2)+'" ry="15" stroke="'+teamColor(club)+'" stroke-width="6" fill="none"/><path d="M'+(x-rx-3)+' '+baseY+'v-33l25 8-25 9" stroke="#fffae7" stroke-width="4" stroke-linejoin="round" fill="'+teamColor(club)+'"/></g>')
    }
    figures.push(figure+drawPose(a,pose,x,y,left)+accents(d)+(ui.manual&&!active&&discreet(a.act)?'':ornaments(a,x,top))+'</g>')
    const side=other?Math.sign(x-other.x):a.cat?-1:1
    const named=active||ui.names&&featured&&(!ui.zoom||subjects.includes(a.id)||!!touch)
    const lx=d.onFarSide?other.x+side*140:other?(x+other.x)/2+side*Math.max(a.cat?59:65,13*a.name.length+12):x
    const ly=Math.max(13,(other?Math.min(top,other.y-other.h):top)-50)
    if(named){
      // In a vertical pair the lower badge would hide the other cat's face.
      const obscured=a.cat&&!other&&cast.some(v=>v!==d&&v.a.cat&&(v.a.act>=31||a.act>=31)&&
        Math.abs(v.x-lx)<90&&v.y>ly&&v.y-v.h<ly+38)
      const half=Math.max(45,a.name.length*12.5+10)
      const bx=lx-half-70>crop[0]+half?lx-half-70:lx+half+70
      labels.push(nameBadge(a,obscured?bx:lx,ly,active))
    }
    if(touch){
      // The sleeper may feel contact but cannot locate the other participant.
      const hx=named?lx+side*(a.cat?58:79):x+side*41
      const size=ui.names?(ui.zoom?54:76):48
      const hy=Math.max(size/2,named?ly+9:top)
      hearts.push('<g data-heart-for="'+a.id+'" pointer-events="none"><title>♥ '+a.name+
        '</title><use href="#heart" x="'+(hx-size/2)+'" y="'+(hy-size/2)+'" width="'+size+'" height="'+size+'"/></g>')
    }
  }
  const windowArt=here&&ui.zone==null&&!ui.zoom&&!ui.tool&&!ui.manual&&base.away?inset(base):''
  return '<svg class="board" viewBox="'+crop.join(' ')+'"><use href="#'+backdrops[zone]+'"/>'+out+shadows.join('')+figures.join('')+labels.join('')+hearts.join('')+windowArt+'</svg>'
}
export function still(w,selected,partner,zoom=false){
  return scene(w,selected,{names:true,zoom,focus:partner==null?[]:[selected,partner]})
}
export function personalStill(f,id,zoom=false){
  return scene(f,id,{recorded:f.senses[id],manual:true,ears:true,names:true,zoom})
}
export const nfmt=n=>n.toLocaleString('ja-JP')
export const signed=n=>(n>=0?'+':'')+n.toFixed(2)
export function meter(title,v,color='#428474'){
  const percent=Math.round(100*Math.max(0,Math.min(1,v)))
  return '<div class="meter"><span>'+title+'</span><div class="track"><div style="background:'+color+';width:'+percent+'%"></div></div><span>'+percent+'%</span></div>'
}
const evtName={daily:'暮らし',depart:'出勤',wage:'仕事',buy:'買い物',foot:'足音',return:'帰宅',nest:'寝床',spotted:'目撃',skip:'お休み',gesture:'仕草',height:'高い所',start:'はじまり',touch:'キャッチ',food:'ごはん',sleep:'お昼寝',edit:'介入',hide:'隠れ家',body:'変化'}
export function entry(e,earliest,saved=false,life=false){
  const date=clock(e.t),preserved=e.t<earliest&&saved
  const mark=preserved?'<span class="triangle">▶</span>':'›'
  return '<button class="event '+e.type+'" '+(life?'data-life-event':'data-event')+'="'+e.n+'" '+(preserved?'title="保存した場面を再生"':'')+
    '><time>'+date.day+'日 '+date.time+'</time><em>'+(e.role||evtName[e.type])+'</em><span>'+e.text+'</span><span>'+mark+'</span></button>'
}
