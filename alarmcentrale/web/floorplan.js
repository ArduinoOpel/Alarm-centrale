/* Lightweight static 3D architectural illustration, built from local room geometry.
   Canvas is painted only when a floor's configuration changes. No WebGL needed. */
(function(root){
'use strict';
const W=900,H=720;
function tint(hex,f){
 const n=parseInt(hex.slice(1),16);
 const c=[n>>16,(n>>8)&255,n&255].map(v=>Math.max(0,Math.min(255,Math.round(v*f))));
 return '#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
}
function roomKind(name){
 const n=name.toLowerCase();
 if(/garage/.test(n))return 'garage';
 if(/carport|buiten|terras/.test(n))return 'outside';
 if(/keuken/.test(n))return 'kitchen';
 if(/eet/.test(n))return 'dining';
 if(/woonkamer|aanbouw/.test(n))return 'living';
 if(/badkamer/.test(n))return 'bath';
 if(/toilet/.test(n))return 'wc';
 if(/werkkamer|kantoor/.test(n))return 'office';
 if(/slaapkamer/.test(n))return 'bed';
 if(/technisch|berging/.test(n))return 'utility';
 if(/trap|overloop|entree/.test(n))return 'hall';
 if(/knieschot|kast/.test(n))return 'storage';
 return 'generic';
}
function render(canvas,floor,rooms,opts={}){
 if(!opts.keepCanvas){canvas.width=W;canvas.height=H;}
 const ctx=canvas.getContext('2d');
 const ratio=Math.max(.3,Math.min(2,Number(floor.verhouding)||.9));
 const raw=(x,y,z=0)=>[.94*x*ratio-.36*y,.34*x*ratio+.72*y-z];
 const corn=[[0,0,9],[100,0,9],[0,100,-5],[100,100,-5]].map(p=>raw(...p));
 const loX=Math.min(...corn.map(p=>p[0])),hiX=Math.max(...corn.map(p=>p[0]));
 const loY=Math.min(...corn.map(p=>p[1])),hiY=Math.max(...corn.map(p=>p[1]));
 const scale=Math.min((W-94)/(hiX-loX),(H-96)/(hiY-loY));
 const ox=(W-(hiX-loX)*scale)/2-loX*scale,oy=(H-(hiY-loY)*scale)/2-loY*scale;
 const project=opts.project||((x,y,z=0)=>{const a=raw(x,y,z);return [ox+a[0]*scale,oy+a[1]*scale]});
 function poly(p,fill,stroke,width=1){
  ctx.beginPath();p.forEach((v,i)=>i?ctx.lineTo(...v):ctx.moveTo(...v));ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke()}
 }
 function line(a,b,color,width=1){ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
 function points(x,y,w,h,z){return [project(x,y,z),project(x+w,y,z),project(x+w,y+h,z),project(x,y+h,z)]}
 function box(x,y,w,h,z,height,color,edge='#25323a'){
  if(w<=0||h<=0||height<=0)return;
  const b=points(x,y,w,h,z),t=points(x,y,w,h,z+height);
  const a=ctx.createLinearGradient(t[1][0],t[1][1],b[2][0],b[2][1]);a.addColorStop(0,tint(color,.74));a.addColorStop(1,tint(color,.38));
  poly([t[1],t[2],b[2],b[1]],a,edge,.7);
  const v=ctx.createLinearGradient(t[3][0],t[3][1],b[2][0],b[2][1]);v.addColorStop(0,tint(color,.83));v.addColorStop(1,tint(color,.47));
  poly([t[3],t[2],b[2],b[3]],v,edge,.7);
  const g=ctx.createLinearGradient(t[0][0],t[0][1],t[2][0],t[2][1]);g.addColorStop(0,tint(color,1.22));g.addColorStop(.7,color);g.addColorStop(1,tint(color,.78));
  poly(t,g,edge,.75);line(t[0],t[1],'rgba(240,249,255,.32)',1.2);line(t[0],t[3],'rgba(240,249,255,.15)',1);
 }
 function floorTexture(r,kind){
  const x=r.positie_x,y=r.positie_y,w=r.breedte,h=r.hoogte;
  const tiled=['bath','wc','garage','outside','utility','kitchen','hall','storage'].includes(kind);
  const base=({garage:'#77858b',outside:'#899397',bath:'#95a9ad',wc:'#95a9ad',utility:'#697880',kitchen:'#a0a29b',hall:'#a79d8d',storage:'#666c70',bed:'#b9a593',office:'#b8a895',living:'#c0a789',dining:'#c0a789'})[kind]||'#a7a5a0';
  box(x,y,w,h,-3.3,3.3,'#627480','#30414b');
  const top=points(x,y,w,h,.03);
  ctx.save();poly(top,base);ctx.clip();
  const tile=tiled?6:2.1, row=tiled?6:13;
  let i=0;
  for(let yy=y;yy<y+h-.001;yy+=tile,i++){
   let j=0;
   for(let xx=x-(i%2&&!tiled?row/2:0);xx<x+w-.001;xx+=row,j++){
    const variation=.95+(((i*19+j*11+23)%17+17)%17)/120;
    const c=tint(base,variation);
    poly(points(xx,yy,row,Math.min(tile,y+h-yy),.08),c,'rgba(32,27,25,.22)',tiled?.66:.45);
    if(!tiled){line(project(xx+row*.12,yy+tile*.32,.09),project(xx+row*.79,yy+tile*.32,.09),'rgba(72,52,30,.12)',.6)}
   }
  }
  ctx.restore();poly(top,null,'rgba(225,233,238,.5)',.7);
 }
 const objects=[];
 function add(x,y,w,h,z,height,c,edge){
  objects.push({d:.34*(x+w/2)*ratio+.72*(y+h/2),z:0,run:()=>box(x,y,w,h,z,height,c,edge)});
 }
 function furniture(r,k){
  const x=r.positie_x,y=r.positie_y,w=r.breedte,h=r.hoogte;
  if(w<8||h<8)return;
  const b=(a,b,c,d,z,ht,col,edge)=>add(x+a*w,y+b*h,c*w,d*h,z,ht,col,edge);
  const rug=(a,b,c,d,col)=>objects.push({d:-100,run:()=>poly(points(x+a*w,y+b*h,c*w,d*h,.1),col,'#a8a095',.7)});
  const wood='#84634c',white='#e1ddd2',steel='#a1b0b6',gray='#566773',charcoal='#323c44',fabric='#b4c3cd';
  if(k==='bed'){
   rug(.10,.10,.80,.62,'#8e8d85');
   b(.12,.06,.48,.56,0,1.2,wood);b(.13,.07,.46,.54,1.2,1.25,white);b(.13,.24,.46,.36,2.43,.34,'#8199aa');
   b(.15,.09,.19,.12,2.46,.45,'#f3efe0');b(.36,.09,.19,.12,2.46,.45,'#f3efe0');
   b(.11,.045,.51,.035,0,3.3,wood);b(.65,.08,.17,.17,0,2.1,wood);b(.68,.11,.08,.07,2.1,1.45,'#d0b889');
   b(.74,.60,.21,.33,0,4.7,'#9b9389');
  }else if(k==='office'){
   b(.11,.07,.58,.23,0,2.5,wood);b(.11,.07,.58,.23,2.5,.25,'#b39877');b(.23,.095,.25,.045,2.75,2.05,charcoal);b(.25,.155,.20,.06,2.75,.15,'#2b343a');
   b(.33,.35,.19,.13,0,1.55,charcoal);b(.33,.35,.19,.04,1.5,1.5,gray);
   b(.76,.67,.18,.27,0,4.2,steel);
  }else if(k==='living'){
   rug(.16,.18,.70,.60,'#8c8a83');
   b(.10,.11,.17,.55,0,1.2,charcoal);b(.10,.11,.07,.55,1.2,1.6,fabric);
   b(.17,.13,.12,.17,1.2,.4,fabric);b(.17,.30,.12,.17,1.2,.4,fabric);b(.17,.47,.12,.17,1.2,.4,fabric);
   b(.32,.33,.23,.23,0,1.5,wood);b(.34,.35,.12,.12,1.5,.14,'#b6b0a1');
   b(.82,.12,.09,.48,0,1.7,wood);b(.85,.18,.045,.32,1.7,2.8,charcoal);
  }else if(k==='dining'){
   rug(.10,.10,.80,.80,'#8a918d');
   b(.25,.27,.50,.44,0,2.3,wood);b(.25,.27,.50,.44,2.3,.27,'#b59a73');
   for(const a of [.28,.57]){b(a,.10,.15,.13,0,1.35,gray);b(a,.10,.15,.035,1.35,1.15,fabric);b(a,.76,.15,.13,0,1.35,gray);b(a,.85,.15,.035,1.35,1.15,fabric)}
  }else if(k==='kitchen'){
   b(.05,.05,.22,.80,0,2.2,white);b(.05,.05,.22,.80,2.2,.3,'#3b4548');
   b(.27,.05,.66,.20,0,2.2,white);b(.27,.05,.66,.20,2.2,.3,'#3b4548');b(.40,.07,.18,.15,2.5,.14,steel);
   b(.065,.48,.17,.21,2.5,.06,charcoal);for(let a=0;a<2;a++)for(let d=0;d<2;d++)b(.08+a*.077,.51+d*.082,.042,.05,2.56,.04,'#919fa4');
   b(.75,.05,.18,.19,2.5,3.4,steel);
  }else if(k==='bath'||k==='wc'){
   b(.11,.12,.31,.27,0,1.2,white);b(.12,.13,.29,.12,1.2,1.3,white);b(.16,.24,.20,.12,1.2,.2,'#869ba4');
   b(.69,.10,.24,.22,0,2,wood);b(.69,.10,.24,.22,2,.25,white);b(.75,.15,.11,.12,2.25,.1,steel);
   if(k==='bath'){b(.12,.55,.72,.32,0,.8,'#d1dbd9');b(.15,.58,.66,.26,.8,.17,'#80969a');b(.12,.55,.045,.32,.8,3.7,'#a6cbd3');}
  }else if(k==='garage'||k==='outside'){
   if(w>16&&h>17){
    b(.22,.13,.49,.59,0,1.3,'#465966');
    b(.26,.26,.41,.32,1.3,1.3,'#64889a');b(.28,.29,.37,.09,2.6,.1,'#243b4c');b(.28,.48,.37,.07,2.6,.1,'#243b4c');
    b(.20,.20,.05,.12,0,.8,charcoal);b(.69,.20,.05,.12,0,.8,charcoal);b(.20,.58,.05,.12,0,.8,charcoal);b(.69,.58,.05,.12,0,.8,charcoal);
    b(.28,.135,.12,.035,1.3,.1,'#cbe6ed');b(.54,.135,.12,.035,1.3,.1,'#cbe6ed');
   }
   if(k==='garage')b(.05,.04,.14,.27,0,4.3,steel);
  }else if(k==='utility'){
   b(.12,.11,.23,.29,0,5.2,steel);b(.17,.13,.12,.15,5.2,.35,'#c5d5dc');b(.50,.09,.34,.30,0,3.3,'#c8d3d5');b(.55,.14,.24,.19,3.3,.18,charcoal);b(.67,.58,.22,.32,0,4.2,gray);
  }else if(k==='hall'){
   if(/trap|overloop/.test(r.naam.toLowerCase())){
    for(let i=0;i<8;i++)b(.06,.05+i*.075,.22,.075,0,.3+i*.32,wood);
   }else b(.05,.12,.18,.54,0,2.8,wood);
  }else if(k==='storage'){b(.12,.10,.76,.27,0,2.6,'#a29b8d')}
 }
 // Cast shadows beneath each floor slab, avoiding a single enclosing rectangle.
 ctx.save();ctx.shadowColor='rgba(0,0,0,.72)';ctx.shadowBlur=23;ctx.shadowOffsetY=14;
 for(const r of rooms)poly(points(r.positie_x,r.positie_y,r.breedte,r.hoogte,-3.4),'rgba(8,15,20,.65)');
 ctx.restore();
 const sorted=[...rooms].sort((a,b)=>(a.positie_y+a.positie_x*ratio*.3)-(b.positie_y+b.positie_x*ratio*.3));
 for(const r of sorted)floorTexture(r,roomKind(r.naam));
 function segments(r,side){
  const x=r.positie_x,y=r.positie_y,w=r.breedte,h=r.hoogte,vertical=side==='left'||side==='right';
  const low=vertical?y:x,high=low+(vertical?h:w);
  const edge=side==='left'?x:side==='right'?x+w:side==='top'?y:y+h;
  let pieces=[[low,high]];
  if(!r.open_ruimte)return pieces;
  for(const other of rooms){
   if(other===r||other.open_ruimte!==r.open_ruimte)continue;
   const ox=other.positie_x,oy=other.positie_y,ow=other.breedte,oh=other.hoogte;
   const adjacent=side==='left'?ox+ow:side==='right'?ox:side==='top'?oy+oh:oy;
   if(Math.abs(adjacent-edge)>.03)continue;
   const a=vertical?oy:ox,b=a+(vertical?oh:ow),next=[];
   for(const [l,u] of pieces){
    if(b<=l||a>=u){next.push([l,u]);continue}
    if(a>l)next.push([l,a]);if(b<u)next.push([b,u]);
   }
   pieces=next;
  }
  return pieces;
 }
 const wallColor='#c7d0cf',wallH=5.1;
 // Low cutaway walls; the gaps and furnishing are illustrative, not security inputs.
 // Shared room edges are deduplicated and do not have a second wall.
 const walls=new Map();
 function wall(x,y,w,h,height=wallH,c=wallColor){const key=[x,y,w,h].map(v=>v.toFixed(2)).join(':');if(walls.has(key))return;walls.set(key,true);add(x,y,w,h,0,height,c,'#667985')}
 for(const r of sorted){
  const x=r.positie_x,y=r.positie_y,w=r.breedte,h=r.hoogte,k=roomKind(r.naam);
  furniture(r,k);
  if(k==='outside')continue;
  const t=.65;
  // Keep the outside boundary, omit only shared edges of the same open room.
  const top=segments(r,'top'),left=segments(r,'left'),right=segments(r,'right'),bottom=segments(r,'bottom');
  const windowed=['bed','office','living','dining','garage'].includes(k);
  for(const [l,u] of top){
   const len=u-l;
   if(windowed&&len>15){
    wall(l,y,len*.18,t);wall(l+len*.82,y,len*.18,t);
    wall(l+len*.18,y,len*.64,t,1.5);
    add(l+len*.18,y+.08,len*.64,t*.66,1.5,2.4,'#7baec5','#a4d6e5');
    add(l+len*.18,y,len*.64,t,3.9,.45,wallColor);
    add(l+len*.49,y,.42,t,1.5,2.4,'#d4dfdc');
   }else wall(l,y,len,t);
  }
  for(const [l,u] of left)wall(x,l,t,u-l);
  for(const [l,u] of right)wall(x+w-t,l,t,u-l,wallH*.76);
  for(const [l,u] of bottom){
   const len=u-l,gap=Math.min(8,len*.32);
   if(r.open_ruimte){wall(l,y+h-t,len,t,wallH*.52);continue}
   wall(l,y+h-t,Math.max(0,len-gap-2),t,wallH*.52);
   if(len>=2)wall(u-2,y+h-t,2,t,wallH*.52);
   if(gap>3) add(u-gap-2,y+h-t,gap,t,.06,.15,'#b99063');
  }
 }
 objects.sort((a,b)=>a.d-b.d);for(const o of objects)o.run();
 return {project:(x,y,z=0)=>{const p=project(x,y,z);return {x:p[0]/canvas.width*100,y:p[1]/canvas.height*100}}};
}
function renderStack(canvas,floors,rooms){
 canvas.width=1200;canvas.height=1000;
 const WW=canvas.width,HH=canvas.height;
 const layers=[];
 const baseRatio=Number(floors[0]?.verhouding)||.9;
 let lastTop=Infinity;
 for(let i=0;i<floors.length;i++){
  const floor=floors[i],ratio=Number(floor.verhouding)||.9;
  const scale=Number(floor.model_schaal)|| (i===0?1:.75);
  const offX=Number(floor.model_x??(i===0?0:Math.max(0,(100*baseRatio-100*ratio*scale)/2)));
  const offY=Number(floor.model_y??(i===0?0:12));
  const rs=rooms.filter(r=>r.verdieping===floor.id);
  const b=rs.length?{x0:Math.min(...rs.map(r=>r.positie_x)),y0:Math.min(...rs.map(r=>r.positie_y)),x1:Math.max(...rs.map(r=>r.positie_x+r.breedte)),y1:Math.max(...rs.map(r=>r.positie_y+r.hoogte))}:{x0:0,y0:0,x1:100,y1:100};
  const raw=(x,y,z=0)=>{
   const X=offX+x*ratio*scale,Y=offY+y*scale;
   return [.97*X-.30*Y,.22*X+.40*Y-z*scale];
  };
  const corners=[raw(b.x0,b.y0,7),raw(b.x1,b.y0,7),raw(b.x0,b.y1,-4),raw(b.x1,b.y1,-4)];
  const xs=corners.map(v=>v[0]),ys=corners.map(v=>v[1]);
  const minY=Math.min(...ys),maxY=Math.max(...ys);
  // Lowest layer is fixed; each next layer is lifted clear of the previous model.
  const shift=i===0?0:lastTop-maxY-5.0;
  lastTop=minY+shift;
  layers.push({floor,rs,raw,shift,minX:Math.min(...xs),maxX:Math.max(...xs),minY:minY+shift,maxY:maxY+shift});
 }
 if(!layers.length)return [];
 const lx=Math.min(...layers.map(l=>l.minX)),hx=Math.max(...layers.map(l=>l.maxX));
 const ly=Math.min(...layers.map(l=>l.minY)),hy=Math.max(...layers.map(l=>l.maxY));
 const scale=Math.min((WW-120)/(hx-lx),(HH-50)/(hy-ly));
 const dx=(WW-(hx-lx)*scale)/2-lx*scale,dy=(HH-(hy-ly)*scale)/2-ly*scale;
 return layers.map(l=>{
  const project=(x,y,z=0)=>{const p=l.raw(x,y,z);return [dx+p[0]*scale,dy+(p[1]+l.shift)*scale]};
  const model=render(canvas,l.floor,l.rs,{project,keepCanvas:true});
  return {id:l.floor.id,project:model.project,centerY:(dy+(l.minY+l.maxY)*.5*scale)/HH*100,rightX:(dx+l.maxX*scale)/WW*100};
 });
}
function renderTopDown(canvas,floor,rooms){
 canvas.width=W;canvas.height=H;
 const ratio=Math.max(.3,Math.min(2,Number(floor.verhouding)||.9));
 const scale=Math.min((W-70)/(100*ratio),(H-58)/100);
 const dx=(W-100*ratio*scale)/2,dy=(H-100*scale)/2;
 const project=(x,y)=>[dx+x*ratio*scale,dy+y*scale];
 return render(canvas,floor,rooms,{project,keepCanvas:true});
}
const api={render,renderStack,renderTopDown,roomKind,W,H};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.AlarmFloorplan=api;
})(typeof window!=='undefined'?window:globalThis);
