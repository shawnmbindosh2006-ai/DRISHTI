import unittest
from dispatch import review
from stress import run


class QualityTests(unittest.TestCase):
    def test_fault_coverage(self):
        report=run()
        for key in ("shift","partial","blur"):
            self.assertEqual(report[key]["total"],report[key]["unknown"])
        self.assertEqual(report["nominal"]["correct_label"],21)

    def test_no_review_for_corrupt_frames(self):
        for mode in ("partial","glare"):
            r=review({"scenario":mode,"density":.85})
            self.assertEqual(r["action"],"VERIFY_CAMERA")
            self.assertEqual(len(r["trace"]),1)
            self.assertFalse(r["affected"])
