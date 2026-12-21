"""Run a local Whisper Large V3 Turbo model for the Travel microphone preview."""

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from threading import Lock

import numpy as np
from pywhispercpp.model import Model


def serve(model_path):
    model = Model(
        str(model_path.resolve()),
        context_params={"flash_attn": True},
        n_threads=6,
        language="en",
        no_context=True,
        temperature_inc=0,
        print_progress=False,
        print_realtime=False,
        print_timestamps=False,
        redirect_whispercpp_logs_to=None,
    )
    decode_lock = Lock()

    class PreviewHandler(BaseHTTPRequestHandler):
        def respond(self, payload):
            encoded = json.dumps(payload).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(encoded)))
            self.end_headers()
            try:
                self.wfile.write(encoded)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def do_GET(self):
            if self.path == "/ready":
                self.respond({"ready": True})
            else:
                self.send_error(404)

        def do_POST(self):
            if self.path != "/transcribe":
                self.send_error(404)
                return
            try:
                size = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                size = 0
            if not 4 <= size <= 16_000 * 4 * 5 or size % 4:
                self.send_error(400)
                return
            self.connection.settimeout(5)
            try:
                audio = np.frombuffer(self.rfile.read(size), dtype="<f4")
                if audio.nbytes != size or not np.isfinite(audio).all():
                    self.send_error(400)
                    return
                with decode_lock:
                    segments = model.transcribe(audio)
                self.respond({"text": " ".join(segment.text.strip() for segment in segments).strip()})
            except TimeoutError:
                self.send_error(408)

    server = ThreadingHTTPServer(("127.0.0.1", 8768), PreviewHandler)
    print("Whisper Turbo ready on http://127.0.0.1:8768", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", type=Path)
    args = parser.parse_args()
    if not args.model.is_file():
        parser.error("Pass the path to ggml-large-v3-turbo-q5_0.bin")
    serve(args.model)
