const router = require('express').Router()
const multer = require('multer')
const { db } = require('../database/db')
const { validateLead, normalizePhone } = require('../services/validator')
const { parseCSV } = require('../services/csvParser')
const { matchProducts } = require('../services/productMatcher')
const { generateQuotation } = require('../services/quotationGenerator')
const { sendWhatsAppMessage } = require('../services/whatsappService')

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } })

function getLeadFull(id, req) {
  const lead = db.prepare('SELECT * FROM leads WHERE id=?').get(id)
  if (!lead) return null

  const quotation = db.prepare('SELECT * FROM quotations WHERE lead_id=? ORDER BY id DESC LIMIT 1').get(id)
  if (quotation) {
    quotation.items = typeof quotation.items === 'string' ? JSON.parse(quotation.items) : quotation.items
  }

  const lastMsg = db.prepare('SELECT * FROM message_logs WHERE lead_id=? ORDER BY id DESC LIMIT 1').get(id)

  return { ...lead, quotation: quotation || null, last_message: lastMsg || null }
}

// ── Process lead in background ────────────────────────────────────────────
async function processLead(leadId, req) {
  const lead = db.prepare('SELECT * FROM leads WHERE id=?').get(leadId)
  if (!lead) return

  try {
    const products = db.prepare('SELECT * FROM products WHERE is_active=1').all().map(p => ({
      ...p, specifications: JSON.parse(p.specifications || '{}')
    }))

    const matched = matchProducts(lead.product_category, products, 5)
    const baseUrl = `${req.protocol}://${req.get('host')}`
    const quotation = await generateQuotation(lead, matched.length ? matched : products.slice(0, 5), baseUrl)
    await sendWhatsAppMessage(lead, quotation)
  } catch (e) {
    console.error(`processLead ${leadId} error:`, e.message)
    db.prepare(`UPDATE leads SET status='failed' WHERE id=?`).run(leadId)
  }
}

// GET /api/leads
router.get('/', (req, res) => {
  const { status, skip = 0, limit = 100 } = req.query
  let query = 'SELECT * FROM leads'
  const params = []
  if (status) { query += ' WHERE status=?'; params.push(status) }
  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?'
  params.push(Number(limit), Number(skip))

  const leads = db.prepare(query).all(...params)
  const total = db.prepare(status ? 'SELECT COUNT(*) as n FROM leads WHERE status=?' : 'SELECT COUNT(*) as n FROM leads').get(...(status ? [status] : [])).n
  res.json({ total, leads: leads.map(l => getLeadFull(l.id, req)) })
})

// GET /api/leads/:id
router.get('/:id', (req, res) => {
  const lead = getLeadFull(req.params.id, req)
  if (!lead) return res.status(404).json({ detail: 'Lead not found' })
  res.json(lead)
})

// POST /api/leads
router.post('/', async (req, res) => {
  const data = req.body
  const { valid, errors } = validateLead(data)
  if (!valid) return res.status(422).json({ detail: errors })

  const phone = normalizePhone(data.phone)
  const result = db.prepare(`
    INSERT INTO leads (name, phone, email, product_category, notes, status)
    VALUES (?, ?, ?, ?, ?, 'pending')
  `).run(data.name.trim(), phone, data.email || null, data.product_category.trim(), data.notes || null)

  res.json({ message: 'Lead created and processing started', lead_id: result.lastInsertRowid })
  processLead(result.lastInsertRowid, req) // fire and forget
})

// POST /api/leads/upload-csv
const SAFE_BATCH = 5
router.post('/upload-csv', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ detail: 'No file uploaded' })
  let parsed
  try { parsed = parseCSV(req.file.buffer) }
  catch (e) { return res.status(400).json({ detail: e.message }) }

  const warned = parsed.valid.length > SAFE_BATCH
  const ids = []

  for (const data of parsed.valid) {
    const r = db.prepare(`INSERT INTO leads (name, phone, email, product_category, notes, status) VALUES (?, ?, ?, ?, ?, 'pending')`).run(data.name, data.phone, data.email || null, data.product_category, data.notes || null)
    ids.push(r.lastInsertRowid)
    processLead(r.lastInsertRowid, req)
  }

  res.json({
    created: ids.length,
    invalid_rows: parsed.invalid.length,
    lead_ids: ids,
    errors: parsed.invalid,
    warning: warned
      ? `⚠️ You uploaded ${parsed.valid.length} leads. WhatsApp may flag and ban your number for bulk messaging. We recommend sending to a maximum of ${SAFE_BATCH} people per session.`
      : null,
  })
})

// POST /api/leads/:id/retry
router.post('/:id/retry', async (req, res) => {
  const lead = db.prepare('SELECT * FROM leads WHERE id=?').get(req.params.id)
  if (!lead) return res.status(404).json({ detail: 'Lead not found' })
  db.prepare(`UPDATE leads SET status='pending' WHERE id=?`).run(lead.id)
  res.json({ message: 'Retry started', lead_id: lead.id })
  processLead(lead.id, req)
})

// DELETE /api/leads/:id
router.delete('/:id', (req, res) => {
  const lead = db.prepare('SELECT * FROM leads WHERE id=?').get(req.params.id)
  if (!lead) return res.status(404).json({ detail: 'Lead not found' })
  db.prepare('DELETE FROM leads WHERE id=?').run(req.params.id)
  res.json({ message: 'Lead deleted' })
})

module.exports = router
