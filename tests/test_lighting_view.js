const assert=require('node:assert/strict');
const lighting=require('../alarmcentrale/web/lighting.js');
assert.equal(Object.keys(lighting.regions).length,15);
assert.equal(Object.keys(lighting.skyRegions).length,3);
assert.equal(lighting.skyStyle('sunny'),'clear');
assert.equal(lighting.skyStyle('clear-night'),'clear');
assert.equal(lighting.skyStyle('partlycloudy'),'partial');
for(const c of ['cloudy','rainy','fog','snowy','lightning',null])assert.equal(lighting.skyStyle(c),'overcast');
assert.deepEqual([...lighting.activeRooms({woonkamer:'on',keuken:'off',entree:'unknown'},true)],['woonkamer']);
assert.equal(lighting.activeRooms({woonkamer:'on'},false).size,0);
assert.equal(lighting.activeRooms({woonkamer:'unknown',keuken:'off'},true).size,0);
assert.equal(lighting.activeRooms({fictieve_ruimte:'on'},true).size,0);
assert.equal(lighting.activeRooms(undefined,true).size,0);
assert.deepEqual([...lighting.activeRooms({buiten_voordeur:'on',buiten_garage:'off',keuken:'off'},true)],['buiten_voordeur']);
assert.equal(lighting.activeRooms({woonkamer:'on',keuken:'on'},true).size,2);
assert.deepEqual(Object.keys(lighting.glows).sort(),Object.keys(lighting.regions).sort());
for(const glow of Object.values(lighting.glows)){
 assert.match(glow,/radial-gradient\(ellipse /);
 assert.match(glow,/transparent 100%/);
 assert.doesNotMatch(glow,/NaN|undefined/);
}
assert.match(lighting.kitchenStrip,/^polygon\(/);
assert.match(lighting.kitchenWorktop,/^polygon\(/);
assert.notEqual(lighting.kitchenStrip,lighting.kitchenWorktop);
assert.deepEqual([...lighting.activeRooms({woonkamer:'on',keuken:'on'},true)],['woonkamer','keuken']);
console.log('Lighting regions, under-cabinet strip, fixture glow, weather selection and ambient dimming OK');
