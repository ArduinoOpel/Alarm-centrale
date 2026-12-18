const assert=require('node:assert/strict');
const lighting=require('../alarmcentrale/web/lighting.js');
assert.equal(Object.keys(lighting.regions).length,13);
assert.equal(Object.keys(lighting.skyRegions).length,3);
assert.equal(lighting.skyStyle('sunny'),'clear');
assert.equal(lighting.skyStyle('clear-night'),'clear');
assert.equal(lighting.skyStyle('partlycloudy'),'partial');
for(const c of ['cloudy','rainy','fog','snowy','lightning',null])assert.equal(lighting.skyStyle(c),'overcast');
console.log('Lighting regions and weather selection OK');
