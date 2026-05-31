// PM2 config — used on Oracle Cloud server
// Start with: pm2 start ecosystem.config.js
module.exports = {
  apps: [
    {
      name: 'leadtowamsg',
      script: 'server.js',
      interpreter: 'node',
      interpreter_args: '--experimental-sqlite',
      env: { PORT: 3000, NODE_ENV: 'production' },
      restart_delay: 5000,
      max_restarts: 10,
    },
    {
      name: 'cloudflare-tunnel',
      script: 'cloudflared',
      args: 'tunnel --url http://localhost:3000 --no-autoupdate',
      interpreter: 'none',
      restart_delay: 3000,
      max_restarts: 20,
    },
  ],
}
