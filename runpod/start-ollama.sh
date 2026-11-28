#!/bin/sh
# Auf dem RunPod-Pod ausführen (nach: curl -fsSL https://ollama.com/install.sh | sh).
# Ollama nur lokal im Pod (127.0.0.1:11434) – Zugriff von außen nur per SSH-Tunnel.
export OLLAMA_HOST=127.0.0.1:11434
export OLLAMA_CONTEXT_LENGTH=65536
export OLLAMA_KEEP_ALIVE=24h
export OLLAMA_FLASH_ATTENTION=1
export OLLAMA_NO_CLOUD=1
pkill -x ollama 2>/dev/null; sleep 1
nohup ollama serve > /root/ollama.log 2>&1 &
# Danach einmalig: ollama pull qwen3.8:27b
