#!/usr/bin/env bash
# Tunnel public HTTPS vers le backend local (127.0.0.1:4174) via Serveo (SSH).
# Nécessaire pour que le bouton Google fonctionne depuis l'adresse publique
# (Cloudflare Pages) : Google redirige vers <TUNNEL>/api/auth/google/callback.
#
# Relance : bash scripts/start-server.sh (boucle serveur, autre terminal)
#           bash scripts/start-tunnel.sh
# L'URL publique change à chaque relance du tunnel : remettre à jour
#  1) .env du serveur : OAUTH_REDIRECT_BASE + APP_URL = nouvelle URL
#  2) Google Console : redirections OAuth (callback + link/callback)
#  3) Cloudflare Pages : variable VITE_API_BASE = nouvelle URL + redéployer
ssh -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
    -o ServerAliveInterval=30 -R 80:localhost:4174 serveo.net
