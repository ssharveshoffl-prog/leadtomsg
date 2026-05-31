#!/bin/bash
# ─────────────────────────────────────────────────────────────────
# LeadToWA MSG — One-click Oracle Cloud + Cloudflare Tunnel setup
# Run as: bash oracle-setup.sh
# Tested on: Ubuntu 22.04 LTS (ARM64 Ampere A1 — Oracle Free Tier)
# ─────────────────────────────────────────────────────────────────
set -e

APP_DIR="$HOME/wish-scheduler"
REPO="https://github.com/ssharveshoffl-prog/wish-scheduler.git"
PORT=3000

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║   LeadToWA MSG — Oracle Cloud Setup      ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# ── 1. System packages ────────────────────────────────────────────
echo "[1/7] Updating system packages..."
sudo apt-get update -qq
sudo apt-get install -y -qq curl wget git unzip

# ── 2. Node.js 22 LTS ────────────────────────────────────────────
echo "[2/7] Installing Node.js 22 LTS..."
if ! command -v node &>/dev/null; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - -qq
  sudo apt-get install -y -qq nodejs
fi
echo "    Node: $(node --version)  npm: $(npm --version)"

# ── 3. PM2 (process manager) ──────────────────────────────────────
echo "[3/7] Installing PM2..."
sudo npm install -g pm2 --silent

# ── 4. Chromium for whatsapp-web.js ──────────────────────────────
echo "[4/7] Installing Chromium (for WhatsApp automation)..."
sudo apt-get install -y -qq chromium-browser || sudo apt-get install -y -qq chromium

# ── 5. cloudflared ───────────────────────────────────────────────
echo "[5/7] Installing cloudflared..."
ARCH=$(uname -m)
if [ "$ARCH" = "aarch64" ]; then
  CF_PKG="cloudflared-linux-arm64.deb"
else
  CF_PKG="cloudflared-linux-amd64.deb"
fi
wget -q "https://github.com/cloudflare/cloudflared/releases/latest/download/$CF_PKG" -O /tmp/cloudflared.deb
sudo dpkg -i /tmp/cloudflared.deb
rm /tmp/cloudflared.deb
echo "    cloudflared: $(cloudflared --version)"

# ── 6. Clone / pull repo ──────────────────────────────────────────
echo "[6/7] Setting up app..."
if [ -d "$APP_DIR" ]; then
  echo "    Pulling latest changes..."
  cd "$APP_DIR" && git pull
else
  git clone "$REPO" "$APP_DIR"
  cd "$APP_DIR"
fi

# Copy env if missing
if [ ! -f "$APP_DIR/.env" ]; then
  cp "$APP_DIR/.env.example" "$APP_DIR/.env"
  echo "    Created .env — edit with: nano $APP_DIR/.env"
fi

# Install backend deps
npm install --production --silent

# Build frontend
echo "    Building frontend..."
cd "$APP_DIR/ui" && npm install --silent && npm run build
cd "$APP_DIR"

# ── 7. PM2 + Cloudflare Tunnel services ───────────────────────────
echo "[7/7] Starting services with PM2..."

# Write PM2 ecosystem file
cat > "$APP_DIR/ecosystem.config.js" << EOF
module.exports = {
  apps: [
    {
      name: 'leadtowamsg',
      script: 'server.js',
      cwd: '$APP_DIR',
      interpreter: 'node',
      interpreter_args: '--experimental-sqlite',
      env: { PORT: $PORT, NODE_ENV: 'production' },
      restart_delay: 5000,
      max_restarts: 10,
    },
    {
      name: 'cloudflare-tunnel',
      script: 'cloudflared',
      args: 'tunnel --url http://localhost:$PORT --no-autoupdate',
      interpreter: 'none',
      restart_delay: 3000,
      max_restarts: 20,
    },
  ],
}
EOF

pm2 start "$APP_DIR/ecosystem.config.js"
pm2 save
pm2 startup | tail -1 | bash  # enable autostart on reboot

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║   Setup complete!                        ║"
echo "╚══════════════════════════════════════════╝"
echo ""
echo "Your public URL is in the cloudflare-tunnel logs:"
echo "  pm2 logs cloudflare-tunnel --lines 20"
echo ""
echo "It will look like: https://xxxx-xxxx.trycloudflare.com"
echo ""
echo "Useful commands:"
echo "  pm2 status          — view running apps"
echo "  pm2 logs            — view all logs"
echo "  pm2 restart all     — restart everything"
echo "  nano $APP_DIR/.env  — edit environment variables"
echo ""
