/**
 * Manages the whatsapp-web.js client lifecycle.
 * Exposes: status, QR code (data URL), sendMessage().
 * Call initClient() once on server start.
 */
const { Client, LocalAuth } = require('whatsapp-web.js')
const QRCode = require('qrcode')
const path = require('path')

let client = null
let _status = 'disconnected'   // disconnected | loading | qr | ready
let _qrDataUrl = null
let _reconnectTimer = null

function getStatus() { return { status: _status, hasQR: !!_qrDataUrl } }
function getQR()     { return _qrDataUrl }

function initClient() {
  if (_reconnectTimer) { clearTimeout(_reconnectTimer); _reconnectTimer = null }

  _status = 'loading'
  _qrDataUrl = null

  client = new Client({
    authStrategy: new LocalAuth({ dataPath: path.join(__dirname, '..', 'wa-session') }),
    puppeteer: {
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run',
        '--no-zygote',
      ],
    },
  })

  client.on('qr', async (qr) => {
    _status = 'qr'
    try { _qrDataUrl = await QRCode.toDataURL(qr, { width: 256 }) }
    catch { _qrDataUrl = null }
    console.log('[WA] QR code ready — scan in WhatsApp > Linked Devices')
  })

  client.on('authenticated', () => {
    _status = 'loading'
    _qrDataUrl = null
    console.log('[WA] Authenticated')
  })

  client.on('ready', () => {
    _status = 'ready'
    _qrDataUrl = null
    console.log('[WA] Connected and ready to send messages')
  })

  client.on('auth_failure', (msg) => {
    _status = 'disconnected'
    console.error('[WA] Auth failure:', msg)
    _reconnectTimer = setTimeout(initClient, 10_000)
  })

  client.on('disconnected', (reason) => {
    _status = 'disconnected'
    _qrDataUrl = null
    console.log('[WA] Disconnected:', reason)
    _reconnectTimer = setTimeout(initClient, 5_000)
  })

  client.initialize().catch((e) => {
    console.error('[WA] Init error:', e.message)
    _status = 'disconnected'
    _reconnectTimer = setTimeout(initClient, 10_000)
  })
}

// ── Rate-limit tracking ───────────────────────────────────────────────────────
const SAFE_BATCH_LIMIT = 5          // warn above this
const MIN_DELAY_MS     = 8_000      // minimum 8s between sends
const HOUR_LIMIT       = 20         // hard stop above this per hour

let _lastSentAt   = 0
let _sentThisHour = 0
let _hourResetAt  = Date.now()

function _resetHourIfNeeded() {
  if (Date.now() - _hourResetAt > 3_600_000) {
    _sentThisHour = 0
    _hourResetAt  = Date.now()
  }
}

async function sendMessage(phone, text) {
  if (_status !== 'ready' || !client) {
    throw new Error('WhatsApp not connected. Scan the QR code in Settings → WhatsApp Connection.')
  }

  _resetHourIfNeeded()
  if (_sentThisHour >= HOUR_LIMIT) {
    throw new Error(`⚠️ Hourly send limit (${HOUR_LIMIT}) reached. Wait before sending more to protect your number.`)
  }

  // Enforce minimum gap between sends
  const gap = Date.now() - _lastSentAt
  if (gap < MIN_DELAY_MS) {
    await new Promise(r => setTimeout(r, MIN_DELAY_MS - gap))
  }

  const digits = phone.replace(/\D/g, '')
  const chatId = digits + '@c.us'
  await client.sendMessage(chatId, text)

  _lastSentAt = Date.now()
  _sentThisHour++
  console.log(`[WA] Sent to ${digits} (${_sentThisHour}/${HOUR_LIMIT} this hour)`)
}

function getSendStats() {
  _resetHourIfNeeded()
  return { sentThisHour: _sentThisHour, hourLimit: HOUR_LIMIT, safeBatchLimit: SAFE_BATCH_LIMIT }
}

async function disconnect() {
  if (client) {
    try { await client.destroy() } catch {}
    client = null
  }
  _status = 'disconnected'
  _qrDataUrl = null
}

module.exports = { initClient, sendMessage, getStatus, getQR, disconnect, getSendStats }
