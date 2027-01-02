import {defaultLook} from './residents.js'
import {gap} from './district.js'
// Each rectangle in the two sheets encloses one complete, right-facing pose.
// Last number is height in garden units. Sleepers and jumps have lower profiles.
const standing=[[51,424,372,343,86],[457,444,348,322,86],[882,196,294,581,160],[1306,193,284,586,160]]
const catPoses={
  sit:    [[69,48,208,244,87],[65,651,214,245,87]],
  sleep:  [[355,107,238,178,62],[355,714,241,175,62]],
  eat:    [[638,47,249,242,84],[637,648,252,243,84]],
  leap:   [[930,47,294,220,78],[930,649,296,223,78]],
  nuzzle: [[35,337,253,251,89],[33,937,256,254,89]],
  arch:   [[355,337,247,252,89],[354,942,250,253,89]],
  startle:[[638,347,246,241,94],[635,943,254,247,94]],
  dodge:  [[941,392,285,195,68],[943,990,287,201,68]]
}
const humanPoses={
  crouch: [[74,31,184,273,118],[55,638,209,289,122]],
  offer:  [[364,28,230,276,121],[359,638,235,289,125]],
  stroke: [[680,29,254,275,121],[679,641,253,286,125]],
  pull:   [[998,27,187,277,120],[1004,637,191,290,124]],
  bend:   [[51,319,211,301,138],[51,938,215,308,143]],
  pet:    [[357,345,236,276,130],[357,963,236,284,136]],
  eat:    [[696,317,172,304,153],[703,937,169,309,158]],
  sleep:  [[1001,374,182,246,106],[1003,998,186,248,109]]
}
export const poseNames={
  sit:'おすわり',sleep:'お昼寝',eat:'ごはん',leap:'ひと跳び',
  nuzzle:'すりすり',arch:'背中をなでなで',startle:'びくっ',dodge:'ひらり',
  crouch:'しゃがむ',offer:'手を差し出す',stroke:'そっと撫でる',pull:'手を引く',
  bend:'手を伸ばす',pet:'かがんで撫でる',stand:'立ち姿'
}
export const poseKeys=cat=>Object.keys(cat?catPoses:humanPoses)
function costume(actor){
  const a=typeof actor==='number'?{id:actor,cat:[0,1,4].includes(actor)}:actor
  const look=a.look??defaultLook[a.id]??0
  return a.cat?{id:[0,1,1,0,1,1][look],filter:['','','kinako','cream','silver','mocha'][look]}:
    {id:[2,3,2,2,2,3][look],filter:['','','mori','plum','leaf','rust'][look]}
}
export function artwork(actor,pose){
  const {id}=costume(actor),cat=id<2
  const [bx,by,bw,bh,h]=pose==='stand'?standing[id]:(cat?catPoses:humanPoses)[pose][id%2]
  return {sheet:pose==='stand'?'friends':cat?'cats':'humans',box:[bx,by,bw,bh].join(' '),w:h*bw/bh,h}
}
// Absolute dimensions within nested SVGs keep the crops independent of CSS
// used for the outer garden, small diary cards and large portraits.
export function drawPose(id,pose,x,y,left=false,height){
  const art=artwork(id,pose),h=height||art.h,w=art.w*h/art.h
  const {filter}=costume(id)
  const tint=filter?' filter="url(#'+filter+')"':''
  const camera=(id===5||id.hobby==='写真')&&pose==='stand'?'<g transform="scale('+(h/160)+')" stroke="#3b303c" stroke-width="2"><path d="M-3-98 9-65 18-97" fill="none"/><path d="M-3-72H19V-58H-3Z" fill="#57576b"/><circle cx="10" cy="-65" r="6" fill="#c3dfd2"/><circle cx="11" cy="-65" r="3" fill="#547c87"/></g>':''
  return '<g data-pose="'+pose+'" transform="translate('+x+' '+y+') scale('+(left?-1:1)+' 1)"'+tint+'>'+
    '<svg x="'+(-w/2)+'" y="'+(-h)+'" width="'+w+'" height="'+h+'" overflow="hidden" viewBox="'+art.box+'">'+
    '<use href="#'+art.sheet+'"/></svg>'+camera+'</g>'
}

// Read only observable actions. The display never consults a reward or NN.
function poseFor(a,pair,level){
  if(a.act===7)return 'sleep'
  if(a.cat){
    if(a.flinch)return 'startle'
    if(a.act===12)return 'dodge'
    if(pair)return pair.parts.includes('back')?'arch':'nuzzle'
    if(a.act===31)return 'sit'
    if(a.act===32||a.act===36)return 'leap'
    if(a.act===34)return 'nuzzle'
    if(a.act===35)return 'dodge'
    if(a.act===6)return 'eat'
    if([0,20,21,22].includes(a.act))return 'sit'
    if(level&&a.act>=1&&a.act<=4)return 'leap'
    return 'stand'
  }
  if(a.act===6||a.act===18&&(a.id===2||a.hobby==='お茶'))return 'eat'
  if(a.act===30)return 'offer'
  if(a.act===18)return 'crouch'
  if(a.act===19)return 'offer'
  if((a.act===10&&a.gesture?.result==='withdraw')||a.gesture?.result==='miss'||a.gesture?.result==='avoid')return 'pull'
  if(pair?.by.includes(a.id))return a.crouch?'stroke':'pet'
  if(a.hand!=null||a.act===9||a.gesture?.result==='touch')return a.crouch?'offer':'bend'
  return a.crouch?'crouch':'stand'
}

// Positions in the artwork, relative to the centre of its bottom edge.
// The hand meets a cheek, arched back or sleeping head respectively.
const anchors={offer:[.36,.35],stroke:[.35,.33],bend:[.31,.29],pet:[.34,.23],
  nuzzle:[.41,.65],arch:[.04,.65],sleep:[.31,.58]}
function composePair(cat,man,contact){
  const dir=cat.cx>man.cx?-1:1
  cat.left=cat.pose==='arch'?dir===1:dir===-1
  man.left=dir===1
  const palm=anchors[man.pose],head=anchors[cat.pose]
  let gap=108,offset=0
  if(contact){
    // If the cat initiated alone it rubs against a knee or leg. The
    // other person's pose (including sleeping or eating) is preserved.
    const hand=palm||[man.pose==='crouch'?.32:.20,.32]
    const cheek=head||[.32,.55]
    gap=hand[0]*man.w+cheek[0]*cat.w
    offset=palm?hand[1]*man.h-cheek[1]*cat.h:0
  }else if(man.pose==='pull')gap=129
  const mid=(cat.cx+man.cx)/2
  const aligned=cat.cx===man.cx||contact
  cat.x=mid-dir*gap/2
  man.x=mid+dir*gap/2
  if(aligned){
    const foot=(cat.ground+man.ground)/2
    cat.y=foot-offset/2
    man.y=foot+offset/2
  }
  cat.partner=man.a.id
  man.partner=cat.a.id
}

// Camera is the exact subset seen by the observer. In particular, a sleeping
// participant must not turn toward a person who isn't in the saved view.
export function stage(w,camera,center,levelAt,focus,editor=false){
  const ids=new Set(camera.map(a=>a.id))
  const pairs=w.pairs.filter(p=>ids.has(p.man)&&ids.has(p.cat))
  // In a group, give the hand to the person’s actual target first.
  const priority=p=>2*Number(p.by.includes(p.man))+Number(focus.includes(p.cat)&&focus.includes(p.man))
  pairs.sort((p,q)=>priority(q)-priority(p))
  const cast=camera.map(a=>{
    const pair=pairs.find(p=>a.id===p.cat||a.id===p.man)
    const level=levelAt(w,a),[cx,cy]=center(a.x,a.y),ground=cy+30-level*39
    const pose=poseFor(a,pair,level),{w:width,h}=artwork(a,pose)
    return {a,pose,w:width,h,cx,ground,x:cx,y:ground,left:a.face<0,level,partner:null}
  })
  const find=id=>cast.find(d=>d.a.id===id)
  if(!editor){
    // Give each person and cat only one drawing anchor even in a group.
    for(const p of pairs){
      const cat=find(p.cat),man=find(p.man)
      if(cat.partner==null&&man.partner==null)composePair(cat,man,true)
    }
    // A second cat can nuzzle the other knee while the first is being
    // stroked. Likewise, two people can pet one cat from opposite sides.
    for(const p of pairs){
      const cat=find(p.cat),man=find(p.man)
      if(cat.partner!=null&&man.partner!=null)continue
      const extra=cat.partner==null?cat:man
      const middle=extra===cat?man:cat
      const side=Math.sign(middle.x-find(middle.partner).x)
      extra.left=side===1
      extra.x=middle.x+side*(middle.w*.32+extra.w*.39)
      extra.y=middle.y+(extra===cat?12:-12)
      extra.partner=middle.a.id
      extra.onFarSide=true
    }
    for(const man of cast.filter(d=>!d.a.cat&&d.partner==null)){
      const cat=find(man.a.hand??man.a.gesture?.peer)
      if(!cat||cat.partner!=null)continue
      const near=Math.abs(cat.a.x-man.a.x)+Math.abs(cat.a.y-man.a.y)===1
      if(near&&man.a.gesture?.result!=='withdraw')composePair(cat,man,false)
      else man.left=cat.cx<man.cx
    }
    // Vertically adjacent, unrelated actors should not conceal each other's faces.
    for(const d of cast)if(d.partner==null&&cast.some(v=>v!==d&&v.cx===d.cx&&Math.abs(d.ground-v.ground)<130))
      d.x+=d.a.cat?-30:30
  }
  for(const d of cast){
    if(d.pose==='leap')d.y-=14
    if(d.pose==='eat'&&d.a.cat){
      const bowl=w.items.find(o=>o.type==='food'&&gap(o,d.a)<=1)
      if(bowl&&bowl.x!==d.a.x)d.left=bowl.x<d.a.x
    }
  }
  return cast
}
