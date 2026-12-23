#!/bin/sh
# Double-cliquez pour essayer l'application sur ce Mac. Fermez la fenêtre pour arrêter.
cd "$(dirname "$0")/docs" || exit 1
( sleep 1; open "http://localhost:8000" ) &
exec python3 -m http.server 8000 --bind 127.0.0.1
