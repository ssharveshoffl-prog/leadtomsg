#!/bin/bash
# Show all running demo instances
echo ""
echo "╔══════════════════════════════════════════╗"
echo "║   LeadToWA MSG — Running Demos           ║"
echo "╚══════════════════════════════════════════╝"
echo ""
TUNNEL_URL=$(pm2 logs cloudflare-tunnel --lines 30 --nostream 2>/dev/null | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | tail -1)
echo "  Tunnel URL: ${TUNNEL_URL:-'Run: pm2 logs cloudflare-tunnel'}"
echo ""
echo "  Running demos:"
pm2 list | grep "demo-" | awk '{print "  •", $2, "|", $10, "|", "port:", $18}' || echo "  None yet. Run: bash new-demo.sh <name>"
echo ""
if [ -n "$TUNNEL_URL" ]; then
  pm2 list | grep "demo-" | awk -v url="$TUNNEL_URL" '{gsub("demo-","",$2); print "  "url"/"$2"/"}'
fi
echo ""
