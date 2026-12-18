"""Read-only lighting and day/night display, independent of alarm decisions."""
import re

ROOMS = ("woonkamer", "eethoek", "keuken", "entree", "toilet", "slaapkamer",
         "badkamer", "overloop_eerste", "werkkamer_eerste", "slaapkamer_marlie",
         "technische_ruimte", "overloop_zolder", "werkkamer_zolder")
ENTITY = re.compile(r"^(?:light|switch|input_boolean|binary_sensor|group)\.[a-z0-9_]+$")

def configured_lights(config):
    groups = {r: set() for r in ROOMS}
    for item in config.get("verlichting") or []:
        if not isinstance(item, dict) or item.get("ruimte") not in groups:
            continue
        groups[item["ruimte"]].update(e for e in item.get("entiteiten") or []
                                      if isinstance(e, str) and ENTITY.fullmatch(e))
    return groups

def display(states, groups, connected):
    sun = states.get("sun.sun", {}).get("state") if connected else None
    result = {}
    for room, entities in groups.items():
        if not entities:
            continue
        values = [states.get(e, {}).get("state") for e in entities] if connected else []
        result[room] = ("on" if "on" in values else "off"
                        if values and all(v == "off" for v in values) else "unknown")
    return {"period": {"above_horizon": "day", "below_horizon": "night"}.get(sun),
            "rooms": result}
