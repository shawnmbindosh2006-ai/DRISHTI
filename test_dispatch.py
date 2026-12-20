import unittest
from concurrent.futures import ThreadPoolExecutor
from dispatch import review
from server import execute

class AgentTests(unittest.TestCase):
    def test_route_decision(self):
        r=review({})
        self.assertEqual(r["affected"],["BUS-7","BUS-9"])
        self.assertEqual(r["action"],"REQUEST_REVIEW")
        self.assertEqual(r["trace"][-1]["tool"],"check_alternative")
        self.assertEqual(review({"segment":"S5"})["action"],"MONITOR")

    def test_bad_input(self):
        for d in [{"density":float("nan")},{"routes":[None]},{"age_seconds":-1},{"camera":"?"}]:
            with self.assertRaises(ValueError):
                review(d)

    def test_uncertainty_stops_chain(self):
        for scenario in ["blocked","blur","stale","clear"]:
            r=execute("/v1/review",{"scenario":scenario})
            self.assertEqual(len(r["trace"]),1)
            self.assertFalse(r["affected"])
            with self.assertRaises(ValueError):
                execute("/v1/approve",{"incident":r["incident"],"delay_minutes":10})

    def test_conflicting_decisions(self):
        r=execute("/v1/review",{})
        def decide(delay):
            try:
                return execute("/v1/approve",dict(incident=r["incident"],delay_minutes=delay))
            except ValueError:
                return None
        with ThreadPoolExecutor(2) as pool:
            a,b=pool.map(decide,[10,20])
        self.assertTrue(bool(a)^bool(b))
        self.assertEqual(decide(10 if a else 20),a or b)

    def test_bedrock_tool_protocol(self):
        class Fake:
            def converse(self,**kwargs):
                i=len(kwargs["messages"])//2
                tool=["check_camera","trace_routes","test_haze","check_alternative"][i]
                return {"output":{"message":{"role":"assistant","content":[{"toolUse":{"name":tool,"toolUseId":str(i),"input":{}}}]}}}
        r=review({},Fake(),"test")
        self.assertEqual(len(r["selected_tools"]),4)
        self.assertEqual(r["planner"],"bedrock+policy")
        self.assertEqual(r["action"],"REQUEST_REVIEW")
        self.assertEqual(review({},object(),"test")["action"],r["action"])
