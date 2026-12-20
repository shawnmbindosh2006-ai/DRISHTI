"""Loopback-only demonstration server."""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import threading
import time
from dispatch import review, approval_request, approve, CONTRACT, ROOT

rows={}
mutex=threading.Lock()
origins={f"http://{host}:{port}" for host in ["localhost","127.0.0.1"] for port in [3000,5173,4173,8765]}


def execute(path,data):
    if path=="/v1/corridor":
        from corridor import corridor
        return corridor(data)
    if path=="/v1/timeline":
        from timeline import timeline
        return timeline(data)
    if path=="/v1/review":
        row=review(data)
        with mutex:
            for key in list(rows):
                if rows[key]["expires"]<=time.time():
                    del rows[key]
            if len(rows)>=500:
                rows.pop(next(iter(rows)))
            rows[row["incident"]]={k:row[k] for k in ("action","expires","affected")}
        return row
    if path=="/v1/approve":
        incident,delay=approval_request(data)
        with mutex:
            result=approve(rows.get(incident),delay)
            rows[incident]["delay"]=delay
            return result
    raise ValueError("Unknown endpoint")


class API(BaseHTTPRequestHandler):
    def send(self,code,value,mime="application/json"):
        content=value if isinstance(value,bytes) else json.dumps(value).encode()
        self.send_response(code)
        if self.headers.get("Origin") in origins:
            self.send_header("Access-Control-Allow-Origin",self.headers["Origin"])
            self.send_header("Vary","Origin")
        self.send_header("Access-Control-Allow-Headers","Content-Type")
        self.send_header("Access-Control-Allow-Methods","GET, POST, OPTIONS")
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(content)))
        self.send_header("Cache-Control","no-store")
        self.end_headers()
        self.wfile.write(content)

    def do_OPTIONS(self):
        self.send(204,b"")

    def do_GET(self):
        if self.path=="/":
            self.send(200,(ROOT/"lab.html").read_bytes(),"text/html; charset=utf-8")
        elif self.path=="/health":
            self.send(200,{"ready":True,"mode":"local"})
        elif self.path=="/contract.json":
            self.send(200,CONTRACT)
        else:
            self.send(404,{"error":"Not found"})

    def do_POST(self):
        try:
            size=int(self.headers.get("Content-Length",0))
            if not 0<size<=65536 or self.headers.get_content_type()!="application/json":
                raise ValueError("Expected up to 64 KiB JSON")
            result=execute(self.path,json.loads(self.rfile.read(size)))
        except (ValueError,TypeError,OverflowError,RecursionError) as e:
            self.send(400,{"error":str(e)})
            return
        self.send(200,result)


if __name__=="__main__":
    print("MargDrishti lab   http://127.0.0.1:8765",flush=True)
    ThreadingHTTPServer(("127.0.0.1",8765),API).serve_forever()


