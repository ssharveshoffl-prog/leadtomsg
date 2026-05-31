const router = require('express').Router()
const { db } = require('../database/db')
const { v4: uuidv4 } = require('uuid')

const parse = p => ({ ...p, specifications: JSON.parse(p.specifications || '{}'), is_active: !!p.is_active })

router.get('/', (req, res) => {
  const { category, active_only, skip = 0, limit = 200 } = req.query
  let q = 'SELECT * FROM products WHERE 1=1'
  const params = []
  if (category) { q += ' AND category LIKE ?'; params.push(`%${category}%`) }
  if (active_only === 'true') { q += ' AND is_active=1' }
  const total = db.prepare(q.replace('SELECT *', 'SELECT COUNT(*) as n')).get(...params).n
  const products = db.prepare(q + ' ORDER BY name LIMIT ? OFFSET ?').all(...params, Number(limit), Number(skip))
  const categories = [...new Set(db.prepare('SELECT DISTINCT category FROM products').all().map(r => r.category))].sort()
  res.json({ total, products: products.map(parse), categories })
})

router.get('/categories', (req, res) => {
  const cats = db.prepare('SELECT DISTINCT category FROM products ORDER BY category').all().map(r => r.category)
  res.json({ categories: cats })
})

router.get('/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id)
  if (!p) return res.status(404).json({ detail: 'Product not found' })
  res.json(parse(p))
})

router.post('/', (req, res) => {
  const { name, category, description, specifications, price, unit, image_url } = req.body
  if (!name || !category) return res.status(422).json({ detail: 'name and category required' })
  const pid = `PROD-${uuidv4().slice(0,8).toUpperCase()}`
  const r = db.prepare(`INSERT INTO products (product_id, name, category, description, specifications, price, unit, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(pid, name, category, description || '', JSON.stringify(specifications || {}), price || 0, unit || 'piece', image_url || '')
  res.json(parse(db.prepare('SELECT * FROM products WHERE id=?').get(r.lastInsertRowid)))
})

router.put('/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id)
  if (!p) return res.status(404).json({ detail: 'Product not found' })
  const { name, category, description, specifications, price, unit, image_url, is_active } = req.body
  db.prepare(`UPDATE products SET name=COALESCE(?,name), category=COALESCE(?,category), description=COALESCE(?,description), specifications=COALESCE(?,specifications), price=COALESCE(?,price), unit=COALESCE(?,unit), image_url=COALESCE(?,image_url), is_active=COALESCE(?,is_active), updated_at=datetime('now') WHERE id=?`)
    .run(name||null, category||null, description||null, specifications ? JSON.stringify(specifications) : null, price||null, unit||null, image_url||null, is_active!=null ? (is_active?1:0) : null, req.params.id)
  res.json(parse(db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id)))
})

router.delete('/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id)
  if (!p) return res.status(404).json({ detail: 'Product not found' })
  db.prepare('DELETE FROM products WHERE id=?').run(req.params.id)
  res.json({ message: 'Product deleted' })
})

router.patch('/:id/toggle', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id)
  if (!p) return res.status(404).json({ detail: 'Product not found' })
  const newActive = p.is_active ? 0 : 1
  db.prepare('UPDATE products SET is_active=? WHERE id=?').run(newActive, req.params.id)
  res.json({ id: p.id, is_active: !!newActive })
})

module.exports = router
