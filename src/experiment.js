import {drawAt} from './brain.js'
import {create,clone,step,observation} from './sim.js'

export function parseSeeds(input){
  const text=String(input).trim().replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248))
  const tokens=text.split(/[\s,，、]+/)
  if(!text||tokens.some(t=>!/^\d+$/.test(t)||Number(t)>4294967295))
    throw Error('シードは0〜4294967295の整数を、空白か読点で区切って入力してください。')
  const seeds=tokens.map(Number)
  if(new Set(seeds).size!==seeds.length)throw Error('同じシードが重複しています。１回ずつ指定してください。')
  if(seeds.length>12)throw Error('一度に指定できるシードは12個までです。')
  return seeds
}

export function studyDefaults(){
  const enabled=()=>({adapt:true,online:true,dream:true,watch:true,confuse:true,share:true})
  return {source:'fresh',seeds:[447,5,221,812,2027],turns:240,cat:0,man:2,
    A:[enabled(),enabled()],B:[{...enabled(),dream:false},enabled()]}
}
export function configurePair(w,config,side){
  for(const [i,id] of [config.cat,config.man].entries()){
    const a=w.actors[id],setting=config[side][i]
    a.body.adapt=setting.adapt
    a.mind.online=setting.online
    if(a.circle?.squad)a.mind.share=setting.share!==false
    if(a.circle)a.mind.confuse=setting.confuse!==false
    if(a.feline)a.mind.watch=setting.watch!==false
    a.mind.dream=setting.dream
    a.mind.learn=setting.online||setting.dream
  }
}
function makeSample(live,config,seed){
  if(config.source==='fresh'&&live?.home?.custom)throw Error('編集した町の比較は現在の庭から始めてください。')
  if(config.source==='fresh')return create(seed,live?.home?.tier)
  // Only copy the causal state. No historical footage or other branch is
  // needed, and random draws after the split use the specified trial seed.
  const {traces,tick,items,actors,pairs,counts,branch,home,foot,catch:total}=live
  return {...clone({traces,tick,items,actors,pairs,counts,branch,home,foot}),catch:total,seed,
    serial:0,events:[],naps:[],misses:[]}
}
function emptyStats(){
  return {turns:0,reaches:0,misses:0,dodges:0,withdrawals:0,opportunities:0,cat:0,human:0,both:0,first:null,firstCat:null,error:0}
}
export function measurePair(stats,config,w,before,previous){
  const {cat,man}=config
  if(before[cat].learned!=null)stats.watched=(stats.watched||0)+w.actors[cat].feline.learned-before[cat].learned
  const target=p=>p.cat===cat&&p.man===man
  // A chance means the actual pre-decision menu let this cat reach this
  // particular person. A continuing touch cannot start a new encounter.
  const available=before[cat].list.some(c=>c.k===5&&c.peer===man)
  if(available&&!previous.some(target))stats.opportunities++
  const human=w.actors[man]
  if(human?.circle){
    if(human.circle.squad){
      const events=w.events.filter(e=>e.t===w.tick)
      stats.shared=(stats.shared||0)+Number(human.act===85)
      stats.assists=(stats.assists||0)+events.filter(e=>e.headline==='assist'&&e.ids[1]===man).length
      stats.teamCatches=(stats.teamCatches||0)+events.filter(e=>e.headline==='assist'&&e.ids[0]===man).length
      stats.races=(stats.races||0)+events.filter(e=>e.headline==='race'&&e.ids[0]===man).length
    }
    const sent=currentLetter(w,man)
    const self=sent&&sent.letter.path.length===1
    stats.sent=(stats.sent||0)+Number(!!self)
    stats.errors=(stats.errors||0)+Number(!!self&&sent.actual!==sent.letter.cat)
    stats.relays=(stats.relays||0)+Number(!!sent&&!self)
    stats.meets=(stats.meets||0)+Number(w.events.some(e=>e.t===w.tick&&e.headline==='meet'&&e.ids.includes(man)))
  }
  if(human.act===9&&before[man].c.peer===cat)stats.reaches++
  if(human.gesture?.peer===cat){
    const result=human.gesture.result
    if(result==='miss')stats.misses++
    if(result==='avoid')stats.dodges++
    if(result==='withdraw')stats.withdrawals++
  }
  stats.turns++
  const last=w.actors[cat].last
  stats.error+=Math.abs(last.predicted[0]-last.reward)
  const pair=w.pairs.find(target)
  if(!pair?.start)return
  if(stats.first==null)stats.first=stats.turns
  if(pair.by.length===2)stats.both++
  else if(pair.by[0]===cat){
    stats.cat++
    if(stats.firstCat==null)stats.firstCat=stats.turns
  }else stats.human++
}
export function ratio(n,d){return d?n/d:null}
export function summarize(stats){
  const sum=key=>stats.reduce((total,s)=>total+(s[key]??0),0)
  const reached=key=>stats.filter(s=>s[key]!=null).length
  const cat=sum('cat'),human=sum('human'),both=sum('both'),opportunities=sum('opportunities')
  return {shared:sum('shared'),assists:sum('assists'),teamCatches:sum('teamCatches'),races:sum('races'),sent:sum('sent'),errors:sum('errors'),relays:sum('relays'),meets:sum('meets'),watched:sum('watched'),reaches:sum('reaches'),misses:sum('misses'),dodges:sum('dodges'),withdrawals:sum('withdrawals'),
    cat,human,both,opportunities,count:cat+human+both,rate:ratio(cat,opportunities),
    first:ratio(sum('first'),reached('first')),firstN:reached('first'),
    firstCat:ratio(sum('firstCat'),reached('firstCat')),firstCatN:reached('firstCat'),
    error:ratio(sum('error'),sum('turns'))}
}
function decision(list,k){
  let low=0
  for(const c of list){
    if(c.k===k)return {act:k,low,high:low+c.prob,prob:c.prob}
    low+=c.prob
  }
}
function currentLetter(w,id){
  return w.actors[id]?.circle?w.events.find(e=>e.t===w.tick&&e.actual!=null&&e.ids[0]===id):null
}
function studyObservation(w,id){
  const note=currentLetter(w,id)
  return note?{...observation(w),message:note.text,sender:id,actual:note.actual}:observation(w)
}
function diverged(a,b,config){
  for(const id of [config.cat,config.man]){
    const u=a.actors[id],v=b.actors[id]
    if(currentLetter(a,id)?.letter.cat!==currentLetter(b,id)?.letter.cat)return id
    if(u.act!==v.act||u.x!==v.x||u.y!==v.y||u.last.peer!==v.last.peer||u.hand!==v.hand||u.gesture?.peer!==v.gesture?.peer||u.gesture?.result!==v.gesture?.result)return id
  }
  return null
}
// The two conditions advance in lockstep. Yield once per turn so the tablet
// can draw progress and cancel even in the middle of a long seed.
export function* runStudy(live,config){
  for(const seed of config.seeds){
    const a=makeSample(live,config,seed),b=clone(a)
    configurePair(a,config,'A');configurePair(b,config,'B')
    const row={seed,A:emptyStats(),B:emptyStats(),difference:null,frames:[]}
    let plansA,plansB
    const measureA=(w,before,previous)=>{plansA=before;measurePair(row.A,config,w,before,previous)}
    const measureB=(w,before,previous)=>{plansB=before;measurePair(row.B,config,w,before,previous)}
    for(let i=1;i<=config.turns;i++){
      step(a,{},measureA);step(b,{},measureB)
      // Keep four turns on either side of the first observable change.
      // Until then only the latest five observations need to be retained.
      if(row.difference===null||i<=row.difference+4){
        const options=[config.cat,config.man].map(id=>({
          id,value:drawAt(seed,'action',id,a.tick),
          A:decision(plansA[id].list,a.actors[id].act),
          B:decision(plansB[id].list,b.actors[id].act)
        }))
        row.frames.push({i,scene:[studyObservation(a,config.man),studyObservation(b,config.man)],options})
        if(row.difference===null){
          if(row.frames.length>5)row.frames.shift()
          const id=diverged(a,b,config)
          if(id!==null)row.difference=i
          if(id!==null||i===config.turns){
            row.index=row.frames.length-1
            row.focus=id??config.cat
          }
        }
      }
      yield i===config.turns?row:null
    }
  }
}
export function studyCSV(result){
  const {config,rows,start,branch}=result
  const header=['版','起点','世界番号','開始ターン','シード','条件','ターン数','猫','人',
    '猫_慣れ','猫_毎ターン学習','猫_夢','人_慣れ','人_毎ターン学習','人_夢',
    '接触機会','猫から','人から','同時','猫からの接触率(0〜1)','初接触までの手数',
    '初めて猫から触れるまでの手数','猫の報酬予測MAE','対象ペアの最初の行動差までの手数','庭のルール','手を伸ばす','猫が離れる','身をかわす','手を引く','猫_観察学習','猫が観察して学んだ件数']
  const withNews=rows[0]?.A.sent!=null
  if(withNews)header.push('人_目撃談での見間違い','自分の目撃談','うち見間違い','取り次ぎ','合流')
  const withTeams=rows[0]?.A.shared!=null
  if(withTeams)header.push('人_仲間への目撃共有','仲間に共有','手助け','連携キャッチ','仲間に先を越された')
  const lines=[header]
  for(const row of rows)for(const side of ['A','B']){
    const f=row.frames[row.index].scene[0].frame,s=row[side]
    const settings=config[side].flatMap(c=>[+c.adapt,+c.online,+c.dream])
    lines.push(['v0.6.5',config.source==='fresh'?'初期の庭':'現在の庭',branch==null?'':branch+1,start,row.seed,side,
      s.turns,f.actors[config.cat].name,f.actors[config.man].name,...settings,s.opportunities,s.cat,s.human,s.both,
      ratio(s.cat,s.opportunities),s.first,s.firstCat,ratio(s.error,s.turns),row.difference,
      ['v0.5','v0.5.2','v0.5.3','v0.5.4','v0.6','v0.6.1','v0.6.2','v0.6.3','v0.6.4','v0.6.5'][f.tier],s.reaches,s.misses,s.dodges,s.withdrawals,
      f.tier>=7?+(config[side][0].watch!==false):'',s.watched,...(withNews?[+(config[side][1].confuse!==false),s.sent,s.errors,s.relays,s.meets]:[]),
      ...(withTeams?[+(config[side][1].share!==false),s.shared,s.assists,s.teamCatches,s.races]:[])])
  }
  return '\uFEFF'+lines.map(line=>line.join(',')).join('\r\n')+'\r\n'
}
