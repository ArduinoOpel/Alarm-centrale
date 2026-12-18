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
    def test_flat_fields(self):
        groups=configured_lights({"verlichting_woonkamer":"light.lamp, switch.sfeer; light.lamp",
                                  "verlichting_entree":"light.gang", "verlichting_keuken":"ongeldig"})
        self.assertEqual(groups["woonkamer"],{"light.lamp","switch.sfeer"})
        self.assertEqual(groups["entree"],{"light.gang"})
        self.assertEqual(groups["keuken"],set())
        self.assertEqual(display({"light.gang":{"state":"on"}},groups,True)["rooms"]["entree"],"on")
    def test_preserve_override_and_clear(self):
        old={"verlichting":[{"ruimte":"woonkamer","entiteiten":["light.oud"]},
                            {"ruimte":"entree","entiteiten":["light.gang"]}]}
        groups=configured_lights({**old,"verlichting_woonkamer":"bestaand","verlichting_entree":"geen"})
        self.assertEqual(groups["woonkamer"],{"light.oud"})
        self.assertEqual(groups["entree"],set())
        groups=configured_lights({**old,"verlichting_woonkamer":"switch.nieuw"})
        self.assertEqual(groups["woonkamer"],{"switch.nieuw"})
    def test_outdoor_lights_independent(self):
        groups=configured_lights({"verlichting_buiten_voordeur":"light.voordeur",
                                  "verlichting_buiten_garage":"switch.garage",
                                  "verlichting_keuken":"light.keuken"})
        states={"light.voordeur":{"state":"on"},"switch.garage":{"state":"off"},
                "light.keuken":{"state":"off"}}
        self.assertEqual(display(states,groups,True)["rooms"],
                         {"keuken":"off","buiten_voordeur":"on","buiten_garage":"off"})
    def test_same_entity_lights_living_and_kitchen(self):
        groups=configured_lights({"verlichting_woonkamer":"light.gedeeld",
                                  "verlichting_keuken":"light.gedeeld"})
        for value in ("on","off","unavailable"):
            expected = value if value in ("on","off") else "unknown"
            self.assertEqual(display({"light.gedeeld":{"state":value}},groups,True)["rooms"],
                             {"woonkamer":expected,"keuken":expected})
if __name__=="__main__":unittest.main()
