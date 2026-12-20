import json
import threading
import unittest
from urllib.request import Request, urlopen
from server import API, ThreadingHTTPServer


class TransportTest(unittest.TestCase):
    def test_over_http(self):
        with ThreadingHTTPServer(("127.0.0.1",0),API) as server:
            thread=threading.Thread(target=server.serve_forever,daemon=True)
            thread.start()
            base=f"http://127.0.0.1:{server.server_port}"
            def post(path,value):
                req=Request(base+path,data=json.dumps(value).encode(),headers={"Content-Type":"application/json","Origin":"http://localhost:5173"})
                with urlopen(req,timeout=5) as response:
                    self.assertEqual(response.headers["Access-Control-Allow-Origin"],"http://localhost:5173")
                    return json.load(response)
            try:
                with urlopen(base,timeout=5) as html:
                    self.assertIn(b"MargDrishti",html.read())
                result=post("/v1/review",{})
                preview=post("/v1/approve",{"incident":result["incident"],"delay_minutes":15})
                self.assertEqual(preview["delivery"],"preview-only")
            finally:
                server.shutdown()
