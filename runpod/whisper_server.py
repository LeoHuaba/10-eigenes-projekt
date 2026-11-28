# Kleiner Sprache-zu-Text-Server für den Gutachten-Assistenten (läuft auf dem RunPod-Pod).
# - Lauscht nur auf 127.0.0.1:8765; Zugriff von außen ausschließlich über den SSH-Tunnel.
#   (Port 8001 ist auf RunPod-Pods vom eigenen Webserver belegt.)
# - Speichert und loggt keine Aufnahmen und keine Texte.
#
# GET  /status          -> {"modell": ..., "bereit": true}
# POST /transkribieren  -> Rohdaten der Aufnahme im Body (webm, ogg, wav, mp3, aiff …)
#                          Antwort: {"text": ..., "audioSekunden": ..., "rechenSekunden": ...}

import json
import os
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import torch
from transformers import pipeline
from transformers.pipelines.audio_utils import ffmpeg_read

MODELL = os.environ.get("WHISPER_MODELL", "openai/whisper-large-v3")
PORT = int(os.environ.get("WHISPER_PORT", "8765"))
MAX_BYTES = 50 * 1024 * 1024
ABTASTRATE = 16000

erkenner = pipeline(
    "automatic-speech-recognition",
    model=MODELL,
    dtype=torch.float16,
    device="cuda:0",
)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):  # nichts loggen (keine Inhalte, keine Anfragen)
        pass

    def _json(self, status, daten):
        body = json.dumps(daten, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/status":
            return self._json(200, {"modell": MODELL, "bereit": True})
        self._json(404, {"fehler": "Nicht gefunden."})

    def do_POST(self):
        if not self.path.startswith("/transkribieren"):
            return self._json(404, {"fehler": "Nicht gefunden."})
        laenge = int(self.headers.get("Content-Length") or 0)
        if laenge <= 0 or laenge > MAX_BYTES:
            return self._json(400, {"fehler": "Die Aufnahme fehlt oder ist zu groß (höchstens 50 MB)."})
        daten = self.rfile.read(laenge)
        try:
            audio = ffmpeg_read(daten, ABTASTRATE)
        except Exception:
            return self._json(400, {"fehler": "Die Aufnahme konnte nicht gelesen werden."})
        del daten
        start = time.time()
        ergebnis = erkenner(
            {"raw": audio, "sampling_rate": ABTASTRATE},
            chunk_length_s=30,
            batch_size=8,
            generate_kwargs={"language": "german", "task": "transcribe"},
        )
        self._json(200, {
            "text": ergebnis["text"].strip(),
            "audioSekunden": round(len(audio) / ABTASTRATE, 1),
            "rechenSekunden": round(time.time() - start, 2),
            "modell": MODELL,
        })


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
