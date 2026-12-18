"""Alarm state machine. No hardware/network IO."""
import time
import re
import hashlib
import hmac
import os

MODES = {"thuis", "nacht", "afwezig"}
ARMED = MODES | {"vertrek", "binnenkomst", "alarm"}
ENTITY = re.compile(r"^[a-z_]+\.[a-z0-9_]+$")
FLOOR_CHOICES = {"Begane grond": "bg", "Eerste verdieping": "v1", "Zolder": "v2"}

class Alarm:
    def __init__(self, cfg, saved=None, clock=time.time):
        # Optional coordinates only affect the floorplan, not monitoring.
        # Supervisor may omit empty optional fields; default them to the edge.
        for group in ("kamers", "sensoren"):
            for item in cfg[group]:
                for field in ("positie_x", "positie_y"):
                    item.setdefault(field, 0)
                if group == "sensoren":
                    # The optional selector overrides the legacy text ID, without
                    # invalidating an existing installation when Supervisor upgrades.
                    choice = item.get("verdieping_keuze")
                    item["verdieping"] = FLOOR_CHOICES.get(choice, item.get("verdieping") or "")
        self.cfg, self.clock = cfg, clock
        self.mode = "uit"
        self.target = ""
        self.deadline = 0
        self.siren_until = 0
        self.reason = ""
        self.connected = False
        self.states = {}
        self.events = []
        self.failures = 0
        self.lock_until = 0
        self.users = []
        self.errors = []
        self.error_details = []
        names = set()
        for index,u in enumerate(cfg["gebruikers"],1):
            pin = str(u["pin"])
            valid = pin.isascii() and pin.isdigit() and 6 <= len(pin) <= 12
            if not valid or pin in names:
                self.config_error("Gebruik unieke pincodes van 6–12 cijfers.", "Gebruiker", f"gebruikers #{index}",
                                  "De pincode is dubbel." if valid else "De pincode voldoet niet aan de lengte of bevat andere tekens dan cijfers.",
                                  "Stel voor deze gebruiker een unieke pincode van 6 tot 12 cijfers in.")
                continue
            names.add(pin)
            salt = os.urandom(16)
            self.users.append((u["naam"], salt, self.digest(pin, salt)))
        ids = [f["id"] for f in cfg["verdiepingen"]]
        seen_floors = {}
        for index, floor in enumerate(cfg["verdiepingen"],1):
            fid = floor["id"]
            if fid in seen_floors:
                self.config_error("Dubbele verdieping-ID.", "Verdieping", f"verdiepingen #{index} · {floor['naam']}",
                                  f"ID '{fid}' is ook ingesteld bij verdieping #{seen_floors[fid]}.",
                                  "Geef elke verdieping een unieke ID en controleer de verwijzingen in kamers en sensoren.")
            else: seen_floors[fid] = index
        for index,r in enumerate(cfg["kamers"],1):
            problems = []
            if r["verdieping"] not in ids:
                problems.append(f"Verdieping-ID '{r['verdieping']}' bestaat niet. Geldig: {', '.join(ids) or 'geen'}.")
            if r["positie_x"]+r["breedte"]>100:
                problems.append(f"Positie X ({r['positie_x']}) + breedte ({r['breedte']}) is groter dan 100.")
            if r["positie_y"]+r["hoogte"]>100:
                problems.append(f"Positie Y ({r['positie_y']}) + hoogte ({r['hoogte']}) is groter dan 100.")
            if problems:
                self.config_error("Ongeldige kamerindeling.", "Kamer", f"kamers #{index} · {r['naam']}", " ".join(problems),
                                  "Controleer de verdieping-ID en zorg dat beide posities plus afmetingen maximaal 100 zijn.")
        seen = {}
        for index,s in enumerate(cfg["sensoren"],1):
            entity = s["entity"]
            problems, fixes = [], []
            if not ENTITY.fullmatch(entity):
                problems.append("De entiteits-ID is ongeldig of leeg.")
                fixes.append("Vul de volledige HA-entiteits-ID in, bijvoorbeeld binary_sensor.voordeur.")
            if entity in seen:
                first_index, first_name = seen[entity]
                problems.append(f"Deze entiteit staat ook bij sensor #{first_index} ({first_name}).")
                fixes.append("Verwijder de dubbele sensorregel of kies voor deze regel de bedoelde andere entiteit.")
            if s["verdieping"] not in ids:
                problems.append(f"Verdieping-ID '{s['verdieping']}' bestaat niet. Geldig: {', '.join(ids) or 'geen'}.")
                fixes.append("Kies een verdieping-ID die in de configuratie onder verdiepingen staat.")
            if problems:
                self.config_error("Ongeldige of dubbele sensor.", "Sensor", f"sensoren #{index} · {s['naam']}",
                                  " ".join(problems), " ".join(fixes), entity=entity)
            if entity not in seen: seen[entity]=(index,s["naam"])
        for group, domains in (("sirenes", {"siren","switch"}), ("flitslichten", {"light","switch"})):
            for index,e in enumerate(cfg[group],1):
                if not ENTITY.fullmatch(e) or e.split(".")[0] not in domains:
                    self.config_error("Ongeldige uitgang: "+group, "Uitgang", f"{group} #{index}",
                                      "De entiteits-ID of het domein is ongeldig.",
                                      "Gebruik een bestaande HA-entiteit met domein "+ " of ".join(sorted(domains))+".", entity=e)
        for index,e in enumerate(cfg["notificaties"],1):
            if not ENTITY.fullmatch(e) or not e.startswith("notify."):
                self.config_error("Ongeldige notificatiedienst.", "Notificatie", f"notificaties #{index}",
                                  "De dienstnaam is ongeldig.", "Gebruik een bestaande notify-dienst.", entity=e)
        for e in sorted(set(cfg["sirenes"]) & set(cfg["flitslichten"])):
            self.config_error("Sirene en flitslicht mogen niet dezelfde uitgang gebruiken.", "Uitgang",
                              "sirenes / flitslichten", "Dezelfde uitgang is in beide lijsten ingesteld.",
                              "Gebruik aparte uitgangen voor sirene en flitslicht.", entity=e)
        if saved:
            for k in ("mode","target","deadline","siren_until","reason","events","failures","lock_until"):
                if k in saved: setattr(self,k,saved[k])
            if self.mode not in ARMED | {"uit"}: raise ValueError("Ongeldige opgeslagen alarmstatus")
            if self.mode in ARMED and not cfg["actief"]:
                self.config_error("Alarm was actief voor herstart; configuratie staat nu uit.", "Alarmregeling", "actief",
                                  "De opgeslagen alarmstatus is nog actief terwijl de regeling in de configuratie is uitgeschakeld.",
                                  "Controleer de actuele alarmstatus en schakel deze zo nodig bewust uit met de pincode.")
    def config_error(self,message,title,location,detail,solution,entity=None):
        self.errors.append(message)
        self.error_details.append({"title":title,"message":message,"location":location,"detail":detail,
                                   "solution":solution,**({"entity":entity} if entity is not None else {})})
    @staticmethod
    def digest(pin,salt):
        return hashlib.scrypt(pin.encode(),salt=salt,n=16384,r=8,p=1,dklen=32)
    def event(self, msg):
        self.events.append({"time":self.clock(),"message":msg})
        self.events = self.events[-500:]
    def snapshot(self):
        return {k:getattr(self,k) for k in ("mode","target","deadline","siren_until","reason","events","failures","lock_until")}
    def authenticate(self,pin):
        now=self.clock()
        if now < self.lock_until: return None
        match=None
        if isinstance(pin,str) and pin.isascii() and pin.isdigit() and 6<=len(pin)<=12:
            for name,salt,digest in self.users:
                if hmac.compare_digest(self.digest(pin,salt),digest): match=name
        if match is not None:
            self.failures=0
            return match
        self.failures+=1
        self.event("Ongeldige pincode")
        if self.failures>=5:
            self.lock_until=now+60
            self.failures=0
            self.event("Bediening tijdelijk geblokkeerd")
        return None
    def monitored(self, mode=None):
        target=mode or self.target or self.mode
        return [s for s in self.cfg["sensoren"] if s["type"]=="sabotage" or s.get(target,False)]
    def status(self,s):
        v=self.states.get(s["entity"],"unknown")
        if not self.connected or v not in ("on","off"): return "offline"
        return "detectie" if v==s["alarmstatus"] else "normaal"
    def arm_problem(self, mode):
        if not self.cfg["actief"]: return "Schakel de regeling eerst in via de add-onconfiguratie."
        if self.errors: return "Ongeldige configuratie."
        if not self.connected: return "Geen verbinding met Home Assistant."
        sensors=self.monitored(mode)
        if not sensors: return "Geen sensoren voor deze alarmstand."
        if not self.cfg["sirenes"]: return "Geen sirene ingesteld."
        for s in sensors:
            if self.status(s)!="normaal": return "Sensor niet gereed: "+s["naam"]
        for e in self.cfg["sirenes"]+self.cfg["flitslichten"]:
            if self.states.get(e) not in ("on","off"): return "Uitgang niet beschikbaar: "+e
            if self.states[e]!="off": return "Uitgang nog actief: "+e
        return None
    def command(self, mode,pin):
        user=self.authenticate(pin)
        if user is None: return "Ongeldige pincode of tijdelijk geblokkeerd."
        if mode=="uit":
            self.mode="uit"; self.target=""; self.deadline=0; self.siren_until=0; self.reason=""
            self.event("Uitgeschakeld door "+user)
            return None
        if mode not in MODES: return "Onbekende alarmstand."
        if self.mode!="uit": return "Schakel het alarm eerst uit."
        problem=self.arm_problem(mode)
        if problem: return problem
        self.mode="vertrek"; self.target=mode; self.deadline=self.clock()+self.cfg["vertrekvertraging"]
        self.event("Inschakelen "+mode+" door "+user)
        self.tick()
        return None
    def trigger(self,reason):
        if self.mode=="alarm": return
        self.mode="alarm"; self.deadline=0; self.siren_until=self.clock()+self.cfg["sireneduur"]
        self.reason=reason
        self.event("ALARM: "+reason)
    def update(self,entity,state):
        previous=self.states.get(entity)
        self.states[entity]=state
        if previous!=state:
            for s in self.cfg["sensoren"]:
                if s["entity"]==entity:
                    self.event(s["naam"]+": "+self.status(s))
        self.tick()
    def tick(self):
        now=self.clock()
        if self.mode=="uit":
            if self.cfg["actief"] and self.connected and not self.errors:
                for s in self.cfg["sensoren"]:
                    if s["type"]=="sabotage" and self.status(s)=="detectie":
                        self.trigger("Sabotage: "+s["naam"]); break
            return
        if self.mode=="alarm": return
        if self.mode=="vertrek" and now < self.deadline:
            for s in self.monitored():
                if s["type"]=="sabotage" and self.status(s)=="detectie":
                    self.trigger("Sabotage: "+s["naam"])
            return
        if self.mode=="vertrek":
            self.mode=self.target; self.deadline=0
            self.event("Alarm ingeschakeld: "+self.target)
        if not self.connected: return
        for s in self.monitored():
            status=self.status(s)
            if status=="offline":
                self.trigger("Sensor onbereikbaar: "+s["naam"]); return
            if status=="detectie":
                if self.mode=="binnenkomst" and s["vertraagd"] and s["type"]!="sabotage":
                    continue
                if self.mode in MODES and s["vertraagd"] and s["type"]!="sabotage":
                    self.mode="binnenkomst"; self.deadline=now+self.cfg["binnenkomstvertraging"]
                    self.reason=s["naam"]; self.event("Binnenkomstvertraging: "+s["naam"])
                else:
                    self.trigger(s["naam"]); return
        if self.mode=="binnenkomst" and now>=self.deadline:
            self.trigger(self.reason or "Binnenkomstvertraging verstreken")
    def output(self):
        return self.mode=="alarm" and self.clock()<self.siren_until, self.mode=="alarm"
