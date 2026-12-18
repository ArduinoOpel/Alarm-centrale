'use strict';
const assert=require('node:assert/strict');
const {counts,floorStatus,roomName,diagnostics}=require('../alarmcentrale/web/status-view.js');
const sensors=[{entity:'binary_sensor.a',verdieping:'bg',positie_x:10,positie_y:20,state:'normaal'},
{entity:'binary_sensor.b',verdieping:'bg',positie_x:40,positie_y:60,state:'detectie'},
{entity:'binary_sensor.c',verdieping:'v1',positie_x:50,positie_y:40,state:'offline'}];
assert.deepEqual(counts(sensors),{total:3,detected:1,offline:1,normal:1,status:'detectie'});
assert.equal(floorStatus('bg',sensors).status,'detectie');
assert.equal(floorStatus('v1',sensors).status,'offline');
assert.equal(floorStatus('v2',sensors).status,'geen');
assert.equal(roomName([{naam:'Test',verdieping:'bg',positie_x:0,positie_y:0,breedte:30,hoogte:30}],sensors[0]),'Test');
assert.equal(roomName([],sensors[0]),'Geen ruimte gekoppeld');
const detail={title:'Sensor',message:'Ongeldige of dubbele sensor.',location:'sensoren #2',entity:'binary_sensor.test',detail:'Dubbel met #1',solution:'Verwijder dubbele regel'};
assert.deepEqual(diagnostics({active:true,users:1,connected:true,errors:[],mode:'uit'},true),[]);
const issues=diagnostics({active:false,users:1,connected:true,errors:[detail.message],error_details:[detail],mode:'uit'},true);
assert.equal(issues.length,2);
assert.equal(issues[1].entity,'binary_sensor.test');
assert.equal(diagnostics(null,false)[0].title,'Verbinding');
assert.equal(diagnostics({active:true,users:1,connected:true,errors:[],fault:'Uitgang niet bevestigd: switch.test; Notificatie niet bevestigd'},true).length,2);
console.log('Live sensor counts, room mapping and diagnostic details OK');
