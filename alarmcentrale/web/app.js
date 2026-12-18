'use strict';
const $=id=>document.getElementById(id);
let data=null,selectedFloor=null,layoutKey='',summaryKey='',detailKey='',busy=false,live=false;
const modeNames={uit:'Uitgeschakeld',thuis:'Thuis beveiligd',nacht:'Nachtstand',afwezig:'Afwezig',vertrek:'Vertrekvertraging',binnenkomst:'Binnenkomstvertraging',alarm:'ALARM'};
const labels={normaal:'Normaal',offline:'Offline',detectie:'Detectie'};
const colors={normaal:'normal',offline:'offline',detectie:'warn'};
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function actualSensors(){return data?data.sensors.map(s=>live?s:{...s,state:'offline'}):[]}
function marker(s,pos){
 const n=el('button','sensor sensor-'+s.type+' '+(colors[s.state]||'offline'),({contact:'D',beweging:'B',sabotage:'S',overig:'•'})[s.type]);n.type='button';n.style.left=pos.x+'%';n.style.top=pos.y+'%';n.dataset.entity=s.entity;n.title=s.naam+' · '+labels[s.state];n.setAttribute('aria-label',n.title);
 n.onclick=()=>{const row=[...$('detail-sensors').querySelectorAll('[data-entity]')].find(x=>x.dataset.entity===s.entity);if(row){row.focus({preventScroll:true});row.scrollIntoView({block:'nearest',behavior:'auto'})}};
 return n;
}
function plan(f){
 const p=el('div','plan');
 const rooms=data.rooms.filter(r=>r.verdieping===f.id);
 const canvas=document.createElement('canvas');canvas.className='model-canvas';
 canvas.setAttribute('aria-hidden','true');p.append(canvas);
 const model=AlarmFloorplan.renderTopDown(canvas,f,rooms);
 if(!rooms.length)p.append(el('div','empty-plan','Voeg kamers toe via de add-onconfiguratie'));
 for(const s of actualSensors().filter(s=>s.verdieping===f.id))p.append(marker(s,model.project(s.positie_x,s.positie_y)));
 return p;
}
function updateDetail(){
 if(!$('detail').open||!data)return;
 const sensors=actualSensors().filter(s=>s.verdieping===selectedFloor), key=JSON.stringify(sensors.map(s=>[s.entity,s.state,s.monitored,s.naam,AlarmStatusView.roomName(data.rooms,s)]));
 if(key===detailKey)return;detailKey=key;
 $('detail-sensors').replaceChildren(...(sensors.length?sensors.map(s=>{
  const n=el('button','detail-sensor-row');n.type='button';n.dataset.entity=s.entity;
  const left=el('span','sensor-details');left.append(el('strong','',s.naam),el('small','',AlarmStatusView.roomName(data.rooms,s)+' · '+(s.monitored?'Bewaakt':'Niet bewaakt')));
  n.append(left,el('strong',colors[s.state]||'offline',labels[s.state]||'Onbekend'));
  n.onclick=()=>{const m=[...$('detail-plan').querySelectorAll('.sensor')].find(b=>b.dataset.entity===s.entity);if(m)m.focus({preventScroll:true})};
  return n;
 }):[el('p','no-sensors','Nog geen sensoren ingesteld voor deze verdieping.')]));
}
function openFloor(f){
 selectedFloor=f.id;detailKey='';$('detail-title').textContent=f.naam;$('detail-plan').replaceChildren(plan(f));$('detail').showModal();refreshSensors();updateDetail();
}
function drawFloors(){
 const floors=[...data.floors].reverse();
 const stage=el('div','house-stage');
 const art=el('img','hero-house');art.src='web/house-night.webp?v=1.4.4';art.alt='Illustratieve 3D-woning; open een verdieping voor de werkelijke plattegrond.';art.draggable=false;
 const scene=el('div','hero-scene');scene.dataset.period='night';scene.dataset.sky='overcast';scene.dataset.lighting='idle';scene.append(art);
 const sky=el('div','sky-windows');sky.setAttribute('aria-hidden','true');for(const [id,shape] of Object.entries(AlarmLighting.skyRegions)){const n=el('div','sky-window sky-'+id);n.style.clipPath=shape;sky.append(n)}scene.append(sky);
 const lights=el('div','hero-lights');lights.setAttribute('aria-hidden','true');
 for(const room of Object.keys(AlarmLighting.regions)){const layer=el('div','room-light');layer.dataset.room=room;layer.style.clipPath=AlarmLighting.regions[room];layer.style.setProperty("--lamp-glow",AlarmLighting.glows[room]);if(room==='keuken'){const pool=el('div','kitchen-worktop-light');pool.style.clipPath=AlarmLighting.kitchenWorktop;const strip=el('div','kitchen-led-strip');strip.style.clipPath=AlarmLighting.kitchenStrip;layer.append(pool,strip)}lights.append(layer)}
 scene.append(lights,sky);
 const plate=el("span","house-nameplate");plate.append(el("span","house-nameplate-text",data.nameplate||""));plate.title=data.nameplate||"";scene.append(plate);
 const carplate=el("span","house-licenseplate");carplate.append(el("span","house-licenseplate-text",data.licenseplate||""));carplate.title=data.licenseplate||"";scene.append(carplate);
 const side=el('div','hero-floor-links');
 for(const [i,f] of floors.entries()){
  const control=el('button','hero-floor-link');control.type='button';control.dataset.floor=f.id;control.style.setProperty('--floor-y',(floors.length===1?50:20+i*55/(floors.length-1))+'%');
  control.append(el('span','floor-led'),el('span','floor-name',f.naam),el('small','floor-count','—'));
  control.onclick=()=>openFloor(f);side.append(control);
 }
 const panel=el('aside','hero-alarm-panel');
 const row=(id,icon,label)=>{const r=el('div','hero-status-row');r.append(el('span','hero-status-symbol',icon));const body=el('div','hero-status-body');body.append(el('span','hero-status-label',label),el('strong','hero-status-value','—'));body.id=id;r.append(body);return r};
 panel.append(row('hero-mode','◈','Alarmstatus'),row('hero-contacts','▯','Deurcontacten'),row('hero-motion','◉','Bewegingsmelders'));
 stage.append(scene,side,panel,el('span','illustration-note','Woningillustratie · open een verdieping voor de sensorlocaties'));
 $('floors').replaceChildren(stage);fitNameplate();
}
function fitNameplate(){
 for(const p of document.querySelectorAll('.house-nameplate,.house-licenseplate')){const t=p.firstElementChild;if(!t)continue;
 t.style.transform='none';const ratio=Math.min(1,p.clientWidth/Math.max(1,t.scrollWidth));t.style.transform='scaleX('+ratio+')';}
}
window.addEventListener('resize',fitNameplate);
function refreshHero(){
 if(!data)return;
 const sensors=actualSensors(), d=data;
 const stage=document.querySelector('.house-stage');
 if(stage){const scene=stage.querySelector('.hero-scene'), art=scene.querySelector('img');
 for(const [cls,value] of [['.house-nameplate',d.nameplate],['.house-licenseplate',d.licenseplate]]){const p=scene.querySelector(cls);if(p&&p.title!==(value||'')){p.title=value||'';p.firstElementChild.textContent=p.title;fitNameplate()}}
 const period=live?d.lighting?.period:null;
 if(period==='day'||period==='night'){const src='web/house-'+period+'.webp?v=1.4.4';if(art.getAttribute('src')!==src)art.src=src;scene.dataset.period=period}
 scene.dataset.sky=AlarmLighting.skyStyle(live&&d.connected?d.weather?.condition:null);
 const activeRooms=AlarmLighting.activeRooms(d.lighting?.rooms,live&&d.connected);
 const lightingMode=activeRooms.size?'active':'idle';
 if(scene.dataset.lighting!==lightingMode)scene.dataset.lighting=lightingMode;
 scene.querySelectorAll('.room-light').forEach(n=>n.classList.toggle('lit',activeRooms.has(n.dataset.room)));
 const note=stage.querySelector('.illustration-note');const unknown=Object.values(d.lighting?.rooms||{}).filter(x=>x==='unknown').length;
 note.textContent='Woningillustratie · open een verdieping voor de sensorlocaties'+(!live||!d.connected?' · Verlichting onbekend':unknown?' · '+unknown+' lichtzones onbekend':'');
 }
 document.querySelectorAll('.hero-floor-link').forEach(n=>{
  const c=AlarmStatusView.floorStatus(n.dataset.floor,sensors);n.dataset.status=live?c.status:'offline';
  n.querySelector('.floor-count').textContent=live?(c.detected?c.detected+' detectie'+(c.offline?' · '+c.offline+' offline':''):c.offline?c.offline+' offline':c.total?c.total+' sensoren':'Geen sensoren'):'Status onbekend';
 });
 const mode=$('hero-mode');if(!mode)return;
 const m=mode.querySelector('strong');m.textContent=!live?'Status onbekend':modeNames[d.mode]||'Onbekend';m.className='hero-status-value '+(!live||!d.connected?'warn':d.mode==='alarm'?'bad':d.mode==='uit'?'offline':d.remaining?'warn':'normal');
 for(const [id,type] of [['hero-contacts','contact'],['hero-motion','beweging']]){
  const n=$(id).querySelector('strong'),c=AlarmStatusView.counts(sensors.filter(s=>s.type===type));
  n.className='hero-status-value '+(c.detected?'warn':c.offline||!live?'offline':c.total?'normal':'');
  n.textContent=!live?'—':c.total?c.detected+' detectie · '+c.total+' totaal':'Geen ingesteld';
  if(live&&c.offline)n.textContent+=' · '+c.offline+' offline';
 }
}
function refreshSensors(){
 const byId=new Map(actualSensors().map(s=>[s.entity,s]));
 document.querySelectorAll('.sensor').forEach(n=>{const s=byId.get(n.dataset.entity);if(!s)return;n.className='sensor sensor-'+s.type+' '+(data.mode==='alarm'&&s.monitored&&s.state==='detectie'?'bad':colors[s.state]||'offline');n.title=s.naam+' · '+(labels[s.state]||'Onbekend');n.setAttribute('aria-label',n.title)});
}
let diagnosticKey='';
function updateWarnings(){
 const issues=AlarmStatusView.diagnostics(data,live);
 const key=JSON.stringify(issues);
 if(key===diagnosticKey)return;
 diagnosticKey=key;
 const warning=$('warning'),text=$('warning-text');
 warning.hidden=!issues.length;
 const labels=[...new Set(issues.map(i=>i.message))];
 text.textContent=issues.length?(issues.length+' melding'+(issues.length===1?'':'en')+' · '+labels.join(' · ')):'';
 $('diagnostics-list').replaceChildren(...(issues.length?issues.map(i=>{
  const card=el('article','diagnostic-card');
  card.append(el('div','diagnostic-type',i.title),el('h3','',i.message),el('p','diagnostic-location',i.location));
  if(Object.prototype.hasOwnProperty.call(i,'entity'))card.append(el('p','diagnostic-entity','Entiteit: '+(i.entity||'(leeg)')));
  card.append(el('p','diagnostic-detail',i.detail),el('p','diagnostic-solution','Oplossing: '+i.solution));
  return card;
 }):[el('p','diagnostics-empty','Geen actuele meldingen.')] ));
}
function render(){
 if(!live||!data)return;
 const d=data, state=modeNames[d.mode]||'Onbekend';
 renderWeather(d.weather);
 $('connection').textContent=d.connected?'Home Assistant verbonden':'Home Assistant niet bereikbaar';
 $('state').textContent=state+(d.remaining?' · '+d.remaining+' s':'');
 $('state').className='state '+(d.mode==='alarm'?'bad':!d.connected||['vertrek','binnenkomst'].includes(d.mode)?'warn':d.mode==='uit'?'offline':'normal');
 updateWarnings();
 $('control-state').textContent=$('state').textContent;
 document.querySelectorAll('#command button').forEach(b=>b.disabled=busy||!d.users||(b.value!=='uit'&&(!d.connected||!d.active||d.mode!=='uit'||!!d.errors.length)));
 const newKey=JSON.stringify([d.floors,d.rooms,d.sensors.map(({state,monitored,...s})=>s)]);
 if(newKey!==layoutKey){drawFloors();layoutKey=newKey;if($('detail').open){const floor=d.floors.find(f=>f.id===selectedFloor);if(floor){$('detail-plan').replaceChildren(plan(floor));detailKey='';}else $('detail').close()}}
 refreshSensors();refreshHero();updateDetail();
 const counts=[['Sensoren',d.sensors.length,''],['Normaal',d.sensors.filter(s=>s.state==='normaal').length,'normal'],['Detectie',d.sensors.filter(s=>s.state==='detectie').length,'warn'],['Offline',d.sensors.filter(s=>s.state==='offline').length,'offline']];
 const countKey=JSON.stringify(counts);if(countKey!==summaryKey){$('summary').replaceChildren(...counts.map(([name,value,cls])=>{const e=el('div','metric '+(cls||'total'));e.append(el('span','metric-title',name),el('strong',cls,String(value)));return e}));summaryKey=countKey}
 if(!$('zones').hidden)$('zone-list').replaceChildren(...(d.sensors.length?d.sensors.map(s=>{const e=el('div','zone'),left=el('div','');left.append(el('strong','',s.naam),el('p','',s.entity+' · '+(s.monitored?'Bewaakt':'Niet bewaakt')));e.append(left,el('strong',colors[s.state],labels[s.state]));return e}):[el('p','','Nog geen sensoren ingesteld.')]));
 if(!$('history').hidden)$('history-list').replaceChildren(...(d.history.length?d.history.map(h=>{const e=el('div','history');e.append(el('span','',h.message),el('time','',new Date(h.time*1000).toLocaleString('nl-NL')));return e}):[el('p','','Nog geen gebeurtenissen.')]));
}
async function poll(){try{const r=await fetch('api/status',{cache:'no-store'});if(!r.ok)throw Error();data=await r.json();live=true;render()}catch(e){live=false;$('connection').textContent='Alarmcentrale niet bereikbaar';renderWeather(null);$('state').textContent='Status onbekend';$('control-state').textContent='Status onbekend';$('state').className='state warn';updateWarnings();document.querySelectorAll('#command button').forEach(b=>b.disabled=true);document.querySelectorAll('.sensor').forEach(n=>{n.classList.remove('normal','warn','bad');n.classList.add('offline')});$('summary').replaceChildren(el('div','','Geen actuele gegevens'));summaryKey='';refreshHero();updateDetail();}finally{setTimeout(poll,1500)}}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!==b.dataset.page);document.querySelectorAll('nav button').forEach(n=>n.classList.toggle('selected',n===b));if(data)render();});
$('close').onclick=()=>$('detail').close();
$('warning').onclick=()=>{updateWarnings();if(!$('diagnostics').open)$('diagnostics').showModal()};
$('diagnostics-close').onclick=()=>$('diagnostics').close();
$('command').onsubmit=async e=>{e.preventDefault();if(!data||!live||busy||!e.submitter)return;const pin=$('pin').value;$('pin').value='';busy=true;render();try{const r=await fetch('api/command',{method:'POST',headers:{'Content-Type':'application/json','X-Alarm-Token':data.csrf},body:JSON.stringify({mode:e.submitter.value,pin})});const d=await r.json();$('feedback').textContent=d.error||'Opdracht ontvangen; wacht op de actuele status.'}catch(e){$('feedback').textContent='Opdracht niet bevestigd.'}finally{busy=false;render()}};
function renderWeather(weather){
 const w=weather||{};
 const fmt=v=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('nl-NL',{minimumFractionDigits:1,maximumFractionDigits:1})+' °C':'— °C';
 $('outside').textContent=fmt(w.outside);
 $('tomorrow-high').textContent=fmt(w.high);
 $('tomorrow-low').textContent=typeof w.low==='number'?'Min. '+fmt(w.low):'';
 const condition=w.header_condition||w.condition||'unknown';
 $('weather-icon').className='weather-icon condition-'+condition;
 $('weather-icon').textContent=({sunny:'☀','clear-night':'☾',partlycloudy:'⛅',cloudy:'☁',rainy:'🌧',pouring:'🌧',snowy:'❄',fog:'☁',lightning:'ϟ','lightning-rainy':'ϟ',windy:'≋'})[condition]||'☁';
 $('weather-caption').textContent=w.header_label||(w.condition?'Actueel':'Geen data');
}
function clock(){ $('clock').textContent=new Date().toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false,timeZone:data?.weather?.timezone||'Europe/Amsterdam'}) }
clock();setInterval(clock,1000);
poll();
