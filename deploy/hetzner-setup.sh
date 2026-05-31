#!/bin/bash
# ─────────────────────────────────────────────────────────────────
# LeadToWA MSG — Hetzner CAX21 one-click setup
# Run as: bash hetzner-setup.sh
# Ubuntu 22.04 LTS (ARM64)
# ─────────────────────────────────────────────────────────────────
set -e

REPO="https://github.com/ssharveshoffl-prog/wish-scheduler.git"
BASE_DIR="/opt/leadtowamsg"

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║   LeadToWA MSG — Hetzner Setup           ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# ── System ────────────────────────────────────────────────────────
sudo apt-get update -qq
sudo apt-get install -y -qq curl wget git unzip nginx

# ── Node.js 22 LTS ───────────────────────────────────────────────
echo "[1/6] Installing Node.js 22..."
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - -qq
sudo apt-get install -y -qq nodejs
echo "    Node: $(node --version)"

# ── PM2 ──────────────────────────────────────────────────────────
echo "[2/6] Installing PM2..."
sudo npm install -g pm2 --silent

# ── Chromium ─────────────────────────────────────────────────────
echo "[3/6] Installing Chromium..."
sudo apt-get install -y -qq chromium-browser || sudo apt-get install -y -qq chromium

# ── cloudflared ──────────────────────────────────────────────────
echo "[4/6] Installing cloudflared..."
ARCH=$(uname -m)
CF_PKG="cloudflared-linux-$( [ "$ARCH" = "aarch64" ] && echo arm64 || echo amd64 ).deb"
wget -q "https://github.com/cloudflare/cloudflared/releases/latest/download/$CF_PKG" -O /tmp/cf.deb
sudo dpkg -i /tmp/cf.deb && rm /tmp/cf.deb

# ── Clone repo ───────────────────────────────────────────────────
echo "[5/6] Cloning repo..."
sudo mkdir -p "$BASE_DIR"
sudo chown "$USER:$USER" "$BASE_DIR"
git clone "$REPO" "$BASE_DIR/demo-template"
cd "$BASE_DIR/demo-template"
npm install --production --silent
cd ui && npm install --silent && npm run build && cd ..

# ── Nginx base config ─────────────────────────────────────────────
echo "[6/6] Configuring Nginx..."
sudo tee /etc/nginx/sites-available/leadtowamsg > /dev/null << 'NGINX'
server {
    listen 80;
    server_name _;

    # Each demo proxied by path prefix
    # Add more with: bash new-demo.sh <name>

    location / {
        return 200 'LeadToWA MSG server running. Use /demo1, /demo2 etc.';
        add_header Content-Type text/plain;
    }
}
NGINX

sudo ln -sf /etc/nginx/sites-available/leadtowamsg /etc/nginx/sites-enabled/leadtowamsg
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# ── Cloudflare Tunnel ─────────────────────────────────────────────
pm2 start cloudflared --name "cloudflare-tunnel" -- tunnel \
    --url http://localhost:80 --no-autoupdate
pm2 save
pm2 startup | tail -1 | bash

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║  Base setup complete!                    ║"
echo "║  Now run: bash new-demo.sh demo1         ║"
echo "╚══════════════════════════════════════════╝"
echo ""
echo "Public URL (from cloudflare tunnel):"
sleep 5 && pm2 logs cloudflare-tunnel --lines 10 --nostream | grep trycloudflare || echo "  Run: pm2 logs cloudflare-tunnel"
echo ""
