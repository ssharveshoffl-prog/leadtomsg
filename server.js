require('dotenv').config()
const express = require('express')
const cors = require('cors')
const path = require('path')
const fs = require('fs')
const { seedProducts, seedSettings } = require('./database/db')
const { initClient } = require('./services/whatsappClient')

// ── Seed DB + start WhatsApp client ─────────────────────────────────────────
seedProducts()
seedSettings()
initClient()  // boots Puppeteer + waits for QR scan / restores session
fs.mkdirSync(path.join(__dirname, 'static', 'pdfs'), { recursive: true })
fs.mkdirSync(path.join(__dirname, 'www'), { recursive: true })

const app = express()
app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true }))

// ── API routes ───────────────────────────────────────────────────────────────
app.use('/api/leads',      require('./routes/leads'))
app.use('/api/products',   require('./routes/products'))
app.use('/api/quotations', require('./routes/quotations'))
app.use('/api/whatsapp',   require('./routes/whatsapp'))
app.use('/api/analytics',  require('./routes/analytics'))
app.use('/api/settings',   require('./routes/settings'))

app.get('/health', (_, res) => res.json({ status: 'healthy' }))

// ── Generated PDFs ───────────────────────────────────────────────────────────
app.use('/static', express.static(path.join(__dirname, 'static')))

// ── React build assets (JS, CSS, icons) ─────────────────────────────────────
app.use(express.static(path.join(__dirname, 'www')))

// ── React SPA catch-all — serves index.html for all client-side routes ───────
const SPA = path.join(__dirname, 'www', 'index.html')
app.get('*', (req, res) => {
  if (fs.existsSync(SPA)) return res.sendFile(SPA)
  res.json({ message: 'Frontend not built. Run: node run.js --build' })
})

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000
app.listen(PORT, () => {
  console.log('─'.repeat(50))
  console.log(`  LeadToWA MSG  →  http://localhost:${PORT}`)
  console.log(`  API docs      →  http://localhost:${PORT}/health`)
  console.log('─'.repeat(50))
})
