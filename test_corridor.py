import unittest
import json
from server import execute
from vision import ROOT
from corridor import allocation


class CorridorTests(unittest.TestCase):
    def setUp(self):
        self.data=json.loads((ROOT/"corridor.json").read_text())

    def test_disagreement_and_latched_warning(self):
        r=execute("/v1/corridor",self.data)
        self.assertEqual(r["segments"]["S1"]["state"],"CONFLICT")
        self.assertEqual(r["segments"]["S2"]["state"],"UNRESOLVED")
        self.assertEqual(r["segments"]["S4"]["state"],"EVIDENCE_GAP")
        self.assertEqual(r["plan"]["inspect"],["S1"])
        self.assertEqual(r["expanded_plan"]["inspect"],["S1","S4"])
        self.assertEqual(r["expanded_plan"]["stop_visits"],4)
        self.assertNotIn("incident",r)

    def test_no_blanket_clearance(self):
        self.data["cameras"]=self.data["cameras"][:1]
        self.data["budget"]=0
        result=execute("/v1/corridor",self.data)
        self.assertEqual(result["plan"]["inspect"],[])
        self.assertTrue(result["segments"]["S4"]["has_gap"])

    def test_duplicate_camera(self):
        self.data["cameras"]*=2
        with self.assertRaises(ValueError):
            execute("/v1/corridor",self.data)

    def test_optimal_non_greedy(self):
        routes=[dict(id=b,stops=[b]) for b in "abcdef"]
        segments={s:dict(buses=list(b),state="CONFLICT")
                  for s,b in zip("ABC",["abcd","abe","cdf"])}
        self.assertEqual(allocation(segments,routes,2)["inspect"],["B","C"])
