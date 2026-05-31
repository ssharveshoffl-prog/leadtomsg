const { sendMessage: waSend } = require('./whatsappClient')
const { db, getSetting } = require('../database/db')

const SYM = { INR: '₹', USD: '$', EUR: '€', GBP: '£' }

function sym(currency) { return SYM[currency] || currency }

function buildInitialMessage(lead, quotation) {
  const items = typeof quotation.items === 'string' ? JSON.parse(quotation.items) : quotation.items
  const s = sym(quotation.currency)
  const companyName = getSetting('company_name', 'Your Company Name')
  const companyPhone = getSetting('company_phone', '+91-XXXXXXXXXX')
  const companyEmail = getSetting('company_email', 'info@yourcompany.com')

  const productLines = items.slice(0, 5).map((item, i) =>
    `  ${i + 1}. *${item.name}*\n     ${s}${Number(item.unit_price).toLocaleString('en-IN')}/${item.unit || 'pc'} — ${(item.description || '').slice(0, 60)}${(item.description || '').length > 60 ? '…' : ''}`
  ).join('\n')

  const discountLine = quotation.discount_percent > 0
    ? `  • Discount (${quotation.discount_percent}%): -${s}${Number(quotation.discount_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}\n`
    : ''

  return (
    `Hi ${lead.name} 👋\n\n` +
    `Thank you for your interest in *${lead.product_category}* products!\n\n` +
    `Based on your requirements, here are our top recommendations:\n\n` +
    `${productLines}\n\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `📋 *Quotation Summary* (Ref: ${quotation.quotation_number})\n` +
    `  • Subtotal:  ${s}${Number(quotation.subtotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}\n` +
    discountLine +
    `  • GST (${quotation.gst_percent}%): ${s}${Number(quotation.gst_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}\n` +
    `  • *Grand Total: ${s}${Number(quotation.total).toLocaleString('en-IN', { minimumFractionDigits: 2 })}*\n` +
    `━━━━━━━━━━━━━━━━━━━━\n\n` +
    `📄 *Download your detailed quotation:*\n${quotation.pdf_url || '[PDF URL]'}\n\n` +
    `To place your order or for any queries:\n` +
    `📞 ${companyPhone}\n` +
    `✉️ ${companyEmail}\n\n` +
    `Looking forward to serving you!\n— *${companyName}*`
  )
}

function buildFollowupMessage(lead, quotation) {
  const template = getSetting('follow_up_message',
    'Hi {name} 👋,\n\nJust following up on the quotation (Ref: {quotation_number}).\nYour quote of *{currency} {total}* is valid for 30 days.\n📄 {pdf_url}\n— {company_name}'
  )
  const s = sym(quotation.currency)
  return template
    .replace(/{name}/g, lead.name)
    .replace(/{category}/g, lead.product_category)
    .replace(/{quotation_number}/g, quotation.quotation_number)
    .replace(/{currency}/g, s)
    .replace(/{total}/g, Number(quotation.total).toLocaleString('en-IN', { minimumFractionDigits: 2 }))
    .replace(/{pdf_url}/g, quotation.pdf_url || '')
    .replace(/{company_name}/g, getSetting('company_name', 'Your Company'))
    .replace(/{company_phone}/g, getSetting('company_phone', ''))
}

async function sendWhatsAppMessage(lead, quotation) {
  const text = buildInitialMessage(lead, quotation)
  const log = db.prepare(`INSERT INTO message_logs (lead_id, quotation_id, message_content, status) VALUES (?, ?, ?, 'pending')`).run(lead.id, quotation.id, text)
  const logId = log.lastInsertRowid

  try {
    await waSend(lead.phone, text)
    db.prepare(`UPDATE message_logs SET status='sent', sent_at=datetime('now') WHERE id=?`).run(logId)
    db.prepare(`UPDATE leads SET status='sent' WHERE id=?`).run(lead.id)
  } catch (err) {
    db.prepare(`UPDATE message_logs SET status='failed', error_message=? WHERE id=?`).run(err.message, logId)
    db.prepare(`UPDATE leads SET status='failed' WHERE id=?`).run(lead.id)
  }
  return db.prepare('SELECT * FROM message_logs WHERE id=?').get(logId)
}

async function sendFollowup(leadId) {
  const lead = db.prepare('SELECT * FROM leads WHERE id=?').get(leadId)
  if (!lead) throw new Error(`Lead ${leadId} not found`)
  const quotation = db.prepare('SELECT * FROM quotations WHERE lead_id=? ORDER BY id DESC LIMIT 1').get(leadId)
  if (!quotation) throw new Error(`No quotation for lead ${leadId}`)

  const text = buildFollowupMessage(lead, quotation)
  const log = db.prepare(`INSERT INTO message_logs (lead_id, quotation_id, message_content, status) VALUES (?, ?, ?, 'pending')`).run(lead.id, quotation.id, text)
  const logId = log.lastInsertRowid

  try {
    await waSend(lead.phone, text)
    db.prepare(`UPDATE message_logs SET status='sent', sent_at=datetime('now') WHERE id=?`).run(logId)
  } catch (err) {
    db.prepare(`UPDATE message_logs SET status='failed', error_message=? WHERE id=?`).run(err.message, logId)
  }
  return db.prepare('SELECT * FROM message_logs WHERE id=?').get(logId)
}

module.exports = { sendWhatsAppMessage, sendFollowup, buildInitialMessage, buildFollowupMessage }
