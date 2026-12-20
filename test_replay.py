import json
import unittest
from pathlib import Path

class ReplayTests(unittest.TestCase):
    def test_replay(self):
        from export_demo import build
        build()
        text=Path(__file__).parent.joinpath("runs","replay.html").read_text(encoding="utf8")
        self.assertNotIn("fetch(",text)
        data=json.loads(text.split("const records=",1)[1].splitlines()[0])
        self.assertEqual(len(data),25)
        self.assertEqual(data["fog85"]["status"],"RED")
        self.assertEqual(data["fog85"]["previews"]["15"]["affected"],["BUS-7","BUS-9"])
        self.assertEqual(data["blocked0"]["action"],"VERIFY_CAMERA")


