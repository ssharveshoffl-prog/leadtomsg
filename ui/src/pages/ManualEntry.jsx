import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { leadsApi, productsApi } from '../services/api'
import toast from 'react-hot-toast'
import { PenLine, CheckCircle } from 'lucide-react'

function Field({ label, required, error, children }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-gray-700">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  )
}

export default function ManualEntry() {
  const navigate = useNavigate()
  const [categories, setCategories] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(null)
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    product_category: '',
    notes: '',
  })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    productsApi.categories().then((r) => setCategories(r.data.categories))
  }, [])

  const validate = () => {
    const e = {}
    if (!form.name.trim()) e.name = 'Name is required'
    if (!form.phone.trim()) e.phone = 'Phone is required'
    else if (!/^[\+\d\s\-\(\)]{7,20}$/.test(form.phone.trim())) e.phone = 'Enter a valid phone number'
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Enter a valid email'
    if (!form.product_category) e.product_category = 'Category is required'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const set = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }))
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setSubmitting(true)
    try {
      const r = await leadsApi.create(form)
      setSuccess(r.data)
      toast.success('Lead created and queued for processing!')
      setForm({ name: '', phone: '', email: '', product_category: '', notes: '' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Manual Entry</h1>
        <p className="mt-1 text-sm text-gray-500">Add a single lead manually</p>
      </div>

      {success && (
        <div className="flex items-start gap-3 border-green-200 bg-green-50 card">
          <CheckCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-green-600" />
          <div>
            <p className="text-sm font-semibold text-green-800">Lead created successfully!</p>
            <p className="mt-0.5 text-xs text-green-600">Lead ID #{success.lead_id} is being processed.</p>
            <button onClick={() => navigate(`/leads/${success.lead_id}`)} className="mt-1 text-xs text-green-700 underline">
              View lead
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 card">
        <Field label="Full Name" required error={errors.name}>
          <input type="text" value={form.name} onChange={(e) => set('name', e.target.value)} className="input" placeholder="Rajesh Kumar" />
        </Field>

        <Field label="Phone Number" required error={errors.phone}>
          <input type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} className="input" placeholder="+91 98765 43210" />
          <p className="mt-1 text-xs text-gray-400">Include country code e.g. +91XXXXXXXXXX</p>
        </Field>

        <Field label="Email" error={errors.email}>
          <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} className="input" placeholder="rajesh@example.com" />
        </Field>

        <Field label="Product Category" required error={errors.product_category}>
          <div className="space-y-2">
            <select value={form.product_category} onChange={(e) => set('product_category', e.target.value)} className="input">
              <option value="">Select a category...</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
              <option value="__custom__">Other (type below)</option>
            </select>
            {(form.product_category === '__custom__' || (!categories.includes(form.product_category) && form.product_category)) && (
              <input
                type="text"
                value={form.product_category === '__custom__' ? '' : form.product_category}
                onChange={(e) => set('product_category', e.target.value)}
                className="input"
                placeholder="Enter category name"
              />
            )}
          </div>
        </Field>

        <Field label="Notes">
          <textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} className="input resize-none" rows={3} placeholder="Any additional notes about this lead..." />
        </Field>

        <button type="submit" disabled={submitting} className="btn-primary w-full gap-2">
          {submitting ? (
            <>
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              Processing...
            </>
          ) : (
            <>
              <PenLine className="h-4 w-4" />
              Create Lead & Send WhatsApp
            </>
          )}
        </button>
      </form>
    </div>
  )
}
