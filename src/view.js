import {W,H,sense,visible,actions,clock} from './sim.js'
export const center=(x,y)=>[238+x*106,[233,331,454,537,620,703,786,869][y]]
export function cell(x,y){
  const r=Math.round((x-238)/106)
  for(let i=0;i<H;i++){
    const [cx,cy]=center(r,i)
    if(Math.abs(cx-x)<=54&&Math.abs(cy-y)<=50&&r>=0&&r<W)return {x:r,y:i}
  }
}
const bounds=[[51,424,372,343],[457,444,348,322],[882,196,294,581],[1306,193,284,586]]
export function sprite(i,x,y,h,left=false){
  const [bx,by,bw,bh]=bounds[i],ww=h*bw/bh
  return '<g transform="translate('+x+' '+y+') scale('+(left?-1:1)+' 1)"><svg overflow="hidden" x="'+(-ww/2)+'" y="'+(-h)+'" width="'+ww+'" height="'+h+'" viewBox="'+[bx,by,bw,bh].join(' ')+'"><use href="#friends"/></svg></g>'
}
export function portrait(a){
  return '<svg class="portrait" viewBox="0 0 100 100">'+sprite(a.id,50,a.cat?92:172,a.cat?84:168)+'</svg>'
}
const props={
 food:'<path d="M-40 -25h80l-7 21Q0 10 -33 -4Z" fill="#3e9eaa"/><ellipse cy="-25" rx="40" ry="16" fill="#fff3d1"/><ellipse cy="-26" rx="29" ry="11" fill="#b46c38" stroke="none"/><path stroke="#f4b069" d="M-18 -28h8m8 6h7m5 -9h8"/>',
 bed:'<ellipse cy="-19" rx="57" ry="33" fill="#358477"/><ellipse cy="-29" rx="56" ry="28" fill="#7ac3a1"/><ellipse cy="-26" rx="41" ry="17" fill="#b9dbac" stroke="#478d7a" />',
 rock:'<path d="M-33 -39h66L22 0h-44Z" fill="#d87e4c"/><path d="M-39 -50H39V-33H-39Z" fill="#efaa63"/><path d="M0 -48Q-53 -32 -45 -77Q-22 -78 -12 -66Q-20 -108 6 -102Q18 -99 14 -72Q29 -96 49 -79Q49 -53 9 -49Z" fill="#539054"/><path stroke="#abd56c" d="M-14 -58l-17 -10M2 -56l1 -32M13 -58l19 -16"/>',
 box:'<path d="M-49 -62h98V0h-98Z" fill="#c28747"/><path d="M-49 -62H49L39 -34H-39Z" fill="#704832"/><path d="M-50 -34H50V3H-50Z" fill="#e1a960"/><path d="M-52 -35L-64 -7H-10L0 -35L10 -7H65L51 -35Z" fill="#ffcd85"/>'
}
export const labelOf=a=>a.act===7?'お昼寝中':actions[a.act]
export function scene(w,chosen,ui={}){
  const pov=ui.recorded
  const base=w.actors[chosen],me=pov?{...base,mind:{vision:pov.vision}}:base
  const obs=pov?{seen:pov.seen.map(i=>w.actors[i]),heard:pov.heard,smell:pov.smell.map(i=>w.items[i])}:
    ui.manual||ui.ears?sense(w,me):null
  const camera=ui.manual?[me,...obs.seen]:w.actors
  const inSight=o=>pov&&me.act===7?o.x===me.x&&o.y===me.y:visible(w,me,o)
  let out=''
  const time=(480+w.tick*.4)%1440
  if(time>=1080||time<360)out+='<rect width="1536" height="1024" fill="#1f2455" opacity=".43"/>'
  else if(time>=990||time<420)out+='<rect width="1536" height="1024" fill="#f58a44" opacity=".2"/>'
  if(ui.manual)out+='<rect width="1536" height="1024" fill="#132d35" opacity=".19"/>'
  if(ui.manual||ui.view||ui.grid||ui.tool||ui.ears)for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const [X,Y]=center(x,y)
    const seen=inSight({x,y})
    let fill=ui.manual&&!seen?'#102237dc':ui.view&&seen?'#fff5b342':'none'
    let stroke=ui.tool||ui.grid?'#44342854':ui.view&&seen?'#fffbe584':'none'
    out+='<rect x="'+(X-52)+'" y="'+(Y-41)+'" width="104" height="82" rx="10" fill="'+fill+'" stroke="'+stroke+'" stroke-width="2"/>'
  }
  for(const o of w.items){
    const [x,y]=center(o.x,o.y)
    if(ui.manual&&!inSight(o)&&!obs.smell.includes(o)) continue
    if(ui.ears&&obs.smell.includes(o))out+='<ellipse cx="'+x+'" cy="'+y+'" rx="99" ry="67" stroke="#fff4ce" stroke-dasharray="8 7" fill="#e6b14c44" stroke-width="5"/>'
    if(pov&&!inSight(o))continue
    out+='<g transform="translate('+x+' '+(y+17)+')" stroke="#563f35" stroke-width="4" stroke-linejoin="round"><ellipse cy="-2" rx="49" ry="12" stroke="none" fill="#31221550"/>'+props[o.type]+'</g>'
  }
  if(ui.ears||ui.manual)for(const h of obs.heard){
    const [x,y]=center(me.x,me.y)
    out+='<text x="'+(x+h.x*136)+'" y="'+(y+h.y*102)+'" font-size="54" stroke="white" paint-order="stroke" stroke-width="9" fill="#3569a9">♪</text>'
  }
  // Keep neighbouring sprites legible in a still. Never change map coordinates,
  // perception or movement. Only name the featured pair in an album scene.
  const focus=ui.focus||[]
  const contacts=pov?w.pairs.filter(p=>camera.some(a=>a.id===p.cat)&&camera.some(a=>a.id===p.man)):
    focus.length?w.pairs.filter(p=>focus.includes(p.cat)&&focus.includes(p.man)):w.pairs
  const labels=[],hearts=[]
  for(const a of [...camera].sort((a,b)=>a.y-b.y)){
    const [cx,y]=center(a.x,a.y),active=a.id===chosen,sleep=a.act===7
    const featured=!focus.length||focus.includes(a.id)
    // The sleeper can still feel contact. A single heart is anchored to
    // their own label without revealing the other participant's position.
    const touch=(pov&&active?w.pairs:contacts).find(p=>p.cat===a.id||p.man===a.id)
    const stacked=ui.names&&camera.some(b=>a.x===b.x&&Math.abs(a.y-b.y)===1&&a.cat!==b.cat)
    const x=cx+(stacked?(a.cat?-39:39):0)
    const ht=a.cat?86:160
    let top=y+30-ht
    out+='<g data-who="'+a.id+'"><ellipse cx="'+x+'" cy="'+(y+24)+'" rx="47" ry="18" fill="#42251952"/>'
    if(ui.prev&&!ui.manual){
      const prev=ui.prev[a.id]
      const [px,py]=center(prev.x,prev.y)
      if(x!==px||y!==py)out+='<animateTransform attributeName="transform" type="translate" values="'+(px-x)+' '+(py-y)+';'+Math.round((px-x)*.5)+' '+(Math.round((py-y)*.5)-13)+';0 0" dur=".28s" begin="indefinite" class="hop" fill="freeze"/>'
    }
    if(active)out+='<ellipse cx="'+x+'" cy="'+(y+24)+'" rx="54" ry="22" stroke="#fffaf0" stroke-width="6" fill="#fff3b046"/>'
    out+=sprite(a.id,x,y+30,ht,a.face<0)
    if(active||ui.names&&featured){
      const yy=top-56,wide=a.cat?102:146
      const labelX=x+(stacked?(a.cat?-34:34):0)
      const tag='<g transform="translate('+labelX+' '+yy+')"><rect x="'+(-wide/2)+'" width="'+wide+'" height="45" rx="18" fill="'+(active?'#1c5046':'#fffaf0')+'" stroke="#fff7d7" stroke-width="3"/><text text-anchor="middle" y="33" font-family="sans-serif" font-weight="bold" font-size="28" fill="'+(active?'white':'#2d453e')+'">'+a.name+'</text></g>'
      if(ui.names&&touch){
        // Place each heart on the outside edge of the pair, above all sprites and labels.
        const other=w.actors[a.cat?touch.man:touch.cat]
        const side=pov&&!contacts.includes(touch)?1:Math.sign(a.x-other.x)||(a.cat?-1:1)
        const hx=labelX+side*(wide/2+22)
        hearts.push('<g data-heart-for="'+a.id+'" pointer-events="none"><title>♥ '+a.name+
          '</title><use href="#heart" x="'+(hx-38)+'" y="'+(yy-29)+'" width="76" height="72"/></g>')
      }
      if(ui.names)labels.push(tag)
      else out+=tag
    }
    if((touch&&!ui.names)||(!touch&&sleep)){
      out+='<text x="'+(x+(stacked&&a.cat?-66:36))+'" y="'+(top+(ui.names?32:18))+'" fill="'+(touch?'#dd4b40':'#425d96')+'" paint-order="stroke" stroke="#fffdeb" stroke-width="8" font-family="sans-serif" font-weight="bold" font-size="44">'+(touch?'♥':'Zz')+'</text>'
    }
    out+='</g>'
  }
  return out+labels.join('')+hearts.join('')
}
export function still(w,selected,partner){
  return '<svg viewBox="0 0 1536 1024"><use href="#garden"/>'+scene(w,selected,{names:true,focus:partner==null?[]:[selected,partner]})+'</svg>'
}
export function personalStill(f,id){
  const obs=f?.senses?.[id]
  if(!obs)return '<div class="lost">当時の視点を復元できません。</div>'
  return '<svg viewBox="0 0 1536 1024"><use href="#garden"/>'+
    scene(f,id,{recorded:obs,manual:true,ears:true,names:true})+'</svg>'
}
export const nfmt=n=>n.toLocaleString('ja-JP')
export const signed=n=>(n>=0?'+':'')+n.toFixed(2)
export function meter(title,v,color='#428474'){
  const percent=Math.round(100*Math.max(0,Math.min(1,v)))
  return '<div class="meter"><span>'+title+'</span><div class="track"><div style="background:'+color+';width:'+percent+'%"></div></div><span>'+percent+'%</span></div>'
}
const evtName={start:'はじまり',touch:'キャッチ',food:'ごはん',sleep:'お昼寝',edit:'介入',hide:'隠れ家',body:'変化'}
export function entry(e,earliest,saved=false){
  const date=clock(e.t),expired=e.t<earliest,disabled=expired&&!saved&&!e.frame&&!e.hasFrame
  const mark=disabled?'':expired&&saved?'<span class="triangle">▶</span>':'›'
  return '<button class="event '+e.type+'" data-event="'+e.n+'" '+(disabled?'disabled':expired&&saved?'title="保存した場面を再生"':'')+
    '><time>'+date.day+'日 '+date.time+'</time><em>'+(e.role||evtName[e.type])+'</em><span>'+e.text+'</span><span>'+mark+'</span></button>'
}
