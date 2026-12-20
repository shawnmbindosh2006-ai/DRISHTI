import unittest
from server import execute


class TimelineTest(unittest.TestCase):
    def test_recovery(self):
        rows=execute("/v1/timeline",{"frames":[.1,.65,.85,"blocked",.1,.1,.1]})["points"]
        self.assertEqual([r["phase"] for r in rows],["MONITOR","FIRST_SIGNAL","SUSTAINED",
            "VERIFY_CAMERA","RECOVERING","RECOVERING","MONITOR"])
        self.assertTrue(rows[3]["review_latched"])
        self.assertFalse(rows[-1]["review_latched"])

    def test_gap_breaks_streak(self):
        for fault in ["blur","stale","blocked"]:
            rows=execute("/v1/timeline",{"frames":[.9,fault,.9]})["points"]
            self.assertEqual(rows[-1]["phase"],"FIRST_SIGNAL")

    def test_invalid(self):
        for f in [[],[True],[1.4],[float("nan")],[0]*25,["unknown"]]:
            with self.assertRaises(ValueError):
                execute("/v1/timeline",{"frames":f})
