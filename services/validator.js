const { parsePhoneNumberFromString } = require('libphonenumber-js')

function normalizePhone(phone, region = 'IN') {
  try {
    const parsed = parsePhoneNumberFromString(phone, region)
    if (parsed && parsed.isValid()) return parsed.format('E.164')
    return null
  } catch { return null }
}

function validateEmail(email) {
  if (!email) return true
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

function validateLead(data) {
  const errors = []
  if (!data.name?.trim()) errors.push('name is required')
  if (!data.phone?.trim()) {
    errors.push('phone is required')
  } else if (!normalizePhone(data.phone)) {
    errors.push(`invalid phone number: ${data.phone}`)
  }
  if (data.email && !validateEmail(data.email)) errors.push(`invalid email: ${data.email}`)
  if (!data.product_category?.trim()) errors.push('product_category is required')
  return { valid: errors.length === 0, errors }
}

module.exports = { normalizePhone, validateEmail, validateLead }
