import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"alarmcentrale"))
from alarm import Alarm
def config():
    return dict(actief=True,vertrekvertraging=10,binnenkomstvertraging=8,sireneduur=20,gebruikers=[dict(naam="Test",pin="918527")],verdiepingen=[dict(id="bg",naam="Begane grond")],kamers=[],sensoren=[
        dict(naam="Deur",entity="binary_sensor.deur",verdieping="bg",positie_x=5,positie_y=5,type="contact",alarmstatus="on",thuis=True,nacht=True,afwezig=True,vertraagd=True),
        dict(naam="PIR",entity="binary_sensor.pir",verdieping="bg",positie_x=20,positie_y=20,type="beweging",alarmstatus="on",thuis=False,nacht=False,afwezig=True,vertraagd=False),
        dict(naam="Sabotage",entity="binary_sensor.tamper",verdieping="bg",positie_x=30,positie_y=20,type="sabotage",alarmstatus="on",thuis=False,nacht=False,afwezig=False,vertraagd=False)
    ],sirenes=["siren.test"],flitslichten=["light.test"],notificaties=[])
class TestAlarm(unittest.TestCase):
    def setUp(self):
        self.now=100
        self.cfg=config()
        self.a=Alarm(self.cfg,clock=lambda:self.now)
        self.a.connected=True
        self.a.states={"binary_sensor.deur":"off","binary_sensor.pir":"off","binary_sensor.tamper":"off","siren.test":"off","light.test":"off"}
    def arm(self,mode="afwezig"):
        self.assertIsNone(self.a.command(mode,"918527"))
        self.assertEqual(self.a.mode,"vertrek")
        self.now+=10;self.a.tick()
        self.assertEqual(self.a.mode,mode)
    def test_missing_position_defaults(self):
        self.cfg["kamers"]=[dict(naam="Testkamer",verdieping="bg",positie_x=30,breedte=40,hoogte=50)]
        self.cfg["sensoren"][0].pop("positie_y")
        a=Alarm(self.cfg)
        self.assertEqual(a.errors,[])
        self.assertEqual(a.cfg["kamers"][0]["positie_y"],0)
        self.assertEqual(a.cfg["kamers"][0]["positie_x"],30)
        self.assertEqual(a.cfg["sensoren"][0]["positie_y"],0)
    def test_room_position(self):
        self.cfg["kamers"]=[dict(naam="Testkamer",verdieping="bg",positie_x=10,positie_y=20,breedte=40,hoogte=50)]
        self.assertEqual(Alarm(self.cfg).errors,[])
        self.cfg["kamers"][0]["positie_y"]=75
        self.assertIn("Ongeldige kamerindeling.",Alarm(self.cfg).errors)
    def test_inactive(self):
        self.cfg["actief"]=False
        self.assertIsNotNone(self.a.command("afwezig","918527"))
    def test_open_blocks(self):
        self.a.update("binary_sensor.deur","on")
        self.assertIn("Deur",self.a.command("afwezig","918527"))
    def test_unknown_blocks(self):
        self.a.update("binary_sensor.deur","unknown")
        self.assertIsNotNone(self.a.command("afwezig","918527"))
    def test_delay_and_cancel(self):
        self.arm()
        self.a.update("binary_sensor.deur","on")
        self.assertEqual(self.a.mode,"binnenkomst")
        self.assertIsNone(self.a.command("uit","918527"))
        self.assertEqual(self.a.mode,"uit")
    def test_delayed_trigger(self):
        self.arm()
        self.a.update("binary_sensor.deur","on")
        self.now+=8;self.a.tick()
        self.assertEqual(self.a.mode,"alarm")
        self.assertEqual(self.a.output(),(True,True))
        self.now+=20
        self.assertEqual(self.a.output(),(False,True))
    def test_immediate(self):
        self.arm();self.a.update("binary_sensor.pir","on")
        self.assertEqual(self.a.mode,"alarm")
    def test_home(self):
        self.arm("thuis");self.a.update("binary_sensor.pir","on")
        self.assertEqual(self.a.mode,"thuis")
    def test_sabotage(self):
        self.a.update("binary_sensor.tamper","on")
        self.assertEqual(self.a.mode,"alarm")
    def test_offline(self):
        self.arm();self.a.update("binary_sensor.deur","unavailable")
        self.assertEqual(self.a.mode,"alarm")
    def test_restart(self):
        self.arm()
        b=Alarm(self.cfg,self.a.snapshot(),clock=lambda:self.now)
        self.assertEqual(b.mode,"afwezig")
    def test_block(self):
        for _ in range(5): self.assertIsNotNone(self.a.command("afwezig","000000"))
        self.assertIsNotNone(self.a.command("afwezig","918527"))
        self.now+=61;self.assertIsNone(self.a.command("afwezig","918527"))
    def test_no_siren(self):
        self.cfg["sirenes"]=[]
        self.assertIsNotNone(self.a.command("afwezig","918527"))
    def test_bad_output(self):
        self.a.states["siren.test"]="on"
        self.assertIsNotNone(self.a.command("afwezig","918527"))
    def test_pin_not_in_snapshot(self):
        self.assertNotIn("918527",str(self.a.snapshot()))
if __name__=="__main__":unittest.main()
