import { useState, useEffect } from 'react'
import { settingsApi, productsApi } from '../services/api'
import LoadingSpinner from '../components/LoadingSpinner'
import toast from 'react-hot-toast'
import { Tag, Save, Edit2, Check, X } from 'lucide-react'

function PriceRow({ product, onSave }) {
  const [editing, setEditing] = useState(false)
  const [price, setPrice] = useState(String(product.price))
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    try {
      await onSave(product.id, parseFloat(price) || 0)
      setEditing(false)
      toast.success(`Price updated for ${product.name}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <tr className="border-b border-gray-100 hover:bg-gray-50">
      <td className="px-4 py-3 text-sm font-medium text-gray-900">{product.name}</td>
      <td className="px-4 py-3 text-sm">
        <span className="rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700">{product.category}</span>
      </td>
      <td className="px-4 py-3 text-center text-sm text-gray-500">{product.unit}</td>
      <td className="px-4 py-3 text-right text-sm">
        {editing ? (
          <div className="flex items-center justify-end gap-2">
            <span className="text-gray-400">Rs</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-28 rounded border border-blue-300 px-2 py-1 text-right text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
              onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') setEditing(false) }}
            />
            <button onClick={handleSave} disabled={saving} className="rounded p-1 text-green-600 hover:bg-green-50">
              <Check className="h-4 w-4" />
            </button>
            <button onClick={() => { setEditing(false); setPrice(String(product.price)) }} className="rounded p-1 text-red-400 hover:bg-red-50">
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2">
            <span className="font-semibold text-gray-800">Rs {Number(product.price).toLocaleString()}</span>
            <button onClick={() => setEditing(true)} className="rounded p-1 text-blue-500 hover:bg-blue-50">
              <Edit2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </td>
    </tr>
  )
}

export default function PricingConfig() {
  const [pricing, setPricing] = useState(null)
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')

  useEffect(() => {
    Promise.all([settingsApi.getPricing(), productsApi.list({ limit: 500 })])
      .then(([p, pr]) => {
        setPricing(p.data)
        setProducts(pr.data.products)
      })
      .finally(() => setLoading(false))
  }, [])

  const savePricing = async () => {
    setSaving(true)
    try {
      await settingsApi.updatePricing({
        gst_percent: pricing.gst_percent,
        discount_percent: pricing.discount_percent,
        currency: pricing.currency,
      })
      toast.success('Pricing configuration saved')
    } finally {
      setSaving(false)
    }
  }

  const updateProductPrice = async (id, price) => {
    await productsApi.update(id, { price })
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, price } : p)))
  }

  if (loading) return <LoadingSpinner />

  const filtered = search
    ? products.filter((p) =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.category.toLowerCase().includes(search.toLowerCase())
      )
    : products

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Pricing Configuration</h1>
        <p className="mt-1 text-sm text-gray-500">Configure global pricing rules and edit individual product prices</p>
      </div>

      <div className="max-w-2xl card">
        <div className="mb-5 flex items-center gap-2">
          <Tag className="h-5 w-5 text-blue-600" />
          <h2 className="font-semibold text-gray-800">Global Pricing Rules</h2>
        </div>

        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">GST %</label>
            <input type="number" min="0" max="100" step="0.1" value={pricing?.gst_percent ?? 18} onChange={(e) => setPricing((p) => ({ ...p, gst_percent: parseFloat(e.target.value) || 0 }))} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Discount %</label>
            <input type="number" min="0" max="100" step="0.1" value={pricing?.discount_percent ?? 0} onChange={(e) => setPricing((p) => ({ ...p, discount_percent: parseFloat(e.target.value) || 0 }))} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Currency</label>
            <select value={pricing?.currency ?? 'INR'} onChange={(e) => setPricing((p) => ({ ...p, currency: e.target.value }))} className="input">
              {['INR', 'USD', 'EUR', 'GBP', 'AED'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mb-4 space-y-1 rounded-lg bg-gray-50 p-4 text-xs text-gray-600">
          <p className="mb-2 font-medium text-gray-700">Example (product @ Rs 1,000):</p>
          {(() => {
            const base = 1000
            const disc = (base * (pricing?.discount_percent || 0)) / 100
            const taxable = base - disc
            const gst = (taxable * (pricing?.gst_percent || 0)) / 100
            const total = taxable + gst
            return (
              <>
                <div className="flex justify-between"><span>Subtotal</span><span>Rs {base.toLocaleString()}</span></div>
                {disc > 0 && <div className="flex justify-between text-green-600"><span>Discount ({pricing?.discount_percent}%)</span><span>-Rs {disc.toFixed(2)}</span></div>}
                <div className="flex justify-between"><span>GST ({pricing?.gst_percent}%)</span><span>Rs {gst.toFixed(2)}</span></div>
                <div className="flex justify-between border-t border-gray-200 pt-1 font-bold"><span>Total</span><span>Rs {total.toFixed(2)}</span></div>
              </>
            )
          })()}
        </div>

        <button onClick={savePricing} disabled={saving} className="btn-primary gap-2">
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Configuration'}
        </button>
      </div>

      <div>
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-gray-800">Product Prices</h2>
          <input type="text" placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)} className="input w-full py-1.5 text-sm sm:w-48" />
        </div>
        <div className="overflow-hidden p-0 card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="border-b bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">Product</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">Category</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600">Unit</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600">Price</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <PriceRow key={p.id} product={p} onSave={updateProductPrice} />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
