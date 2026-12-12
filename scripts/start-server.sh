#!/usr/bin/env bash
# Boucle de redémarrage du serveur CapHorizon.
# Sur téléphone (proot), Android peut tuer le processus Node en arrière-plan :
# cette boucle le relance automatiquement quelques secondes plus tard.
cd "$(dirname "$0")/.." || exit 1
while true; do
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] démarrage du serveur..." >> /tmp/caphorizon-server.log
  node server.mjs >> /tmp/caphorizon-server.log 2>&1
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] serveur arrêté (code $?), redémarrage dans 3s..." >> /tmp/caphorizon-server.log
  sleep 3
done
