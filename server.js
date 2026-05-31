require('dotenv').config()
const express    = require('express')
const helmet     = require('helmet')
const compression = require('compression')
const morgan     = require('morgan')
const cors       = require('cors')
const rateLimit  = require('express-rate-limit')
const path       = require('path')
const fs         = require('fs')
const { seedProducts, seedSettings } = require('./database/db')
const { initClient } = require('./services/whatsappClient')

// ── Bootstrap ────────────────────────────────────────────────────────────────
fs.mkdirSync(path.join(__dirname, 'static', 'pdfs'), { recursive: true })
fs.mkdirSync(path.join(__dirname, 'www'), { recursive: true })
seedProducts()
seedSettings()
initClient()

// ── App ──────────────────────────────────────────────────────────────────────
const app = express()

app.use(helmet({ contentSecurityPolicy: false }))   // security headers
app.use(compression())                               // gzip responses
app.use(morgan('[:date[iso]] :method :url :status :response-time ms'))
app.use(cors({ origin: '*' }))
app.use(express.json({ limit: '5mb' }))
app.use(express.urlencoded({ extended: true, limit: '5mb' }))

// ── Rate limiting ─────────────────────────────────────────────────────────────
// General API: 120 req / 1 min per IP
app.use('/api', rateLimit({
  windowMs: 60_000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { detail: 'Too many requests — please slow down.' },
}))

// WhatsApp send: max 5 sends per 10 minutes (protect number)
app.use('/api/whatsapp/send', rateLimit({
  windowMs: 10 * 60_000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { detail: '⚠️ WhatsApp send limit reached. Max 5 messages per 10 minutes to protect your number from being banned. Please wait before sending more.' },
}))

// ── API routes ────────────────────────────────────────────────────────────────
app.use('/api/leads',      require('./routes/leads'))
app.use('/api/products',   require('./routes/products'))
app.use('/api/quotations', require('./routes/quotations'))
app.use('/api/whatsapp',   require('./routes/whatsapp'))
app.use('/api/analytics',  require('./routes/analytics'))
app.use('/api/settings',   require('./routes/settings'))

app.get('/health', (_, res) => res.json({
  status: 'healthy',
  uptime: Math.floor(process.uptime()),
  memory: `${Math.round(process.memoryUsage().rss / 1024 / 1024)}MB`,
  node: process.version,
}))

// ── Static files ──────────────────────────────────────────────────────────────
app.use('/static', express.static(path.join(__dirname, 'static'), { maxAge: '1d' }))
app.use(express.static(path.join(__dirname, 'www'), { maxAge: '7d' }))

// ── SPA catch-all ─────────────────────────────────────────────────────────────
const SPA = path.join(__dirname, 'www', 'index.html')
app.get('*', (req, res) => {
  if (fs.existsSync(SPA)) return res.sendFile(SPA)
  res.json({ message: 'Frontend not built. Run: node run.js --build' })
})

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(`[ERROR] ${req.method} ${req.url}:`, err.message)
  res.status(err.status || 500).json({ detail: err.message || 'Internal server error' })
})

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000
const server = app.listen(PORT, () => {
  console.log('─'.repeat(50))
  console.log(`  LeadToWA MSG  →  http://localhost:${PORT}`)
  console.log('─'.repeat(50))
})

// ── Graceful shutdown ─────────────────────────────────────────────────────────
const shutdown = (signal) => {
  console.log(`\n[${signal}] Shutting down gracefully...`)
  server.close(() => {
    console.log('Server closed.')
    process.exit(0)
  })
  setTimeout(() => process.exit(1), 10_000)
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT',  () => shutdown('SIGINT'))
