#!/bin/sh
# Auf dem RunPod-Pod ausführen. Einmalig vorher:
#   apt-get install -y ffmpeg
#   python3 -m venv --system-site-packages /root/whisper-venv
#   /root/whisper-venv/bin/pip install "transformers>=4.46" accelerate
#   whisper_server.py nach /root/ kopieren
# Whisper nur lokal im Pod (127.0.0.1:8765) – Zugriff von außen nur per SSH-Tunnel.
pkill -f "[w]hisper_server[.]py" 2>/dev/null; sleep 1
WHISPER_PORT=8765 HF_HUB_DISABLE_TELEMETRY=1 nohup /root/whisper-venv/bin/python /root/whisper_server.py > /root/whisper.log 2>&1 &
# Tunnel vom Mac (Port aus der RunPod-Konsole, „Direct TCP ports“ → :22):
#   ssh -N -L 11435:127.0.0.1:11434 -L 11436:127.0.0.1:8765 -i ~/.ssh/ovh_gpu -p <PORT> root@<IP>
