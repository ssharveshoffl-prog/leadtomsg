/**
 * Baileys-based WhatsApp client.
 * No Chromium. ~40MB RAM instead of ~300MB.
 * Auth stored as small JSON files in wa-auth/ (~80KB total).
 */
const QRCode  = require('qrcode')
const pino    = require('pino')
const path    = require('path')
const fs      = require('fs')

const AUTH_DIR    = path.join(__dirname, '..', 'wa-auth')
const HOUR_LIMIT  = 20
const SAFE_BATCH  = 5
const MIN_DELAY   = 8_000   // 8s minimum gap between sends

let sock          = null
let _status       = 'disconnected'   // disconnected | loading | qr | ready
let _qrDataUrl    = null
let _reconnecting = false

let _lastSentAt   = 0
let _sentThisHour = 0
let _hourResetAt  = Date.now()

// Minimal silent logger — Baileys needs a pino-compatible object
const logger = pino({ level: 'silent' })

// ── Load ESM Baileys once ─────────────────────────────────────────────────────
let _baileys = null
async function loadBaileys() {
  if (_baileys) return _baileys
  const B = await import('@whiskeysockets/baileys')
  const { Boom } = await import('@hapi/boom')
  _baileys = { ...B, Boom }
  return _baileys
}

// ── Connect ───────────────────────────────────────────────────────────────────
async function initClient() {
  if (_reconnecting) return
  _reconnecting = true
  _status = 'loading'

  try {
    fs.mkdirSync(AUTH_DIR, { recursive: true })

    const {
      default: makeWASocket,
      DisconnectReason,
      useMultiFileAuthState,
      Boom,
    } = await loadBaileys()

    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR)

    sock = makeWASocket({
      auth: state,
      logger,
      printQRInTerminal: false,
      browser: ['LeadToWA', 'Desktop', '3.0'],
      connectTimeoutMs:      60_000,
      defaultQueryTimeoutMs: 30_000,
      keepAliveIntervalMs:   30_000,
      // Memory savers
      markOnlineOnConnect:           false,
      generateHighQualityLinkPreview: false,
      syncFullHistory:               false,
      fireInitQueries:               false,
    })

    sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
      if (qr) {
        _status = 'qr'
        try { _qrDataUrl = await QRCode.toDataURL(qr, { width: 256 }) }
        catch { _qrDataUrl = null }
        console.log('[WA] QR ready — open Settings to scan')
      }

      if (connection === 'close') {
        _status = 'disconnected'
        _qrDataUrl = null
        sock = null
        _reconnecting = false

        const code = lastDisconnect?.error instanceof Boom
          ? lastDisconnect.error.output.statusCode
          : null

        if (code === DisconnectReason.loggedOut) {
          console.log('[WA] Logged out — wiping session, fresh QR next')
          fs.rmSync(AUTH_DIR, { recursive: true, force: true })
          setTimeout(initClient, 1_000)
        } else {
          console.log(`[WA] Disconnected (code ${code}) — reconnecting in 5s`)
          setTimeout(initClient, 5_000)
        }
      }

      if (connection === 'open') {
        _status = 'ready'
        _qrDataUrl = null
        _reconnecting = false
        console.log('[WA] Connected and ready!')
      }
    })

    sock.ev.on('creds.update', saveCreds)

  } catch (e) {
    console.error('[WA] Init error:', e.message)
    _status = 'disconnected'
    _reconnecting = false
    setTimeout(initClient, 10_000)
  }
}

// ── Send ──────────────────────────────────────────────────────────────────────
function _resetHourIfNeeded() {
  if (Date.now() - _hourResetAt > 3_600_000) {
    _sentThisHour = 0
    _hourResetAt  = Date.now()
  }
}

async function sendMessage(phone, text) {
  if (_status !== 'ready' || !sock) {
    throw new Error('WhatsApp not connected. Scan the QR code in Settings → WhatsApp Connection.')
  }

  _resetHourIfNeeded()
  if (_sentThisHour >= HOUR_LIMIT) {
    throw new Error(`Hourly limit (${HOUR_LIMIT}) reached. Wait before sending more to protect your number.`)
  }

  // Enforce min gap
  const gap = Date.now() - _lastSentAt
  if (gap < MIN_DELAY) await new Promise(r => setTimeout(r, MIN_DELAY - gap))

  // Baileys JID format: digits@s.whatsapp.net
  const jid = phone.replace(/\D/g, '') + '@s.whatsapp.net'
  await sock.sendMessage(jid, { text })

  _lastSentAt = Date.now()
  _sentThisHour++
  console.log(`[WA] Sent → ${phone} (${_sentThisHour}/${HOUR_LIMIT} this hour)`)
}

async function disconnect() {
  if (sock) {
    try { await sock.logout() } catch {}
    sock = null
  }
  _status = 'disconnected'
  _qrDataUrl = null
  fs.rmSync(AUTH_DIR, { recursive: true, force: true })
}

function getStatus() {
  return { status: _status, hasQR: !!_qrDataUrl }
}

function getQR() { return _qrDataUrl }

function getSendStats() {
  _resetHourIfNeeded()
  return { sentThisHour: _sentThisHour, hourLimit: HOUR_LIMIT, safeBatchLimit: SAFE_BATCH }
}

module.exports = { initClient, sendMessage, getStatus, getQR, disconnect, getSendStats }
