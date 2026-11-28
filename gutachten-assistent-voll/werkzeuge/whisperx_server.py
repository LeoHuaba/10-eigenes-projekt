"""Kleiner lokaler Spracherkennungs-Server für den Gutachten-Assistenten.

Nutzt faster-whisper (der Spracherkennungs-Kern von WhisperX, in whisperx-env enthalten).
WhisperX selbst lädt beim Start pyannote/scikit-learn; deren DLLs blockiert die
Windows-Sicherheitsfunktion „Intelligente App-Steuerung“. faster-whisper braucht sie nicht
und liest Audio ohne ffmpeg (über PyAV).

Stellt die OpenAI-kompatible Adresse POST /v1/audio/transcriptions bereit
(Formularfeld "file"), die die App über STT_URL=http://127.0.0.1:8090/v1 anspricht.
Läuft nur auf 127.0.0.1. Audio wird nur kurz als temporäre Datei abgelegt und sofort
gelöscht; es werden keine Inhalte protokolliert, nur Größe und Dauer.

Start (im Projektordner, cmd):
    %USERPROFILE%\\whisperx-env\\Scripts\\python.exe werkzeuge\\whisperx_server.py

Einstellungen über Umgebungsvariablen (optional):
    WHISPERX_MODELL   Standard large-v3-turbo
    WHISPERX_GERAET   cpu (Standard) oder cuda
    WHISPERX_TYP      int8 (Standard bei cpu), float16 bei cuda
    WHISPERX_PORT     8090
"""
import json
import os
import sys
import tempfile
import time
from email.parser import BytesParser
from email.policy import HTTP
from http.server import BaseHTTPRequestHandler, HTTPServer

MODELL = os.environ.get("WHISPERX_MODELL", "large-v3-turbo")
GERAET = os.environ.get("WHISPERX_GERAET", "cpu")
TYP = os.environ.get("WHISPERX_TYP", "float16" if GERAET == "cuda" else "int8")
PORT = int(os.environ.get("WHISPERX_PORT", "8090"))
MAX_BYTES = 200 * 1024 * 1024
ENDUNGEN = {"mp3", "wav", "m4a", "ogg", "oga", "opus", "webm", "flac", "mp4", "aac"}

# Pausen-Erkennung (VAD) überspringt Stille; bei Problemen mit WHISPERX_VAD=0 abschalten
VAD = os.environ.get("WHISPERX_VAD", "1") != "0"

_modell = None


def lade_modell():
    global _modell
    from faster_whisper import WhisperModel  # erst hier, damit Fehlermeldungen verständlich bleiben
    print(f"Lade Whisper-Modell {MODELL} ({GERAET}, {TYP}) … das dauert beim ersten Mal einige Minuten.")
    _modell = WhisperModel(MODELL, device=GERAET, compute_type=TYP)
    print("Modell geladen.")


def lade_audio(pfad):
    """Liest die Aufnahme als 16-kHz-Mono (float32). Eigene Version, weil faster-whisper 1.2
    mit neueren PyAV-Versionen (ohne 'metadata_errors') nicht zusammenarbeitet."""
    import av
    import numpy as np
    umwandler = av.AudioResampler(format="s16", layout="mono", rate=16000)
    teile = []
    with av.open(pfad, mode="r") as container:
        for frame in container.decode(audio=0):
            for f in umwandler.resample(frame):
                teile.append(f.to_ndarray().reshape(-1))
        for f in umwandler.resample(None):
            teile.append(f.to_ndarray().reshape(-1))
    if not teile:
        raise ValueError("Die Aufnahme enthält keine Tonspur.")
    return np.concatenate(teile).astype(np.float32) / 32768.0


def transkribiere(pfad, sprache="de"):
    audio = lade_audio(pfad)
    print(f"Aufnahme eingelesen: {len(audio) / 16000 / 60:.1f} Minuten – Abschrift läuft …")
    segmente, _info = _modell.transcribe(audio, language=sprache or "de", beam_size=5, vad_filter=VAD)
    return " ".join(s.text.strip() for s in segmente).strip()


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
    def log_message(self, *args):  # keine Zugriffsprotokolle
        pass

    def antwort(self, status, daten):
        roh = json.dumps(daten, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(roh)))
        self.end_headers()
        self.wfile.write(roh)

    def do_GET(self):
        if self.path in ("/", "/health"):
            return self.antwort(200, {"ok": True, "modell": MODELL})
        self.antwort(404, {"error": "not found"})

    def do_POST(self):
        if self.path.rstrip("/") not in ("/v1/audio/transcriptions", "/audio/transcriptions"):
            return self.antwort(404, {"error": "not found"})
        laenge = int(self.headers.get("Content-Length") or 0)
        if laenge <= 0 or laenge > MAX_BYTES:
            return self.antwort(413 if laenge else 400, {"error": "Datei fehlt oder ist zu groß"})
        typ = self.headers.get("Content-Type", "")
        if "multipart/form-data" not in typ:
            return self.antwort(415, {"error": "multipart/form-data erwartet"})
        try:
            felder = lese_formular(typ, self.rfile.read(laenge))
        except Exception:
            return self.antwort(400, {"error": "Formular nicht lesbar"})
        if "file" not in felder or not felder["file"][1]:
            return self.antwort(400, {"error": "Feld 'file' fehlt"})
        dateiname, audio = felder["file"]
        endung = (dateiname or "aufnahme.wav").rsplit(".", 1)[-1].lower()
        if endung not in ENDUNGEN:
            endung = "wav"
        sprache = (felder.get("language", (None, b"de"))[1] or b"de").decode("ascii", "ignore").strip() or "de"
        start = time.time()
        fd, pfad = tempfile.mkstemp(suffix="." + endung)
        try:
            with os.fdopen(fd, "wb") as f:
                f.write(audio)
            text = transkribiere(pfad, sprache)
        except Exception as e:
            print(f"Fehler bei der Transkription: {type(e).__name__}")
            import traceback
            traceback.print_exc()
            hinweis = "Transkription fehlgeschlagen (Details im Whisper-Fenster)"
            return self.antwort(500, {"error": hinweis})
        finally:
            try:
                os.remove(pfad)
            except OSError:
                pass
        print(f"Transkription fertig: {len(audio) // 1024} KB in {time.time() - start:.0f} s")
        self.antwort(200, {"text": text})


def main():
    try:
        import faster_whisper  # noqa: F401
    except ImportError:
        sys.exit("faster-whisper nicht gefunden. Bitte mit der Python-Datei aus whisperx-env starten:\n"
                 "  %USERPROFILE%\\whisperx-env\\Scripts\\python.exe werkzeuge\\whisperx_server.py")
    try:
        lade_modell()
    except Exception:
        import traceback
        traceback.print_exc()
        sys.exit("\nDas Whisper-Modell konnte nicht geladen werden (Fehler siehe oben).")
    server = HTTPServer(("127.0.0.1", PORT), Handler)
    print(f"Spracherkennung (Whisper) läuft auf http://127.0.0.1:{PORT} – Fenster offen lassen.")
    server.serve_forever()


if __name__ == "__main__":
    main()
