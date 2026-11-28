# Kleiner Sprache-zu-Text-Server für den Gutachten-Assistenten (läuft auf dem RunPod-Pod).
# - Lauscht nur auf 127.0.0.1:8765; Zugriff von außen ausschließlich über den SSH-Tunnel.
#   (Port 8001 ist auf RunPod-Pods vom eigenen Webserver belegt.)
# - Speichert und loggt keine Aufnahmen und keine Texte.
#
# Eigene Schnittstelle (Hauptversion, server.js im Projektordner):
#   GET  /status          -> {"modell": ..., "bereit": true}
#   POST /transkribieren  -> Rohdaten der Aufnahme im Body (webm, ogg, wav, mp3, m4a, aiff …)
#                            Antwort: {"text": ..., "audioSekunden": ..., "rechenSekunden": ...}
# OpenAI-kompatible Schnittstelle (Vollversion, gutachten-assistent-voll/, STT_URL=…/v1):
#   GET  /                         -> {"status": "ok"}
#   GET  /v1/models                -> {"data": [{"id": "whisper"}]}
#   POST /v1/audio/transcriptions  -> multipart/form-data mit Feld "file" -> {"text": ...}

import json
import os
import time
from email.parser import BytesParser
from email.policy import HTTP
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


def umschreiben(daten):
    """Tonaufnahme (Bytes) -> Ergebnis-Dict. Wirft ValueError, wenn die Aufnahme nicht lesbar ist."""
    try:
        audio = ffmpeg_read(daten, ABTASTRATE)
    except Exception as fehler:
        raise ValueError("Die Aufnahme konnte nicht gelesen werden.") from fehler
    start = time.time()
    ergebnis = erkenner(
        {"raw": audio, "sampling_rate": ABTASTRATE},
        chunk_length_s=30,
        batch_size=8,
        generate_kwargs={"language": "german", "task": "transcribe"},
    )
    return {
        "text": ergebnis["text"].strip(),
        "audioSekunden": round(len(audio) / ABTASTRATE, 1),
        "rechenSekunden": round(time.time() - start, 2),
        "modell": MODELL,
    }


def lese_formular(content_type, body):
    """Zerlegt multipart/form-data in {feld: (dateiname, bytes)}."""
    nachricht = BytesParser(policy=HTTP).parsebytes(
        b"Content-Type: " + content_type.encode("latin1") + b"\r\n\r\n" + body
    )
    felder = {}
    for teil in nachricht.iter_parts():
        name = teil.get_param("name", header="content-disposition")
        if name:
            felder[name] = (teil.get_filename(), teil.get_payload(decode=True) or b"")
    return felder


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

    def _koerper(self):
        laenge = int(self.headers.get("Content-Length") or 0)
        if laenge <= 0 or laenge > MAX_BYTES:
            return None
        return self.rfile.read(laenge)

    def do_GET(self):
        pfad = self.path.rstrip("/") or "/"
        if pfad == "/status":
            return self._json(200, {"modell": MODELL, "bereit": True})
        if pfad == "/":
            return self._json(200, {"status": "ok"})
        if pfad in ("/v1/models", "/models"):
            return self._json(200, {"object": "list", "data": [{"id": "whisper", "object": "model"}]})
        self._json(404, {"fehler": "Nicht gefunden."})

    def do_POST(self):
        pfad = self.path.split("?")[0].rstrip("/")
        if pfad == "/transkribieren":
            daten = self._koerper()
            if daten is None:
                return self._json(400, {"fehler": "Die Aufnahme fehlt oder ist zu groß (höchstens 50 MB)."})
            try:
                return self._json(200, umschreiben(daten))
            except ValueError as fehler:
                return self._json(400, {"fehler": str(fehler)})
        if pfad in ("/v1/audio/transcriptions", "/audio/transcriptions"):
            daten = self._koerper()
            if daten is None:
                return self._json(400, {"error": {"message": "Die Aufnahme fehlt oder ist zu groß (höchstens 50 MB)."}})
            felder = lese_formular(self.headers.get("Content-Type", ""), daten)
            del daten
            if "file" not in felder or not felder["file"][1]:
                return self._json(400, {"error": {"message": "Feld 'file' fehlt."}})
            try:
                ergebnis = umschreiben(felder["file"][1])
            except ValueError as fehler:
                return self._json(400, {"error": {"message": str(fehler)}})
            return self._json(200, {"text": ergebnis["text"]})
        self._json(404, {"fehler": "Nicht gefunden."})


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
