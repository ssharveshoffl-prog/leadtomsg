// PM2 config — optimised for 500MB RAM servers
// Start with: pm2 start ecosystem.config.js
const os = require('os')

// cloudflared lives in ~/cloudflared (installed without sudo)
const CLOUDFLARED = os.homedir() + '/cloudflared'

module.exports = {
  apps: [
    {
      name: 'leadtowamsg',
      script: 'server.js',
      interpreter: 'node',
      interpreter_args: [
        '--experimental-sqlite',
        '--max-old-space-size=380',
        '--optimize-for-size',
      ].join(' '),
      env: { PORT: 3000, NODE_ENV: 'production' },
      max_memory_restart: '450M',
      restart_delay: 5000,
      max_restarts: 10,
      instances: 1,
      exec_mode: 'fork',
    },
    {
      name: 'tunnel',
      script: CLOUDFLARED,
      args: 'tunnel --url http://localhost:3000 --no-autoupdate',
      interpreter: 'none',
      restart_delay: 3000,
      max_restarts: 20,
    },
  ],
}
