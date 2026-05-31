const { db, getSetting } = require('../database/db')
const { generateQuotationPDF } = require('./pdfGenerator')
const { v4: uuidv4 } = require('uuid')

function getPricingConfig() {
  return {
    gst: parseFloat(getSetting('gst_percent', '18.0')),
    discount: parseFloat(getSetting('discount_percent', '0.0')),
    currency: getSetting('currency', 'INR'),
  }
}

async function generateQuotation(lead, matchedProducts, baseUrl) {
  const pricing = getPricingConfig()

  const items = matchedProducts.map(p => {
    const unitPrice = parseFloat(p.price) || 0
    return {
      product_id: p.product_id || '',
      name: p.name,
      description: (p.description || '').slice(0, 120),
      qty: 1,
      unit: p.unit || 'piece',
      unit_price: unitPrice,
      total: unitPrice,
    }
  })

  const subtotal = items.reduce((s, i) => s + i.total, 0)
  const discountAmount = Math.round(subtotal * pricing.discount / 100 * 100) / 100
  const taxable = subtotal - discountAmount
  const gstAmount = Math.round(taxable * pricing.gst / 100 * 100) / 100
  const total = Math.round((taxable + gstAmount) * 100) / 100

  const qNumber = `QT-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${uuidv4().slice(0,6).toUpperCase()}`

  const result = db.prepare(`
    INSERT INTO quotations (lead_id, quotation_number, items, gst_percent, discount_percent, currency, subtotal, gst_amount, discount_amount, total)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(lead.id, qNumber, JSON.stringify(items), pricing.gst, pricing.discount, pricing.currency,
         Math.round(subtotal * 100) / 100, gstAmount, discountAmount, total)

  const quotation = db.prepare('SELECT * FROM quotations WHERE id=?').get(result.lastInsertRowid)

  // Generate PDF
  try {
    const { filepath, publicUrl } = await generateQuotationPDF(quotation, lead, baseUrl)
    db.prepare('UPDATE quotations SET pdf_path=?, pdf_url=? WHERE id=?').run(filepath, publicUrl, quotation.id)
    quotation.pdf_path = filepath
    quotation.pdf_url = publicUrl
  } catch (e) {
    console.error('PDF generation error:', e.message)
  }

  return quotation
}

module.exports = { generateQuotation }
