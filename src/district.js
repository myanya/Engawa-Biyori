// One position key for memories, traces, furniture and recorded frames.
// Coordinates are local to each board except for an 11-column offset.
export const districts=['田中家','路地','佐藤家']
export const backdrops=['garden','lane','satoGarden']
export const area=p=>Math.floor(p.x/11)
export const localX=p=>p.x%11
export const sameArea=(a,b)=>area(a)===area(b)
export const multi=w=>(w.home?.tier??w.tier)>=5
export const span=w=>multi(w)?11*districts.length:11
export const gap=(a,b)=>sameArea(a,b)?Math.abs(a.x-b.x)+Math.abs(a.y-b.y):Infinity
export const whereabouts=a=>a.away?'外出中':districts[area(a)]
export const doorway=(to,from)=>to===1?{x:from===0?13:19,y:0}:{x:to*11+5,y:7}
export const doorTiles=[doorway(0),doorway(1,0),doorway(1,2),doorway(2)]
export const isDoor=p=>doorTiles.some(d=>d.x===p.x&&d.y===p.y)
export function prepareDistrict(w){
 w.home.houses=[
   {zone:0,owner:2,guests:[3,4]},
   {zone:2,owner:3,guests:[0,2,4,5]}
 ]
 w.items.push(...[
   ['step',11,4],['fence',11,5],['rock',15,0],['box',19,6],['rock',21,1],['food',12,6],
   ['bed',29,0],['bed',25,1],['box',23,5],['box',24,5],['food',30,3],['food',25,6],
   ['fence',31,5],['fence',32,5],['step',30,5],['rock',23,2],['rock',28,4]
 ].map(([type,x,y])=>({type,x,y})))
}
export function allowed(w,a,to){
 return to===1||a.residence===to||w.home.houses.some(h=>h.zone===to&&(h.owner===a.id||h.guests.includes(a.id)))
}
export function passages(w,a){
 if(!multi(w)||a.away||a.hand!=null)return []
 return area(a)===1?[0,2].filter(z=>allowed(w,a,z)).map(z=>27+z):[28]
}
// Do not consult the occupancy, objects or inhabitants of another board
// when deciding. A shared entrance is resolved only after actions are locked.
export function routeFeatures(w,a,k){
 if(!multi(w))return {x:[0,0,0,0,0,0,0,0],prior:0}
 const to=k-27,travel=to>=0&&to<=2,home=travel&&a.residence===to
 const clue=w.home.social.members[a.id].tip
 const recent=Math.max(0,1-(w.tick-a.lastTrip)/36)
 return {x:[+(area(a)===1),+(area(a)===a.residence),+(to===1),+(travel&&to!==1),+home,+(travel&&!!clue&&area(clue)===to),
     area(a)-1,travel?to-1:0],
   prior:travel?-.44+.09*a.s+.07*home+.08*(to!==1)-1.05*recent:0}
}
export function arrive(w,b,record){
 const {a,c}=b
 if(c.k<27||c.k>29)return 0
 if(sameArea(b,a))return -.04
 const z=area(a)
 a.lastTrip=w.tick;a.crouch=false
 const e=record(w,'daily',a.name+'が'+districts[area(b)]+'から'+districts[z]+(z===1?'へ出た。':a.residence===z?'に帰った。':'を訪ねた。'),[a.id])
 e.activity='visit'+z
 return .04*(1-a.f)
}
