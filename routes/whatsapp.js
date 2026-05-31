const router = require('express').Router()
const { db } = require('../database/db')
const { sendWhatsAppMessage, sendFollowup, buildInitialMessage, buildFollowupMessage } = require('../services/whatsappService')
const { getStatus, getQR, disconnect, initClient, getSendStats } = require('../services/whatsappClient')

// ── WhatsApp connection status & QR ──────────────────────────────────────────
router.get('/status', (req, res) => res.json({ ...getStatus(), ...getSendStats() }))

router.get('/qr', (req, res) => {
  const qr = getQR()
  if (!qr) return res.status(404).json({ detail: 'No QR code available' })
  res.json({ qr })
})

router.post('/disconnect', async (req, res) => {
  await disconnect()
  setTimeout(initClient, 1000)
  res.json({ message: 'Disconnecting and restarting...' })
})

// ── Message sending ───────────────────────────────────────────────────────────
router.post('/send/:leadId', async (req, res) => {
  const lead = db.prepare('SELECT * FROM leads WHERE id=?').get(req.params.leadId)
  if (!lead) return res.status(404).json({ detail: 'Lead not found' })
  const quotation = db.prepare('SELECT * FROM quotations WHERE lead_id=? ORDER BY id DESC LIMIT 1').get(lead.id)
  if (!quotation) return res.status(400).json({ detail: 'No quotation found. Process lead first.' })
  const log = await sendWhatsAppMessage(lead, quotation)
  res.json({ message_log_id: log.id, status: log.status, wa_message_id: log.wa_message_id, error: log.error_message })
})

router.post('/followup/:leadId', async (req, res) => {
  try {
    const log = await sendFollowup(req.params.leadId)
    res.json({ message_log_id: log.id, status: log.status, error: log.error_message })
  } catch (e) {
    res.status(404).json({ detail: e.message })
  }
})

router.post('/retry/:logId', async (req, res) => {
  const log = db.prepare('SELECT * FROM message_logs WHERE id=?').get(req.params.logId)
  if (!log) return res.status(404).json({ detail: 'Log not found' })
  const lead = db.prepare('SELECT * FROM leads WHERE id=?').get(log.lead_id)
  const quotation = db.prepare('SELECT * FROM quotations WHERE id=?').get(log.quotation_id)
  db.prepare('UPDATE message_logs SET retry_count=retry_count+1, status=?, error_message=NULL WHERE id=?').run('pending', log.id)
  const updated = await sendWhatsAppMessage(lead, quotation)
  res.json({ message_log_id: updated.id, status: updated.status, retry_count: updated.retry_count, error: updated.error_message })
})

router.get('/preview/:leadId', (req, res) => {
  const lead = db.prepare('SELECT * FROM leads WHERE id=?').get(req.params.leadId)
  if (!lead) return res.status(404).json({ detail: 'Lead not found' })
  const quotation = db.prepare('SELECT * FROM quotations WHERE lead_id=? ORDER BY id DESC LIMIT 1').get(lead.id)
  if (!quotation) return res.status(400).json({ detail: 'No quotation found for this lead.' })
  quotation.items = typeof quotation.items === 'string' ? JSON.parse(quotation.items) : quotation.items
  res.json({ initial_message: buildInitialMessage(lead, quotation), followup_message: buildFollowupMessage(lead, quotation) })
})

// Meta webhook verification
router.get('/webhook', (req, res) => {
  const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query
  const VERIFY = process.env.WA_WEBHOOK_VERIFY_TOKEN || 'leadtowamsg_webhook_token'
  if (mode === 'subscribe' && token === VERIFY) return res.send(challenge)
  res.sendStatus(403)
})

// Delivery receipts
router.post('/webhook', (req, res) => {
  try {
    for (const entry of req.body?.entry || []) {
      for (const change of entry?.changes || []) {
        for (const status of change?.value?.statuses || []) {
          const log = db.prepare('SELECT * FROM message_logs WHERE wa_message_id=?').get(status.id)
          if (log) {
            if (['delivered','read'].includes(status.status)) db.prepare("UPDATE message_logs SET status='sent' WHERE id=?").run(log.id)
            else if (status.status === 'failed') db.prepare("UPDATE message_logs SET status='failed', error_message=? WHERE id=?").run(status.errors?.[0]?.title || 'Delivery failed', log.id)
          }
        }
      }
    }
  } catch (e) { console.error('Webhook error:', e.message) }
  res.json({ status: 'ok' })
})

module.exports = router
