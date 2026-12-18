import sys,unittest,datetime as dt
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"alarmcentrale"))
from weather_display import display,pick
class TestWeather(unittest.TestCase):
    def test_forecast(self):
        states={"weather.home":{"state":"cloudy","attributes":{"temperature":10.3,"temperature_unit":"°C","supported_features":1}},"sensor.outside":{"state":"9.7","attributes":{"unit_of_measurement":"°C"}}}
        now=dt.datetime(2026,12,18,11,tzinfo=dt.timezone.utc)
        d=display(states,{"buitentemperatuur_entiteit":"sensor.outside"},{"entity":"weather.home","items":[{"datetime":"2026-12-19T00:00:00+01:00","temperature":8,"templow":5}]},"Europe/Amsterdam",now)
        self.assertEqual((d["outside"],d["high"],d["low"],d["condition"]),(9.7,8,5,"cloudy"))
    def test_empty(self):
        self.assertIsNone(display({}, {}, {}, "Europe/Amsterdam")["outside"])
    def test_override(self):
        self.assertIsNone(pick({"weather.home":{"state":"cloudy"}},"weather.missing"))
if __name__=="__main__":unittest.main()
