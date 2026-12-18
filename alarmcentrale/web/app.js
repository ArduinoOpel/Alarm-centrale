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
const weatherIcon=(condition,x,y,rainLevel=null)=>{
  const c=String(condition||'unknown').toLowerCase();
  const defs=`<defs>
    <linearGradient id="wpCloud44" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#f8fcff"/><stop offset=".35" stop-color="#d5e8f4"/><stop offset=".73" stop-color="#8ba9bf"/><stop offset="1" stop-color="#456480"/></linearGradient>
    <radialGradient id="wpSun44" cx="32%" cy="25%" r="80%"><stop stop-color="#fff5bb"/><stop offset=".38" stop-color="#ffe17b"/><stop offset=".74" stop-color="#f5a823"/><stop offset="1" stop-color="#c46c13"/></radialGradient>
    <linearGradient id="wpRay44" x2="0" y2="1"><stop stop-color="#fff2a1"/><stop offset="1" stop-color="#f7ad36"/></linearGradient>
    <linearGradient id="wpMoon44" x1="0%" y1="0%" x2="90%" y2="100%"><stop stop-color="#f2faff"/><stop offset=".45" stop-color="#d0e4f6"/><stop offset="1" stop-color="#6486a5"/></linearGradient>
    <linearGradient id="wpRain44" x1="0%" y1="0%" x2="85%" y2="100%"><stop stop-color="#c3f5ff"/><stop offset=".35" stop-color="#63c7ff"/><stop offset="1" stop-color="#1477c6"/></linearGradient>
    <radialGradient id="wpHail44" cx="29%" cy="22%" r="80%"><stop stop-color="#fff"/><stop offset=".45" stop-color="#cee8fa"/><stop offset="1" stop-color="#668ea8"/></radialGradient>
  </defs>`;
  const cloudShape='M8 26C3 26 1 23 1 18C1 13 5 10 10 11C11 4 18 2 23 7C28 4 34 8 34 14C41 15 42 25 34 26Z';
  const cloud=`<path d="${cloudShape}" transform="translate(0 2.2)" fill="#061525" opacity=".8"/><path d="${cloudShape}" fill="url(#wpCloud44)" stroke="#aac7df" stroke-width=".6"/><path d="M5 17Q6 11 11 13Q13 5 19 6Q22 6 24 9Q29 7 32 12" fill="none" stroke="#fff" stroke-opacity=".70" stroke-width="1.25" stroke-linecap="round"/>`;
  const level=rainLevel===null?(c==='pouring'?3:1):Math.max(0,Math.min(3,Number(rainLevel)||0));
  const positions=level===1?[20]:level===2?[12,28]:level===3?[6,20,34]:[];
  const dropScale=.94;
  const rain=positions.map((cx,i)=>{
    const cy=29+(i%2)*.9;
    return `<g transform="translate(${cx} ${cy}) scale(${dropScale})"><path d="M0 0Q-3.5 5 -2.7 7.3Q0 11 2.7 7.3Q3.5 5 0 0Z" transform="translate(.6 .8)" fill="#06253b" opacity=".8"/><path d="M0 0Q-3.5 5 -2.7 7.3Q0 11 2.7 7.3Q3.5 5 0 0Z" fill="url(#wpRain44)" stroke="#a8e8ff" stroke-width=".35"/><path d="M-.7 2.8Q-2.1 5 -1.6 6" fill="none" stroke="#e0f7ff" stroke-width=".65" stroke-linecap="round" opacity=".82"/></g>`;
  }).join('');
  const snow=positions.map(cx=>`<g transform="translate(${cx} 34)" stroke-linecap="round" fill="none"><path d="M0 -4.5V4.5M-4 -2.2L4 2.2M-4 2.2L4 -2.2" stroke="#38617d" stroke-width="2.6" transform="translate(0 .8)"/><path d="M0 -4.5V4.5M-4 -2.2L4 2.2M-4 2.2L4 -2.2" stroke="#dff6ff" stroke-width="1.5"/></g>`).join('');
  const hail=positions.map(cx=>`<circle cx="${cx}" cy="35" r="3" fill="#061525" opacity=".7"/><circle cx="${cx}" cy="34" r="3" fill="url(#wpHail44)" stroke="#c7e9ff" stroke-width=".4"/>`).join('');
  let body='';
  if(c==='sunny'){
    const rays=Array.from({length:8},(_,i)=>`<path d="M20 2V7" transform="rotate(${i*45} 20 20)" stroke="url(#wpRay44)" stroke-width="2.2" stroke-linecap="round"/>`).join('');
    body=`<g filter="url(#pipeGlow)" opacity=".42">${rays}<circle cx="20" cy="20" r="11" fill="#ffb138"/></g>${rays}<circle cx="20" cy="21" r="11" fill="#a56315" opacity=".8"/><circle cx="20" cy="20" r="10.8" fill="url(#wpSun44)" stroke="#ffda75" stroke-width=".5"/><path d="M12 17Q15 11 21 11" fill="none" stroke="#fff4b7" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>`;
  }else if(c==='clear-night'){
    const shape='M27 3C11 1 3 12 7 26C11 37 31 37 35 23C21 28 12 15 27 3Z';
    body=`<path d="${shape}" transform="translate(1 1.6)" fill="#29435d"/><path d="${shape}" fill="url(#wpMoon44)" stroke="#d2eaff" stroke-width=".65"/><path d="M10 15Q13 6 22 5" fill="none" stroke="#fff" stroke-width="1.1" opacity=".75"/><path d="M32 2V10M28 6H36" stroke="#e6f4ff" stroke-width="1.4" stroke-linecap="round"/>`;
  }else if(c==='hail'){body=cloud+hail;}
  else if(c==='snowy'||c==='snowy-rainy'){body=cloud+snow;}
  else if(['rainy','pouring','lightning-rainy','lightning'].includes(c)){body=cloud+rain;}
  else if(rainLevel>0&&['cloudy','partlycloudy','fog','windy','windy-variant'].includes(c)){body=cloud+rain;}
  else if(['cloudy','partlycloudy','fog','windy','windy-variant','exceptional'].includes(c)){body=`<g transform="translate(0 5)">${cloud}</g>`;}
  else{body='<path d="M16 12Q16 6 22 6Q29 6 29 12Q29 16 22 19V23" stroke="#7995aa" fill="none" stroke-width="2"/><circle cx="22" cy="29" r="1.2" fill="#7995aa"/>';}
  return `<g transform="translate(${x} ${y}) scale(1.05)">${defs}${body}</g>`;
};
function renderWeather(weather){
 const w=weather||{};
 const fmt=v=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('nl-NL',{minimumFractionDigits:1,maximumFractionDigits:1})+' °C':'— °C';
 $('outside').textContent=fmt(w.outside);
 $('tomorrow-high').textContent=fmt(w.high);
 $('tomorrow-low').textContent=typeof w.low==='number'?'Min. '+fmt(w.low):'';
 const condition=w.header_condition||w.condition||'unknown';
 $('weather-icon').className='weather-icon condition-'+condition;
 $('weather-icon').innerHTML='<svg viewBox="0 0 46 46" width="1.3em" height="1.3em" role="img" aria-label="Weersverwachting">'+weatherIcon(condition,0,0,w.header_level??null)+'</svg>';
 $('weather-caption').textContent=w.header_label||(w.condition?'Actueel':'Geen data');
}
function clock(){ $('clock').textContent=new Date().toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false,timeZone:data?.weather?.timezone||'Europe/Amsterdam'}) }
clock();setInterval(clock,1000);
poll();
