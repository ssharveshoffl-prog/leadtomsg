const PDFDocument = require('pdfkit')
const fs = require('fs')
const path = require('path')
const { getSetting } = require('../database/db')

const SYM = { INR: '₹', USD: '$', EUR: '€', GBP: '£' }
const PRIMARY = '#1E3A5F'
const ACCENT = '#2E86AB'
const GRAY = '#6B7280'
const LIGHT = '#F5F7FA'

function currencySym(c) { return SYM[c] || c }

function generateQuotationPDF(quotation, lead, baseUrl) {
  return new Promise((resolve, reject) => {
    const pdfDir = path.join(__dirname, '..', 'static', 'pdfs')
    fs.mkdirSync(pdfDir, { recursive: true })
    const filename = `${quotation.quotation_number}.pdf`
    const filepath = path.join(pdfDir, filename)
    const publicUrl = `${baseUrl}/static/pdfs/${filename}`

    const company = {
      name: getSetting('company_name', 'Your Company Name'),
      email: getSetting('company_email', 'info@yourcompany.com'),
      phone: getSetting('company_phone', '+91-XXXXXXXXXX'),
      address: getSetting('company_address', 'Your Address'),
      website: getSetting('company_website', 'https://yourcompany.com'),
    }

    const doc = new PDFDocument({ size: 'A4', margin: 40 })
    const stream = fs.createWriteStream(filepath)
    doc.pipe(stream)

    const sym = currencySym(quotation.currency)
    const items = typeof quotation.items === 'string' ? JSON.parse(quotation.items) : quotation.items
    const pageW = doc.page.width - 80  // content width

    // ── Header bar ────────────────────────────────────────────────────────
    doc.rect(40, 40, pageW, 55).fill(PRIMARY)
    doc.fillColor('white').font('Helvetica-Bold').fontSize(18)
       .text(company.name, 55, 52, { width: pageW / 2 })
    doc.fontSize(10).font('Helvetica')
       .text('QUOTATION', 40, 57, { width: pageW - 15, align: 'right' })
    doc.fontSize(8).text(`Ref: ${quotation.quotation_number}`, 40, 71, { width: pageW - 15, align: 'right' })

    // ── Company sub-header ────────────────────────────────────────────────
    doc.fillColor(GRAY).fontSize(8).font('Helvetica')
       .text(`${company.address}  |  ${company.email}  |  ${company.phone}  |  ${company.website}`, 40, 102, { width: pageW, align: 'center' })
    doc.moveTo(40, 115).lineTo(40 + pageW, 115).strokeColor(ACCENT).lineWidth(1).stroke()

    // ── Bill-to / Date ────────────────────────────────────────────────────
    const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    doc.fillColor('#111').font('Helvetica-Bold').fontSize(9).text('Bill To:', 40, 125)
    doc.font('Helvetica').fontSize(9).fillColor('#333')
       .text(lead.name, 40, 138)
       .text(lead.phone, 40, 151)
    if (lead.email) doc.text(lead.email, 40, 164)

    doc.font('Helvetica-Bold').fontSize(9).fillColor('#111')
       .text(`Date: ${today}`, 40, 125, { width: pageW, align: 'right' })
       .text(`Category: ${lead.product_category}`, 40, 138, { width: pageW, align: 'right' })

    // ── Table header ──────────────────────────────────────────────────────
    const tableTop = 190
    const cols = [20, 180, 30, 40, 65, 65]  // widths: #, Product, Qty, Unit, Unit Price, Total
    const colX = cols.reduce((acc, w, i) => { acc.push(i === 0 ? 40 : acc[i - 1] + cols[i - 1]); return acc }, [])

    doc.rect(40, tableTop, pageW, 18).fill(PRIMARY)
    doc.fillColor('white').font('Helvetica-Bold').fontSize(8)
    const headers = ['#', 'Product', 'Qty', 'Unit', `Price(${sym})`, `Total(${sym})`]
    headers.forEach((h, i) => doc.text(h, colX[i] + 3, tableTop + 5, { width: cols[i] - 3, align: i >= 4 ? 'right' : 'left' }))

    // ── Table rows ────────────────────────────────────────────────────────
    let y = tableTop + 18
    items.forEach((item, idx) => {
      const rowH = 30
      if (idx % 2 === 0) doc.rect(40, y, pageW, rowH).fill(LIGHT)
      doc.fillColor('#333').font('Helvetica-Bold').fontSize(8)
         .text(String(idx + 1), colX[0] + 3, y + 5, { width: cols[0] - 3 })
      doc.font('Helvetica-Bold').text(item.name || '', colX[1] + 3, y + 4, { width: cols[1] - 6 })
      doc.font('Helvetica').fontSize(7).fillColor(GRAY)
         .text((item.description || '').slice(0, 55), colX[1] + 3, y + 16, { width: cols[1] - 6 })
      doc.fontSize(8).fillColor('#333')
         .text(String(item.qty || 1), colX[2] + 3, y + 11, { width: cols[2] - 3, align: 'center' })
         .text(item.unit || 'pc', colX[3] + 3, y + 11, { width: cols[3] - 3, align: 'center' })
         .text(`${sym}${Number(item.unit_price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, colX[4] + 3, y + 11, { width: cols[4] - 6, align: 'right' })
         .text(`${sym}${Number(item.total).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, colX[5] + 3, y + 11, { width: cols[5] - 6, align: 'right' })
      doc.rect(40, y, pageW, rowH).strokeColor('#E5E7EB').lineWidth(0.3).stroke()
      y += rowH
    })

    // ── Totals ────────────────────────────────────────────────────────────
    y += 8
    const totals = [
      [`Subtotal`, `${sym}${Number(quotation.subtotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
    ]
    if (quotation.discount_percent > 0) {
      totals.push([`Discount (${quotation.discount_percent}%)`, `-${sym}${Number(quotation.discount_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`])
    }
    totals.push([`GST (${quotation.gst_percent}%)`, `${sym}${Number(quotation.gst_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`])

    totals.forEach(([label, value]) => {
      doc.font('Helvetica').fontSize(9).fillColor(GRAY).text(label, 40, y, { width: pageW - 5, align: 'right' })
      doc.fillColor('#333').text(`  ${value}`, 40, y, { width: pageW, align: 'right' })
      y += 16
    })

    // Grand total box
    doc.rect(40 + pageW - 170, y, 170, 22).fill(PRIMARY)
    doc.fillColor('white').font('Helvetica-Bold').fontSize(11)
       .text(`TOTAL   ${sym}${Number(quotation.total).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
             40 + pageW - 165, y + 5, { width: 160, align: 'right' })

    // ── Footer ────────────────────────────────────────────────────────────
    y += 35
    doc.moveTo(40, y).lineTo(40 + pageW, y).strokeColor('#E5E7EB').lineWidth(0.5).stroke()
    doc.fontSize(7).fillColor(GRAY).font('Helvetica')
       .text(`This is a computer-generated quotation. Prices are valid for 30 days. For queries: ${company.email}`,
             40, y + 6, { width: pageW, align: 'center' })

    doc.end()
    stream.on('finish', () => resolve({ filepath, publicUrl }))
    stream.on('error', reject)
  })
}

module.exports = { generateQuotationPDF }
