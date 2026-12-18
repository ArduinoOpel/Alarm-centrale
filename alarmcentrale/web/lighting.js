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
  werkkamer_zolder:[[834,62],[1230,37],[1134,215],[1140,242],[816,242]]
 };
 const polygon=points=>'polygon('+points.map(([x,y])=>(x/1774*100).toFixed(3)+'% '+(y/887*100).toFixed(3)+'%').join(',')+')';
 const regions=Object.fromEntries(Object.entries(polygons).map(([k,points])=>[k,polygon(points)]));
 const skyRegions={skylight:polygon([[480,104],[509,108],[482,132],[453,131]]),dormerLeft:polygon([[1016,97],[1058,97],[1058,132],[1016,132]]),dormerRight:polygon([[1079,96],[1122,96],[1122,132],[1079,132]])};
 function skyStyle(condition){return condition==='sunny'||condition==='clear-night'?'clear':condition==='partlycloudy'?'partial':'overcast'}
 return {regions,skyRegions,skyStyle};
})();
if(typeof module!=='undefined')module.exports=AlarmLighting;
