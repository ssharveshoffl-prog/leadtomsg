const router = require('express').Router()
const { db } = require('../database/db')
const { generateQuotationPDF } = require('../services/pdfGenerator')
const path = require('path')
const fs = require('fs')

router.get('/:id', (req, res) => {
  const q = db.prepare('SELECT * FROM quotations WHERE id=?').get(req.params.id)
  if (!q) return res.status(404).json({ detail: 'Quotation not found' })
  q.items = JSON.parse(q.items || '[]')
  res.json(q)
})

router.get('/:id/pdf', (req, res) => {
  const q = db.prepare('SELECT * FROM quotations WHERE id=?').get(req.params.id)
  if (!q || !q.pdf_path || !fs.existsSync(q.pdf_path)) return res.status(404).json({ detail: 'PDF not found' })
  res.download(q.pdf_path, `${q.quotation_number}.pdf`)
})

router.post('/:leadId/regenerate', async (req, res) => {
  const lead = db.prepare('SELECT * FROM leads WHERE id=?').get(req.params.leadId)
  if (!lead) return res.status(404).json({ detail: 'Lead not found' })
  const q = db.prepare('SELECT * FROM quotations WHERE lead_id=? ORDER BY id DESC LIMIT 1').get(lead.id)
  if (!q) return res.status(404).json({ detail: 'No quotation found' })
  q.items = JSON.parse(q.items || '[]')
  try {
    const baseUrl = `${req.protocol}://${req.get('host')}`
    const { filepath, publicUrl } = await generateQuotationPDF(q, lead, baseUrl)
    db.prepare('UPDATE quotations SET pdf_path=?, pdf_url=? WHERE id=?').run(filepath, publicUrl, q.id)
    res.json({ message: 'PDF regenerated', pdf_url: publicUrl })
  } catch (e) {
    res.status(500).json({ detail: `PDF generation failed: ${e.message}` })
  }
})

module.exports = router
