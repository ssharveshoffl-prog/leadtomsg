const router = require('express').Router()
const { db } = require('../database/db')

router.get('/summary', (req, res) => {
  const total = db.prepare('SELECT COUNT(*) as n FROM leads').get().n
  const sent = db.prepare("SELECT COUNT(*) as n FROM leads WHERE status='sent'").get().n
  const failed = db.prepare("SELECT COUNT(*) as n FROM leads WHERE status='failed'").get().n
  const pending = db.prepare("SELECT COUNT(*) as n FROM leads WHERE status='pending'").get().n
  res.json({ total_leads: total, messages_sent: sent, failed, pending, success_rate: total ? Math.round(sent/total*1000)/10 : 0 })
})

router.get('/daily', (req, res) => {
  const days = parseInt(req.query.days || 7)
  const rows = db.prepare(`
    SELECT date(created_at) as date,
           COUNT(*) as total,
           SUM(CASE WHEN status='sent' THEN 1 ELSE 0 END) as sent,
           SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END) as failed
    FROM leads
    WHERE created_at >= datetime('now', '-${days} days')
    GROUP BY date(created_at)
    ORDER BY date(created_at)
  `).all()
  res.json({ daily: rows })
})

router.get('/by-category', (req, res) => {
  const rows = db.prepare(`
    SELECT product_category as category, COUNT(*) as total,
           SUM(CASE WHEN status='sent' THEN 1 ELSE 0 END) as sent
    FROM leads GROUP BY product_category ORDER BY total DESC
  `).all()
  res.json({ categories: rows })
})

router.get('/message-logs', (req, res) => {
  const { skip = 0, limit = 50 } = req.query
  const logs = db.prepare('SELECT * FROM message_logs ORDER BY created_at DESC LIMIT ? OFFSET ?').all(Number(limit), Number(skip))
  const total = db.prepare('SELECT COUNT(*) as n FROM message_logs').get().n
  res.json({ total, logs })
})

module.exports = router
