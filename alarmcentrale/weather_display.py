"""Read-only weather display, independent from the alarm state machine."""
import datetime as dt
import math
from zoneinfo import ZoneInfo
PREFERRED=("weather.forecast_home","weather.home","weather.thuis")
def pick(states,preferred=""):
    good={k:v for k,v in states.items() if k.startswith("weather.") and v.get("state") not in ("unknown","unavailable",None)}
    if preferred:return preferred if preferred in good else None
    daily={k:v for k,v in good.items() if isinstance(v.get("attributes",{}).get("supported_features"),int) and v["attributes"]["supported_features"]&1}
    pool=daily or good
    return next((k for k in PREFERRED if k in pool),next(iter(pool),None))
def celsius(value,unit):
    if value is None or isinstance(value,bool):return None
    try:
        n=float(value)
        if not math.isfinite(n):return None
        return (n-32)*5/9 if unit=="°F" else n
    except (ValueError,TypeError):return None
def precipitation_style(condition, amount=None, unit="mm"):
    """Consistent display levels based on the forecast's daily water equivalent."""
    c=str(condition or "unknown").lower()
    try:
        n=float(amount) if amount is not None and not isinstance(amount,bool) else None
        if n is not None and (not math.isfinite(n) or n<0):n=None
        if n is not None and str(unit).lower() in ("in","inch","inches"):n*=25.4
    except (ValueError,TypeError):n=None
    kind="hail" if c=="hail" else "snowy" if c in ("snowy","snowy-rainy") else "rainy" if c in ("rainy","pouring","lightning-rainy") or (n is not None and n>0) else None
    if kind:
        level=3 if c=="pouring" or (n is not None and n>=10) else 2 if n is not None and n>=2 else 1
        return kind,level
    return ("sunny" if c in ("sunny","clear-night") else "cloudy" if c in ("cloudy","partlycloudy","fog","windy","windy-variant","exceptional","lightning") else c),0

def display(states,config,forecast,timezone,now=None):
    try:zone=ZoneInfo(timezone)
    except Exception:timezone="Europe/Amsterdam";zone=ZoneInfo(timezone)
    wid=pick(states,config.get("weer_entiteit",""))
    result={"outside":None,"high":None,"low":None,"condition":None,"header_condition":None,"header_label":"Geen data","header_level":0,"timezone":timezone}
    if wid:
        obj=states[wid];attrs=obj.get("attributes",{});unit=attrs.get("temperature_unit")
        result["outside"]=celsius(attrs.get("temperature"),unit)
        result["condition"]=obj.get("state")
        current=dt.datetime.now(zone) if now is None else now.astimezone(zone)
        day=current.date()+dt.timedelta(days=1)
        target=day if current.hour>=18 else current.date()
        result["header_condition"],result["header_level"]=precipitation_style(obj.get("state"));result["header_label"]="Actueel"
        if forecast.get("entity")==wid:
            for item in forecast.get("items",[]):
                try:
                    value=item["datetime"];date=dt.date.fromisoformat(value) if len(value)==10 else dt.datetime.fromisoformat(value).astimezone(zone).date()
                except (KeyError,ValueError,TypeError):continue
                if date==day:
                    result["high"]=celsius(item.get("temperature"),unit);result["low"]=celsius(item.get("templow"),unit)
                if date==target and item.get("condition"):
                    result["header_condition"],result["header_level"]=precipitation_style(item["condition"],item.get("precipitation"),attrs.get("precipitation_unit","mm"));result["header_label"]="Morgen" if target==day else "Vandaag"
    sensor=config.get("buitentemperatuur_entiteit","")
    if sensor and sensor in states:
        obj=states[sensor]
        val=celsius(obj.get("state"),obj.get("attributes",{}).get("unit_of_measurement"))
        if val is not None:result["outside"]=val
    return result
