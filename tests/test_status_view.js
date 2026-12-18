'use strict';
const assert=require('node:assert/strict');
const {counts,floorStatus,roomName}=require('../alarmcentrale/web/status-view.js');
const sensors=[{entity:'binary_sensor.a',verdieping:'bg',positie_x:10,positie_y:20,state:'normaal'},
{entity:'binary_sensor.b',verdieping:'bg',positie_x:40,positie_y:60,state:'detectie'},
{entity:'binary_sensor.c',verdieping:'v1',positie_x:50,positie_y:40,state:'offline'}];
assert.deepEqual(counts(sensors),{total:3,detected:1,offline:1,normal:1,status:'detectie'});
assert.equal(floorStatus('bg',sensors).status,'detectie');
assert.equal(floorStatus('v1',sensors).status,'offline');
assert.equal(floorStatus('v2',sensors).status,'geen');
assert.equal(roomName([{naam:'Test',verdieping:'bg',positie_x:0,positie_y:0,breedte:30,hoogte:30}],sensors[0]),'Test');
assert.equal(roomName([],sensors[0]),'Geen ruimte gekoppeld');
console.log('Live sensor counts and room mapping OK');
