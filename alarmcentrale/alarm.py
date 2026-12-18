"""Alarm state machine. No hardware/network IO."""
import time
import re
import hashlib
import hmac
import os

MODES = {"thuis", "nacht", "afwezig"}
ARMED = MODES | {"vertrek", "binnenkomst", "alarm"}
ENTITY = re.compile(r"^[a-z_]+\.[a-z0-9_]+$")

class Alarm:
    def __init__(self, cfg, saved=None, clock=time.time):
        # Optional coordinates only affect the floorplan, not monitoring.
        # Supervisor may omit empty optional fields; default them to the edge.
        for group in ("kamers", "sensoren"):
            for item in cfg[group]:
                for field in ("positie_x", "positie_y"):
                    item.setdefault(field, 0)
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
        names = set()
        for u in cfg["gebruikers"]:
            pin = str(u["pin"])
            if not (pin.isascii() and pin.isdigit() and 6 <= len(pin) <= 12) or pin in names:
                self.errors.append("Gebruik unieke pincodes van 6–12 cijfers.")
                continue
            names.add(pin)
            salt = os.urandom(16)
            self.users.append((u["naam"], salt, self.digest(pin, salt)))
        ids = [f["id"] for f in cfg["verdiepingen"]]
        if len(set(ids)) != len(ids): self.errors.append("Dubbele verdieping-ID.")
        for r in cfg["kamers"]:
            if r["verdieping"] not in ids or r["positie_x"]+r["breedte"]>100 or r["positie_y"]+r["hoogte"]>100:
                self.errors.append("Ongeldige kamerindeling.")
        seen = set()
        for s in cfg["sensoren"]:
            if not ENTITY.fullmatch(s["entity"]) or s["entity"] in seen or s["verdieping"] not in ids:
                self.errors.append("Ongeldige of dubbele sensor.")
            seen.add(s["entity"])
        for group, domains in (("sirenes", {"siren","switch"}), ("flitslichten", {"light","switch"})):
            for e in cfg[group]:
                if not ENTITY.fullmatch(e) or e.split(".")[0] not in domains:
                    self.errors.append("Ongeldige uitgang: "+group)
        for e in cfg["notificaties"]:
            if not ENTITY.fullmatch(e) or not e.startswith("notify."):
                self.errors.append("Ongeldige notificatiedienst.")
        if set(cfg["sirenes"]) & set(cfg["flitslichten"]):
            self.errors.append("Sirene en flitslicht mogen niet dezelfde uitgang gebruiken.")
        if saved:
            for k in ("mode","target","deadline","siren_until","reason","events","failures","lock_until"):
                if k in saved: setattr(self,k,saved[k])
            if self.mode not in ARMED | {"uit"}: raise ValueError("Ongeldige opgeslagen alarmstatus")
            if self.mode in ARMED and not cfg["actief"]:
                self.errors.append("Alarm was actief voor herstart; configuratie staat nu uit.")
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
