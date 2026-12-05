#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")/web" && pwd)"
echo "======================================================"
echo "  MINEGUARD - Panel Web Local (100% sin internet)"
echo "  Abre en Chrome/Edge: http://localhost:8000"
echo "  Presiona Ctrl+C para cerrar."
echo "======================================================"
(sleep 1 && (xdg-open "http://localhost:8000" 2>/dev/null || open "http://localhost:8000" 2>/dev/null || true)) &
python3 -m http.server 8000 --bind 127.0.0.1 --directory "$DIR"
