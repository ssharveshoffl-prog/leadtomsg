const { parse } = require('csv-parse/sync')
const { validateLead, normalizePhone } = require('./validator')

function parseCSV(buffer) {
  const records = parse(buffer, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  })

  const valid = []
  const invalid = []

  records.forEach((row, idx) => {
    // Normalise column names to snake_case
    const data = {}
    for (const [k, v] of Object.entries(row)) {
      data[k.toLowerCase().replace(/\s+/g, '_')] = v
    }

    const { valid: ok, errors } = validateLead(data)
    if (ok) {
      data.phone = normalizePhone(data.phone)
      valid.push(data)
    } else {
      invalid.push({ row: idx + 2, data, errors })
    }
  })

  return { valid, invalid }
}

module.exports = { parseCSV }
