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

async function sendMessage(phone, text) {
  if (_status !== 'ready' || !client) {
    throw new Error('WhatsApp not connected. Scan the QR code in Settings → WhatsApp Connection.')
  }
  // Format: strip non-digits, append @c.us
  const digits = phone.replace(/\D/g, '')
  const chatId = digits + '@c.us'
  await client.sendMessage(chatId, text)
}

async function disconnect() {
  if (client) {
    try { await client.destroy() } catch {}
    client = null
  }
  _status = 'disconnected'
  _qrDataUrl = null
}

module.exports = { initClient, sendMessage, getStatus, getQR, disconnect }
