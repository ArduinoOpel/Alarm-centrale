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
function diagnostics(data,live){
 const item=(title,message,location,detail,solution,extra={})=>({title,message,location,detail,solution,...extra});
 if(!live||!data)return [item('Verbinding','De status is niet actueel.','Dashboard / add-on','De actuele status van Alarmcentrale kan niet worden opgehaald.','Controleer of de add-on draait en bekijk het logboek. Vernieuw het dashboard.')];
 const d=data, issues=[];
 if(!d.active)issues.push(item('Regeling','Regeling niet geactiveerd.','Configuratie → actief','De alarmregeling is uitgeschakeld.','Controleer eerst sensoren, uitgangen en pincodes. Zet actief pas aan wanneer alles juist is ingesteld.'));
 if(!d.users)issues.push(item('Gebruikers','Geen pincodes ingesteld.','Configuratie → gebruikers','Er zijn geen geldige gebruikers met een pincode.','Voeg een gebruiker met een unieke pincode van 6–12 cijfers toe.'));
 if(!d.connected)issues.push(item('Verbinding','Geen actuele sensorinformatie.','Home Assistant','Alarmcentrale heeft geen actuele verbinding met Home Assistant.','Controleer of Home Assistant en de add-on actief zijn en bekijk het logboek.'));
 if(Array.isArray(d.error_details)&&d.error_details.length)issues.push(...d.error_details);
 else for(const message of d.errors||[])issues.push(item('Configuratie',message,'Add-onconfiguratie','De configuratie is afgekeurd.','Controleer de bijbehorende instellingen en het logboek.'));
 if(d.fault)for(const message of d.fault.split('; ').filter(Boolean))issues.push(item('Regeling',message,'Uitgangen / logboek','Een actie of bevestiging is mislukt.','Controleer de genoemde entiteit, verbinding en het logboek.'));
 if(d.mode==='alarm'&&d.reason)issues.push(item('Alarm','Alarmreden: '+d.reason,'Actueel alarm',d.reason,'Controleer de oorzaak en veiligheid van de situatie voordat je het alarm uitschakelt.'));
 return issues;
}
const api={counts,floorStatus,roomName,diagnostics};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AlarmStatusView=api;
})(typeof window!=='undefined'?window:globalThis);
