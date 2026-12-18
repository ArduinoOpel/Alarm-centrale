import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"alarmcentrale"))
from lighting_display import configured_lights,display
class TestLighting(unittest.TestCase):
    def setUp(self):
        self.groups=configured_lights({"verlichting":[{"ruimte":"woonkamer","entiteiten":["light.a","switch.b","invalid","light.a"]},{"ruimte":"woonkamer","entiteiten":["light.c"]},{"ruimte":"keuken","entiteiten":["light.d"]}]})
    def test_on_and_unknown(self):
        states={"light.a":{"state":"on"},"switch.b":{"state":"unavailable"},"sun.sun":{"state":"above_horizon"}}
        self.assertEqual(display(states,self.groups,True),{"period":"day","rooms":{"woonkamer":"on","keuken":"unknown"}})
    def test_all_off(self):
        states={e:{"state":"off"} for e in ["light.a","switch.b","light.c","light.d"]}
        states["sun.sun"]={"state":"below_horizon"}
        self.assertEqual(display(states,self.groups,True),{"period":"night","rooms":{"woonkamer":"off","keuken":"off"}})
    def test_disconnected(self):
        self.assertEqual(display({"light.a":{"state":"on"}},self.groups,False),{"period":None,"rooms":{"woonkamer":"unknown","keuken":"unknown"}})
    def test_older_config(self):
        self.assertEqual(display({},configured_lights({}),True),{"period":None,"rooms":{}})
if __name__=="__main__":unittest.main()
