import {drawPose} from './poses.js'
// Miniature shop interiors reuse the actual actor and a small pixel grid.
export function bookArt(a,attrs){
 const shop=a.away==='shop',road=a.away==='road'
 let art=''
 const box=(x,y,w,h,c)=>{art+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="#'+c+'"/>'}
 const colors=['c45e41','4b8884','fdc576','a0ad63','b37a66','eb9761','51758b']
 if(road){
  box(0,0,150,100,'ffdc99')
  box(0,68,150,32,'e3af7d')
  for(const x of [0,95]){
   box(x,22,55,50,'99644e');box(x+2,22,51,45,'ffedb9')
   for(let i=0;i<6;i++)box(x-3+i*2,13+i*2,61-i*4,3,'53747a')
   for(let i=0;i<4;i++)box(x+4+12*i,33,10,19,'7faeb0')
  }
  for(let x=0;x<150;x+=5)box(x,50,4,23,'b27550')
  for(let j=0;j<16;j++)for(let y=0;y<3;y++)box((j*17)%150,60+y*5,12,9,['6a8956','839b50','a6b564'][y])
  box(51,89,43,4,'bc8e68')
  art+=drawPose(a,'stand',75,93,true,75)
  if(a.bag){box(55,72,15,16,'f0c479');box(56,71,13,3,'fff1b7');box(59,77,6,6,'cf7953')}
 }else{
  box(0,0,150,100,'6a3a32')
  for(let i=0;i<4;i++){
   const y=4+i*21
   for(let x=1,j=0;x<149;x+=shop?12:5,j++){
    const n=(i*13+j*11)%7,h=shop?13:11+n,b=18+y-h
    box(x,b,shop?11:4,h,colors[n]);box(x,b+2,shop?11:4,1,'ffe9a8')
    if(shop){box(x+3,b+6,5,4,'fdf0cd');box(x+3,b+5,1,1,'fdf0cd');box(x+7,b+5,1,1,'fdf0cd')}
    else box(x+1,b+4,1,4,'eed797')
   }
   box(0,y+18,150,3,'bc724f')
  }
  for(const x of [0,48,98,148])box(x,0,3,85,'90523d')
  box(0,0,150,4,'ca8459')
  art+=drawPose(a,shop?'bend':'stand',shop?87:77,98,true,shop?82:90)
  box(0,79,150,21,'9f624b');box(0,76,150,5,'ebb572');box(0,81,150,2,'633b34')
  for(let i=0;i<3;i++){box(14+i,70-i*6,33,6,colors[i+1]);box(16+i,71-i*6,29,3,'ffe9b3')}
  box(122,60,14,16,'bb5745');box(119,54,12,8,'719553');box(128,48,10,11,'93ac54');box(123,42,7,10,'c1cd74')
 }
 return '<svg '+attrs+' viewBox="0 0 150 100" overflow="hidden" data-outside="'+a.away+'"><title>'+a.name+'</title>'+art+'</svg>'
}
