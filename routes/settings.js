const router = require('express').Router()
const { db } = require('../database/db')

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM app_settings ORDER BY key').all()
  const result = {}
  rows.forEach(r => {
    let val = r.value
    if (r.key.includes('token') && val && val.length > 8) val = val.slice(0,6) + '****' + val.slice(-4)
    result[r.key] = { value: val, description: r.description }
  })
  res.json(result)
})

router.put('/', (req, res) => {
  const updated = []
  for (const [key, value] of Object.entries(req.body)) {
    if (value.includes('****')) continue  // skip masked tokens
    const exists = db.prepare('SELECT id FROM app_settings WHERE key=?').get(key)
    if (exists) db.prepare("UPDATE app_settings SET value=?, updated_at=datetime('now') WHERE key=?").run(value, key)
    else db.prepare('INSERT INTO app_settings (key, value) VALUES (?, ?)').run(key, value)
    updated.push(key)
  }
  res.json({ updated })
})

router.get('/pricing', (req, res) => {
  const get = key => db.prepare('SELECT value FROM app_settings WHERE key=?').get(key)?.value
  res.json({ gst_percent: parseFloat(get('gst_percent') || '18'), discount_percent: parseFloat(get('discount_percent') || '0'), currency: get('currency') || 'INR' })
})

router.put('/pricing', (req, res) => {
  const { gst_percent, discount_percent, currency } = req.query
  const upsert = (k, v) => {
    const e = db.prepare('SELECT id FROM app_settings WHERE key=?').get(k)
    if (e) db.prepare('UPDATE app_settings SET value=? WHERE key=?').run(String(v), k)
    else db.prepare('INSERT INTO app_settings (key, value) VALUES (?, ?)').run(k, String(v))
  }
  if (gst_percent != null) upsert('gst_percent', gst_percent)
  if (discount_percent != null) upsert('discount_percent', discount_percent)
  if (currency) upsert('currency', currency)
  res.json({ updated: Object.keys(req.query) })
})

module.exports = router
