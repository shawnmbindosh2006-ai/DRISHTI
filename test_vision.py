import unittest
import numpy as np
from PIL import Image
from vision import fixture, assess, simulate, fog, SIZE

class VisionTests(unittest.TestCase):
    def setUp(self):
        self.ref,self.z=fixture(219)

    def test_gradient(self):
        for density,expected in [(0,"GREEN"),(.4,"AMBER"),(.85,"RED")]:
            status,r,_=assess(self.ref,self.z,fog(self.ref,self.z,density))
            self.assertEqual(status,expected)
            self.assertGreaterEqual(r[0],r[1])
            self.assertGreaterEqual(r[1],r[2])

    def test_abstention(self):
        for mode in ("blocked","blur"):
            self.assertEqual(assess(self.ref,self.z,simulate(self.ref,self.z,mode,0))[0],"UNKNOWN")
        self.assertEqual(assess(self.ref,self.z,self.ref,91)[0],"UNKNOWN")
        self.assertEqual(assess(self.ref,np.ones_like(self.z),self.ref)[0],"UNKNOWN")
        self.assertEqual(assess(self.ref,self.z,Image.new("RGB",SIZE,"white"))[0],"UNKNOWN")

    def test_density_monotonic(self):
        ranks={"GREEN":0,"AMBER":1,"RED":2}
        scores=[ranks[assess(self.ref,self.z,fog(self.ref,self.z,x))[0]] for x in np.linspace(0,1,31)]
        self.assertEqual(scores,sorted(scores))
