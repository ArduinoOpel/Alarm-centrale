import asyncio
import json
import logging
import os
import secrets
import time
from pathlib import Path
from aiohttp import web, ClientSession, ClientTimeout, WSMsgType
from alarm import Alarm, ARMED
from lighting_display import configured_lights, display as lighting_display
from weather_display import pick as pick_weather, display as weather_display
logging.basicConfig(level=logging.INFO,format="%(asctime)s %(levelname)s %(message)s")
DATA=Path(os.environ.get("ALARM_DATA","/data"))
WEB=Path(__file__).parent/"web"
TOKEN=os.environ.get("SUPERVISOR_TOKEN","")
BASE="http://supervisor/core/api"
config=json.loads((DATA/"options.json").read_text())
saved_path=DATA/"alarm_state.json"
try:
    saved=json.loads(saved_path.read_text()) if saved_path.exists() else None
except (OSError,ValueError):
    raise SystemExit("Alarmstatus niet leesbaar; controleer de opslag. Niet automatisch gereset.")
alarm=Alarm(config,saved)
last_saved=None
csrf=secrets.token_urlsafe(32)
fault=""
disconnected_at=time.time()
output_attempt={}
notification_sent=None
weather_states={}
lighting_states={}
lighting_groups=configured_lights(config)
lighting_entities={e for group in lighting_groups.values() for e in group}|{"sun.sun"}
forecast_cache={}
weather_timezone="Europe/Amsterdam"
def keep_display_state(entity,value):
    if entity in lighting_entities:
        if value: lighting_states[entity]=value
        else: lighting_states.pop(entity,None)
    if entity.startswith("weather.") or entity==config.get("buitentemperatuur_entiteit"):
        if value: weather_states[entity]=value
        else: weather_states.pop(entity,None)
def persist():
    global last_saved
    encoded=json.dumps(alarm.snapshot(),ensure_ascii=False)
    if encoded==last_saved: return
    temp=DATA/"alarm_state.tmp"
    with open(temp,"w",encoding="utf-8") as f:
        os.chmod(temp,0o600)
        f.write(encoded); f.flush(); os.fsync(f.fileno())
    os.replace(temp,saved_path)
    last_saved=encoded
async def ha_stream(session):
    global disconnected_at
    headers={"Authorization":"Bearer "+TOKEN}
    while True:
        try:
            async with session.ws_connect(BASE.replace("http://","ws://",1)+"/websocket",headers=headers,heartbeat=15) as ws:
                async def recv():
                    msg=await asyncio.wait_for(ws.receive(),timeout=35)
                    if msg.type!=WSMsgType.TEXT: raise ConnectionError("WebSocket gesloten")
                    return json.loads(msg.data)
                if (await recv()).get("type")!="auth_required": raise ConnectionError("HA-authenticatie verwacht")
                await ws.send_json({"type":"auth","access_token":TOKEN})
                if (await recv()).get("type")!="auth_ok": raise ConnectionError("HA-authenticatie mislukt")
                await ws.send_json({"id":1,"type":"subscribe_events","event_type":"state_changed"})
                if not (await recv()).get("success"): raise ConnectionError("Abonnement geweigerd")
                await ws.send_json({"id":2,"type":"get_states"})
                queued=[]
                while True:
                    m=await recv()
                    if m.get("id")==2:
                        if not m.get("success"): raise ConnectionError("Status niet beschikbaar")
                        alarm.states={s["entity_id"]:s["state"] for s in m["result"]}
                        weather_states.clear()
                        lighting_states.clear()
                        for state in m["result"]: keep_display_state(state["entity_id"],state)
                        break
                    if m.get("type")=="event": queued.append(m)
                def change(m):
                    if m.get("type")!="event": return
                    d=m.get("event",{}).get("data",{})
                    entity=d.get("entity_id")
                    if entity:
                        new=d.get("new_state") or {}
                        keep_display_state(entity,new)
                        if entity in watched:
                            alarm.update(entity,new.get("state","unknown"))
                        else: return
                alarm.connected=True
                for m in queued: change(m)
                alarm.event("Home Assistant verbonden")
                alarm.tick(); persist()
                logging.info("Home Assistant verbonden")
                async for msg in ws:
                    if msg.type!=WSMsgType.TEXT: break
                    change(json.loads(msg.data)); persist()
        except asyncio.CancelledError: raise
        except Exception as exc:
            logging.warning("HA-verbinding onderbroken (%s)",type(exc).__name__)
        if alarm.connected:
            alarm.connected=False; disconnected_at=time.time()
            alarm.event("STORING: Home Assistant-verbinding onderbroken")
            persist()
        await asyncio.sleep(3)
watched={s["entity"] for s in config["sensoren"]}|set(config["sirenes"])|set(config["flitslichten"])
async def service(session,domain,action,payload):
    async with session.post(BASE+"/services/"+domain+"/"+action,json=payload,
                            headers={"Authorization":"Bearer "+TOKEN}) as response:
        if response.status>=300: raise RuntimeError("HA-service HTTP "+str(response.status))
async def background(session):
    global fault,notification_sent
    while True:
        try:
            if not alarm.connected and alarm.mode in ARMED-{"alarm"} and time.time()-disconnected_at>=15:
                alarm.trigger("Home Assistant niet bereikbaar")
            alarm.tick(); persist()
            problems=[]
            if alarm.connected and (config["actief"] or alarm.mode in ARMED) and not alarm.errors:
                siren,flash=alarm.output()
                for group,desired in (("sirenes",siren),("flitslichten",flash)):
                    for e in config[group]:
                        if alarm.states.get(e)==("on" if desired else "off"): continue
                        problems.append("Uitgang niet bevestigd: "+e)
                        key=(e,desired)
                        if time.monotonic()-output_attempt.get(key,-100)>5:
                            output_attempt[key]=time.monotonic()
                            try:
                                await service(session,e.split(".")[0],"turn_on" if desired else "turn_off",{"entity_id":e})
                            except Exception:
                                logging.warning("Uitgangsactie niet bevestigd")
                if alarm.mode=="alarm":
                    identity=(alarm.siren_until,alarm.reason)
                    if identity!=notification_sent:
                        try:
                            for n in config["notificaties"]:
                                await service(session,"notify",n.split(".")[1],{"message":"Alarmcentrale: "+alarm.reason})
                            notification_sent=identity
                        except Exception:
                            problems.append("Notificatie niet bevestigd")
                else: notification_sent=None
            fault="; ".join(problems)
        except asyncio.CancelledError: raise
        except Exception:
            fault="Interne regeling- of opslagfout"
            logging.exception("Fout in alarmregeling")
        await asyncio.sleep(0.5)
async def weather_worker(session):
    global forecast_cache,weather_timezone
    due=0
    headers={"Authorization":"Bearer "+TOKEN}
    while True:
        try:
            if alarm.connected:
                wid=pick_weather(weather_states,config.get("weer_entiteit",""))
                now=time.monotonic()
                if now>=due or forecast_cache.get("entity")!=wid:
                    due=now+600
                    if wid:
                        forecast_cache={"entity":wid,"items":[],"fetched":0}
                        try:
                            async with session.get(BASE+"/config",headers=headers) as response:
                                if response.status==200: weather_timezone=(await response.json()).get("time_zone") or "Europe/Amsterdam"
                        except Exception: pass
                        async with session.post(BASE+"/services/weather/get_forecasts?return_response",headers=headers,json={"entity_id":wid,"type":"daily"}) as response:
                            if response.status==200:
                                payload=await response.json()
                                items=payload.get("service_response",{}).get(wid,{}).get("forecast",[])
                                if isinstance(items,list):
                                    forecast_cache={"entity":wid,"items":items,"fetched":now}
                                    due=now+1800
                    else: forecast_cache={"entity":None,"items":[],"fetched":0}
        except asyncio.CancelledError: raise
        except Exception as exc: logging.debug("Weerdata niet beschikbaar (%s)",type(exc).__name__)
        await asyncio.sleep(10)
@web.middleware
async def ingress(request,handler):
    if request.remote!="172.30.32.2": raise web.HTTPForbidden()
    response=await handler(request)
    response.headers["Cache-Control"]="no-store"
    response.headers["X-Content-Type-Options"]="nosniff"
    response.headers["Content-Security-Policy"]="default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'"
    return response
async def status(request):
    return web.json_response({
        "version":"1.4.6","mode":alarm.mode,"target":alarm.target,"reason":alarm.reason,
        "remaining":max(0,int(alarm.deadline-time.time()+0.99)), "connected":alarm.connected,
        "active":config["actief"],"errors":alarm.errors,"error_details":alarm.error_details,"fault":fault,"users":len(alarm.users),
        "floors":config["verdiepingen"],"rooms":config["kamers"],
        "nameplate":str(config.get("naambord") or "")[:48],
        "licenseplate":str(config.get("kenteken") or "")[:12],
        "lighting":lighting_display(lighting_states,lighting_groups,alarm.connected),
        "weather":weather_display(weather_states if alarm.connected else {},config,forecast_cache if time.monotonic()-forecast_cache.get("fetched",0)<21600 else {},weather_timezone),
        "sensors":[{**s,"state":alarm.status(s),"monitored":s in alarm.monitored() and alarm.mode in ARMED} for s in config["sensoren"]],
        "history":alarm.events[-100:][::-1],"csrf":csrf
    })
async def command(request):
    if not secrets.compare_digest(request.headers.get("X-Alarm-Token",""),csrf): raise web.HTTPForbidden()
    if request.content_type!="application/json": raise web.HTTPBadRequest()
    try:
        body=await request.json()
        mode=body.get("mode"); pin=body.get("pin")
        if not isinstance(mode,str) or not isinstance(pin,str) or len(pin)>12: raise ValueError()
    except Exception: raise web.HTTPBadRequest()
    try:
        problem=alarm.command(mode,pin); persist()
    except Exception:
        logging.exception("Bedieningsfout")
        return web.json_response({"error":"Actie niet bevestigd; controleer de alarmstatus."},status=503)
    return web.json_response({"error":problem},status=409 if problem else 200)
async def page(request): return web.FileResponse(WEB/"index.html")
async def start(app):
    global disconnected_at
    persist()
    if not TOKEN: logging.error("Geen SUPERVISOR_TOKEN beschikbaar")
    session=ClientSession(timeout=ClientTimeout(total=6))
    app["session"]=session
    app["tasks"]=[asyncio.create_task(ha_stream(session)),asyncio.create_task(background(session)),asyncio.create_task(weather_worker(session))]
async def stop(app):
    for task in app["tasks"]: task.cancel()
    await asyncio.gather(*app["tasks"],return_exceptions=True)
    await app["session"].close()
    persist()
app=web.Application(middlewares=[ingress],client_max_size=4096)
app.router.add_get("/",page)
app.router.add_get("/api/status",status)
app.router.add_post("/api/command",command)
app.router.add_static("/web/",WEB,show_index=False)
app.on_startup.append(start)
app.on_cleanup.append(stop)
if __name__=="__main__": web.run_app(app,host="0.0.0.0",port=8099,access_log=None)
