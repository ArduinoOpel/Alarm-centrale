'use strict';
const $=id=>document.getElementById(id);
let data=null,selectedFloor=null,layoutKey='',busy=false;
const modeNames={uit:'Uitgeschakeld',thuis:'Thuis beveiligd',nacht:'Nachtstand',afwezig:'Afwezig',vertrek:'Vertrekvertraging',binnenkomst:'Binnenkomstvertraging',alarm:'ALARM'};
const labels={normaal:'Normaal',offline:'Offline',detectie:'Detectie'};
const colors={normaal:'normal',offline:'offline',detectie:'warn'};
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function plan(f){
 const p=el('div','plan');p.style.aspectRatio=String(f.verhouding);
 const rooms=data.rooms.filter(r=>r.verdieping===f.id);
 for(const r of rooms){
  const n=el('div','room');n.style.left=r.positie_x+'%';n.style.top=r.positie_y+'%';n.style.width=r.breedte+'%';n.style.height=r.hoogte+'%';n.append(el('span','',r.naam));p.append(n);
 }
 if(!rooms.length){const n=el('div','room','Voeg kamers toe via de add-onconfiguratie');n.style.cssText='left:8%;top:8%;width:84%;height:84%';p.append(n)}
 for(const s of data.sensors.filter(s=>s.verdieping===f.id)){
   const n=el('span','sensor '+colors[s.state],({contact:'D',beweging:'B',sabotage:'S',overig:'•'})[s.type]);n.style.left=s.positie_x+'%';n.style.top=s.positie_y+'%';n.dataset.entity=s.entity;n.title=s.naam+' · '+labels[s.state];n.setAttribute('aria-label',n.title);p.append(n)
 }
 return p;
}
function drawFloors(){
 const frag=document.createDocumentFragment();
 for(const f of data.floors){
  const card=el('button','floor');card.type='button';card.append(el('h2','',f.naam),plan(f));
  const foot=el('div','floor-foot');foot.append(el('span','','Sensoren'),el('strong','',String(data.sensors.filter(s=>s.verdieping===f.id).length)));card.append(foot);
  card.onclick=()=>{selectedFloor=f.id;$('detail-title').textContent=f.naam;$('detail-plan').replaceChildren(plan(f));$('detail').showModal()};
  frag.append(card);
 }
 $('floors').replaceChildren(frag);
}
function refreshSensors(){
 const byId=new Map(data.sensors.map(s=>[s.entity,s]));
 document.querySelectorAll('.sensor').forEach(n=>{const s=byId.get(n.dataset.entity);if(!s)return;n.className='sensor '+(data.mode==='alarm'&&s.monitored&&s.state==='detectie'?'bad':colors[s.state]);n.title=s.naam+' · '+labels[s.state];n.setAttribute('aria-label',n.title)});
}
function render(){
 const d=data, state=modeNames[d.mode]||'Onbekend';
 $('connection').textContent=d.connected?'Home Assistant verbonden':'Home Assistant niet bereikbaar';
 $('state').textContent=state+(d.remaining?' · '+d.remaining+' s':'');
 $('state').className='state '+(d.mode==='alarm'?'bad':!d.connected||['vertrek','binnenkomst'].includes(d.mode)?'warn':d.mode==='uit'?'offline':'normal');
 const warnings=[!d.active?'Regeling niet geactiveerd. Stel eerst de add-on in.':'',!d.users?'Geen pincodes ingesteld.':'',!d.connected?'Geen actuele sensorinformatie.':'',...d.errors,d.fault,d.reason&&d.mode==='alarm'?'Alarmreden: '+d.reason:''].filter(Boolean);
 $('warning').textContent=warnings.join(' · ');$('warning').hidden=!warnings.length;
 $('control-state').textContent=$('state').textContent;
 document.querySelectorAll('#command button').forEach(b=>b.disabled=busy||!d.users||(b.value!=='uit'&&(!d.connected||!d.active||d.mode!=='uit'||!!d.errors.length)));
 const newKey=JSON.stringify([d.floors,d.rooms,d.sensors.map(({state,monitored,...s})=>s)]);
 if(newKey!==layoutKey){drawFloors();layoutKey=newKey;if($('detail').open){const floor=d.floors.find(f=>f.id===selectedFloor);if(floor)$('detail-plan').replaceChildren(plan(floor));else $('detail').close()}}
 refreshSensors();
 const counts=[['Sensoren',d.sensors.length,''],['Normaal',d.sensors.filter(s=>s.state==='normaal').length,'normal'],['Detectie',d.sensors.filter(s=>s.state==='detectie').length,'warn'],['Offline',d.sensors.filter(s=>s.state==='offline').length,'offline']];
 $('summary').replaceChildren(...counts.map(([name,value,cls])=>{const e=el('div','',name);e.append(el('strong',cls,String(value)));return e}));
 if(!$('zones').hidden)$('zone-list').replaceChildren(...(d.sensors.length?d.sensors.map(s=>{const e=el('div','zone'),left=el('div','');left.append(el('strong','',s.naam),el('p','',s.entity+' · '+(s.monitored?'Bewaakt':'Niet bewaakt')));e.append(left,el('strong',colors[s.state],labels[s.state]));return e}):[el('p','','Nog geen sensoren ingesteld.')]));
 if(!$('history').hidden)$('history-list').replaceChildren(...(d.history.length?d.history.map(h=>{const e=el('div','history');e.append(el('span','',h.message),el('time','',new Date(h.time*1000).toLocaleString('nl-NL')));return e}):[el('p','','Nog geen gebeurtenissen.')]));
}
async function poll(){try{const r=await fetch('api/status',{cache:'no-store'});if(!r.ok)throw Error();data=await r.json();render()}catch(e){$('connection').textContent='Alarmcentrale niet bereikbaar';$('state').textContent='Status onbekend';$('state').className='state warn';$('warning').hidden=false;$('warning').textContent='De status is niet actueel.';document.querySelectorAll('#command button').forEach(b=>b.disabled=true);document.querySelectorAll('.sensor').forEach(n=>n.className='sensor offline');$('summary').replaceChildren(el('div','','Geen actuele gegevens'));layoutKey=''}finally{setTimeout(poll,1500)}}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!==b.dataset.page);document.querySelectorAll('nav button').forEach(n=>n.classList.toggle('selected',n===b));if(data)render()});
$('close').onclick=()=>$('detail').close();
$('command').onsubmit=async e=>{e.preventDefault();if(!data||busy||!e.submitter)return;const pin=$('pin').value;$('pin').value='';busy=true;render();try{const r=await fetch('api/command',{method:'POST',headers:{'Content-Type':'application/json','X-Alarm-Token':data.csrf},body:JSON.stringify({mode:e.submitter.value,pin})});const d=await r.json();$('feedback').textContent=d.error||'Opdracht ontvangen; wacht op de actuele status.'}catch(e){$('feedback').textContent='Opdracht niet bevestigd.'}finally{busy=false;render()}};
poll();
