(function(root){
'use strict';
function counts(sensors){
 const total=sensors.length,detected=sensors.filter(s=>s.state==='detectie').length,offline=sensors.filter(s=>s.state==='offline').length,normal=sensors.filter(s=>s.state==='normaal').length;
 return {total,detected,offline,normal,status:detected?'detectie':offline?'offline':total?'normaal':'geen'};
}
function floorStatus(floor,sensors){return counts(sensors.filter(s=>s.verdieping===floor))}
function roomName(rooms,sensor){
 const room=rooms.find(r=>r.verdieping===sensor.verdieping&&sensor.positie_x>=r.positie_x&&sensor.positie_x<=r.positie_x+r.breedte&&sensor.positie_y>=r.positie_y&&sensor.positie_y<=r.positie_y+r.hoogte);
 return room?.naam||'Geen ruimte gekoppeld';
}
const api={counts,floorStatus,roomName};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AlarmStatusView=api;
})(typeof window!=='undefined'?window:globalThis);
