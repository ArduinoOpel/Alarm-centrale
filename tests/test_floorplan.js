'use strict';
const assert=require('node:assert/strict');
const {render,roomKind}=require('../alarmcentrale/web/floorplan.js');
function canvas(){
 const stats={count:0};
 const ctx={beginPath(){},moveTo(x,y){assert(Number.isFinite(x)&&Number.isFinite(y))},lineTo(x,y){assert(Number.isFinite(x)&&Number.isFinite(y))},closePath(){},fill(){stats.count++},stroke(){},save(){},restore(){},clip(){},createLinearGradient(){return {addColorStop(){}}}};
 return {stats,getContext(){return ctx}};
}
assert.equal(roomKind('Werkkamer boven'),'office');
assert.equal(roomKind('Slaapkamer'),'bed');
for(const verhouding of [.3,.63,1,2]){
 const c=canvas();const rooms=[{naam:'Kamer',positie_x:0,positie_y:0,breedte:40,hoogte:50},{naam:'Keuken',positie_x:40,positie_y:0,breedte:60,hoogte:50},{naam:'Slaapkamer',positie_x:0,positie_y:50,breedte:100,hoogte:50}];
 const model=render(c,{verhouding},rooms);
 assert(c.stats.count>100);
 for(const [x,y] of [[0,0],[100,100],[20,35]]){
  const pt=model.project(x,y,5);assert(pt.x>=0&&pt.x<=100&&pt.y>=0&&pt.y<=100,JSON.stringify(pt));
 }
}
render(canvas(),{verhouding:.9},[]);
console.log('Floorplan geometry and render calls OK');
const {renderStack}=require('../alarmcentrale/web/floorplan.js');
const levels=[{id:'lower',verhouding:.7,model_schaal:1},{id:'upper',verhouding:.9,model_schaal:.5,model_x:0,model_y:45}];
const rooms=[{naam:'Keuken',verdieping:'lower',positie_x:0,positie_y:0,breedte:50,hoogte:70},{naam:'Woonkamer',verdieping:'lower',positie_x:50,positie_y:0,breedte:50,hoogte:70},{naam:'Slaapkamer',verdieping:'upper',positie_x:0,positie_y:0,breedte:100,hoogte:100}];
const c1=canvas(),c2=canvas();const l1=renderStack(c1,levels,rooms);
rooms[0].open_ruimte='Open';rooms[1].open_ruimte='Open';const l2=renderStack(c2,levels,rooms);
assert(l2[0].centerY>l2[1].centerY);
assert(c2.stats.count<c1.stats.count,'Open rooms have fewer walls');
assert(l2[0].project(0,0,0).y>l2[1].project(0,0,0).y);
console.log('Stacked levels, shared projection and open room boundaries OK');
const {renderTopDown}=require('../alarmcentrale/web/floorplan.js');
const top=renderTopDown(canvas(),levels[0],rooms.filter(r=>r.verdieping==='lower'));
const a=top.project(25,25),b=top.project(25,75),c=top.project(75,25);
assert.equal(a.x,b.x);assert.equal(a.y,c.y);assert(b.y>a.y&&c.x>a.x);
console.log('Top-down sensor coordinates aligned with room geometry');
