#!/bin/bash
# Pull latest code and restart — run on Oracle server to deploy updates
set -e
APP_DIR="$HOME/wish-scheduler"
echo "Pulling latest..."
cd "$APP_DIR" && git pull
npm install --production --silent
cd ui && npm run build && cd ..
pm2 restart leadtowamsg
echo "Done. App restarted."
