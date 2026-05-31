#!/bin/bash
# ─────────────────────────────────────────────────────────────────
# Spin up a new demo instance
# Usage: bash new-demo.sh <demo-name> [port]
# Example: bash new-demo.sh acme-corp
#          bash new-demo.sh client-b 3003
# ─────────────────────────────────────────────────────────────────
set -e

DEMO_NAME="${1:-demo1}"
BASE_DIR="/opt/leadtowamsg"
TEMPLATE="$BASE_DIR/demo-template"

# Auto-assign port: count existing demos and add 3001
EXISTING=$(pm2 list | grep -c "demo-" || true)
PORT="${2:-$((3001 + EXISTING))}"
DEMO_DIR="$BASE_DIR/$DEMO_NAME"

echo ""
echo "Creating demo: $DEMO_NAME on port $PORT"
echo ""

# ── Copy template ─────────────────────────────────────────────────
if [ -d "$DEMO_DIR" ]; then
  echo "Demo '$DEMO_NAME' already exists. Pull latest code? (y/n)"
  read -r ans
  if [ "$ans" = "y" ]; then
    cd "$DEMO_DIR" && git pull && npm install --production --silent
    cd ui && npm run build && cd ..
    pm2 restart "demo-$DEMO_NAME"
    echo "Demo '$DEMO_NAME' updated and restarted."
    exit 0
  else
    echo "Aborted."
    exit 1
  fi
fi

cp -r "$TEMPLATE" "$DEMO_DIR"

# ── Per-demo .env ─────────────────────────────────────────────────
cat > "$DEMO_DIR/.env" << EOF
PORT=$PORT
NODE_ENV=production
# Edit company info for this demo client:
COMPANY_NAME=$DEMO_NAME
EOF

echo ""
echo "Edit $DEMO_DIR/.env with the client's details before starting."
echo ""

# ── PM2 ──────────────────────────────────────────────────────────
pm2 start "$DEMO_DIR/server.js" \
    --name "demo-$DEMO_NAME" \
    --interpreter node \
    --interpreter-args "--experimental-sqlite" \
    --cwd "$DEMO_DIR" \
    --env production

pm2 save

# ── Nginx route ───────────────────────────────────────────────────
NGINX_BLOCK="
    location /$DEMO_NAME/ {
        rewrite ^/$DEMO_NAME(/.*)$ \$1 break;
        proxy_pass http://localhost:$PORT;
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    }"

# Insert before the closing } of the server block
sudo sed -i "s|    location / {|$NGINX_BLOCK\n\n    location / {|" \
    /etc/nginx/sites-available/leadtowamsg

sudo nginx -t && sudo systemctl reload nginx

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║  Demo '$DEMO_NAME' is live!              ║"
echo "╚══════════════════════════════════════════╝"
echo ""
echo "  Local:  http://localhost:$PORT"
echo "  Public: https://<tunnel-url>/$DEMO_NAME/"
echo ""
echo "  Scan WhatsApp QR at: https://<tunnel-url>/$DEMO_NAME/settings"
echo ""
echo "Next: bash new-demo.sh <next-client-name>"
echo ""
