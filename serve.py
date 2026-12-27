import json
import mimetypes
import os
import pathlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import catalog

payload = json.dumps(
    {"bees": catalog.book, "warnings": catalog.warnings,
     "pack": os.getenv("PACK_NAME", "Productive Bees")}, ensure_ascii=False
).encode()
public = pathlib.Path(__file__).with_name("web")


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        name = self.path.split("?")[0]
        if name == "/data.json":
            data = payload
            mime = "application/json"
        elif name in ("/", "/app.js", "/plan.js", "/site.css", "/theme.js"):
            file = public / ("index.html" if name == "/" else name[1:])
            data = file.read_bytes()
            mime = mimetypes.guess_type(file)[0]
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
        )
        self.end_headers()
        self.wfile.write(data)


print("Indexed", len(catalog.book), "bees", flush=True)
ThreadingHTTPServer((os.getenv('HOST','127.0.0.1'), int(os.getenv('PORT','8787'))), Handler).serve_forever()
