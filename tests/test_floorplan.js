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
