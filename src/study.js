import {portrait,still,personalStill,labelOf,nfmt} from './view.js'
import {actionName,clock} from './sim.js'
import {clues} from './diary.js'
import {summarize,ratio} from './experiment.js'

export const switches={adapt:'身体の慣れ',online:'毎ターン学習',dream:'夢の再学習'}
const pctStudy=r=>r==null?'未算出':(r*100).toFixed(1)+'%'
export function studyForm(actors,prior){
  const opts=people=>people.map(a=>'<option value="'+a.id+'">'+a.name+'</option>').join('')
  const card=side=>'<div class="condition '+side+'"><div class="toggleTable"><b>条件 '+side+'</b>'+
    [0,1].map(i=>'<span class="subject" id="subject'+side+i+'"></span>').join('')+
    Object.entries(switches).map(([key,title])=>'<span>'+title+'</span>'+
      [0,1].map(i=>'<label><input type="checkbox" id="'+side+i+key+'" aria-label="条件'+side+'の'+(i?'人':'猫')+'の'+title+'"><span></span></label>').join('')).join('')+
    (actors[0].feline?'<span>観察学習</span><label><input type="checkbox" id="'+side+'0watch" aria-label="条件'+side+'の猫の観察学習"><span></span></label><span>―</span>':'')+
    (actors[2].circle?.squad?'<span>仲間に共有</span><span>―</span><label><input type="checkbox" id="'+side+'1share" aria-label="条件'+side+'の人の仲間への目撃共有"><span></span></label>':'')+
    (actors[2].circle?'<span>見間違い</span><span>―</span><label><input type="checkbox" id="'+side+'1confuse" aria-label="条件'+side+'の人の見間違い"><span></span></label>':'')+
    '</div></div>'
  return '<div class="studyBody"><div class="studyInputs">'+
    '<label>実験の起点<select id="studySource"><option value="fresh">初期の庭</option><option value="current">現在の庭をコピー</option></select></label>'+
    '<label>猫<select id="studyCat">'+opts(actors.filter(a=>a.cat))+'</select></label>'+
    '<label>人<select id="studyMan">'+opts(actors.filter(a=>!a.cat))+'</select></label>'+
    '<label>期間<select id="studyTurns">'+[60,240,600,1200,3600].map(n=>'<option value="'+n+'">'+nfmt(n)+'手</option>').join('')+'</select></label></div>'+
    '<div class="seedLine"><label for="studySeeds">シード</label><input id="studySeeds" type="text" maxlength="160" autocomplete="off" spellcheck="false"><small>空白か読点で最大12個</small></div>'+
    '<div id="startNote" class="muted"></div><div class="gardens">'+card('A')+card('B')+'</div>'+
    (actors[0].feline?'<button id="watchOnly">観察学習だけを比べる</button><small>　対象の猫が見て覚えたことを、Aだけで更新・使用します。他の設定はAに揃え、対象の猫の毎ターン学習を有効にします。</small>':'')+
    (actors[2].circle?.squad?'<p><button id="shareOnly">仲間への共有だけを比べる</button>　Bだけ対象者の「仲間に知らせる」を外します。掲示板や個別の便りは使えます。</p>':'')+
    (actors[2].circle?'<p><button id="confuseOnly">見間違いだけを比べる</button>　対象の人が目撃談で猫を取り違えるのはAだけです。ほかの設定はAに揃えます。</p>':'')+
    '<div class="studyFoot"><div><b id="differences"></b><small id="studyPlan"></small></div>'+
    (prior?'<button id="studyLast">前の結果</button>':'')+'<button id="studyStart" class="primary">実験を始める</button></div>'+
    '<div id="studyError" role="alert"></div></div>'
}
export function studySubjects(actors,c){
  return [c.cat,c.man].map(id=>portrait(actors[id])+actors[id].name)
}
export function studyChange(actors,c){
  const changes=[]
  for(const [i,id] of [c.cat,c.man].entries()){
    for(const [k,title] of Object.entries(switches)){
      if(c.A[i][k]!==c.B[i][k])changes.push(actors[id].name+'の'+title+'を'+(c.B[i][k]?'オン':'オフ'))
    }
  }
  if(c.A[0].watch!==c.B[0].watch)changes.push(actors[c.cat].name+'の観察学習を'+(c.B[0].watch?'オン':'オフ'))
  if(c.A[1].share!==c.B[1].share)changes.push(actors[c.man].name+'の仲間への共有を'+(c.B[1].share?'オン':'オフ'))
  if(c.A[1].confuse!==c.B[1].confuse)changes.push(actors[c.man].name+'の見間違いを'+(c.B[1].confuse?'オン':'オフ'))
  return changes.length?'Bで'+changes.join('、'):'AとBは同じ条件'
}
function ratePanel(side,stat){
  return '<div class="condition '+side+'"><b>条件 '+side+'</b><strong>'+pctStudy(stat.rate)+'</strong>'+
    '<span>猫から '+stat.cat+'回 ／ '+stat.opportunities+'機会</span></div>'
}
export function studyReport(result){
  const {config:c,rows,start,branch}=result,actors=rows[0].frames[0].scene[0].frame.actors
  const A=summarize(rows.map(r=>r.A)),B=summarize(rows.map(r=>r.B))
  const line=(label,fn)=>'<tr><th scope="row">'+label+'</th><td>'+fn(A)+'</td><td>'+fn(B)+'</td></tr>'
  const time=k=>s=>s[k]==null?'未到達':s[k].toFixed(1)+'手 <small>（'+s[k+'N']+'/'+rows.length+'）</small>'
  const pair=actors[c.cat].name+' と '+actors[c.man].name
  const title=(branch==null?'初期の庭':'世界'+(branch+1)+'・T '+start+'のコピー')+'　／　'+rows.length+'シード × 各'+nfmt(c.turns)+'手'
  const perSeed=s=>pctStudy(ratio(s.cat,s.opportunities))+' <small>（'+s.cat+'/'+s.opportunities+'）</small>'
  return '<div class="studyBody"><div class="row"><b>'+pair+'</b><small>'+title+'</small></div>'+
    '<div class="studyHeading">'+studyChange(actors,c)+'</div><div class="gardens rates">'+ratePanel('A',A)+ratePanel('B',B)+'</div>'+
    '<table class="summaryTable"><thead><tr><th>対象のふたり</th><th>条件 A</th><th>条件 B</th></tr></thead><tbody>'+
    line('キャッチ数',s=>s.count+'回')+line('猫から ／ 人から ／ 同時',s=>[s.cat,s.human,s.both].join(' ／ '))+
    (rows[0].A.watched!=null?line('猫が見て学んだ件数（相手は全員）',s=>s.watched+'件'):'')+
    (rows[0].A.sent!=null?line('本人の目撃談 ／ うち見間違い',s=>s.sent+' ／ '+s.errors)+line('取り次ぎ ／ 路地で合流',s=>s.relays+' ／ '+s.meets):'')+
    (rows[0].A.shared!=null?line('本人から仲間に共有 ／ 手助け',s=>s.shared+' ／ '+s.assists)+line('連携でキャッチ ／ 先を越された',s=>s.teamCatches+' ／ '+s.races):'')+
    line('手を伸ばした回数',s=>s.reaches+'回')+
      line('猫が離れた ／ かわした ／ 人が中断',s=>[s.misses,s.dodges,s.withdrawals].join(' ／ '))+
    line('初接触までの平均',time('first'))+line('初めて猫から触れるまで',time('firstCat'))+
    line('猫の報酬予測誤差',s=>s.error.toFixed(4))+'</tbody></table>'+
    '<details class="how"><summary>集計方法と実験条件</summary><p>猫が自分からこの人に触れられる手を機会とし、猫だけが働きかけて接触が成立した割合を示します。分子と分母は全シードの合計で、接触の継続中は除きます。機会ゼロは未算出です。手を伸ばした回数と中断などの結果は、それぞれが起きた手で数えます。</p>'+
    '<p>平均手数は実験開始後にその接触が起きたシードだけで計算し、括弧に到達数を示します。予測誤差は全手の予測報酬と実際の報酬の差の絶対値を平均した値です。</p>'+
    ['A','B'].map(side=>'<p>条件 '+side+'　'+[c.cat,c.man].map((id,i)=>actors[id].name+'　'+(Object.entries(!i&&rows[0].A.watched!=null?{...switches,watch:'観察学習'}:i&&rows[0].A.sent!=null?{...switches,confuse:'見間違い',...(rows[0].A.shared!=null?{share:'仲間に共有'}:{})}:switches).filter(([k])=>c[side][i][k]).map(([,label])=>label).join('・')||'すべてオフ')).join('<br>　　　　')+'</p>').join('')+
    '<p>各シードで、両条件に同じ初期状態と抽選値を使います。対象以外の個体も自分で動きます。差が出た理由はこの集計だけでは決まりません。</p></details>'+
    '<div class="row studyActions"><button id="studyEdit">条件を変える</button><button id="studyCSV">CSVに保存</button></div>'+
    '<h3>ふたりの行動が分かれた手</h3><div class="seedResult caption"><span>シード</span><span>A　猫から</span><span>B　猫から</span><span>庭を比べる</span></div>'+
    rows.map((r,i)=>'<button class="seedResult" id="inspectSeed'+i+'"><b>'+r.seed+'</b><span>'+perSeed(r.A)+'</span><span>'+perSeed(r.B)+'</span>'+
      '<span>'+(r.difference?'＋'+r.difference+'手':'差なし・最後')+'　›</span></button>').join('')+
    '<p class="muted">対象の行動、目撃談で伝えた猫、位置、接触相手、手を伸ばした相手や結果のいずれかが初めて違った手を開けます。画面を閉じても直近の結果を見返せます。終了前に必要な結果をCSVに保存してください。</p></div>'
}
function outcomeScale(choice,value,a){
  return '<div class="scale" aria-hidden="true"><i style="left:'+choice.low*100+'%;width:'+choice.prob*100+'%"></i>'+
    '<u style="left:'+value*100+'%"></u></div><div class="rangeText">'+actionName(a,choice.act)+'　'+pctStudy(choice.prob)+'　<span>'+choice.low.toFixed(5)+' 〜 '+choice.high.toFixed(5)+'</span></div>'
}
export function studyFrame(row,reader,index){
  const {i,scene,options}=row.frames[index],focus=row.focus
  const f=scene[0].frame,d=clock(f.tick)
  const id=reader<0?focus:reader,choice=options.find(o=>o.id===id)
  const card=(side,index)=>{
    const item=scene[index],snap=item.frame
    const note=item.message&&(reader<0||reader===item.sender)?'<p class="note">'+item.message+(reader<0?'　目撃時の猫は'+snap.actors[item.actual].name+'。':'')+'</p>':''
    const view=reader<0?still(snap,id):personalStill(snap,id)
    return '<div class="garden '+(index?'trial':'source')+'"><div class="row"><b>条件 '+side+'</b><span>'+snap.actors[id].name+'　'+labelOf(snap.actors[id])+'</span></div>'+view+note+
      (choice?outcomeScale(choice[side],choice.value,snap.actors[id]):'')+
      (reader<0?'':'<div class="details">'+clues(snap,reader)+'</div>')+'</div>'
  }
  return '<div class="row studyHeading"><b>シード '+row.seed+'　＋'+i+'手'+(index===row.index?(row.difference?(scene[0].message!==scene[1].message?'　伝えた内容に差':'　行動に差'):'　最終ターン'):'')+'</b><small>'+d.day+'日目 '+d.time+'　T '+f.tick+'</small></div>'+
    '<div class="gardens">'+card('A',0)+card('B',1)+'</div>'+
    (choice?'<p class="drawNote">両方の抽選値は <b>'+choice.value.toFixed(5)+'</b>。縦線が抽選値、色の帯が選ばれた行動の範囲です。</p>':'')
}
