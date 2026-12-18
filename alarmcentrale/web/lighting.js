// Matching the illustrative cutaway only; not a floorplan or sensor map.
const AlarmLighting=(()=>{
 const polygons={
  woonkamer:[[300,455],[608,455],[608,730],[275,710]],
  eethoek:[[608,455],[840,459],[866,750],[608,730]],
  keuken:[[840,459],[1035,466],[1035,609],[890,603],[866,620],[840,738]],
  entree:[[1040,467],[1150,469],[1150,550],[1068,643],[1068,788],[890,784],[890,605],[1040,609]],
  toilet:[[1071,646],[1154,644],[1154,788],[1071,788]],
  slaapkamer:[[330,261],[578,261],[578,433],[330,425]],
  badkamer:[[589,261],[729,264],[729,433],[589,433]],
  overloop_eerste:[[740,264],[840,264],[840,436],[740,433]],
  werkkamer_eerste:[[854,264],[990,267],[990,440],[854,436]],
  slaapkamer_marlie:[[1002,267],[1158,263],[1158,448],[1002,440]],
  technische_ruimte:[[453,84],[678,74],[657,241],[331,235]],
  overloop_zolder:[[678,74],[834,62],[816,242],[657,241]],
  werkkamer_zolder:[[834,62],[1230,37],[1134,215],[1140,242],[816,242]],
  buiten_voordeur:[[996,613],[1054,616],[1054,762],[996,758]],
  buiten_garage:[[1574,472],[1615,447],[1615,541],[1574,566]]
 };
 const polygon=points=>'polygon('+points.map(([x,y])=>(x/1774*100).toFixed(3)+'% '+(y/887*100).toFixed(3)+'%').join(',')+')';
 const regions=Object.fromEntries(Object.entries(polygons).map(([k,points])=>[k,polygon(points)]));
 // Position the light sources on the illustrated fixtures (not actual sensor locations).
 // x, y, pool width/radius, height/radius, downward offset, visible fixture.
 const fixtures={
  woonkamer:[[466,513,80,105,47,true]],
  eethoek:[[716,517,62,99,51,true],[743,514,62,99,51,true],[765,518,62,99,51,true]],
  keuken:[[945,522,62,54,16,false],[978,535,51,40,12,false]],
  entree:[[1090,481,57,100,51,false]],
  toilet:[[1090,660,38,77,32,false]],
  slaapkamer:[[466,341,64,69,21,true],[562,355,43,59,15,true]],
  badkamer:[[658,273,66,100,60,false]],
  overloop_eerste:[[790,277,49,94,47,false]],
  werkkamer_eerste:[[943,356,49,58,16,false]],
  slaapkamer_marlie:[[1024,352,49,70,21,true],[1133,354,39,65,21,true]],
  technische_ruimte:[[540,104,97,125,62,false]],
  overloop_zolder:[[748,105,60,106,52,false]],
  werkkamer_zolder:[[1014,147,75,86,28,true]],
  buiten_voordeur:[[1025,660,33,65,21,true]],
  buiten_garage:[[1592,498,28,60,20,true]]
 };
 const pct=(n,total)=>(n/total*100).toFixed(3)+'%';
 function ellipse(x,y,rx,ry,stops){
  return 'radial-gradient(ellipse '+pct(rx,1774)+' '+pct(ry,887)+' at '+pct(x,1774)+' '+pct(y,887)+','+stops+')';
 }
 const glows=Object.fromEntries(Object.entries(fixtures).map(([room,sources])=>[room,
  sources.flatMap(([x,y,rx,ry,drop,visible])=>[
   ...(visible?[ellipse(x,y,19,17,'rgba(255,247,218,.98) 0%,rgba(255,226,158,.78) 24%,rgba(255,193,101,.36) 52%,transparent 100%')]:[]),
   ellipse(x,y+drop,rx*1.12,ry*1.10,'rgba(255,226,177,.65) 0%,rgba(255,204,130,.42) 30%,rgba(255,180,91,.18) 65%,transparent 100%')
  ]).join(',')
 ]));
 // The kitchen uses a continuous strip under the illustrated upper cabinets,
 // following the counter perspective, plus a separate backsplash/worktop pool.
 const kitchenStrip=polygon([[918,506],[990,533],[990,537],[918,510]]);
 const kitchenWorktop=polygon([[918,510],[990,537],[992,567],[918,540]]);
 const skyRegions={skylight:polygon([[480,104],[509,108],[482,132],[453,131]]),dormerLeft:polygon([[1016,97],[1058,97],[1058,132],[1016,132]]),dormerRight:polygon([[1079,96],[1122,96],[1122,132],[1079,132]])};
 function skyStyle(condition){return condition==='sunny'||condition==='clear-night'?'clear':condition==='partlycloudy'?'partial':'overcast'}
 // Never dim or show a room as lit from stale, disconnected or unknown states.
 function activeRooms(rooms,connected){
  return new Set(connected?Object.keys(regions).filter(room=>rooms?.[room]==='on'):[]);
 }
 return {regions,skyRegions,skyStyle,activeRooms,glows,kitchenStrip,kitchenWorktop};
})();
if(typeof module!=='undefined')module.exports=AlarmLighting;
