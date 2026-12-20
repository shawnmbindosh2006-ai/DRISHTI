import unittest
from edge_depth import preprocess
from PIL import Image
import numpy as np

class DepthTests(unittest.TestCase):
    def test_onnx_contract(self):
        x=preprocess(Image.new("RGB",(80,60),(255,0,0)))
        self.assertEqual(x.shape,(1,3,378,504))
        self.assertEqual(x.dtype,np.float32)
        np.testing.assert_allclose(x[0,:,0,0],[(1-.485)/.229,-.456/.224,-.406/.225],rtol=1e-5)
