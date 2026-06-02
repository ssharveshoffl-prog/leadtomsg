#!/usr/bin/env node
/**
 * LeadToWA MSG — single entry point (Node.js version)
 *
 * Usage:
 *   node run.js            →  start server (builds UI on first run)
 *   node run.js --build    →  force-rebuild UI then start
 *   node run.js --port 4000
 */
const { execSync, spawn } = require('child_process')
const path = require('path')
const fs = require('fs')
const net = require('net')

const ROOT = __dirname
const UI_DIR = path.join(ROOT, 'ui')
const WWW_DIR = path.join(ROOT, 'www')

function run(cmd, cwd = ROOT) {
  execSync(cmd, { cwd, stdio: 'inherit', shell: true })
}

function buildUI(force = false) {
  if (!force && fs.existsSync(path.join(WWW_DIR, 'index.html'))) return
  console.log('─'.repeat(50))
  console.log('Building UI...')
  console.log('─'.repeat(50))
  if (!fs.existsSync(path.join(UI_DIR, 'node_modules'))) {
    console.log('Installing npm packages (first time only)...')
    run('npm install', UI_DIR)
  }
  run('npm run build', UI_DIR)
  console.log('UI built →', WWW_DIR)
}

function portFree(port) {
  return new Promise(resolve => {
    const s = net.createServer()
    s.once('error', () => resolve(false))
    s.once('listening', () => { s.close(); resolve(true) })
    s.listen(port)
  })
}

async function findFreePort(preferred = 3000) {
  for (const p of [preferred, 3001, 4000, 5000, 5001, 8080, 8888]) {
    if (await portFree(p)) return p
  }
  return preferred
}

async function startServer(port) {
  port = port || await findFreePort(3000)
  console.log('─'.repeat(50))
  console.log(`  LeadToWA MSG  →  http://localhost:${port}`)
  console.log('─'.repeat(50))
  // Memory flags: cap heap at 380MB to stay safe under 500MB total RSS
  const child = spawn('node', [
    '--experimental-sqlite',
    '--max-old-space-size=380',
    '--optimize-for-size',
    'server.js',
  ], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port) },
    stdio: 'inherit',
    shell: false,
  })
  child.on('exit', code => process.exit(code || 0))
}

// ── Parse args ────────────────────────────────────────────────────────────────
const args = process.argv.slice(2)
const forceBuild = args.includes('--build')
const portIdx = args.indexOf('--port')
const portArg = portIdx !== -1 ? parseInt(args[portIdx + 1]) : null

buildUI(forceBuild);
(async () => { await startServer(portArg) })()
