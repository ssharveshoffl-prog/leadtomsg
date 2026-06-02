// PM2 config — optimised for 500MB RAM servers
// Start with: pm2 start ecosystem.config.js
module.exports = {
  apps: [
    {
      name: 'leadtowamsg',
      script: 'server.js',
      interpreter: 'node',
      interpreter_args: [
        '--experimental-sqlite',
        '--max-old-space-size=380',   // cap JS heap at 380MB
        '--optimize-for-size',         // prefer smaller memory over speed
      ].join(' '),
      env: { PORT: 3000, NODE_ENV: 'production' },
      max_memory_restart: '450M',      // PM2 auto-restarts if RSS > 450MB
      restart_delay: 5000,
      max_restarts: 10,
      // Reduce PM2 overhead
      instance_var: 'INSTANCE_ID',
      instances: 1,
      exec_mode: 'fork',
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
