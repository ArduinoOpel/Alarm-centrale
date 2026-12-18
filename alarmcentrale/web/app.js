'use strict';
const $=id=>document.getElementById(id);
let data=null,selectedFloor=null,layoutKey='',summaryKey='',busy=false,live=false;
const modeNames={uit:'Uitgeschakeld',thuis:'Thuis beveiligd',nacht:'Nachtstand',afwezig:'Afwezig',vertrek:'Vertrekvertraging',binnenkomst:'Binnenkomstvertraging',alarm:'ALARM'};
const labels={normaal:'Normaal',offline:'Offline',detectie:'Detectie'};
const colors={normaal:'normal',offline:'offline',detectie:'warn'};
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function marker(s,pos){
 const n=el('span','sensor sensor-'+s.type+' '+colors[s.state],({contact:'D',beweging:'B',sabotage:'S',overig:'•'})[s.type]);n.style.left=pos.x+'%';n.style.top=pos.y+'%';n.dataset.entity=s.entity;n.title=s.naam+' · '+labels[s.state];n.setAttribute('aria-label',n.title);return n;
}
function plan(f){
 const p=el('div','plan');
 const rooms=data.rooms.filter(r=>r.verdieping===f.id);
 const canvas=document.createElement('canvas');canvas.className='model-canvas';
 canvas.setAttribute('aria-hidden','true');p.append(canvas);
 const model=AlarmFloorplan.render(canvas,f,rooms);
 if(!rooms.length)p.append(el('div','empty-plan','Voeg kamers toe via de add-onconfiguratie'));
 for(const s of data.sensors.filter(s=>s.verdieping===f.id))p.append(marker(s,model.project(s.positie_x,s.positie_y,5)));
 return p;
}
function openFloor(f){
 selectedFloor=f.id;$('detail-title').textContent=f.naam;$('detail-plan').replaceChildren(plan(f));$('detail').showModal();refreshSensors();
}
function drawFloors(){
 const modelWrap=el('div','stack-model');
 const canvas=document.createElement('canvas');canvas.className='stack-canvas';canvas.setAttribute('aria-label','3D-woning met gestapelde verdiepingen');modelWrap.append(canvas);
 const floors=data.floors,models=AlarmFloorplan.renderStack(canvas,floors,data.rooms);
 const side=el('div','floor-links');
 for(const m of models){
  const f=floors.find(v=>v.id===m.id);
  const control=el('button','floor-link',f.naam);control.type='button';control.style.setProperty('--floor-y',m.centerY+'%');control.onclick=()=>openFloor(f);side.append(control);
  for(const s of data.sensors.filter(s=>s.verdieping===m.id))modelWrap.append(marker(s,m.project(s.positie_x,s.positie_y,5)));
 }
 const stage=el('div','stack-stage');stage.append(modelWrap,side);
 if(!data.rooms.length)stage.append(el('div','empty-plan','Voeg kamers toe via de add-onconfiguratie'));
 $('floors').replaceChildren(stage);
}
function refreshSensors(){
 const byId=new Map(data.sensors.map(s=>[s.entity,s]));
 document.querySelectorAll('.sensor').forEach(n=>{const s=byId.get(n.dataset.entity);if(!s)return;n.className='sensor sensor-'+s.type+' '+(data.mode==='alarm'&&s.monitored&&s.state==='detectie'?'bad':colors[s.state]);n.title=s.naam+' · '+labels[s.state];n.setAttribute('aria-label',n.title)});
}
function render(){
 if(!live||!data)return;
 const d=data, state=modeNames[d.mode]||'Onbekend';
 renderWeather(d.weather);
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
 const countKey=JSON.stringify(counts);if(countKey!==summaryKey){$('summary').replaceChildren(...counts.map(([name,value,cls])=>{const e=el('div','metric '+(cls||'total'));e.append(el('span','metric-title',name),el('strong',cls,String(value)));return e}));summaryKey=countKey}
 if(!$('zones').hidden)$('zone-list').replaceChildren(...(d.sensors.length?d.sensors.map(s=>{const e=el('div','zone'),left=el('div','');left.append(el('strong','',s.naam),el('p','',s.entity+' · '+(s.monitored?'Bewaakt':'Niet bewaakt')));e.append(left,el('strong',colors[s.state],labels[s.state]));return e}):[el('p','','Nog geen sensoren ingesteld.')]));
 if(!$('history').hidden)$('history-list').replaceChildren(...(d.history.length?d.history.map(h=>{const e=el('div','history');e.append(el('span','',h.message),el('time','',new Date(h.time*1000).toLocaleString('nl-NL')));return e}):[el('p','','Nog geen gebeurtenissen.')]));
}
async function poll(){try{const r=await fetch('api/status',{cache:'no-store'});if(!r.ok)throw Error();data=await r.json();live=true;render()}catch(e){live=false;$('connection').textContent='Alarmcentrale niet bereikbaar';renderWeather(null);$('state').textContent='Status onbekend';$('control-state').textContent='Status onbekend';$('state').className='state warn';$('warning').hidden=false;$('warning').textContent='De status is niet actueel.';document.querySelectorAll('#command button').forEach(b=>b.disabled=true);document.querySelectorAll('.sensor').forEach(n=>{n.classList.remove('normal','warn','bad');n.classList.add('offline')});$('summary').replaceChildren(el('div','','Geen actuele gegevens'));summaryKey='';}finally{setTimeout(poll,1500)}}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!==b.dataset.page);document.querySelectorAll('nav button').forEach(n=>n.classList.toggle('selected',n===b));if(data)render();});
$('close').onclick=()=>$('detail').close();
$('command').onsubmit=async e=>{e.preventDefault();if(!data||!live||busy||!e.submitter)return;const pin=$('pin').value;$('pin').value='';busy=true;render();try{const r=await fetch('api/command',{method:'POST',headers:{'Content-Type':'application/json','X-Alarm-Token':data.csrf},body:JSON.stringify({mode:e.submitter.value,pin})});const d=await r.json();$('feedback').textContent=d.error||'Opdracht ontvangen; wacht op de actuele status.'}catch(e){$('feedback').textContent='Opdracht niet bevestigd.'}finally{busy=false;render()}};
function renderWeather(weather){
 const w=weather||{};
 const fmt=v=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('nl-NL',{minimumFractionDigits:1,maximumFractionDigits:1})+' °C':'— °C';
 $('outside').textContent=fmt(w.outside);
 $('tomorrow-high').textContent=fmt(w.high);
 $('tomorrow-low').textContent=typeof w.low==='number'?'Min. '+fmt(w.low):'';
 $('weather-icon').className='weather-icon condition-'+(w.condition||'unknown');
 $('weather-icon').textContent=({sunny:'☀','clear-night':'☾',partlycloudy:'⛅',cloudy:'☁',rainy:'🌧',pouring:'🌧',snowy:'❄',fog:'☁',lightning:'ϟ','lightning-rainy':'ϟ',windy:'≋'})[w.condition]||'☁';
 $('weather-caption').textContent=w.condition?'Actueel':'Geen data';
}
function clock(){ $('clock').textContent=new Date().toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false,timeZone:data?.weather?.timezone||'Europe/Amsterdam'}) }
clock();setInterval(clock,1000);
poll();
