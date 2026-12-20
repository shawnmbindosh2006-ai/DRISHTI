import json
import unittest
from vision import ROOT

class BundleTests(unittest.TestCase):
    def test_embedded_weights(self):
        html=(ROOT/"MargDrishti.html").read_text(encoding="utf-8")
        self.assertNotIn("fetch(",html)
        self.assertNotIn("const records=",html)
        cfg=json.loads(html.split("const calibration=")[1].splitlines()[0])
        self.assertEqual(cfg["model"],json.loads((ROOT/"camera_model.json").read_text()))
        self.assertEqual(len(cfg["groups"]),3)
        self.assertTrue(all(len(g)>=15 for g in cfg["groups"]))
