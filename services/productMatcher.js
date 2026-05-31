const Fuse = require('fuse.js')

function matchProducts(category, products, topN = 5) {
  if (!products.length) return []

  const active = products.filter(p => p.is_active !== 0 && p.is_active !== false)
  const cat = category.trim().toLowerCase()
  const seen = new Set()
  const results = []

  const add = (p) => {
    const key = p.product_id || p.name
    if (!seen.has(key)) { seen.add(key); results.push(p) }
  }

  // 1. Exact category match
  active.filter(p => p.category.toLowerCase() === cat).forEach(add)

  // 2. Fuse.js fuzzy match to fill up to topN
  if (results.length < topN) {
    const remaining = active.filter(p => !seen.has(p.product_id || p.name))
    const fuse = new Fuse(remaining, {
      keys: [
        { name: 'category', weight: 0.6 },
        { name: 'name', weight: 0.3 },
        { name: 'description', weight: 0.1 },
      ],
      threshold: 0.5,
      includeScore: true,
    })
    fuse.search(category).forEach(({ item }) => {
      if (results.length < topN) add(item)
    })
  }

  // 3. Fill any remaining slots with highest-priced products
  if (results.length < topN) {
    active
      .filter(p => !seen.has(p.product_id || p.name))
      .sort((a, b) => b.price - a.price)
      .slice(0, topN - results.length)
      .forEach(add)
  }

  return results.slice(0, topN)
}

module.exports = { matchProducts }
