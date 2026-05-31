const { DatabaseSync } = require('node:sqlite')
const path = require('path')
const fs = require('fs')

const DB_PATH = path.join(__dirname, '..', 'leadtowamsg.db')
const db = new DatabaseSync(DB_PATH)

db.exec('PRAGMA journal_mode = WAL')
db.exec('PRAGMA foreign_keys = ON')

db.exec(`
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  product_category TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT DEFAULT '',
  specifications TEXT DEFAULT '{}',
  price REAL DEFAULT 0,
  unit TEXT DEFAULT 'piece',
  image_url TEXT DEFAULT '',
  is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS quotations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id INTEGER NOT NULL,
  quotation_number TEXT UNIQUE,
  items TEXT NOT NULL DEFAULT '[]',
  gst_percent REAL DEFAULT 18,
  discount_percent REAL DEFAULT 0,
  currency TEXT DEFAULT 'INR',
  subtotal REAL DEFAULT 0,
  gst_amount REAL DEFAULT 0,
  discount_amount REAL DEFAULT 0,
  total REAL DEFAULT 0,
  pdf_path TEXT,
  pdf_url TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS message_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id INTEGER NOT NULL,
  quotation_id INTEGER,
  message_content TEXT,
  status TEXT DEFAULT 'pending',
  wa_message_id TEXT,
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,
  sent_at TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT UNIQUE NOT NULL,
  value TEXT,
  description TEXT,
  updated_at TEXT DEFAULT (datetime('now'))
);
`)

// ── Seed helpers ─────────────────────────────────────────────────────────────

function seedProducts() {
  const count = db.prepare('SELECT COUNT(*) as n FROM products').get().n
  if (count > 0) return
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'products.json'), 'utf8'))
  const insert = db.prepare(`
    INSERT OR IGNORE INTO products (product_id, name, category, description, specifications, price, unit, image_url, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
  `)
  db.exec('BEGIN')
  try {
    for (const p of data) {
      insert.run(p.product_id, p.name, p.category, p.description || '', JSON.stringify(p.specifications || {}), p.price || 0, p.unit || 'piece', p.image_url || '')
    }
    db.exec('COMMIT')
  } catch (e) { db.exec('ROLLBACK'); throw e }
  console.log(`Seeded ${data.length} products.`)
}

function seedSettings() {
  const defaults = [
    ['gst_percent', '18.0', 'GST percentage applied to all quotations'],
    ['discount_percent', '0.0', 'Default discount percentage'],
    ['currency', 'INR', 'Currency code (INR, USD, EUR, GBP)'],
    ['company_name', 'Your Company Name', 'Company name shown on PDFs and messages'],
    ['company_phone', '+91-XXXXXXXXXX', 'Contact phone number'],
    ['company_email', 'info@yourcompany.com', 'Contact email address'],
    ['company_address', 'Your Company Address, City, State', 'Company address for PDFs'],
    ['company_website', 'https://yourcompany.com', 'Company website URL'],
    ['wa_phone_number_id', '', 'Meta WhatsApp Phone Number ID'],
    ['wa_access_token', '', 'Meta WhatsApp Access Token'],
    ['follow_up_message',
      'Hi {name} 👋,\n\nJust following up on the quotation we sent for *{category}* products (Ref: {quotation_number}).\n\nYour quote of *{currency} {total}* is valid for 30 days.\n\n📄 View quotation: {pdf_url}\n\nLet us know if you have any questions!\n📞 {company_phone}\n\n— {company_name}',
      'Follow-up message template'],
  ]
  const upsert = db.prepare(`INSERT OR IGNORE INTO app_settings (key, value, description) VALUES (?, ?, ?)`)
  for (const [key, value, desc] of defaults) upsert.run(key, value, desc)
}

function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key)
  return (row && row.value) ? row.value : fallback
}

module.exports = { db, seedProducts, seedSettings, getSetting }
